import {
  describeTimeControl,
  lobbyGroups,
  type LobbyTimeControl,
} from "@/lib/timeControls";
import { formatRating } from "@/lib/ratings";

interface Props {
  selected: LobbyTimeControl | null;
  disabled: boolean;
  onChoose: (timeControl: LobbyTimeControl) => void;
  /** the signed-in user's Rating in each Rating Category they have played; Guests pass none */
  ratings?: Partial<Record<string, { rating: number; provisional: boolean }>>;
}

/** The Time Control List, grouped by Rating Category. Tiles are big enough for a thumb. */
export default function TimeControlGrid({
  selected,
  disabled,
  onChoose,
  ratings = {},
}: Props) {
  return (
    <div className="grid gap-10">
      {lobbyGroups().map(({ category, label, timeControls }) => (
        <section key={category} aria-labelledby={`tc-${category}`}>
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 id={`tc-${category}`} className="text-lg font-bold">
              {label}
            </h2>
            {ratings[category] && (
              <p className="tabular text-sm text-base-content/70">
                Your rating{" "}
                <strong className="text-base-content">
                  {formatRating(
                    ratings[category].rating,
                    ratings[category].provisional
                  )}
                </strong>
              </p>
            )}
          </div>
          <div className="pu-stagger grid grid-cols-2 gap-3 sm:grid-cols-3">
            {timeControls.map((tc) => {
              const on = selected === tc;
              return (
                <button
                  key={tc}
                  type="button"
                  disabled={disabled}
                  onClick={() => onChoose(tc)}
                  aria-pressed={on}
                  aria-label={`${tc}, ${describeTimeControl(tc)}`}
                  className={`pu-lift flex min-h-[76px] flex-col items-start justify-center gap-0.5 rounded-box border px-4 py-3 text-left transition-colors active:scale-[0.98] disabled:cursor-not-allowed ${
                    on
                      ? "border-accent bg-base-100 text-accent"
                      : "border-base-300 bg-base-100 hover:border-primary disabled:opacity-50"
                  }`}
                >
                  <span className="tabular font-display text-xl leading-tight font-extrabold">
                    {tc}
                  </span>
                  <span
                    className={`text-sm ${on ? "" : "text-base-content/70"}`}
                  >
                    {describeTimeControl(tc)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
