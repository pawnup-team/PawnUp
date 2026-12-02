import type { HTMLAttributes } from "react";
import MovesPanel from "./movesPanel";
import MovesClassificationsRecap from "./movesClassificationsRecap";

export default function ClassificationTab(
  props: HTMLAttributes<HTMLDivElement>
) {
  return (
    <div
      {...props}
      className={`w-full grow items-start justify-center ${
        props.hidden ? "hidden" : "flex overflow-hidden"
      }`}
    >
      <MovesPanel />

      <MovesClassificationsRecap />
    </div>
  );
}
