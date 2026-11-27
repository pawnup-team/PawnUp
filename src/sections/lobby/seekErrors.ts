/** What to tell the player when the server refuses a Seek (error codes from the WebSocket). */
export const seekErrorMessage = (code: string, fallback: string): string =>
  ({
    guests_cannot_play_rated:
      "Rated games need an account. Log in or register to play one.",
    already_in_game: "You are already in a game.",
    bad_time_control: "That Time Control isn't offered.",
    bad_message: "Something went wrong. Please try again.",
    server_error: "The server hit a problem. Please try again.",
  })[code] ?? fallback;

/** Error codes that belong to a Seek (the others, e.g. auth ones, are not shown in the Lobby). */
export const SEEK_ERROR_CODES = [
  "guests_cannot_play_rated",
  "already_in_game",
  "bad_time_control",
  "bad_message",
  "server_error",
];
