import PickStaffPage, { type PickKind } from "../components/picks/PickStaffPage";
import GamesBook from "../components/games/GamesBook";
import { loadGames, type GameCollection } from "../lib/games";

const GAMES: PickKind<GameCollection> = {
  kind: "games",
  title: "Bridal Shower Games",
  heading: "Bridal Shower Games",
  help: "games",
  noun: "game",
  badge: "GAME",
  previewTab: "Preview the games",
  loadingLabel: "Loading the games…",
  load: loadGames,
  subtitle: (c) => (c ? `${c.items.length} games and activities in ${c.chapters.length} chapters, for clients to pick for their shower` : "Games and activities for clients to pick for their shower"),
  lede: (
    <>
      Send the client a private link to the games. Anyone with the link opens it straight away, with no password, so send it only to the client.
      They tick the games they'd love (about six, one or two from each chapter) and add a note to any of them; their choices save as they go and
      show up here.
    </>
  ),
  empty: "Not sent to anyone yet. Create a private link to send the first client the games.",
  renderBook: (c, mode, picks, client) => <GamesBook c={c} mode={mode} picks={picks} client={client} />,
};

/** Bridal Shower Games (#/games): see PickStaffPage. */
export default function Games({ onReauth }: { onReauth: () => void }) {
  return <PickStaffPage k={GAMES} onReauth={onReauth} />;
}
