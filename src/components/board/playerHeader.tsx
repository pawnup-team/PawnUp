import { sideColors } from "@/theme/tokens";
import { Color } from "@/types/enums";
import { Player } from "@/types/game";
import CapturedPieces from "./capturedPieces";
import { PrimitiveAtom, useAtomValue } from "jotai";
import { Chess } from "chess.js";
import { useMemo } from "react";
import { getPaddedNumber } from "@/lib/helpers";

export interface Props {
  player: Player;
  color: Color;
  gameAtom: PrimitiveAtom<Chess>;
}

export default function PlayerHeader({ color, player, gameAtom }: Props) {
  const game = useAtomValue(gameAtom);

  const gameFen = game.fen();

  const clock = useMemo(() => {
    const turn = game.turn();

    if (turn === color) {
      const history = game.history({ verbose: true });
      const previousFen = history.at(-1)?.before;

      const comment = game
        .getComments()
        .find(({ fen }) => fen === previousFen)?.comment;

      return getClock(comment);
    }

    const comment = game.getComment();
    return getClock(comment);
  }, [game, color]);

  const white = color === Color.White;
  const side = {
    backgroundColor: white ? sideColors.white : sideColors.black,
    color: white ? sideColors.black : sideColors.white,
  };

  return (
    <div className="flex w-full items-center justify-between">
      <div className="flex items-center">
        <div
          className="flex size-10 items-center justify-center overflow-hidden rounded-full border border-black"
          style={side}
        >
          {player.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={player.avatarUrl}
              alt={player.name}
              className="size-full object-cover"
            />
          ) : (
            player.name[0].toUpperCase()
          )}
        </div>

        <div className="ml-2 h-min">
          <div className="flex text-[0.9rem]">
            <span>{player.name}</span>
            {player.rating && (
              <span className="ml-1 font-extralight">({player.rating})</span>
            )}
          </div>

          <CapturedPieces fen={gameFen} color={color} />
        </div>
      </div>

      {clock && (
        <div
          className="tabular w-20 rounded-[5px] border border-base-300 p-[0.8rem] py-1.5 text-right"
          style={side}
        >
          {clock.hours ? `${clock.hours}:` : ""}
          {getPaddedNumber(clock.minutes)}:{getPaddedNumber(clock.seconds)}
          {clock.hours || clock.minutes || clock.seconds > 20
            ? ""
            : `.${clock.tenths}`}
        </div>
      )}
    </div>
  );
}

const getClock = (comment: string | undefined) => {
  if (!comment) return undefined;

  const match = comment.match(/\[%clk (\d+):(\d+):(\d+)(?:\.(\d*))?\]/);
  if (!match) return undefined;

  return {
    hours: parseInt(match[1]),
    minutes: parseInt(match[2]),
    seconds: parseInt(match[3]),
    tenths: match[4] ? parseInt(match[4]) : 0,
  };
};
