/**
 * The Time Control List a Seek may ask for, and the Rating Category each one belongs to.
 * One module for both: the Lobby and (later) the live game read from here.
 *
 * Mirrors the backend, and src/lib/timeControls.test.ts reads the backend source to prove it:
 *  - LOBBY_TIME_CONTROLS in backend/pawnup/domain/time_control.py
 *  - the Rating Category rules in backend/pawnup/domain/rating_category.py
 */

export const LOBBY_TIME_CONTROLS = [
  "1+0",
  "3+0",
  "3+2",
  "5+0",
  "5+3",
  "10+0",
  "10+5",
  "15+10",
  "30+0",
] as const;

export type LobbyTimeControl = (typeof LOBBY_TIME_CONTROLS)[number];

export enum RatingCategory {
  Bullet = "bullet",
  Blitz = "blitz",
  Rapid = "rapid",
  Classical = "classical",
}

// estimated game length = base + MOVES_PER_GAME * increment (seconds)
export const MOVES_PER_GAME = 40;
export const BULLET_BELOW = 180;
export const BLITZ_BELOW = 480;
export const RAPID_BELOW = 1500;

export interface ParsedTimeControl {
  baseSeconds: number;
  incrementSeconds: number;
}

/** "5+3" (minutes+seconds, the canonical form) -> seconds. */
export const parseTimeControl = (text: string): ParsedTimeControl => {
  const match = /^(\d+)\+(\d+)$/.exec(text);
  if (!match) throw new Error(`time control must look like '5+3', got ${text}`);
  return {
    baseSeconds: Number(match[1]) * 60,
    incrementSeconds: Number(match[2]),
  };
};

export const ratingCategory = (text: string): RatingCategory => {
  const { baseSeconds, incrementSeconds } = parseTimeControl(text);
  const estimated = baseSeconds + MOVES_PER_GAME * incrementSeconds;
  if (estimated < BULLET_BELOW) return RatingCategory.Bullet;
  if (estimated < BLITZ_BELOW) return RatingCategory.Blitz;
  if (estimated < RAPID_BELOW) return RatingCategory.Rapid;
  return RatingCategory.Classical;
};

export const CATEGORY_LABELS: Record<RatingCategory, string> = {
  [RatingCategory.Bullet]: "Bullet",
  [RatingCategory.Blitz]: "Blitz",
  [RatingCategory.Rapid]: "Rapid",
  [RatingCategory.Classical]: "Classical",
};

export interface TimeControlGroup {
  category: RatingCategory;
  label: string;
  timeControls: LobbyTimeControl[];
}

/** The list grouped by Rating Category, fastest first, empty groups left out. */
export const lobbyGroups = (): TimeControlGroup[] =>
  Object.values(RatingCategory)
    .map((category) => ({
      category,
      label: CATEGORY_LABELS[category],
      timeControls: LOBBY_TIME_CONTROLS.filter(
        (tc) => ratingCategory(tc) === category
      ),
    }))
    .filter((group) => group.timeControls.length > 0);

/** "5+3" -> "5 min + 3 s", for the second line of a tile. */
export const describeTimeControl = (text: string): string => {
  const { baseSeconds, incrementSeconds } = parseTimeControl(text);
  const minutes = baseSeconds / 60;
  return incrementSeconds > 0
    ? `${minutes} min + ${incrementSeconds} s`
    : `${minutes} min`;
};
