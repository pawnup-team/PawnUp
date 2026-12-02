# Design

PawnUp is a chess web app: Live Games between Users and Guests, Ratings, and Engine Analysis. This document uses the terms of [UBIQUITOUS_LANGUAGE.md](UBIQUITOUS_LANGUAGE.md). Every citation names the line that does what the sentence says; `scripts/check_citations.py` fails the build if one stops matching.

## Five rules

| # | Owner | Rule | Enforced at |
|---|---|---|---|
| R1 | Naitik | Only a finished Rated Game between two Users changes Ratings; a Guest can never play a Rated Game; Abandonment counts as finished. | `changes_ratings` ([rating_eligibility.py:15](backend/pawnup/domain/rating_eligibility.py#L15)), asked by `RatingService.apply` ([rating_service.py:28](backend/pawnup/services/rating_service.py#L28)); a Guest's rated Seek is refused, `guests_cannot_play_rated` ([matchmaking_service.py:72](backend/pawnup/services/matchmaking_service.py#L72)) and a rated Challenge needs two Users, `guests_cannot_play_rated` ([challenge.py:31](backend/pawnup/domain/challenge.py#L31)); the database refuses a rated Game with a Guest: `ck_games_rated_needs_two_users` ([models.py:64](backend/pawnup/adapters/db/models.py#L64)) |
| R2 | Sagar | A Move is accepted only if it is legal and the Player making it has the Color to move. | `apply_move` ([live_game.py:65](backend/pawnup/domain/live_game.py#L65)): `NOT_YOUR_TURN` ([live_game.py:70](backend/pawnup/domain/live_game.py#L70)), `ILLEGAL` ([live_game.py:76](backend/pawnup/domain/live_game.py#L76)) |
| R3 | Sumit | Matchmaking pairs two Seeks only on the same Time Control and within a Rating Window. | `_compatible` ([matchmaking.py:55](backend/pawnup/domain/matchmaking.py#L55)): `time_control` ([matchmaking.py:57](backend/pawnup/domain/matchmaking.py#L57)) and `window.allows` ([matchmaking.py:62](backend/pawnup/domain/matchmaking.py#L62)). A Challenge does not go through `Matchmaking` ([challenge.py:4](backend/pawnup/domain/challenge.py#L4)), so R3 does not apply to it. |
| R4 | Prit | Every finished Game gets exactly one Result and one Termination, and they agree. | `_finish` ([live_game.py:113](backend/pawnup/domain/live_game.py#L113)) sets both at once and ignores every later ending; each caller passes a matching pair, e.g. `flag` ([live_game.py:86](backend/pawnup/domain/live_game.py#L86)); the database refuses one without the other: `ck_games_result_and_termination_together` ([models.py:59](backend/pawnup/adapters/db/models.py#L59)) |
| R5 | Sagar | A Player whose Clock reaches zero loses on time (Timeout), unless the opponent has Insufficient Material to checkmate, in which case the Game is a draw. | `flag` ([live_game.py:86](backend/pawnup/domain/live_game.py#L86)): `can_still_mate` ([live_game.py:91](backend/pawnup/domain/live_game.py#L91)); the server decides the flag from `Clock.flagged` ([clock.py:54](backend/pawnup/domain/clock.py#L54)) |

## Three design decisions

Each decision names the principle it applies, as the course lectures name it, then the code before (a commit and an excerpt), the code after (file:line), and why it changed.

### 1. The Rating Window is told the time; the Widening Rating Window plugs in (Sumit)

**Principle: Open/Closed.** Matchmaking should be open to new Rating Window policies without editing `pair`.

**Before** ([2a9cbed](https://github.com/pawnup-team/PawnUp/commit/2a9cbed), the parent of [d78a1f8](https://github.com/pawnup-team/PawnUp/commit/d78a1f8)): a Rating Window knew nothing of time, so no policy could depend on how long a Seek had waited.

```python
class RatingWindow(Protocol):
    def allows(self, first: int, second: int) -> bool: ...

def pair(seeks: list[Seek], window: RatingWindow | None = None) -> list[Pairing]:
```

**After:** the current time goes into `pair` ([matchmaking.py:69](backend/pawnup/domain/matchmaking.py#L69)) and gives the policy how long the longer-waiting Seek has waited: `RatingWindow.allows` ([matchmaking.py:29](backend/pawnup/domain/matchmaking.py#L29)), called with `waited_ms` ([matchmaking.py:62](backend/pawnup/domain/matchmaking.py#L62)). The `WideningRatingWindow` ([matchmaking.py:41](backend/pawnup/domain/matchmaking.py#L41)) is one implementation; Matchmaking chooses it in one place, `WideningRatingWindow` ([matchmaking_service.py:61](backend/pawnup/services/matchmaking_service.py#L61)).

**Why:** a fixed ±200 window could leave a Seek waiting indefinitely when few Users are online, e.g. an 1800 with only 1500s online. The widening policy was added in [89abcaf](https://github.com/pawnup-team/PawnUp/commit/89abcaf) without touching `pair`, and the later change of its cap from 400 to 1000 ([2cb9cc0](https://github.com/pawnup-team/PawnUp/commit/2cb9cc0)) was one number, `cap` ([matchmaking.py:48](backend/pawnup/domain/matchmaking.py#L48)). Because the time is passed in, the domain still never reads the wall clock (see the Boundary).

### 2. The controlled Board (Prit)

**Principle: Single Responsibility + Dependency Inversion.** The Board draws a Position and reports Moves; whoever owns the Game decides what happens to them.

**Before** ([518ad1f](https://github.com/pawnup-team/PawnUp/commit/518ad1f), the parent of [eee5470](https://github.com/pawnup-team/PawnUp/commit/eee5470)): the Board took the Game itself and changed it, so it could only be used where the browser owned the Game.

```tsx
export interface Props {
  gameAtom: PrimitiveAtom<Chess>;
  ...
const { playMove } = useChessActions(gameAtom);
...
const result = playMove({ from: source, to: target, promotion: ... });
```

**After:** `ControlledBoardProps` ([controlledBoard.tsx:20](src/components/board/controlledBoard.tsx#L20)) takes the Position to draw as a FEN, `fen` ([controlledBoard.tsx:23](src/components/board/controlledBoard.tsx#L23)), who may move, `canMove` ([controlledBoard.tsx:26](src/components/board/controlledBoard.tsx#L26)), and reports a Move as `onMove` ([controlledBoard.tsx:31](src/components/board/controlledBoard.tsx#L31)); it never changes the Position. Two owners use it: the Live Game page, `ControlledBoard` ([GameView.tsx:144](src/sections/game/GameView.tsx#L144)), where the server owns the Position, and `Board`, used on the Analysis page and against the Computer Opponent, `ControlledBoard` ([index.tsx:83](src/components/board/index.tsx#L83)), which wraps it around its own chess.js state.

**Why:** in a Live Game the server alone accepts or rejects a Move (R2), so a Board that applied Moves itself would show Positions the server never accepted. With the Board depending only on `onMove`, each owner decides: the Live Game sends the Move to the server as a Pending Move.

### 3. Ratings plug in through GameService's `on_finished` hook (Sagar)

**Principle: Dependency Inversion (and Open/Closed).** Ending a Game must not depend on how Ratings are computed or stored.

**Before** ([db0643f](https://github.com/pawnup-team/PawnUp/commit/db0643f), the parent of [f5c08c3](https://github.com/pawnup-team/PawnUp/commit/f5c08c3)): the hook existed but returned nothing and was never wired, so Games ended without Rating Changes.

```python
on_finished: Callable[[FinishedGame], None] | None = None,   # game_service.py
service = GameService(games, users, time)                     # runtime.py
```

**After:** `on_finished` ([game_service.py:171](backend/pawnup/services/game_service.py#L171)) returns the Rating Changes; `_after_ending` calls it, `_on_finished` ([game_service.py:430](backend/pawnup/services/game_service.py#L430)), and the composition root wires in the Rating service, `on_finished` ([runtime.py:45](backend/pawnup/runtime.py#L45)). `game_service.py` never imports `RatingService`. If applying Ratings fails, the failure is logged, `except` ([game_service.py:431](backend/pawnup/services/game_service.py#L431)), and the Game still ends; the Ratings are applied at the next start.

**Why:** R1 and Glicko-2 live in their own service, with their own transaction and tests. Ratings were added without changing how a Game ends, and Game tests run without any Rating code.

## Boundary

**Where core logic stops:** `backend/pawnup/domain/`. It holds the rules: Moves and Terminations (R2, R4), the Clock and flag (R5), Matchmaking and the Rating Window (R3), Rating Eligibility (R1), Challenges and Glicko-2. It imports only the Python standard library and python-chess.

**Beyond it:** FastAPI and Starlette WebSockets (`adapters/api`, `adapters/ws`), SQLAlchemy, psycopg and Postgres (`adapters/db`), asyncio, and the wall clock and randomness.

**What it protects us from:** above all the wall clock. A rule that read the time itself could only be tested by waiting, and such a test can fail without the code changing. Next, the database and the web framework: no rule needs either to run.

**The dependency rule:** imports point inward. Adapters and services import the domain; the domain imports nothing from them. Where the domain needs something from outside, it owns the port: the Clock reads time through `TimeSource` ([clock.py:6](backend/pawnup/domain/clock.py#L6)), and the server passes in `SystemTimeSource`.

**How it is enforced:** `test_domain_modules_import_nothing_forbidden` ([test_domain_is_pure.py:38](backend/tests/domain/test_domain_is_pure.py#L38)) parses every module in `domain/` and fails on any import of a module in `FORBIDDEN_STDLIB` ([test_domain_is_pure.py:11](backend/tests/domain/test_domain_is_pure.py#L11)) (time, datetime, random, asyncio, socket, …), of any third-party package but python-chess, or of any `pawnup` module outside `domain/`: `pawnup.domain` ([test_domain_is_pure.py:29](backend/tests/domain/test_domain_is_pure.py#L29)). The rule tests itself too: `test_checker_catches_forbidden_imports` ([test_domain_is_pure.py:45](backend/tests/domain/test_domain_is_pure.py#L45)).

**Before → after:** until [ed71828](https://github.com/pawnup-team/PawnUp/commit/ed71828), `domain/clock.py` imported `TimeSource` from `pawnup.ports`, a module that imports `datetime`, and the purity test had a hole that allowed exactly that (`module != "pawnup.ports"`). We moved the port into `domain/clock.py`, next to the Clock that needs it, and [59b6348](https://github.com/pawnup-team/PawnUp/commit/59b6348) closed the hole: no `pawnup` module outside `domain/` may be imported.

**Payoff:** R5 is tested with plain numbers. `test_flag_fall_is_a_draw_when_opponent_has_insufficient_material` ([test_clock.py:60](backend/tests/domain/test_clock.py#L60)) builds a Position where Black has a bare king, flags White, and expects a draw by Insufficient Material: no database, no socket, no sleeping. Time in the Clock tests comes from `FakeTimeSource` ([test_clock.py:6](backend/tests/domain/test_clock.py#L6)), which moves only when the test says so.

## AI use

**Tools, and what for.**
- Claude (chat): planning; writing and reviewing the prompt for each piece of work and the write-up that came back.
- Claude Code: implementation, tests, browser end-to-end runs (Playwright) and screenshots.
- Design skills used as checklists for the UI: unslop-ui, impeccable and hallmark. The later move from the Pages Router to the App Router and from MUI to Tailwind and daisyUI, the search and sharing metadata, and the landing page were also done with Claude Code; none of it touches the domain or the five rules.

Most of the code was written by Claude Code under our direction. We set every task, rule and commit owner; we reviewed each piece of work through its test results, browser checks and screenshots before pushing; and each of us has read, and can explain, the code cited under their name in this document and in TESTING.md.

**A suggestion we rejected.** Early in planning, the AI proposed a Chess960 rule as one of our five rules: "a Chess960 start always has bishops on opposite colors and the king between the rooks". We rejected it because Chess960 was only a stretch goal, so the rule would have lived in code that no User could reach, and the guideline asks for rules our product *enforces*. We replaced it with R4 (exactly one Result and one Termination, and they agree), which also fixed a real bug: a draw by the fifty-move rule was shown in the game recap but never written to the PGN.

One more, briefly: Claude Code proposed a steel-blue board as the complement of our ember accent; we rejected it because the Board looked like a different product, and chose the Mocha board.
