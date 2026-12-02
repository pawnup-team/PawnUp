import { useDebounce } from "@/hooks/useDebounce";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { LoadedGame } from "@/types/game";
import { Icon } from "@iconify/react";
import { useQuery } from "@tanstack/react-query";
import { useId, useMemo, useState } from "react";
import { GameItem } from "./gameItem";

interface Props {
  onSelect: (pgn: string, boardOrientation?: boolean) => void;
  /** localStorage key for the remembered usernames */
  storageKey: string;
  queryKey: string;
  label: string;
  debounceMs: number;
  fetchGames: (username: string, signal: AbortSignal) => Promise<LoadedGame[]>;
}

/** A username box with remembered names, and that user's recent games from one site. */
export default function UserGames({
  onSelect,
  storageKey,
  queryKey,
  label,
  debounceMs,
  fetchGames,
}: Props) {
  const inputId = useId();
  const [rawStoredValue, setStoredValues] = useLocalStorage<string>(
    storageKey,
    ""
  );
  const [username, setUsername] = useState("");
  const [hasEdited, setHasEdited] = useState(false);

  const storedValues = useMemo(() => {
    if (typeof rawStoredValue === "string") {
      return rawStoredValue
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    }
    return [];
  }, [rawStoredValue]);

  // the last username used is filled in until the person types
  if (
    !hasEdited &&
    storedValues.length &&
    username.trim().toLowerCase() != storedValues[0].trim().toLowerCase()
  ) {
    setUsername(storedValues[0].trim());
  }

  const updateHistory = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();
    const updated = [
      trimmed,
      ...storedValues.filter((u) => u.toLowerCase() !== lower),
    ].slice(0, 8);
    setStoredValues(updated.join(","));
  };

  const deleteUsername = (name: string) =>
    setStoredValues(storedValues.filter((u) => u !== name).join(","));

  const debouncedUsername = useDebounce(username, debounceMs);

  const {
    data: games,
    isFetching,
    isError,
  } = useQuery({
    queryKey: [queryKey, debouncedUsername],
    enabled: !!debouncedUsername,
    queryFn: ({ signal }) => fetchGames(debouncedUsername ?? "", signal),
    retry: 1,
  });

  return (
    <div className="flex w-full flex-col gap-3">
      <label className="fieldset" htmlFor={inputId}>
        <span className="fieldset-legend">{label}</span>
        <input
          id={inputId}
          className="input w-full max-w-sm"
          value={username}
          onChange={(e) => {
            setUsername(e.target.value.trim());
            setHasEdited(true);
          }}
        />
      </label>

      {storedValues.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Recent usernames">
          {storedValues.map((name) => (
            <li key={name} className="badge badge-soft gap-1 py-3">
              <button
                type="button"
                onClick={() => {
                  setUsername(name);
                  setHasEdited(true);
                }}
              >
                {name}
              </button>
              <button
                type="button"
                aria-label={`Forget ${name}`}
                onClick={() => deleteUsername(name)}
              >
                <Icon icon="mdi:close" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {debouncedUsername && (
        <div className="flex min-h-24 flex-col items-center justify-center gap-3">
          {isFetching ? (
            <span className="loading loading-spinner loading-lg text-primary" />
          ) : isError ? (
            <span className="text-error">
              User not found. Please check your username.
            </span>
          ) : !games?.length ? (
            <span className="text-error">
              No games found. Please check your username.
            </span>
          ) : (
            <ul className="w-full">
              {games.map((game) => {
                const perspectiveUserColor =
                  game.white.name.toLowerCase() ===
                  debouncedUsername.toLowerCase()
                    ? "white"
                    : "black";

                return (
                  <GameItem
                    key={game.id}
                    game={game}
                    perspectiveUserColor={perspectiveUserColor}
                    onClick={() => {
                      const boardOrientation =
                        debouncedUsername.toLowerCase() !==
                        game.black?.name?.toLowerCase();
                      onSelect(game.pgn, boardOrientation);
                      updateHistory(debouncedUsername);
                    }}
                  />
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
