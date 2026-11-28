import asyncio
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends, FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware

from pawnup.adapters.api.auth import router as auth_router
from pawnup.adapters.api.challenges import router as challenges_router
from pawnup.adapters.api.games import router as games_router
from pawnup.adapters.api.leaderboard import router as leaderboard_router
from pawnup.adapters.api.users import router as users_router
from pawnup.adapters.ws.endpoint import serve
from pawnup.config import Settings, get_settings
from pawnup.runtime import Runtime, sql_runtime


def create_app(runtime: Runtime | None = None, ticker: bool = True) -> FastAPI:
    """`runtime` and `ticker` exist for tests: they pass fakes and drive time themselves."""

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.runtime = runtime or sql_runtime()
        await app.state.runtime.hub.startup()  # rebuild live games from the database
        await asyncio.to_thread(app.state.runtime.ratings.apply_pending)  # R1 after a crash
        task = asyncio.create_task(app.state.runtime.hub.run_ticker()) if ticker else None
        yield
        if task:
            task.cancel()

    app = FastAPI(title="PawnUp", lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=get_settings().cors_origin_list,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.include_router(auth_router)
    app.include_router(games_router)
    app.include_router(challenges_router)
    app.include_router(leaderboard_router)
    app.include_router(users_router)

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.websocket("/ws")
    async def ws_endpoint(
        websocket: WebSocket, settings: Annotated[Settings, Depends(get_settings)]
    ):
        rt: Runtime = websocket.app.state.runtime
        await serve(websocket, rt.hub, rt.users, settings.jwt_secret)

    return app


app = create_app()
