import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ApiError, api, upload } from "../../lib/api";
import PageHeader from "../PageHeader";
import ShareResult, { useCopy } from "../ShareResult";
import { EXPIRY_DAYS as EXPIRY, shareLink, shortDate as when, type Share } from "../../lib/shares";

type Access = "checking" | "ok" | "signin" | "setup" | "offline";
type Tab = "send" | "preview";

/** What a page of password-free client links needs to know about its kind of link. */
export interface StaffPageKind {
  /** the share kind, and the form field that asks the server for one */
  kind: "experience" | "games" | "food-seating";
  /** shown in the breadcrumb and sent as the share's title */
  title: string;
  heading: string;
  help: string;
  /** the badge in the list: EXP, GAME or SEAT */
  badge: string;
  previewTab: string;
  subtitle: string;
  lede: ReactNode;
  /** an empty list's line */
  empty: string;
  /** what the client's part is called on a row's button: "choices" or "seating" */
  answers: string;
  /** what goes when a link is revoked: "their choices" */
  what: string;
  /** a row's line about how far the client has got */
  status: (s: Share) => string;
  /** the Preview tab */
  preview: ReactNode;
  /** onChanged puts a changed share back in the list */
  renderResults: (s: Share, onClose: () => void, onChanged: (s: Share) => void) => ReactNode;
  /** shown above the new-link form: what's being sent, when staff can set it up */
  setup?: ReactNode;
  /** extra fields a new link is created with */
  fields?: () => Record<string, string>;
  /** a loading problem, shown above both tabs */
  error?: string;
}

/**
 * A staff page of private links a client fills in (#/experience, #/games, #/food-seating): preview the page, send a
 * client a link (no password: the link alone opens it; a share of kind k.kind, like Visualize Proposal), and see
 * what each client answered.
 */
export default function ShareStaffPage({ k, onReauth }: { k: StaffPageKind; onReauth: () => void }) {
  const [tab, setTab] = useState<Tab>("send");
  const [access, setAccess] = useState<Access>("checking");
  const [accessMsg, setAccessMsg] = useState("");
  const [list, setList] = useState<Share[] | null>(null);
  const [listErr, setListErr] = useState("");
  const [open, setOpen] = useState<string | null>(null);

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
      <PageHeader help={k.help} crumbs={[{ label: "Dashboard", href: "#/dashboard" }, { label: k.title }]} title={k.heading} subtitle={k.subtitle} />
      <div className="tabs xc-tabs" role="tablist" aria-label={k.title}>
        <button role="tab" aria-selected={tab === "send"} className={tab === "send" ? "is-on" : ""} onClick={() => setTab("send")}>Send & responses</button>
        <button role="tab" aria-selected={tab === "preview"} className={tab === "preview" ? "is-on" : ""} onClick={() => setTab("preview")}>{k.previewTab}</button>
      </div>

      {k.error && <p className="error" role="alert">{k.error}</p>}

      {tab === "preview" ? (
        k.preview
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

          {access === "ok" && k.setup}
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
                      <ShareRow key={s.id} k={k} s={s} open={open === s.id} onOpen={() => setOpen(open === s.id ? null : s.id)} onDeleted={() => setList((l) => l?.filter((x) => x.id !== s.id) ?? null)} onError={handleErr} />
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}

          {shown && k.renderResults(shown, () => setOpen(null), (s) => setList((l) => l?.map((x) => (x.id === s.id ? s : x)) ?? null))}
        </main>
      )}
    </div>
  );
}

function SendCard({ k, onCreated, onAuthError }: { k: StaffPageKind; onCreated: (s: Share) => void; onAuthError: (e: unknown) => ApiError }) {
  const [client, setClient] = useState("");
  const [mobile, setMobile] = useState("");
  const [days, setDays] = useState(30);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<{ share: Share; mobile: string } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    if (!client.trim()) return setErr("Enter the client's name — it's shown on their page.");
    const form = new FormData();
    form.set(k.kind, "1");
    form.set("client", client.trim());
    form.set("title", k.title);
    form.set("expiryDays", String(days));
    for (const [name, value] of Object.entries(k.fields?.() ?? {})) form.set(name, value);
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

function ShareRow({ k, s, open, onOpen, onDeleted, onError }: { k: StaffPageKind; s: Share; open: boolean; onOpen: () => void; onDeleted: () => void; onError: (e: unknown) => ApiError }) {
  const { copied, copy } = useCopy();
  const [busy, setBusy] = useState(false);
  const saved = s.picksAt ?? s.seatsAt;
  async function revoke() {
    if (!confirm(`Revoke the link for ${s.client}? They lose access straight away, and ${k.what} are deleted with it.`)) return;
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
          {k.status(s)}
          {saved ? ` · last saved ${when(saved)}` : ""}
        </span>
        <span className="viz-share-meta">
          <span className={`viz-chip ${s.expired ? "is-off" : ""}`}>{s.expired ? "Expired" : `Active until ${when(s.expiresAt)}`}</span>
          {s.views} view{s.views === 1 ? "" : "s"}
          {s.lastViewedAt ? ` · last opened ${when(s.lastViewedAt)}` : " · not opened yet"}
        </span>
      </div>
      <div className="viz-share-tools">
        <button className="btn-ghost btn-sm" onClick={onOpen} aria-expanded={open}>{open ? "Hide" : "See"} {k.answers}</button>
        {!s.expired && <button className="btn-ghost btn-sm" onClick={() => copy("link", shareLink(s.token))}>{copied ? "Copied ✓" : "Copy link"}</button>}
        <button className="link-btn link-danger" onClick={revoke} disabled={busy}>{busy ? "Revoking…" : "Revoke"}</button>
      </div>
    </li>
  );
}
