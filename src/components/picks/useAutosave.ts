import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api } from "../../lib/api";

export type SaveState = "idle" | "waiting" | "saving" | "saved" | "error";
const SAVE_AFTER_MS = 1200;

/**
 * What a client enters on an open link, saved as they go: the whole value goes to POST /api/view/answers a moment
 * after each change, and once more when the page is hidden or left. `body` turns the value into the request and must
 * be a stable function. A lost session (401) or an ended link (410) goes to onFail.
 */
export default function useAutosave<T>(id: string, initial: T, body: (value: T) => object, onFail: (e: unknown) => void) {
  const [value, setValue] = useState<T>(initial);
  const [state, setState] = useState<SaveState>("idle");
  const latest = useRef(value);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  // saves run one after another, so an older value can never land after a newer one
  const chain = useRef<Promise<void>>(Promise.resolve());

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    chain.current = chain.current.then(async () => {
      if (!dirty.current) return;
      dirty.current = false;
      setState("saving");
      try {
        await api(`view/answers?id=${id}`, { json: body(latest.current) });
        setState(dirty.current ? "waiting" : "saved");
      } catch (e) {
        const err = e as ApiError;
        dirty.current = true;
        setState("error");
        if (err.status === 401 || err.status === 410) onFail(e);
      }
    });
  }, [id, body, onFail]);

  const change = useCallback(
    (fn: (cur: T) => T) => {
      latest.current = fn(latest.current);
      setValue(latest.current);
      dirty.current = true;
      setState("waiting");
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, SAVE_AFTER_MS);
    },
    [flush],
  );

  // leaving or hiding the page: send what's waiting straight away; keepalive lets it finish after the page goes
  useEffect(() => {
    const now = () => {
      if (!dirty.current) return;
      clearTimeout(timer.current);
      dirty.current = false;
      fetch(`./api/view/answers?id=${id}`, {
        method: "POST",
        credentials: "same-origin",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body(latest.current)),
      }).then(
        (r) => {
          if (!r.ok) dirty.current = true;
          setState(r.ok ? "saved" : "error");
        },
        () => {
          dirty.current = true;
          setState("error");
        },
      );
    };
    const hidden = () => document.visibilityState === "hidden" && now();
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", now);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", now);
      clearTimeout(timer.current);
    };
  }, [id, body]);

  const retry = useCallback(() => {
    dirty.current = true;
    flush();
  }, [flush]);

  const stateText = state === "saving" || state === "waiting" ? "Saving…" : state === "saved" ? "Saved ✓" : state === "error" ? "Not saved yet" : "Saves as you go";
  return { value, change, state, stateText, retry };
}
