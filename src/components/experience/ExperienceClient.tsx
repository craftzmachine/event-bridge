import PickClient, { type PickClientKind } from "../picks/PickClient";
import ExperienceBook, { showCard } from "./ExperienceBook";
import { assetUrl } from "../../lib/asset";
import { loadExperiences, type ExperienceCollection, type Picks } from "../../lib/experience";

const EXPERIENCE: PickClientKind<ExperienceCollection> = {
  load: loadExperiences,
  renderBook: (c, p) => <ExperienceBook c={c} mode="client" {...p} />,
  showCard,
  thumb: (item) => <img src={assetUrl(item.photos[0])} alt="" draggable={false} onContextMenu={(e) => e.preventDefault()} />,
  noun: "experience",
  addLabel: "Add to my selection",
  loadingLabel: "Opening the Experience Collection…",
};

/** The client's side of an Experience Collection link: see PickClient. */
export default function ExperienceClient(props: { id: string; client: string; initial: Picks; onFail: (e: unknown) => void }) {
  return <PickClient k={EXPERIENCE} {...props} />;
}
