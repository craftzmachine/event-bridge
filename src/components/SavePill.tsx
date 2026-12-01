// The top bar's reminder that the work lives in this browser: "Saved on this device", turning into "Back up" when no
// backup has been made for a week. Opens to the last backup's age and Back up all proposals.
import { useEffect, useState } from "react";
import type { Proposal } from "../types";
import { backupAge, backupDue } from "../lib/backup";
import { BACKUP_EVENT, backUpAllProposals, readBackupState } from "../state/proposals";

export default function SavePill({ proposals }: { proposals: Proposal[] }) {
  const [state, setState] = useState(readBackupState);
  useEffect(() => {
    const on = () => setState(readBackupState());
    window.addEventListener(BACKUP_EVENT, on);
    window.addEventListener("storage", on);
    return () => {
      window.removeEventListener(BACKUP_EVENT, on);
      window.removeEventListener("storage", on);
    };
  }, []);
  const now = Date.now();
  // the pill asks even while the Studio's note is snoozed: it's quieter than the note
  const due = backupDue({ at: state.at }, proposals.length, now);
  return (
    <details className={`shell-save${due ? " is-due" : ""}`}>
      <summary title={due ? "Back up your proposals" : "Saved on this device"}>
        <span className="shell-save-dot" aria-hidden="true" />
        <span className="shell-label">{due ? "Back up" : "Saved on this device"}</span>
        <span className="sr-only">{due ? ": no backup this week" : ""}</span>
      </summary>
      <div className="shell-save-pop">
        <p className="m-0 text-sm text-ink">Your work is saved in this browser, on this device.</p>
        <p className="m-0 text-xs text-ink-2">{backupAge(state, now)}. A backup file keeps your {proposals.length} proposal{proposals.length === 1 ? "" : "s"} safe and moves them to another device (Import in Proposal Studio).</p>
        <button type="button" className="btn-primary btn-sm justify-self-start" disabled={!proposals.length} onClick={(e) => { setState(backUpAllProposals(proposals)); (e.currentTarget.closest("details") as HTMLDetailsElement | null)?.removeAttribute("open"); }}>
          ⤓ Back up all proposals
        </button>
      </div>
    </details>
  );
}
