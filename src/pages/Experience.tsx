import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { ApiError, api, upload } from "../lib/api";
import PageHeader from "../components/PageHeader";
import PasswordField from "../components/PasswordField";
import ShareResult, { useCopy } from "../components/ShareResult";
import ExperienceBook from "../components/experience/ExperienceBook";
import Loading from "../components/Loading";
import { EXPIRY_DAYS as EXPIRY, generatePassword, shareLink, shortDate as when, type Share } from "../lib/shares";
import { chosen, commentsOnly, itemNo, loadExperiences, picksText, type ExperienceCollection } from "../lib/experience";

type Access = "checking" | "ok" | "signin" | "setup" | "offline";
type Tab = "send" | "preview";

/**
 * The Experience Collection (#/experience): preview the brochure, send a client a private, password-protected link
 * to it (share kind "experience", like Visualize Proposal), and see what each client ticked and said.
 */
export default function Experience({ onReauth }: { onReauth: () => void }) {
  const [c, setC] = useState<ExperienceCollection | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [tab, setTab] = useState<Tab>("send");
  const [access, setAccess] = useState<Access>("checking");
  const [accessMsg, setAccessMsg] = useState("");
  const [list, setList] = useState<Share[] | null>(null);
  const [listErr, setListErr] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    loadExperiences().then(setC, (e: Error) => setLoadErr(e.message));
  }, []);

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
      setList((await api<{ shares: Share[] }>("shares")).shares.filter((s) => s.kind === "experience"));
      setListErr("");
    } catch (e) {
      setListErr(handleErr(e).message);
    }
  }, [handleErr]);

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
      <PageHeader
        help="experience"
        crumbs={[{ label: "Dashboard", href: "#/dashboard" }, { label: "Experience Collection" }]}
        title="The Experience Collection"
        subtitle={c ? `${c.items.length} live counters, ateliers and keepsake stations in ${c.chapters.length} chapters, for clients to choose from` : "Live counters, ateliers and keepsake stations for clients to choose from"}
      />
      <div className="tabs xc-tabs" role="tablist" aria-label="Experience Collection">
        <button role="tab" aria-selected={tab === "send"} className={tab === "send" ? "is-on" : ""} onClick={() => setTab("send")}>Send & responses</button>
        <button role="tab" aria-selected={tab === "preview"} className={tab === "preview" ? "is-on" : ""} onClick={() => setTab("preview")}>Preview the collection</button>
      </div>

      {loadErr && <p className="error" role="alert">{loadErr}</p>}

      {tab === "preview" ? (
        c ? <ExperienceBook c={c} mode="preview" /> : !loadErr && <Loading label="Loading the collection…" />
      ) : (
        <main className="viz-main">
          <p className="lede">
            Send the client a private link to the whole collection. They open it with the password you give them, tick the
            experiences they'd like and comment on any of them. Their choices save as they go and show up here.
          </p>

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
              <SendCard onCreated={(s) => setList((l) => [s, ...(l ?? [])])} onAuthError={handleErr} />
              <section className="viz-list" aria-labelledby="xc-list-title">
                <div className="viz-list-head">
                  <h2 id="xc-list-title">Sent to clients</h2>
                  <button className="link-btn" onClick={refresh}>Refresh</button>
                </div>
                {listErr && <p className="error" role="alert">{listErr}</p>}
                {!list ? (
                  <p className="viz-status" role="status">Loading…</p>
                ) : list.length === 0 ? (
                  <div className="empty-state">Not sent to anyone yet. Create a private link to send the first client the collection.</div>
                ) : (
                  <ul className="viz-shares">
                    {list.map((s) => (
                      <ShareRow key={s.id} s={s} c={c} open={open === s.id} onOpen={() => setOpen(open === s.id ? null : s.id)} onDeleted={() => setList((l) => l?.filter((x) => x.id !== s.id) ?? null)} onError={handleErr} />
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}

          {shown && c && <Results s={shown} c={c} onClose={() => setOpen(null)} />}
        </main>
      )}
    </div>
  );
}

function SendCard({ onCreated, onAuthError }: { onCreated: (s: Share) => void; onAuthError: (e: unknown) => ApiError }) {
  const [client, setClient] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [days, setDays] = useState(30);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<{ share: Share; password: string; mobile: string } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    if (!client.trim()) return setErr("Enter the client's name — it's shown on the cover and in the watermark.");
    if (password.length < 8) return setErr("Use a password of at least 8 characters, or tap Generate.");
    const form = new FormData();
    form.set("experience", "1");
    form.set("client", client.trim());
    form.set("title", "Experience Collection");
    form.set("password", password);
    form.set("expiryDays", String(days));
    setBusy(true);
    try {
      const r = await upload<{ share: Share }>("shares", form, () => {});
      onCreated(r.share);
      setDone({ share: r.share, password, mobile });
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
        password={done.password}
        contact={done.mobile}
        actions={
          <button
            className="btn-primary"
            onClick={() => {
              setDone(null);
              setClient("");
              setMobile("");
              setPassword("");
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
      <PasswordField
        id="xc-password"
        label="Password for the client"
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
        after={
          <div className="viz-pw-tools">
            <button type="button" className="link-btn" onClick={() => setPassword(generatePassword())} disabled={busy}>Generate a strong password</button>
            <small>At least 8 characters · case-sensitive</small>
          </div>
        }
      />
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

function ShareRow({ s, c, open, onOpen, onDeleted, onError }: { s: Share; c: ExperienceCollection | null; open: boolean; onOpen: () => void; onDeleted: () => void; onError: (e: unknown) => ApiError }) {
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
      <span className="export-ic export-ic-web" aria-hidden>EXP</span>
      <div className="viz-share-body">
        <strong>{s.client}</strong>
        <span className="viz-share-title">
          {picked ? `${picked} experience${picked === 1 ? "" : "s"} chosen` : "Nothing chosen yet"}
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
function Results({ s, c, onClose }: { s: Share; c: ExperienceCollection; onClose: () => void }) {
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
            <h2 id="xc-results-h">{list.length ? `${list.length} experience${list.length === 1 ? "" : "s"} chosen` : "Nothing chosen yet"}</h2>
          </div>
          <div className="xc-results-tools">
            <button className="btn-ghost btn-sm" onClick={() => copy("list", picksText(c, s.client, s.picks))} disabled={!list.length && !others.length}>{copied ? "Copied ✓" : "Copy as text"}</button>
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
            <p className="xc-eyebrow" style={{ marginTop: 20 }}>Comments on experiences not chosen</p>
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
      {book && <ExperienceBook c={c} mode="results" picks={s.picks} client={s.client} />}
    </section>
  );
}
