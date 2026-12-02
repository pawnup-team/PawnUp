import { Icon } from "@iconify/react";
import React from "react";

interface Props {
  pgn: string;
  setPgn: (pgn: string) => void;
}

export default function GamePgnInput({ pgn, setPgn }: Props) {
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();

    reader.onload = (e) => {
      const fileContent = e.target?.result as string;
      setPgn(fileContent);
    };

    reader.readAsText(file);
  };

  return (
    <div className="flex w-full flex-col gap-3">
      <label className="fieldset">
        <span className="fieldset-legend">Enter PGN here...</span>
        <textarea
          className="textarea w-full"
          rows={8}
          value={pgn}
          onChange={(e) => setPgn(e.target.value)}
        />
      </label>
      <label className="btn btn-primary">
        <Icon icon="material-symbols:upload" />
        Upload PGN File
        <input type="file" hidden accept=".pgn" onChange={handleFileChange} />
      </label>
    </div>
  );
}
