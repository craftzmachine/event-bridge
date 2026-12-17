import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { ApiError, api, upload } from "../../lib/api";
import PageHeader from "../PageHeader";
import ShareResult, { useCopy } from "../ShareResult";
import Loading from "../Loading";
import { EXPIRY_DAYS as EXPIRY, shareLink, shortDate as when, type Share } from "../../lib/shares";
import { chosen, commentsOnly, itemNo, picksText, type PickBook, type PickItem, type Picks } from "../../lib/experience";

type Access = "checking" | "ok" | "signin" | "setup" | "offline";
type Tab = "send" | "preview";

/** A brochure a client picks from: the Experience Collection or the shower games. */
export type PickCollection = PickBook<PickItem & { chapter: string }> & { chapters: { id: string; name: string }[] };

/** What differs between the Experience Collection page and the shower games page. */
export interface PickKind<C extends PickCollection> {
  /** the share kind, and the form field that asks the server for one */
  kind: "experience" | "games";
  /** shown in the breadcrumb and sent as the share's title */
  title: string;
  heading: string;
  help: string;
  /** "experience" or "game", for counts ("3 games chosen") */
  noun: string;
  /** the badge in the list: EXP or GAME */
  badge: string;
  previewTab: string;
  loadingLabel: string;
  load: () => Promise<C>;
  subtitle: (c: C | null) => string;
  lede: ReactNode;
  /** an empty list's line */
  empty: string;
  renderBook: (c: C, mode: "preview" | "results", picks?: Picks, client?: string) => ReactNode;
}

const plural = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

/**
 * A staff page for a brochure clients pick from (#/experience, #/games): preview it, send a client a private link
 * (no password: the link alone opens it; a share of kind k.kind, like Visualize Proposal), and see what each client
 * ticked and said.
 */
export default function PickStaffPage<C extends PickCollection>({ k, onReauth }: { k: PickKind<C>; onReauth: () => void }) {
  const [c, setC] = useState<C | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [tab, setTab] = useState<Tab>("send");
  const [access, setAccess] = useState<Access>("checking");
  const [accessMsg, setAccessMsg] = useState("");
  const [list, setList] = useState<Share[] | null>(null);
  const [listErr, setListErr] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    k.load().then(setC, (e: Error) => setLoadErr(e.message));
  }, [k]);

  const handleErr = useCallback((e: unknown) => {
    const err = e as ApiError;
    if (err.status === 401) setAccess("signin");
    else if (err.status === 503) setAccess("setup");
    else if (err.status === 0) setAccess("offline");
    setAccessMsg(err.message);
    return err;
  }, []);

  const refresh = useCallback(async () => {
    try {
      setList((await api<{ shares: Share[] }>("shares")).shares.filter((s) => s.kind === k.kind));
      setListErr("");
    } catch (e) {
      setListErr(handleErr(e).message);
    }
  }, [handleErr, k.kind]);

  useEffect(() => {
    api<{ email: string }>("staff/me")
      .then(() => {
        setAccess("ok");
        refresh();
      })
      .catch(handleErr);
  }, [refresh, handleErr]);

  const shown = list?.find((s) => s.id === open) ?? null;

  return (
    <div className="viz-page xc-staff">
      <PageHeader help={k.help} crumbs={[{ label: "Dashboard", href: "#/dashboard" }, { label: k.title }]} title={k.heading} subtitle={k.subtitle(c)} />
      <div className="tabs xc-tabs" role="tablist" aria-label={k.title}>
        <button role="tab" aria-selected={tab === "send"} className={tab === "send" ? "is-on" : ""} onClick={() => setTab("send")}>Send & responses</button>
        <button role="tab" aria-selected={tab === "preview"} className={tab === "preview" ? "is-on" : ""} onClick={() => setTab("preview")}>{k.previewTab}</button>
      </div>

      {loadErr && <p className="error" role="alert">{loadErr}</p>}

      {tab === "preview" ? (
        c ? k.renderBook(c, "preview") : !loadErr && <Loading label={k.loadingLabel} />
      ) : (
        <main className="viz-main">
          <p className="lede">{k.lede}</p>

          {access === "checking" && <p className="viz-status" role="status">Checking your access…</p>}
          {access === "signin" && (
            <div className="viz-notice" role="alert">
              <strong>Please sign in again</strong>
              <p>Sharing needs a fresh sign-in on this device, so the server can confirm it's you.</p>
              <button className="btn-primary" onClick={onReauth}>Sign in again</button>
            </div>
          )}
          {access === "setup" && (
            <div className="viz-notice" role="alert">
              <strong>Sharing isn't set up on this site yet</strong>
              <p>{accessMsg} The steps are in the README under “Visualize Proposal”.</p>
            </div>
          )}
          {access === "offline" && (
            <div className="viz-notice" role="alert">
              <strong>Can't reach the sharing service</strong>
              <p>{accessMsg}</p>
              <button className="btn-ghost" onClick={() => location.reload()}>Try again</button>
            </div>
          )}

          {access === "ok" && (
            <div className="viz-grid">
              <SendCard k={k} onCreated={(s) => setList((l) => [s, ...(l ?? [])])} onAuthError={handleErr} />
              <section className="viz-list" aria-labelledby="xc-list-title">
                <div className="viz-list-head">
                  <h2 id="xc-list-title">Sent to clients</h2>
                  <button className="link-btn" onClick={refresh}>Refresh</button>
                </div>
                {listErr && <p className="error" role="alert">{listErr}</p>}
                {!list ? (
                  <p className="viz-status" role="status">Loading…</p>
                ) : list.length === 0 ? (
                  <div className="empty-state">{k.empty}</div>
                ) : (
                  <ul className="viz-shares">
                    {list.map((s) => (
                      <ShareRow key={s.id} k={k} s={s} c={c} open={open === s.id} onOpen={() => setOpen(open === s.id ? null : s.id)} onDeleted={() => setList((l) => l?.filter((x) => x.id !== s.id) ?? null)} onError={handleErr} />
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}

          {shown && c && <Results k={k} s={shown} c={c} onClose={() => setOpen(null)} />}
        </main>
      )}
    </div>
  );
}

function SendCard<C extends PickCollection>({ k, onCreated, onAuthError }: { k: PickKind<C>; onCreated: (s: Share) => void; onAuthError: (e: unknown) => ApiError }) {
  const [client, setClient] = useState("");
  const [mobile, setMobile] = useState("");
  const [days, setDays] = useState(30);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<{ share: Share; mobile: string } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    if (!client.trim()) return setErr("Enter the client's name — it's shown on the cover.");
    const form = new FormData();
    form.set(k.kind, "1");
    form.set("client", client.trim());
    form.set("title", k.title);
    form.set("expiryDays", String(days));
    setBusy(true);
    try {
      const r = await upload<{ share: Share }>("shares", form, () => {});
      onCreated(r.share);
      setDone({ share: r.share, mobile });
    } catch (ex) {
      const e2 = ex as ApiError;
      if (e2.status === 401 || e2.status === 503) onAuthError(ex);
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  if (done)
    return (
      <ShareResult
        share={done.share}
        contact={done.mobile}
        actions={
          <button
            className="btn-primary"
            onClick={() => {
              setDone(null);
              setClient("");
              setMobile("");
              setDays(30);
            }}
          >
            Send to another client
          </button>
        }
      />
    );

  return (
    <form className="viz-card" onSubmit={submit} noValidate>
      <h2>New private link</h2>
      <label className="field">
        <span>Client name</span>
        <input value={client} maxLength={120} onChange={(e) => setClient(e.target.value)} placeholder="e.g. Ms. Ananya Menon" disabled={busy} />
      </label>
      <label className="field">
        <span>Client's mobile (optional, for WhatsApp)</span>
        <input value={mobile} inputMode="tel" maxLength={20} onChange={(e) => setMobile(e.target.value)} placeholder="e.g. 98470 12345" disabled={busy} />
      </label>
      <fieldset className="viz-expiry">
        <legend>Link stays active for</legend>
        {EXPIRY.map((n) => (
          <label key={n} className={days === n ? "is-on" : ""}>
            <input type="radio" name="xc-expiry" value={n} checked={days === n} onChange={() => setDays(n)} disabled={busy} />
            {n} days
          </label>
        ))}
      </fieldset>
      {err && <p className="error" role="alert">{err}</p>}
      <button type="submit" className="btn-primary viz-submit" disabled={busy}>{busy ? "Creating the link…" : "Create private link"}</button>
    </form>
  );
}

function ShareRow<C extends PickCollection>({ k, s, c, open, onOpen, onDeleted, onError }: { k: PickKind<C>; s: Share; c: C | null; open: boolean; onOpen: () => void; onDeleted: () => void; onError: (e: unknown) => ApiError }) {
  const { copied, copy } = useCopy();
  const [busy, setBusy] = useState(false);
  const picked = c ? chosen(c, s.picks).length : Object.values(s.picks ?? {}).filter((p) => p.on).length;
  async function revoke() {
    if (!confirm(`Revoke the link for ${s.client}? They lose access straight away, and their choices are deleted with it.`)) return;
    setBusy(true);
    try {
      await api(`shares?id=${s.id}`, { method: "DELETE" });
      onDeleted();
    } catch (e) {
      alert(onError(e).message);
      setBusy(false);
    }
  }
  return (
    <li className={`viz-share ${s.expired ? "is-expired" : ""}`}>
      <span className="export-ic export-ic-web" aria-hidden>{k.badge}</span>
      <div className="viz-share-body">
        <strong>{s.client}</strong>
        <span className="viz-share-title">
          {picked ? `${plural(picked, k.noun)} chosen` : "Nothing chosen yet"}
          {s.picksAt ? ` · last saved ${when(s.picksAt)}` : ""}
        </span>
        <span className="viz-share-meta">
          <span className={`viz-chip ${s.expired ? "is-off" : ""}`}>{s.expired ? "Expired" : `Active until ${when(s.expiresAt)}`}</span>
          {s.views} view{s.views === 1 ? "" : "s"}
          {s.lastViewedAt ? ` · last opened ${when(s.lastViewedAt)}` : " · not opened yet"}
        </span>
      </div>
      <div className="viz-share-tools">
        <button className="btn-ghost btn-sm" onClick={onOpen} aria-expanded={open}>{open ? "Hide choices" : "See choices"}</button>
        {!s.expired && <button className="btn-ghost btn-sm" onClick={() => copy("link", shareLink(s.token))}>{copied ? "Copied ✓" : "Copy link"}</button>}
        <button className="link-btn link-danger" onClick={revoke} disabled={busy}>{busy ? "Revoking…" : "Revoke"}</button>
      </div>
    </li>
  );
}

/** One client's choices: the list (with Copy for WhatsApp or email), and the book with their ticks and comments. */
function Results<C extends PickCollection>({ k, s, c, onClose }: { k: PickKind<C>; s: Share; c: C; onClose: () => void }) {
  const { copied, copy } = useCopy();
  const [book, setBook] = useState(false);
  const list = useMemo(() => chosen(c, s.picks), [c, s.picks]);
  const others = useMemo(() => commentsOnly(c, s.picks), [c, s.picks]);
  const chapterOf = (id: string) => c.chapters.find((x) => x.id === id);
  return (
    <section className="xc-results" aria-labelledby="xc-results-h">
      <div className="xc-summary">
        <div className="xc-results-head">
          <div>
            <p className="xc-eyebrow">{s.client}</p>
            <h2 id="xc-results-h">{list.length ? `${plural(list.length, k.noun)} chosen` : "Nothing chosen yet"}</h2>
          </div>
          <div className="xc-results-tools">
            <button className="btn-ghost btn-sm" onClick={() => copy("list", picksText(c, s.client, s.picks, k.noun))} disabled={!list.length && !others.length}>{copied ? "Copied ✓" : "Copy as text"}</button>
            <button className="btn-ghost btn-sm" onClick={() => setBook((b) => !b)}>{book ? "Hide the book" : "Show in the book"}</button>
            <button className="link-btn" onClick={onClose}>Close</button>
          </div>
        </div>
        {list.length > 0 && (
          <ol>
            {list.map(({ item, comment }) => (
              <li key={item.id}>
                <span>{itemNo(item.no)}</span>
                <strong>
                  {item.title} <small className="xc-results-ch">· {chapterOf(item.chapter)?.name}</small>
                </strong>
                {comment && <em>{comment}</em>}
              </li>
            ))}
          </ol>
        )}
        {others.length > 0 && (
          <>
            <p className="xc-eyebrow" style={{ marginTop: 20 }}>{`Comments on ${k.noun}s not chosen`}</p>
            <ol>
              {others.map(({ item, comment }) => (
                <li key={item.id}>
                  <span>{itemNo(item.no)}</span>
                  <strong>{item.title}</strong>
                  <em>{comment}</em>
                </li>
              ))}
            </ol>
          </>
        )}
        {!list.length && !others.length && <p>{s.lastViewedAt ? "The client has opened the link but hasn't chosen anything yet." : "The client hasn't opened the link yet."}</p>}
      </div>
      {book && k.renderBook(c, "results", s.picks, s.client)}
    </section>
  );
}
