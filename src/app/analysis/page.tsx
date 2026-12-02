"use client";

import Board from "@/sections/analysis/board";
import PanelHeader from "@/sections/analysis/panelHeader";
import PanelToolBar from "@/sections/analysis/panelToolbar";
import AnalysisTab from "@/sections/analysis/panelBody/analysisTab";
import ClassificationTab from "@/sections/analysis/panelBody/classificationTab";
import { boardAtom, gameAtom, gameEvalAtom } from "@/sections/analysis/states";
import Tabs from "@/components/Tabs";
import { MEDIA, useMediaQuery } from "@/hooks/useMediaQuery";
import { useAtomValue } from "jotai";
import { useEffect, useState } from "react";
import EngineSettingsButton from "@/sections/engineSettings/engineSettingsButton";
import GraphTab from "@/sections/analysis/panelBody/graphTab";

export default function GameAnalysis() {
  const [tab, setTab] = useState(0);
  const isLgOrGreater = useMediaQuery(MEDIA.lg);

  const gameEval = useAtomValue(gameEvalAtom);
  const game = useAtomValue(gameAtom);
  const board = useAtomValue(boardAtom);

  const showMovesTab = game.history().length > 0 || board.history().length > 0;

  useEffect(() => {
    if (tab === 1 && !showMovesTab) setTab(0);
    if (tab === 2 && !gameEval) setTab(0);
  }, [showMovesTab, gameEval, tab]);

  const divider = <div className="divider mx-[5%] my-1" />;

  return (
    <div className="pu-enter flex flex-wrap items-start justify-evenly gap-8">
      <Board />

      <div
        className={`pu-card flex w-full max-w-[1200px] flex-col flex-nowrap items-center gap-4 px-1.5 pt-2.5 pb-5 sm:p-4 lg:h-[calc(95vh-60px)] lg:w-auto lg:grow ${
          tab === 1 ? "h-[40rem]" : "h-auto"
        }`}
      >
        {isLgOrGreater ? (
          <div className="w-full">
            <PanelHeader key="analysis-panel-header" />
            {divider}
          </div>
        ) : (
          <PanelToolBar key="review-panel-toolbar" />
        )}

        {!isLgOrGreater && !gameEval && divider}
        {!isLgOrGreater && !gameEval && (
          <PanelHeader key="analysis-panel-header" />
        )}

        {!isLgOrGreater && (
          <Tabs
            value={tab}
            onChange={setTab}
            label="Analysis panels"
            fill
            className="w-[95%]"
            items={[
              { value: 0, label: "Analysis" },
              ...(showMovesTab ? [{ value: 1, label: "Moves" }] : []),
              ...(gameEval ? [{ value: 2, label: "Graph" }] : []),
            ]}
          />
        )}

        <GraphTab
          role="tabpanel"
          hidden={tab !== 2 && !isLgOrGreater}
          id="tabContent2"
        />

        <AnalysisTab
          role="tabpanel"
          hidden={tab !== 0 && !isLgOrGreater}
          id="tabContent0"
        />

        <ClassificationTab
          role="tabpanel"
          hidden={tab !== 1 && !isLgOrGreater}
          id="tabContent1"
        />

        {isLgOrGreater && (
          <div className="w-full">
            {divider}
            <PanelToolBar key="review-panel-toolbar" />
          </div>
        )}

        {!isLgOrGreater && gameEval && (
          <div className="w-full">
            {divider}
            <PanelHeader key="analysis-panel-header" />
          </div>
        )}
      </div>

      <EngineSettingsButton />
    </div>
  );
}
