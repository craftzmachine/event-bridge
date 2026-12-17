import PickClient, { type PickClientKind } from "../picks/PickClient";
import GamesBook, { showGame } from "./GamesBook";
import { loadGames, type GameCollection } from "../../lib/games";
import type { Picks } from "../../lib/experience";

const GAMES: PickClientKind<GameCollection> = {
  load: loadGames,
  renderBook: (c, p) => <GamesBook c={c} mode="client" {...p} />,
  showCard: showGame,
  thumb: (game) => (
    <span className="gm-thumb" aria-hidden>
      {game.emoji}
    </span>
  ),
  noun: "game",
  addLabel: "Add to our shower",
  loadingLabel: "Opening the shower games…",
  className: "gm-client",
};

/** The client's side of a shower games link: see PickClient. */
export default function GamesClient(props: { id: string; client: string; initial: Picks; onFail: (e: unknown) => void }) {
  return <PickClient k={GAMES} {...props} />;
}
