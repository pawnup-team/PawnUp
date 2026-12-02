import {
  CHALLENGE_ERROR_CODES,
  challengeErrorMessage,
  challengeLink,
  rememberCreated,
} from "@/lib/challenge";
import type { LiveConnection } from "@/lib/live/connection";
import { shareOrCopy } from "@/lib/share";
import {
  describeTimeControl,
  LOBBY_TIME_CONTROLS,
  type LobbyTimeControl,
} from "@/lib/timeControls";
import Field from "@/components/Field";
import Panel from "@/components/Panel";
import { useEffect, useRef, useState } from "react";

type Card =
  | { state: "idle"; note?: string }
  | { state: "creating" }
  | { state: "ready"; challengeId: string; link: string; copied?: boolean };

interface Props {
  connection: LiveConnection;
  connected: boolean;
  isGuest: boolean;
  /** a Seek is waiting: the card stays usable (creating a Challenge cancels the Seek) */
  disabled?: boolean;
}

const CLOSED_NOTES: Record<string, string> = {
  expired: "Your invite link expired after 30 minutes. Create a new one.",
  game_started: "Your invite link closed because you started another game.",
};

/**
 * "Play a friend": create a Challenge and share its link. The Challenge stays open while this
 * page keeps its connection; game_start (handled by the Lobby) takes both players to /game.
 */
export default function PlayAFriend({
  connection,
  connected,
  isGuest,
  disabled,
}: Props) {
  const [timeControl, setTimeControl] = useState<LobbyTimeControl>("5+3");
  const [rated, setRated] = useState(false);
  const [card, setCard] = useState<Card>({ state: "idle" });
  const [error, setError] = useState<string | null>(null);
  const creating = useRef(false); // an error now answers our create_challenge

  useEffect(
    () =>
      connection.subscribe((message) => {
        if (message.type === "challenge_created") {
          creating.current = false;
          rememberCreated(message.challengeId);
          setCard({
            state: "ready",
            challengeId: message.challengeId,
            link: challengeLink(window.location.origin, message.challengeId),
          });
        } else if (message.type === "challenge_cancelled") {
          setCard((current) =>
            current.state === "ready" &&
            current.challengeId === message.challengeId
              ? { state: "idle", note: CLOSED_NOTES[message.reason] }
              : current
          );
        } else if (
          message.type === "error" &&
          creating.current &&
          CHALLENGE_ERROR_CODES.includes(message.code)
        ) {
          creating.current = false;
          setError(challengeErrorMessage(message.code, message.message));
          setCard({ state: "idle" });
        }
      }),
    [connection]
  );

  // the server closes an open Challenge when its creator's last connection drops
  useEffect(() => {
    if (!connected)
      setCard((current) =>
        current.state === "ready"
          ? {
              state: "idle",
              note: "The connection dropped, so your invite link closed. Create a new one.",
            }
          : current
      );
  }, [connected]);

  const create = () => {
    setError(null);
    if (
      !connection.send({
        type: "create_challenge",
        timeControl,
        rated: rated && !isGuest,
      })
    ) {
      setError("Not connected yet. Try again in a moment.");
      return;
    }
    creating.current = true;
    setCard({ state: "creating" });
  };

  const cancel = () => {
    connection.send({ type: "cancel_challenge" });
    setCard({ state: "idle" });
  };

  const share = async (link: string, sheet: boolean) => {
    const outcome = sheet
      ? await shareOrCopy(link, "Play chess with me on PawnUp")
      : await shareOrCopy(link, "", {
          clipboard: navigator.clipboard,
        });
    if (outcome === "copied")
      setCard((current) =>
        current.state === "ready" ? { ...current, copied: true } : current
      );
    if (outcome === "failed" && !sheet)
      setError("Could not copy. Select the link and copy it yourself.");
  };

  return (
    <Panel aria-labelledby="play-a-friend" role="region">
      <h2 id="play-a-friend" className="text-lg font-bold">
        Play a friend
      </h2>

      {card.state === "ready" ? (
        <div className="mt-3 flex flex-col gap-3">
          <p className="text-base-content/70">
            Send this link to your friend. The game starts when they open it and
            accept.
          </p>
          <Field
            label="Invite link"
            value={card.link}
            readOnly
            onFocus={(e) => e.target.select()}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => share(card.link, false)}
            >
              {card.copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => share(card.link, true)}
            >
              Share
            </button>
            <button
              type="button"
              className="btn btn-ghost ml-auto"
              onClick={cancel}
            >
              Cancel
            </button>
          </div>
          <p role="status" className="font-semibold">
            Waiting for your friend… keep this page open.
          </p>
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-3">
          {card.state === "idle" && card.note && (
            <div className="alert alert-soft alert-info">{card.note}</div>
          )}
          {error && (
            <div role="alert" className="alert alert-soft alert-error">
              <span className="flex-1">{error}</span>
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                aria-label="Dismiss"
                onClick={() => setError(null)}
              >
                ✕
              </button>
            </div>
          )}
          <label className="fieldset">
            <span className="fieldset-legend">Time Control</span>
            <select
              className="select w-full"
              value={timeControl}
              onChange={(e) =>
                setTimeControl(e.target.value as LobbyTimeControl)
              }
            >
              {LOBBY_TIME_CONTROLS.map((tc) => (
                <option key={tc} value={tc}>
                  {tc} · {describeTimeControl(tc)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              className="toggle toggle-primary"
              checked={rated && !isGuest}
              onChange={(e) => setRated(e.target.checked)}
              disabled={isGuest}
              aria-describedby="play-a-friend-note"
            />
            Rated
          </label>
          <button
            type="button"
            className="btn btn-primary"
            onClick={create}
            disabled={!connected || disabled || card.state === "creating"}
          >
            Create invite link
          </button>
          <p id="play-a-friend-note" className="text-sm text-base-content/70">
            {isGuest
              ? "Rated games need an account. As a Guest you invite friends to casual games."
              : "Anyone with the link can accept, whatever their Rating."}
          </p>
        </div>
      )}
    </Panel>
  );
}
