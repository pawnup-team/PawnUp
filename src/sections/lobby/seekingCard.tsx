import { formatClock } from "@/lib/live/clock";
interface Props {
  timeControl: string;
  rated: boolean;
  /** seconds this Seek has waited in the queue */
  elapsedSeconds: number;
  /** the connection dropped while seeking; the Seek is sent again when it is back */
  reconnecting: boolean;
  onCancel: () => void;
}

/** The "seeking" state: this Seek is waiting in the server's queue for an opponent. */
export default function SeekingCard({
  timeControl,
  rated,
  elapsedSeconds,
  reconnecting,
  onCancel,
}: Props) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pu-card flex flex-col gap-4 p-5 ring-2 ring-primary/40 sm:flex-row sm:items-center"
    >
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <span
          className="loading loading-spinner loading-md shrink-0 text-primary"
          aria-hidden
        />
        <div className="min-w-0">
          <p className="font-semibold">
            Seeking a {timeControl} {rated ? "rated" : "casual"} game
          </p>
          <p className="text-sm text-base-content/70">
            {reconnecting
              ? "Connection lost. Reconnecting, then seeking again."
              : "Waiting for an opponent with the same Time Control."}{" "}
            <span className="tabular">
              {formatClock(elapsedSeconds * 1000).replace(/\.\d$/, "")}
            </span>
          </p>
        </div>
      </div>
      <button type="button" className="btn btn-outline" onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}
