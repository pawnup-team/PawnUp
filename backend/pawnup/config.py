from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


def normalise_db_url(url: str) -> str:
    """Neon and Render hand out postgresql:// or postgres:// URLs; we use the psycopg 3 driver."""
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix) :]
    return url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = ""
    test_database_url: str = ""
    jwt_secret: str = ""
    cors_origins: str = "http://localhost:3000"
    access_token_minutes: int = 60 * 24 * 7

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
