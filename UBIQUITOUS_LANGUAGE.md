# Ubiquitous Language

The words PawnUp is about. Use them in code, UI copy, issues, docs and conversation. "Named in code at" gives `symbol` — `path:line`; a page or folder is cited by its path alone. Terms with no code yet are listed under [Not built (stretch)](#not-built-stretch), never in the tables.

## Playing

| Term | Definition | Aliases to avoid | Named in code at |
|---|---|---|---|
| **Game** | One chess game between two Players, from its starting Position to its Result. | match, round, session | `Game` — `src/types/game.ts:3`; `GameRecord` — `backend/pawnup/ports.py:61`; `GameRow` — `backend/pawnup/adapters/db/models.py:44` |
| **Player** | One side's participant in one Game, as recorded in that Game (name, Rating, Color). | user (for the game side), opponent (as a type name) | `Player` — `src/types/game.ts:18`; `Players` — `src/types/live.ts:25`; `PlayerBar` — `src/sections/game/PlayerBar.tsx:18` |
| **Color** | The side a Player controls: White or Black. | side, team | `Color` — `src/types/enums.ts:26`; `Color` — `backend/pawnup/domain/live_game.py:10` |
| **Move** | One legal action by one Color, written in SAN (`Nf3`) for people and UCI (`g1f3`) for engines. | ply (outside engine maths), turn, action | `MoveRecord` — `backend/pawnup/ports.py:40`; `MoveRow` — `backend/pawnup/adapters/db/models.py:99`; `LiveGame.apply_move` — `backend/pawnup/domain/live_game.py:65` |
| **Position** | The arrangement of the board at one moment, identified by its FEN. | board state, snapshot, frame | `LiveGame.fen` — `backend/pawnup/domain/live_game.py:54`; `displayFen` — `src/lib/live/reducer.ts:223` |
| **FEN** | The text notation for one Position. | position string, board string | `getEvaluateGameParams` — `src/lib/chess.ts:10`; `LiveGame.fen` — `backend/pawnup/domain/live_game.py:54` |
| **PGN** | The text notation for a whole Game, with its headers. | game file, game string | `game_to_pgn` — `backend/pawnup/domain/pgn.py:41`; `getGameFromPgn` — `src/lib/chess.ts:24` |
| **Result** | The score of a finished Game: `1-0`, `0-1` or `1/2-1/2` (`*` while it is still being played). | outcome, score, winner | `Result` — `backend/pawnup/domain/termination.py:4`; `Result` — `src/lib/termination.ts:4` |
| **Termination** | The reason a Game ended: checkmate, resignation, timeout, stalemate, insufficient material, fifty-move rule, threefold repetition, agreement or abandonment. | end reason, result (see ambiguity 12) | `Termination` — `backend/pawnup/domain/termination.py:10`; `Termination` — `src/lib/termination.ts:10`; `deriveTermination` — `src/lib/termination.ts:73` |
| **Time Control** | The clock rules agreed before a Game, written `minutes+seconds` (e.g. `5+3`). | clock (see ambiguity 11), speed, timer settings | `TimeControl` — `backend/pawnup/domain/time_control.py:5`; `parseTimeControl` — `src/lib/timeControls.ts:43` |
| **Clock** | The remaining time of each Color during a Live Game, owned by the server. | timer, countdown | `Clock` — `backend/pawnup/domain/clock.py:13`; `displayedClockMs` — `src/lib/live/clock.ts:46` |
| **Increment** | The seconds added to a Color's Clock after each of its Moves (the `+3` in `5+3`). | bonus, delay | `Clock.press` — `backend/pawnup/domain/clock.py:61` |
| **Timeout** | The Termination when a Color's Clock reaches zero. | flag fall (as a Termination), time forfeit | `Termination.TIMEOUT` — `backend/pawnup/domain/termination.py:13`; `LiveGame.flag` — `backend/pawnup/domain/live_game.py:86` |
| **Insufficient Material** | A Position in which one Color cannot checkmate even with the opponent's help. | dead position, material draw | `can_still_mate` — `backend/pawnup/domain/insufficient_material.py:4`; `canStillMate` — `src/lib/termination.ts:43`; `shared/fixtures/insufficient_material.json` |

## Live play

| Term | Definition | Aliases to avoid | Named in code at |
|---|---|---|---|
| **Live Game** | A Game being played on the server, which alone accepts or rejects each Move. | active game, ongoing match, room | `LiveGame` — `backend/pawnup/domain/live_game.py:45`; `LiveSession` — `backend/pawnup/services/game_service.py:139`; `reduceLiveGame` — `src/lib/live/reducer.ts:123`; `GameView` — `src/sections/game/GameView.tsx:28`; `src/app/game/page.tsx` |
| **Participant** | Whoever is signed in to play: a User or a Guest. | client, connection, account | `Participant` — `backend/pawnup/domain/rating_eligibility.py:7`; `ParticipantRef` — `backend/pawnup/ports.py:49`; `ParticipantInfo` — `backend/pawnup/adapters/ws/messages.py:24` |
| **Pending Move** | The Player's own Move shown on their board before the server has accepted it. | optimistic move, local move, guess | `LiveGameState.pending` — `src/lib/live/reducer.ts:40`; `playMove` — `src/hooks/useLiveGame.ts:55` |
| **Reconnection** | A Player returning to their own Live Game after losing the connection, within the Abandonment Timeout. | resume, rejoin | `GameService.player_connected` — `backend/pawnup/services/game_service.py:388`; `JoinGame` — `backend/pawnup/adapters/ws/messages.py:68`; `reconnectDelayMs` — `src/lib/live/connection.ts:57` |
| **Abandonment** | The Termination when a Player stays disconnected past the Abandonment Timeout or never makes their first Move in time. | disconnect loss, quit | `Termination.ABANDONMENT` — `backend/pawnup/domain/termination.py:19`; `LiveGame.abandon` — `backend/pawnup/domain/live_game.py:96` |
| **Abandonment Timeout** | The 60 seconds a disconnected Player has to return before losing by Abandonment. | disconnect timer, grace period | `ABANDONMENT_TIMEOUT_MS` — `backend/pawnup/services/game_service.py:31`; `LiveGameState.opponentAbsence` — `src/lib/live/reducer.ts:39` |
| **First Move Timeout** | The 60 seconds a Player has to make their first Move before losing by Abandonment. | no-show timer, abort timer | `FIRST_MOVE_TIMEOUT_MS` — `backend/pawnup/services/game_service.py:34` |

## Competing

| Term | Definition | Aliases to avoid | Named in code at |
|---|---|---|---|
| **User** | A registered account with a unique, case-insensitive username. | player (for accounts), member, account holder | `UserRecord` — `backend/pawnup/ports.py:16`; `UserRow` — `backend/pawnup/adapters/db/models.py:31`; `register` — `backend/pawnup/adapters/api/auth.py:60` |
| **Guest** | A Participant without an account, who may play only Casual Games. | anonymous user, visitor | `Participant.is_guest` — `backend/pawnup/domain/rating_eligibility.py:8`; `make_guest_token` — `backend/pawnup/adapters/auth/security.py:56` |
| **Rated Game** | A Game between two Users whose Result changes both Users' Ratings. | ranked game, competitive game | `Seek.rated` — `backend/pawnup/domain/matchmaking.py:13`; `GameRecord.rated` — `backend/pawnup/ports.py:66` |
| **Casual Game** | A Game that never changes a Rating. | friendly, unrated game | `Seek.rated` — `backend/pawnup/domain/matchmaking.py:13` |
| **Rating** | The number in a Glicko-2 Rating that says how strong a User is in one Rating Category. | Elo, ELO, score, points, MMR | `Glicko2Rating.rating` — `backend/pawnup/domain/glicko2.py:28`; `RatingRow.rating` — `backend/pawnup/adapters/db/models.py:123`; `formatRating` — `src/lib/ratings.ts:3` |
| **Glicko-2 Rating** | A User's strength estimate in one Rating Category: a Rating, its Rating Deviation and its Volatility. | Elo rating, skill score | `Glicko2Rating` — `backend/pawnup/domain/glicko2.py:27`; `update` — `backend/pawnup/domain/glicko2.py:75`; `RatingRow` — `backend/pawnup/adapters/db/models.py:115` |
| **Rating Deviation** | Glicko-2's uncertainty about a Rating, between 45 and 350. | RD, confidence, uncertainty | `Glicko2Rating.deviation` — `backend/pawnup/domain/glicko2.py:29`; `MIN_DEVIATION` — `backend/pawnup/domain/glicko2.py:18` |
| **Volatility** | Glicko-2's measure of how erratic a User's results are in one Rating Category. | sigma, variance, streakiness | `Glicko2Rating.volatility` — `backend/pawnup/domain/glicko2.py:30` |
| **Provisional Rating** | A Rating whose Rating Deviation is above 110, shown with a "?". | unranked, placement rating, calibrating | `Glicko2Rating.provisional` — `backend/pawnup/domain/glicko2.py:33`; `PROVISIONAL_ABOVE` — `backend/pawnup/domain/glicko2.py:21` |
| **Rating Change** | One side's Rating before and after one Rated Game. | rating delta, rating gain, points won | `RatingChanges` — `backend/pawnup/ports.py:129`; `GameOver.ratingChanges` — `backend/pawnup/adapters/ws/messages.py:212`; `formatRatingChange` — `src/lib/ratings.ts:14`; `GameRow.white_rating_before` — `backend/pawnup/adapters/db/models.py:93` |
| **Rating Category** | The bucket of a Rating, derived from the Time Control: Bullet, Blitz, Rapid or Classical. | category (alone, in UI copy), pool, ladder, queue type | `RatingCategory` — `backend/pawnup/domain/rating_category.py:12`; `rating_category` — `backend/pawnup/domain/rating_category.py:19`; `ratingCategory` — `src/lib/timeControls.ts:52` |
| **Rating Eligibility** | The rule (R1) deciding whether a finished Game changes Ratings. | rating rule, rating guard | `changes_ratings` — `backend/pawnup/domain/rating_eligibility.py:15`; `RatingService.apply` — `backend/pawnup/services/rating_service.py:28` |
| **Seek** | One Participant's request to be paired for a given Time Control, Rated or Casual. | queue entry, ticket, request | `Seek` — `backend/pawnup/domain/matchmaking.py:8`; `Matchmaking.seek` — `backend/pawnup/services/matchmaking_service.py:67`; `CancelSeek` — `backend/pawnup/adapters/ws/messages.py:64` |
| **Matchmaking** | The server's pairing of two compatible Seeks into a Live Game (rule R3; a Challenge skips it). | queue system, auto-match | `pair` — `backend/pawnup/domain/matchmaking.py:69`; `Matchmaking` — `backend/pawnup/services/matchmaking_service.py:51`; `start_match` — `backend/pawnup/services/matchmaking_service.py:41` |
| **Rating Window** | The largest Rating gap Matchmaking allows between two Seeks. | rating range, tolerance, bracket | `RatingWindow` — `backend/pawnup/domain/matchmaking.py:28`; `FixedRatingWindow` — `backend/pawnup/domain/matchmaking.py:33` |
| **Widening Rating Window** | A Rating Window that starts at 100, grows 10 per second a Seek has waited, and stops at 1000. | expanding range, relaxing search | `WideningRatingWindow` — `backend/pawnup/domain/matchmaking.py:41` |
| **Time Control List** | The fixed list of Time Controls a Seek may ask for. | presets, game modes | `LOBBY_TIME_CONTROLS` — `backend/pawnup/domain/time_control.py:23`; `LOBBY_TIME_CONTROLS` — `src/lib/timeControls.ts:10` |
| **Challenge** | An invitation from one Participant, for one Time Control, Rated or Casual, that anyone holding its link may accept to start a Live Game without Matchmaking. | invite (outside UI copy), invitation, duel, match request | `Challenge` — `backend/pawnup/domain/challenge.py:17`; `can_accept` — `backend/pawnup/domain/challenge.py:26`; `ChallengeService` — `backend/pawnup/services/challenge_service.py:63`; `CreateChallenge` — `backend/pawnup/adapters/ws/messages.py:90`; `get_challenge` — `backend/pawnup/adapters/api/challenges.py:21`; `challengeLink` — `src/lib/challenge.ts:7`; `PlayAFriend` — `src/sections/lobby/playAFriend.tsx:40`; `src/app/challenge/page.tsx` |
| **Lobby** | The page where a Participant chooses Rated or Casual and a Time Control to create a Seek. | queue page, matchmaking (for the page) | `src/app/lobby/page.tsx`; `TimeControlGrid` — `src/sections/lobby/timeControlGrid.tsx:17` |
| **Leaderboard** | The top 50 Users by Rating in one Rating Category. | rankings, top list, hall of fame | `get_leaderboard` — `backend/pawnup/adapters/api/leaderboard.py:29`; `SqlRatingRepository.leaderboard` — `backend/pawnup/adapters/db/repositories.py:242`; `src/app/leaderboard/page.tsx` |
| **Profile** | The public page of one User: their Ratings, record and Recent games. | user page, account page | `get_profile` — `backend/pawnup/adapters/api/users.py:52`; `SqlProfileRepository` — `backend/pawnup/adapters/db/profile.py:15`; `src/app/profile/page.tsx` |
| **Recent games** | The 20 Games a User most recently finished, as listed on their Profile. | history, match history, game log | `ProfileGame` — `backend/pawnup/ports.py:135`; `RECENT_GAMES` — `backend/pawnup/adapters/api/users.py:13` |

## Analyzing

| Term | Definition | Aliases to avoid | Named in code at |
|---|---|---|---|
| **Engine** | The chess program (Stockfish, in the browser) that analyzes Games and plays as the Computer Opponent. | AI, bot, computer (in code) | `UciEngine` — `src/lib/engine/uciEngine.ts:21`; `EngineName` — `src/types/enums.ts:7` |
| **Computer Opponent** | The Engine playing one Color against a person, at a chosen Engine Elo. | bot, AI, CPU | `src/app/computer/page.tsx`; `src/sections/play/` |
| **Engine Elo** | The strength the Engine is limited to when it is the Computer Opponent. | level, difficulty, rating | `engineEloAtom` — `src/sections/play/states.ts:11` |
| **Analysis** | Running the Engine over every Position of a Game, and the page that shows it. | review, scan, check | `src/app/analysis/page.tsx`; `AnalyzeButton` — `src/sections/analysis/panelHeader/analyzeButton.tsx:21` |
| **Evaluation** | The Engine's number for a Position: centipawns or mate-in-N, from White's side. | score, eval bar value | `LineEval.cp` — `src/types/eval.ts:13`; `LineEval.mate` — `src/types/eval.ts:14` |
| **Line** | One sequence of best Moves the Engine found from a Position. | variation, PV (in UI), continuation | `LineEval` — `src/types/eval.ts:11` |
| **Best Move** | The first Move of the top Line. | top move, engine move, suggestion | `PositionEval.bestMove` — `src/types/eval.ts:5` |
| **Position Eval** | All Engine output for one Position. | analysis result, node | `PositionEval` — `src/types/eval.ts:4` |
| **Game Eval** | All Engine output for one Game: a Position Eval per Position, Accuracy and Estimated Elo. | report, game analysis object, review | `GameEval` — `src/types/eval.ts:36` |
| **Depth** | How many plies deep the Engine searched. | level, strength | `LineEval.depth` — `src/types/eval.ts:15`; `engineDepthAtom` — `src/sections/analysis/states.ts:19` |
| **Multi-PV** | How many Lines the Engine reports per Position. | lines count, variations | `engineMultiPvAtom` — `src/sections/analysis/states.ts:20` |
| **Move Classification** | The label of a played Move compared with the Engine's best Line, from Splendid to Blunder. | annotation, grade, rating (never) | `MoveClassification` — `src/types/enums.ts:13`; `getMovesClassification` — `src/lib/engine/helpers/moveClassification.ts:10` |
| **Blunder / Mistake / Inaccuracy** | The Move Classifications for Moves that lose a large, medium or small amount of Win Percentage. | error, bad move | `MoveClassification.Blunder` — `src/types/enums.ts:14` |
| **Splendid** | A hard-to-find strong Move that involves a sacrifice, shown as `!!`. | brilliant, great | `MoveClassification.Splendid` — `src/types/enums.ts:23` |
| **Perfect** | The only good Move in the Position, shown as `!`. | great, only move | `MoveClassification.Perfect` — `src/types/enums.ts:22` |
| **Win Percentage** | An Evaluation converted to a 0–100 chance of winning. | win probability, expected score | `getPositionWinPercentage` — `src/lib/engine/helpers/winPercentage.ts:4` |
| **Accuracy** | A 0–100 measure of how close one Color's Moves stayed to the Engine's over a Game. | precision, CAPS, performance | `computeAccuracy` — `src/lib/engine/helpers/accuracy.ts:10` |
| **Estimated Elo** | The strength a Color played like in one Game, estimated from Accuracy; not a Rating. | performance rating, game rating | `computeEstimatedElo` — `src/lib/engine/helpers/estimateElo.ts:4`; `GameEval.estimatedElo` — `src/types/eval.ts:39` |
| **Evaluation Graph** | The chart of Evaluation over the Moves of a Game. | eval chart, advantage graph | `src/sections/analysis/panelBody/graphTab/` |
| **Opening** | The named opening a Game followed, e.g. "Sicilian Defense: Najdorf". | ECO name, book line | `PositionEval.opening` — `src/types/eval.ts:7`; `src/data/openings.ts` |
| **Analysis Board** | The board on the Analysis page where a person explores Moves freely. | sandbox, explorer, editor | `boardAtom` — `src/sections/analysis/states.ts:11`; `ControlledBoard` — `src/components/board/controlledBoard.tsx:48` |
| **Game Origin** | Where an imported Game came from: PGN, Chess.com or Lichess. | source, provider, platform | `GameOrigin` — `src/types/enums.ts:1` |
| **Saved Games** | The collection of Games a person has saved in their browser. | database, history, library, archive | `useGameDatabase` — `src/hooks/useGameDatabase.ts:20`; `src/app/database/page.tsx` |

## Relationships

- A **Game** has exactly two **Players**, one per **Color**; a **Player** in a Live Game is exactly one **Participant**, a **User** or a **Guest**.
- A **User** is a **Player** in many **Games**; a **Guest** has no **Profile**, no **Rating** and plays only **Casual Games**.
- A finished **Game** has exactly one **Result** and exactly one **Termination**, and they agree (rule R4).
- A **Game** has exactly one **Time Control**, which falls in exactly one **Rating Category**.
- A **User** has at most one **Glicko-2 Rating** per **Rating Category**; it has exactly one **Rating**, one **Rating Deviation** and one **Volatility**.
- A **Rated Game** that is finished produces exactly two **Rating Changes**, one per **Player**; a **Casual Game** produces none (rule R1).
- A **Participant** has at most one **Seek**, at most one open **Challenge** and at most one **Live Game** at a time; **Matchmaking** turns two **Seeks** with the same **Time Control** inside the **Rating Window** into one **Live Game** (rule R3).
- A **Challenge** has exactly one creator and at most one accepting **Participant**; accepting it starts exactly one **Live Game**, with no **Rating Window**. A rated **Challenge** needs two **Users** (rule R1), and it stays open only while its creator is connected, for at most 30 minutes.
- A **Live Game** has exactly one **Clock**, holding time for both **Colors**; a **Clock** reaching zero causes a **Timeout**, or a draw against **Insufficient Material** (rule R5).
- A **Profile** belongs to exactly one **User** and lists at most 20 **Recent games**; a **Leaderboard** lists at most 50 **Users** for exactly one **Rating Category**.
- A **Game Eval** has one **Position Eval** per **Position**; a **Position Eval** has one or more **Lines** and at most one **Best Move**.

## Example dialogue

> **Dev:** "When a **Player** loses the connection, do we end the **Live Game**?"
> **Domain expert:** "No. The opponent sees the **Abandonment Timeout** counting down; if the **Player** comes back within 60 seconds it is a **Reconnection** and the game goes on. Only after that does it end by **Abandonment**."

> **Dev:** "And if that was a **Rated Game**, does **Abandonment** change **Ratings**?"
> **Domain expert:** "Yes. **Rating Eligibility** counts any **Termination** as finished, abandonment included. Both **Players** get a **Rating Change**, each against the other's **Rating** from before the game."

> **Dev:** "A new **User** wins once and the **Leaderboard** shows 1662? — why the question mark?"
> **Domain expert:** "That is a **Provisional Rating**: the **Rating Deviation** is still above 110. We list it and mark it, we don't hide it."

> **Dev:** "Can a **Guest** create a rated **Seek**?"
> **Domain expert:** "No. A **Guest** only plays **Casual Games**; **Matchmaking** rejects a rated **Seek** from a **Guest**, and the **Lobby** disables Rated."

> **Dev:** "My friend and I are 900 points apart. Will **Matchmaking** ever pair us?"
> **Domain expert:** "After about 80 seconds the **Widening Rating Window** reaches 900, so yes. But if you already know who you want to play, send a **Challenge**: it skips **Matchmaking** and its **Rating Window**, and the first person to accept the link plays you."

> **Dev:** "A **Player**'s **Clock** hits zero but the opponent has only a king and a knight. Who won?"
> **Domain expert:** "Nobody: that is **Insufficient Material**, so the **Timeout** is a draw, not a loss."

## Flagged ambiguities

Each entry names the word(s), the conflict, and which one wins.

1. **"Game" means three things.** `Game` in `src/types/game.ts` is the saved record; `gameAtom` in `src/sections/analysis/states.ts` and `src/sections/play/states.ts` holds a chess.js `Chess` instance (the rules object); `LoadedGame` is a row in the import list. **Winner: Game = the domain record.** The chess.js object is called `chess` in new code, and `LoadedGame` means an importable game.
2. **"Board" means both the UI and a game copy.** **Winner: Board = the visual component;** the explored copy is the **Analysis Board** state (`boardAtom`).
3. **"Player" vs "User".** **Winner: User = the account; Player = one side of one Game.** A Player may be a User; a User is never called a player in code.
4. **"Elo" vs "Rating".** **Winner: Rating = a User's Glicko-2 number.** "Elo" survives only in **Engine Elo** and **Estimated Elo**, which are never a User's Rating.
5. **"Opening" means three things:** the named opening, the first phase of a game, and `MoveClassification.Opening` (a book move). **Winner: Opening = the named opening.** The phase is **Opening Phase**; the classification is **Book Move**.
6. **"Eval" means a number and a container.** **Winner: Evaluation = the number.** The containers are always **Position Eval** and **Game Eval**, never bare "eval".
7. **"Analysis" vs "Review" vs "Evaluation".** **Winner: Analysis = the process and the page; Evaluation = the number.** Never "review".
8. **"Line" vs "PV" vs "Variation".** **Winner: Line.** "PV" stays inside engine-parsing code; "variation" is a person's own side branch on the Analysis Board.
9. **"Brilliant/Great" vs "Splendid/Perfect".** **Winner: Splendid and Perfect,** as in code and UI.
10. **"Board orientation" has two types** (a boolean atom and a `Color` prop). **Winner: Color.**
11. **"Clock" vs "Time Control".** **Winner: Time Control = the rules (`5+3`); Clock = the live remaining time.**
12. **"Result" vs "Termination".** **Winner: Result = the score (`1-0`); Termination = the reason (timeout).**
13. **"Engine" vs "Bot" vs "Computer" vs "AI".** **Winner: Engine in code and docs; Computer Opponent only in UI copy.** Never "AI" or "bot".
14. **"Match" vs "Game".** **Winner: Game.** "Match" appears only inside **Matchmaking**, and in the `Match` class that Matchmaking returns (see Code drift); a future multi-game series would get a new term.
15. **"Leaderboard" vs "Standings".** **Winner: both, with different scopes:** Leaderboard = the global ranking by Rating; Standings = one Tournament's table (not built).
16. **"Tactic" as object vs pattern.** **Winner: Puzzle = the training object; Theme = the pattern; Missed Tactic = an Analysis finding** (all not built).
17. **"Message" vs "Chat".** **Winner: Message = private, user to user; Game Chat = inside a Live Game** (both not built). A bare "chat" is not a term.
18. **"Timeout" vs "Flag" vs "Abandonment".** **Winner:** the *flag* is the event (the Clock reaches zero, `Clock.flagged`); **Timeout** is the Termination it causes; **Abandonment** is the Termination for staying away. Never "flag fall" as a Termination.
19. **"Rated" vs "Ranked".** **Winner: Rated.** A game is Rated or Casual; only the Leaderboard ranks.
20. **"Time Control" is written two ways:** `5+3` everywhere, and `300+3` in the PGN `TimeControl` header. **Winner: `5+3` everywhere except PGN output,** converted in one place, `game_to_pgn` in `backend/pawnup/domain/pgn.py`.
21. **"Category"** means a **Rating Category** in code (`RatingCategory`, `category` parameters) and was also listed for the puzzle **Theme**. **Winner: Rating Category.** "Category" is never used for a Theme.
22. **"Snapshot" vs "Position".** `GameSnapshot` is a Live Game's whole state at one moment (Position, Moves, Clocks, Players); a Position is only the board. **Winner: Position = the board at one moment.** `GameSnapshot` keeps its class name (see Code drift) and is never called a Position.
23. **"History" vs "Database" vs "Saved Games" vs "Recent games".** **Winner: Recent games = the 20 latest finished Games on a Profile; Saved Games = the Games a person saved in their browser** (UI copy: "Saved games"). Never "history" for either, and never "database" for the person's collection: a database is the server's Postgres.
24. **"Invite" vs "Challenge".** The UI says "Play a friend", "Create invite link" and "invites you"; code, docs and the WebSocket contract say Challenge (`create_challenge`, `ChallengeService`). **Winner: Challenge in code and docs; "invite" only in UI copy,** as with Computer Opponent (ambiguity 13).
25. **"Play" means three things in the interface:** the nav item "Play" opens the Lobby (`/lobby`); `/play` is an old URL that only forwards to the Computer page (`/computer`); and the `src/sections/play/` folder holds the Computer Opponent code. **Winner: Lobby = where a Participant starts a Seek or Challenge; Computer Opponent = playing the Engine.** "Play" stays only as the nav label and the folder name.

## Code drift

Reported, not renamed: places where code or UI copy still uses another word, and why it stays.

| Canonical term | Called in code | Location | Note |
|---|---|---|---|
| Game | `Match` | `Match` — `backend/pawnup/services/matchmaking_service.py:33` | The two Seats and the Live Game that `start_match` returns, for Matchmaking and for an accepted Challenge alike; renaming a class at the feature freeze is riskier than the benefit (ambiguity 14). |
| Live Game state | `GameSnapshot` | `GameSnapshot` — `backend/pawnup/services/game_service.py:106` | A read-only copy of a Live Game's state; kept at the freeze (ambiguity 22). |
| Live Game | `room` | `Hub._rooms` — `backend/pawnup/adapters/ws/hub.py:70` | The set of sockets watching one Live Game; a socket concept, not a domain one, so kept. |
| User | "player" in UI copy | `src/app/leaderboard/page.tsx:153` | "the player has few games" reads better to people than "the user"; there is no "Player" column header. |
| Result | game score | `update` — `backend/pawnup/domain/glicko2.py:75` | Glicko-2's own maths term for a Result from one side (1, 0.5, 0); kept so the code matches Glickman's paper. |
| Player (in a Live Game) | `Seat` | `Seat` — `backend/pawnup/services/game_service.py:46` | A Participant at one Color, with the name to show; `start_match` seats two of them, for Matchmaking and for an accepted Challenge alike; kept at the freeze. |
| Game | `gameAtom` | `gameAtom` — `src/sections/analysis/states.ts:10` | Holds a chess.js instance; inherited from Chesskit (ambiguity 1). |
| Analysis Board | `boardAtom` | `boardAtom` — `src/sections/analysis/states.ts:11` | Inherited from Chesskit (ambiguity 2). |
| Book Move | `MoveClassification.Opening` | `MoveClassification.Opening` — `src/types/enums.ts:21` | Stored in saved evals; renaming would break them (ambiguity 5). |
| Color | `boardOrientationAtom` (a boolean) | `boardOrientationAtom` — `src/sections/analysis/states.ts:14` | Inherited from Chesskit (ambiguity 10). |
| Computer Opponent | `play` | `src/sections/play/` | The folder kept its Chesskit name when the page moved to `/computer`. |
| Saved Games | route `/database`, `useGameDatabase` | `useGameDatabase` — `src/hooks/useGameDatabase.ts:20`; `src/app/database/page.tsx` | Chesskit's names: the route is kept so links and bookmarks keep working, and renaming the hook would be churn at the freeze. The page and every label say "Saved games". |
| Challenge | "invite link", "invites you" in UI copy | `PlayAFriend` — `src/sections/lobby/playAFriend.tsx:40` | Friendlier for people than "Challenge"; code and docs keep Challenge (ambiguity 24). |
| Time Control | `5m`, `10m+5` | `getGameTimeControl` — `src/lib/chessCom.ts:92` | Chess.com's own format for imported games. |

## Not built (stretch)

Agreed words with no code yet; new code for them must use these names.

- **Variant**: a rule set other than standard chess. Aliases to avoid: mode, game type.
- **Chess960**: the Variant with 960 randomized back-rank starting positions. Aliases to avoid: Fischer Random, FRC.
- **Tournament**: a scheduled competition of many Games, Swiss or Arena. Aliases to avoid: event, competition, cup.
- **Pairing**: one Tournament assignment of two Users to a Game. Aliases to avoid: match-up, fixture.
- **Standings**: one Tournament's ordered table. Aliases to avoid: leaderboard, rankings.
- **Friend**: a User who accepted a mutual friend request. Aliases to avoid: follower, contact.
- **Message**: a private text from one User to another. Aliases to avoid: DM, chat.
- **Game Chat**: text exchanged inside one Live Game. Aliases to avoid: messages.
- **Spectator**: someone watching a Live Game they are not playing. Aliases to avoid: viewer, watcher, observer.
- **Game Phase**: the Opening Phase, Middlegame or Endgame of a Game. Aliases to avoid: stage, section, period.
- **Missed Tactic**: a winning tactic a Player did not play. Aliases to avoid: missed chance.
- **Puzzle**: a Position with one correct solution Line. Aliases to avoid: tactic, exercise, problem.
- **Solution**: the Move sequence that solves a Puzzle. Aliases to avoid: answer, key line.
- **Theme**: the tactical idea a Puzzle trains (fork, pin, back-rank). Aliases to avoid: tag, motif.
- **Weakness**: a Theme or Game Phase where a User's Games show repeated mistakes. Aliases to avoid: weak spot.
- **Personalized Puzzle**: a Puzzle chosen for a User from their Weaknesses. Aliases to avoid: custom puzzle.
- **Puzzle Rating**: a User's Glicko-2 Rating for solving Puzzles. Aliases to avoid: puzzle score, puzzle Elo.
