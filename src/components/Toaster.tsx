// The toasts from src/lib/toast.ts, bottom centre (above the phone dock), each with Undo when it has one.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { dismiss, subscribe, type Toast } from "../lib/toast";

export default function Toaster() {
  const [list, setList] = useState<Toast[]>([]);
  useEffect(() => subscribe(setList), []);
  if (!list.length) return null;
  return createPortal(
    <div className="tst" role="status" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className="tst-item">
          <span className="tst-msg">{t.message}</span>
          {t.undo && (
            <button type="button" className="tst-undo" onClick={() => { t.undo?.(); dismiss(t.id); }}>Undo</button>
          )}
          <button type="button" className="tst-x" aria-label="Dismiss" onClick={() => dismiss(t.id)}>×</button>
        </div>
      ))}
    </div>,
    document.fullscreenElement ?? document.body,
  );
}
