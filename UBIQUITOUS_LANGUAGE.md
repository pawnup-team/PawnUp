# Ubiquitous Language

The words this product is about. Use these terms in code, UI copy, issues and conversation. "Named in code at" points to where the term already lives; *planned* means it has no code yet, and new code must use the name given here.

## Playing

| Term | Definition | Aliases to avoid | Named in code at |
|---|---|---|---|
| **Game** | One chess game between two sides, from the starting position to a result. It can be live (in progress) or finished, and it is the thing that gets saved, analyzed and replayed. | match, round, session | `Game` in `src/types/game.ts`; `GameRecord`, `GameRepository` in `backend/pawnup/ports.py`; `GameRow` in `backend/pawnup/adapters/db/models.py` |
| **Player** | A side's participant in one game: their name, rating and title *as recorded in that game*. A player is not an account. | user (when you mean the game side), opponent (as a type name) | `Player` in `src/types/game.ts` |
| **Color** | Which side a player controls: White or Black. | side, team, `"w"`/`"b"` literals in new code | `Color` enum in `src/types/enums.ts` |
| **Move** | One legal action by one color, stored as SAN (`Nf3`) for display and UCI (`g1f3`) for engines. | ply (except in engine maths), turn, action | chess.js `Move`; `uciMoves` in `src/types/eval.ts`; `MoveRecord` in `backend/pawnup/ports.py` and `MoveRow` in `backend/pawnup/adapters/db/models.py` (one row per accepted move) |
| **Position** | The full state of the board at one moment, identified by its FEN. | board state, snapshot, frame | `LiveGame.fen` in `backend/pawnup/domain/live_game.py`; `fens` in `EvaluateGameParams` in `src/types/eval.ts` (`CurrentPosition` is not a Position: it bundles the last move and the **Position Eval** shown on the board); `displayFen` in `src/lib/live/reducer.ts` (the position a Live Game page draws) |
| **FEN** | Text notation for a single position. | position string, board string | `LiveGame.fen` in `backend/pawnup/domain/live_game.py`; `fens` in `EvaluateGameParams` in `src/types/eval.ts`; `getEvaluateGameParams` in `src/lib/chess.ts` |
| **PGN** | Text notation for a whole game, including headers (players, result, time control). Used for import and export. | game file, game string | `pgn` in `Game`, `getGameFromPgn` in `src/lib/chess.ts` |
| **Result** | The score of a finished game: `1-0`, `0-1`, or `1/2-1/2` (written exactly like this everywhere, including PGN); `*` while still in progress. | outcome, score, winner | `Result` enum in `src/lib/termination.ts` and in `backend/pawnup/domain/termination.py`; `Game.result` |
| **Termination** | *Why* the game ended. Exactly one of: checkmate, resignation, timeout, stalemate, insufficient material, fifty-move rule, threefold repetition, agreement, abandonment. A finished game has exactly one Result and one Termination, and they agree. | end reason, result (see ambiguities) | `Termination` enum and `deriveTermination` in `src/lib/termination.ts`; `Termination` in `backend/pawnup/domain/termination.py`; `Game.termination` (imported games: free text) |
| **Time Control** | The clock rules agreed before the game, written **`minutes+seconds`**: base minutes plus increment seconds (e.g. `5+3`). Code currently has three formats: this one (Lichess imports, `src/lib/lichess.ts`), `5m`, `10m+5`, `30s` (Chess.com imports, `getGameTimeControl` in `src/lib/chessCom.ts`), and whatever the PGN `TimeControl` header says (`Game.timeControl`). Only the first is canonical. PGN headers use a fourth, standard form (`300+3`, seconds+seconds): see ambiguity 20. | clock (see ambiguities), speed, timer settings | `TimeControl` in `backend/pawnup/domain/time_control.py`; `Game.timeControl`; `timeControlChip.tsx` |
| **Clock** | The live remaining time for one color during a game. Owned by the server. | timer, countdown | `Clock` (with `restore` and `stop`) in `backend/pawnup/domain/clock.py`; held per game by `LiveSession` in `backend/pawnup/services/game_service.py`; shown on the client by `displayedClockMs` and `formatClock` in `src/lib/live/clock.ts`; the client draws it and never decides a flag |
| **Increment** | Seconds added to a color's Clock after each of its moves (the `+3` in `5+3`). Not added when the move was made after the Clock ran out. | bonus, delay | `increment_ms` in `Clock`, `backend/pawnup/domain/clock.py` |
| **Timeout** | The Termination when a color's Clock reaches zero: that color loses, unless the opponent has **Insufficient Material**, in which case the game is drawn. The moment the Clock reaches zero is the **flag**. | flag fall (as a Termination), time forfeit, time-out | `Clock.flagged`, `LiveGame.flag`; `Termination.TIMEOUT` |
| **Insufficient Material** | A position where one color cannot possibly checkmate, even with the opponent's help (a bare king, a king with one minor piece, or only same-coloured bishops). Decided **per color**: `can_still_mate`. Draws the game when neither color can mate; also decides whether a Timeout is a loss. Backend and frontend share one set of test positions. | dead position, material draw | `can_still_mate` in `backend/pawnup/domain/insufficient_material.py`; `canStillMate` in `src/lib/termination.ts`; `shared/fixtures/insufficient_material.json`; `Termination.INSUFFICIENT_MATERIAL`; used in `LiveGame.flag` |
| **Live Game** | A **Game** in progress on the server. The server alone accepts or rejects each Move. | active game, ongoing match, room | `LiveGame` in `backend/pawnup/domain/live_game.py`; `GameService`, `LiveSession` in `backend/pawnup/services/game_service.py`; `Hub` in `backend/pawnup/adapters/ws/hub.py` (the sockets of each game); client side: `reduceLiveGame`, `LiveGameState` in `src/lib/live/reducer.ts`; `useLiveGame` in `src/hooks/useLiveGame.ts`; `GameView` in `src/sections/game/GameView.tsx`; the page `/game?id=` in `src/pages/game.tsx` |
| **Variant** | A rule set other than standard chess. Currently only **Chess960**. | mode, game type | *planned* (Chess960 is handled via starting FEN today) |
| **Chess960** | Variant with one of 960 randomized back-rank starting positions. *Stretch: not started.* The optional starting-position box in `gameSettingsDialog.tsx` accepts any FEN but is not Chess960 support. | Fischer Random, FRC, 960 | *planned (stretch)* |
| **Reconnection** | A player rejoining their own live game after losing connection, before the **Abandonment Timeout**. They send `join_game` again and receive the full `game_state`; their opponent is told with `opponent_reconnected`. | resume, rejoin | `GameService.player_connected` in `backend/pawnup/services/game_service.py`; `JoinGame`, `OpponentReconnected` in `backend/pawnup/adapters/ws/messages.py`; client side: `LiveConnection` (capped backoff, re-auth, `join_game`) and `reconnectDelayMs` in `src/lib/live/connection.ts` |
| **Pending Move** | The player's own Move on a Live Game page, shown at once while the server has not answered. The server's `move` confirms it; `move_rejected` removes it and the board returns to the last server Position. The client never keeps a Move the server has not accepted. | optimistic move, local move, guess | `pending` and the `optimistic_move` action in `src/lib/live/reducer.ts`; `playMove` in `src/hooks/useLiveGame.ts` |
| **Abandonment** | A termination where a player stays disconnected past the **Abandonment Timeout**, or never makes their first move within the **First Move Timeout**, and loses. If both players are disconnected nobody wins by abandonment: the Clock decides. It counts as a finished game for ratings. | disconnect loss, quit | `Termination.ABANDONMENT`, `LiveGame.abandon` in `backend/pawnup/domain/`; `GameService.check_game` in `backend/pawnup/services/game_service.py` |
| **Abandonment Timeout** | How long a disconnected player has to return before they lose by Abandonment: 60 seconds (proposed). Every player gets a fresh one after a server restart. The opponent is told the deadline in `opponent_disconnected`. | disconnect timer, grace period | `ABANDONMENT_TIMEOUT_MS` in `backend/pawnup/services/game_service.py`; counted down on the client from `opponentAbsence` in `src/lib/live/reducer.ts` by `GameView` |
| **First Move Timeout** | How long the player to move has to make their first move (White's, then Black's): 60 seconds (proposed). Past it they lose by Abandonment. | no-show timer, abort timer | `FIRST_MOVE_TIMEOUT_MS` in `backend/pawnup/services/game_service.py` |

## Competing

| Term | Definition | Aliases to avoid | Named in code at |
|---|---|---|---|
| **User** | A registered account on our platform: a unique username (case-insensitive) and a password, later profile, friends, ratings. One user is the player in many games. | player (for accounts), member, account holder | `UserRecord`, `UserRepository` in `backend/pawnup/ports.py`; `UserRow` in `backend/pawnup/adapters/db/models.py`; `register`, `login` in `backend/pawnup/adapters/api/auth.py` |
| **Guest** | Someone using the site without an account. Can play the engine and analyze, and can play casual games; can never play rated games. | anonymous user, visitor | `Participant.is_guest` in `backend/pawnup/domain/rating_eligibility.py`; `make_guest_token` and `CurrentParticipant` in `backend/pawnup/adapters/auth/security.py`; `GameRow.white_guest_id` in `backend/pawnup/adapters/db/models.py` |
| **Rating** | The first of the three numbers of a user's **Glicko-2 Rating**: how strong they are in one **Rating Category** (new users start at 1500). Changes after each rated game; shown rounded, with a "?" while it is a **Provisional Rating**. | Elo, ELO, score, points, MMR | `Glicko2Rating.rating` in `backend/pawnup/domain/glicko2.py`; `RatingRow.rating` in `backend/pawnup/adapters/db/models.py`; `Player.rating` (stores the rating shown in an imported game); `formatRating` in `src/lib/ratings.ts` |
| **Glicko-2 Rating** | A user's complete strength estimate in one Rating Category: three numbers, the **Rating**, its **Rating Deviation** and its **Volatility** (defaults 1500 / 350 / 0.06). PawnUp updates it after every rated game, a rating period of one game, as Lichess does. Parameters (proposed): system constant tau 0.5, Rating Deviation kept between 45 and 350, convergence tolerance 0.000001. | Elo rating, skill score | `Glicko2Rating`, `update`, `TAU`, `MIN_DEVIATION`, `MAX_DEVIATION`, `EPSILON` in `backend/pawnup/domain/glicko2.py`; stored as `RatingRow` in `backend/pawnup/adapters/db/models.py` |
| **Provisional Rating** | A Rating whose Rating Deviation is still above 110: the user has few rated games in that category, so the number is still settling. Shown with a "?" and listed, not hidden, on the Leaderboard. | unranked, placement rating, calibrating | `Glicko2Rating.provisional`, `PROVISIONAL_ABOVE` in `backend/pawnup/domain/glicko2.py`; `SideRatingChange.provisional`, `RatingEntry.provisional` in `backend/pawnup/ports.py`; `formatRating` in `src/lib/ratings.ts` |
| **Rating Change** | What one rated game did to one side's Rating: the Rating before and after (shown as "1500 → 1512 (+12)"). Both sides are computed from the Ratings they had before the game, applied once and recorded on the game, so a retry or a restart never applies a game twice. Sent with `game_over` as `ratingChanges`; absent (null) for a casual or Guest game. | rating delta, rating gain, points won | `RatingChanges`, `SideRatingChange` in `backend/pawnup/ports.py`; `RatingService.apply` in `backend/pawnup/services/rating_service.py`; `SqlRatingRepository.apply_game` in `backend/pawnup/adapters/db/repositories.py`; `GameRow.white_rating_before` in `backend/pawnup/adapters/db/models.py`; `GameOver.ratingChanges` in `backend/pawnup/adapters/ws/messages.py`; `RatingChanges` in `src/types/live.ts`; `formatRatingChange` in `src/lib/ratings.ts`; `src/sections/game/GameOverPanel.tsx` |
| **Rating Category** | The bucket a rating belongs to, derived from the Time Control: Bullet, Blitz, Rapid, Classical (Chess960 later). Estimated length = base seconds + 40 x increment seconds; under 180 s Bullet, under 480 s Blitz, under 1500 s Rapid, otherwise Classical. A user has one Glicko-2 Rating per category, the Leaderboard has one tab per category, and the Lobby shows the user's Rating beside each category. | pool, ladder, queue type | `RatingCategory`, `rating_category` in `backend/pawnup/domain/rating_category.py`; `RatingCategory`, `ratingCategory`, `lobbyGroups` in `src/lib/timeControls.ts`; `RatingService.apply` in `backend/pawnup/services/rating_service.py`; `src/sections/lobby/timeControlGrid.tsx` |
| **Rated Game** | A game whose result changes both users' ratings. Opposite: **Casual Game**. | ranked game, competitive game | `Seek.rated` in `backend/pawnup/domain/matchmaking.py` |
| **Rating Eligibility** | The check of whether a finished game changes ratings (rule R1): it must be rated, finished (any Termination, abandonment included) and between two registered users. `RatingService.apply` asks it when a game ends and applies Glicko-2 only if it says yes. | rating rule, rating guard | `changes_ratings`, `can_play_rated` in `backend/pawnup/domain/rating_eligibility.py`; `RatingService.apply` in `backend/pawnup/services/rating_service.py` |
| **Matchmaking** | The server pairing two waiting users with the same Time Control and ratings inside the **Rating Window**. Rated and casual Seeks are never mixed; a guest only pairs in casual. Runs on every new Seek and about once a second; a pairing starts a **Live Game** with random colors. | queue system, auto-match | `pair` in `backend/pawnup/domain/matchmaking.py`; `Matchmaking` in `backend/pawnup/services/matchmaking_service.py` |
| **Rating Window** | How far apart two users' ratings may be to be paired. A replaceable policy that is told how long the longer-waiting Seek has waited. The fixed policy allows 200 points either way, inclusive. | rating range, tolerance, bracket | `RatingWindow`, `FixedRatingWindow` in `backend/pawnup/domain/matchmaking.py` |
| **Widening Rating Window** | A Rating Window that grows with a Seek's wait time (start 100 points, +10 per second, capped at 400; proposed defaults) so a lone user is eventually paired. It never relaxes the Time Control or the rated/casual rule. `pair` is given "now" so the domain never reads the wall clock. | expanding range, relaxing search | `WideningRatingWindow`, `Seek.created_ms`, `pair` in `backend/pawnup/domain/matchmaking.py` |
| **Rating Deviation** | Glicko-2's uncertainty about a user's Rating in one Rating Category: high for new users, shrinking as they play (starts at 350, never below 45). Over 110 makes the Rating a **Provisional Rating**. | RD, confidence, uncertainty | `Glicko2Rating.deviation`, `MIN_DEVIATION`, `MAX_DEVIATION` in `backend/pawnup/domain/glicko2.py`; `RatingRow.rating_deviation` in `backend/pawnup/adapters/db/models.py` |
| **Volatility** | Glicko-2's measure of how erratic a user's results are in one Rating Category (starts at 0.06). | sigma, variance, streakiness | `Glicko2Rating.volatility` in `backend/pawnup/domain/glicko2.py`; `RatingRow.volatility` in `backend/pawnup/adapters/db/models.py` |
| **Lobby** | The page where a user creates a **Seek**: pick Rated or Casual (Rated is disabled for a **Guest**) and a **Time Control** from the **Time Control List**, grouped by **Rating Category**. A page, not the matchmaking itself. Clicking a Time Control sends `seek`; `seek_queued` shows the seeking card; `game_start` opens the Live Game at `/game?id=`. A registered user sees their Rating beside each Rating Category. A participant already in a Live Game sees a "Return to your game" banner. Reached at `/lobby`. | matchmaking (for the process), queue page | `src/pages/lobby.tsx`; `src/sections/lobby/timeControlGrid.tsx`, `src/sections/lobby/seekingCard.tsx`; `src/sections/lobby/seekErrors.ts` |
| **Seek** | One user's entry in the matchmaking queue: "I want a 5+3 rated game". One per participant (a new Seek replaces the old one); removed when paired, cancelled (`cancel_seek`) or when its socket closes. A guest's rated Seek is rejected. A participant already in a Live Game cannot Seek. | queue entry, ticket, request | `Seek` in `backend/pawnup/domain/matchmaking.py`; `Matchmaking.seek` in `backend/pawnup/services/matchmaking_service.py`; `Seek`, `CancelSeek` in `backend/pawnup/adapters/ws/messages.py`; sent by the Lobby page `src/pages/lobby.tsx` over the shared `LiveConnection` |
| **Time Control List** | The fixed list of Time Controls a Seek may ask for (the Lobby will offer exactly these); the server rejects any other. Currently 1+0, 3+0, 3+2, 5+0, 5+3, 10+0, 10+5, 15+10, 30+0 (proposed). | presets, game modes | `LOBBY_TIME_CONTROLS` in `backend/pawnup/domain/time_control.py`; `LOBBY_TIME_CONTROLS` in `src/lib/timeControls.ts` (a test reads the backend list and fails if they differ) |
| **Challenge** | A direct invitation from one user to a specific user (or via a link) to play a game. Accepted challenges create a game. | invite, invitation, duel, match request | *planned* |
| **Tournament** | A scheduled competition of many games among registered users, with standings. Its **format** is Swiss or Arena. | event, competition, cup | *planned* |
| **Pairing** | One tournament assignment of two users (and colors) to a game. | match-up, fixture | *planned* |
| **Standings** | A tournament's ordered table of users and their tournament scores. | leaderboard (see ambiguities), rankings, table | *planned* |
| **Leaderboard** | The top 50 registered users by Rating in one Rating Category who have played a rated game in it. Provisional Ratings are listed and marked "?", not hidden. Each name links to that user's **Profile**. Reached at `/leaderboard`. | rankings, top list, hall of fame | `get_leaderboard` in `backend/pawnup/adapters/api/leaderboard.py`; `SqlRatingRepository.leaderboard` in `backend/pawnup/adapters/db/repositories.py`; `src/pages/leaderboard.tsx` |

## Social

| Term | Definition | Aliases to avoid | Named in code at |
|---|---|---|---|
| **Profile** | The public page of a registered user: Rating per category, wins/losses/draws, and the 20 most recent finished games, each linking to Analysis. Usernames ignore case; a **Guest** has no Profile. Reached at `/profile?u=<username>`. | user page, account page | `get_profile` in `backend/pawnup/adapters/api/users.py`; `SqlProfileRepository` in `backend/pawnup/adapters/db/profile.py`; `src/pages/profile.tsx` |
| **Friend** | A user who accepted a mutual friend request. One-way following is not a friendship. | follower, contact, buddy | *planned* |
| **Message** | A private text sent from one user to another outside a game. | DM, chat (see ambiguities), mail | *planned* |
| **Game Chat** | Text exchanged by the two players (and optionally spectators) inside one live game. | messages, in-game messages | *planned* |
| **Spectator** | A user or guest watching a live game they are not playing. Read-only. | viewer, watcher, observer | *planned* |

## Analyzing

| Term | Definition | Aliases to avoid | Named in code at |
|---|---|---|---|
| **Engine** | A chess-playing program, today Stockfish running in the browser, used both to analyze and to play against. | AI, bot, computer (in code) | `UciEngine` in `src/lib/engine/uciEngine.ts`, `EngineName` enum |
| **Computer Opponent** | The engine playing one color against a user, at a chosen **Engine Elo**. UI wording only; in code it is the engine. The settings dialog labels the choices "Engine" and "Engine Elo". The page is `/computer` (it was `/play`; the old URL forwards). | bot, AI, CPU | `src/pages/computer.tsx`, `src/sections/play/` |
| **Engine Elo** | The playing strength the engine is limited to when it is a computer opponent (Stockfish `UCI_Elo`). Not a user rating. | level, difficulty, rating | `engineEloAtom` in `src/sections/play/states.ts` |
| **Analysis** | Running the engine over every position of a game to produce a game evaluation. Also the page where this is shown, at `/analysis` (it was `/`; old `/?gameId=` and `/?lichessGameId=` links forward). A finished or live PawnUp game opens at `/analysis?liveGameId=<id>` (its PGN comes from `GET /games/{id}/pgn`). | review, scan, check | `src/pages/analysis.tsx`, `src/sections/analysis/`, `analyzeButton.tsx`; `liveGameId` in `src/sections/analysis/panelHeader/loadGame.tsx` |
| **Evaluation** | The engine's numeric judgement of a position: centipawns (`cp`) or mate-in-N (`mate`), from White's point of view. | score, eval bar value | `cp` / `mate` in `LineEval` |
| **Line** | One sequence of best moves the engine found from a position, with its evaluation and depth. A position eval has up to *Multi-PV* lines. | variation, PV (in UI), continuation | `LineEval` in `src/types/eval.ts` |
| **Best Move** | The first move of the top line. | top move, engine move, suggestion | `PositionEval.bestMove` |
| **Position Eval** | All engine output for one position: lines, best move, classification of the move that led here, opening name. | analysis result, node | `PositionEval` |
| **Game Eval** | The result of analyzing a whole game: one position eval per position, accuracy, estimated Elo, engine settings used. | report, game analysis object, review | `GameEval` |
| **Depth** | How many plies deep the engine searched. | level, strength | `depth` in `LineEval`, `engineDepthAtom` |
| **Multi-PV** | How many lines the engine reports per position. | lines count, variations | `multiPv` fields, `engineMultiPvAtom` |
| **Move Classification** | The label given to a played move by comparing it with the engine's best line: Splendid, Perfect, Best, Excellent, Okay, Inaccuracy, Mistake, Blunder, plus Forced and Book. | annotation, grade, rating (never) | `MoveClassification` enum, `src/lib/engine/helpers/moveClassification.ts` |
| **Blunder / Mistake / Inaccuracy** | Classifications for moves that lose large / medium / small amounts of win percentage. Always these three words, in this order of severity. | error, bad move, ?? / ? / ?! in code | `MoveClassification.Blunder` etc. |
| **Splendid** | A strong move that involves a sacrifice and is hard to find. Shown as `!!`. | brilliant, great | `MoveClassification.Splendid` |
| **Perfect** | The only good move in the position. Shown as `!`. | great, only move | `MoveClassification.Perfect` |
| **Win Percentage** | An evaluation converted to the chance of winning (0–100). Basis for accuracy and classification. | win probability, expected score | `src/lib/engine/helpers/winPercentage.ts` |
| **Accuracy** | A 0–100 score per color for how close their moves stayed to the engine's, over a whole game. | precision, CAPS, performance | `Accuracy`, `computeAccuracy` in `accuracy.ts` |
| **Estimated Elo** | The rating a color *played like* in one game, guessed from accuracy. Not a user rating. | performance rating, game rating | `EstimatedElo`, `computeEstimatedElo` |
| **Evaluation Graph** | The chart of evaluation over the moves of a game. | eval chart, advantage graph | `src/sections/analysis/panelBody/graphTab/` |
| **Opening** | The named opening a game followed, e.g. "Sicilian Defense: Najdorf". | ECO name, book line | `PositionEval.opening`, `src/data/openings.ts` |
| **Game Phase** | One of three parts of a game: **Opening Phase**, **Middlegame**, **Endgame**. Used for per-phase accuracy. | stage, section, period | *planned* |
| **Missed Tactic** | A position where a winning tactic was available and the player did not play it. Detected during analysis. | missed chance, missed opportunity | *planned* |
| **Analysis Board** | The interactive board on the analysis page where a user explores moves and variations freely. | sandbox, explorer, editor | `boardAtom` in `src/sections/analysis/states.ts`; drawn by `Board` in `src/components/board/index.tsx` around the `ControlledBoard` in `src/components/board/controlledBoard.tsx` |
| **Game Origin** | Where an imported game came from: PGN, Chess.com, or Lichess. | source, provider, platform | `GameOrigin` enum |
| **Game Database** | The saved collection of a user's games. Today it lives in the browser (IndexedDB); later on the server. | library, archive, history | `useGameDatabase`, `src/pages/database.tsx` |

## Training

| Term | Definition | Aliases to avoid | Named in code at |
|---|---|---|---|
| **Puzzle** | A position with one correct solution line that a user must find. | tactic (as the object), exercise, problem, quiz | *planned* |
| **Solution** | The move sequence that solves a puzzle. | answer, key line | *planned* |
| **Theme** | The tactical idea a puzzle trains: fork, pin, mate-in-2, back-rank, etc. | tag, category, motif | *planned* |
| **Weakness** | A theme or game phase where a user's games show repeated mistakes or blunders. Drives personalized puzzles. | weak spot, problem area | *planned* |
| **Personalized Puzzle** | A puzzle chosen or generated for a user from their weaknesses, or built from a blunder in their own games. | custom puzzle, recommended puzzle | *planned* |
| **Puzzle Rating** | A user's Glicko-2 rating for solving puzzles, separate from game ratings. | puzzle score, puzzle Elo | *planned* |

## Flagged ambiguities

Each entry: the word(s), the conflict, and which meaning wins.

1. **"Game" means three things.**
   - `Game` in `src/types/game.ts` is the saved record (our meaning).
   - `gameAtom` in both `src/sections/analysis/states.ts` and `src/sections/play/states.ts` holds a chess.js `Chess` instance, which is the *rules engine object*, not our domain game.
   - `LoadedGame` is a row in the import list from Chess.com/Lichess.

   **Winner: Game = the domain record.** The chess.js object should be called `chess` (e.g. `chessAtom`) in new code, and `LoadedGame` should become `ImportableGame`.

2. **"Board" means both the UI and a game copy.** `src/components/board/` is the visual board, but `boardAtom` is a second chess.js instance holding the line being explored. **Winner: Board = the visual component.** The explored copy is the **Analysis Board** state; rename to `analysisBoardAtom` when touched.

3. **"Player" vs "User".** The imported frontend had no accounts, so `Player` means "whoever sat at this color". Once we add accounts, people will say "player" for both. **Winner: User = account; Player = a user's (or a stranger's, for imports) participation in one game.** A `Player` may reference a `userId`; it never replaces it.

4. **"Elo" vs "Rating".** Code says `rating` (`Player.rating`), `engineElo`, and `estimatedElo`; our ratings will be Glicko-2, not Elo. **Winner: Rating = a user's Glicko-2 number.** "Elo" survives only in the two compound terms **Engine Elo** and **Estimated Elo**, which are never shown as a user's rating.

5. **"Opening" means three things.**
   - The named opening (`PositionEval.opening`).
   - The first phase of a game (needed for per-phase accuracy).
   - `MoveClassification.Opening`, which actually means "this move is in the opening book".

   **Winner: Opening = the named opening.** The phase is **Opening Phase**. The classification is **Book Move**: rename `MoveClassification.Opening` to `Book` (keep the stored value compatible with existing saved evals).

6. **"Eval" means both a number and a container.** Players say "the eval is +1.5" (a number), while `PositionEval`, `GameEval` and `SavedEval` are objects holding lines, best move and more. **Winner: Evaluation = the number (`cp` / `mate`).** The containers keep their full names **Position Eval** and **Game Eval**; never call either one just "eval" in new code.

7. **"Analysis" vs "Review" vs "Evaluation".** Other chess sites say "review"; our code uses "analyze" and "evaluate". **Winner: Analysis = the process and the page; Evaluation = the number.** Don't use "review".

8. **"Line" vs "PV" vs "Variation".** The engine calls it a PV, the type is `LineEval`, players say "variation". **Winner: Line.** "PV" stays only inside engine-parsing code (`pv` field, `multiPv`); "Variation" is reserved for a user's own side branch on the analysis board.

9. **"Brilliant/Great" vs "Splendid/Perfect".** Other chess sites say "Brilliant, Great"; our code and UI say Splendid and Perfect. **Winner: Splendid and Perfect**, as in code. Don't use Brilliant or Great (they are another site's labels).

10. **"Board orientation" has two types.** `boardOrientationAtom` in `src/sections/analysis/states.ts` is a boolean (`true` = White at bottom), but the board component's `boardOrientation` prop is a `Color`. **Winner: Color.** Convert the atom to `Color` when touched.

11. **"Clock" vs "Time Control".** Both get called "the clock". **Winner: Time Control = the rules (5+3); Clock = live remaining time.**

12. **"Result" vs "Termination".** "How did the game end?" can mean the score or the reason. **Winner: Result = the score (`1-0`); Termination = the reason (timeout).**

13. **"Engine" vs "Bot" vs "Computer" vs "AI".** The brief says "computer opponents". **Winner: Engine in code and docs; Computer Opponent only in UI copy for the play-against-engine mode.** Never "AI" or "bot".

14. **"Match" vs "Game".** **Winner: Game.** "Match" appears only inside **Matchmaking**. A future multi-game series between two users would be a new term, not "match" by default.

15. **"Leaderboard" vs "Standings".** **Winner: both, with different scopes.** Leaderboard = global ranking by rating; Standings = one tournament's table.

16. **"Tactic" as object vs pattern.** **Winner: Puzzle = the training object; Theme = the tactical pattern; Missed Tactic = an analysis finding in a real game.** Don't call a puzzle a "tactic".

17. **"Message" vs "Chat".** **Winner: Message = private user-to-user; Game Chat = inside a live game.** A bare "chat" is not a term.
18. **"Timeout" vs "Flag" vs "Abandonment".** Three ways a player loses without being mated. **Winner:** *flag* is the event (the Clock reaches zero, `Clock.flagged`); **Timeout** is the Termination it causes; **Abandonment** is the Termination when a player stays disconnected. Never use "flag fall" as a Termination name.
19. **"Rated" vs "Ranked".** **Winner: Rated.** A Leaderboard ranks users by Rating; a game is Rated or Casual, never "ranked".
20. **"Time Control" is written two ways.** On screen, in the API and WebSocket messages, in the database and in code it is `minutes+seconds` (`5+3`). In PGN headers (the `TimeControl` tag) the PGN standard uses `seconds+seconds` (`300+3`). **Winner: `5+3` everywhere except inside PGN output**, where `300+3` is written because other chess tools read it that way. The conversion happens in exactly one place, `game_to_pgn` in `backend/pawnup/domain/pgn.py`; never store or send `300+3` anywhere else.
