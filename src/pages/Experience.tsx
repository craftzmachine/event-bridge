import PickStaffPage, { type PickKind } from "../components/picks/PickStaffPage";
import ExperienceBook from "../components/experience/ExperienceBook";
import { loadExperiences, type ExperienceCollection } from "../lib/experience";

const EXPERIENCE: PickKind<ExperienceCollection> = {
  kind: "experience",
  title: "Experience Collection",
  heading: "The Experience Collection",
  help: "experience",
  noun: "experience",
  badge: "EXP",
  previewTab: "Preview the collection",
  loadingLabel: "Loading the collection…",
  load: loadExperiences,
  subtitle: (c) =>
    c ? `${c.items.length} live counters, ateliers and keepsake stations in ${c.chapters.length} chapters, for clients to choose from` : "Live counters, ateliers and keepsake stations for clients to choose from",
  lede: (
    <>
      Send the client a private link to the whole collection. Anyone with the link opens it straight away, with no password, so send it only to the
      client. They tick the experiences they'd like and comment on any of them; their choices save as they go and show up here.
    </>
  ),
  empty: "Not sent to anyone yet. Create a private link to send the first client the collection.",
  renderBook: (c, mode, picks, client) => <ExperienceBook c={c} mode={mode} picks={picks} client={client} />,
};

/** The Experience Collection (#/experience): see PickStaffPage. */
export default function Experience({ onReauth }: { onReauth: () => void }) {
  return <PickStaffPage k={EXPERIENCE} onReauth={onReauth} />;
}
