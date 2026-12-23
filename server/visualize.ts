import type { Deps } from "./deps.js";
import { decrypt, encrypt, keyedHash, randomId, randomToken } from "./crypto.js";
import { DUMMY_HASH, hashPassword, normaliseEmail, verifyPassword } from "./passwords.js";
import { HttpError, assertMethod, assertSameOrigin, bytes, clientIp, json, readJson, sleep } from "./http.js";
import { endStaffSession, endViewSession, requireStaff, requireViewer, staffEmail, startStaffSession, startViewSession } from "./sessions.js";
import { validateUpload, type FileKind } from "./files.js";
import { packPage, packPdf, packXlsx, unpack } from "./bundle.js";
import { validatePage } from "./page.js";
import { ANSWERS_MAX_BYTES, cleanAnswers, portalQuestions, validatePortal, type Answers } from "./portal.js";
import { PICKS_MAX_BYTES, cleanPicks, experienceBundle, type Picks } from "./experience.js";
import { cleanDesign, cleanSeats, findSeats, foodSeatingBundle, type Seats, type TableDesign } from "./foodSeating.js";

/** an uploaded PDF or Excel file, a proposal shared as a web page, a family's client portal, the Experience Collection, the shower games or a food seating table */
export type ShareKind = FileKind | "page" | "portal" | "experience" | "games" | "food-seating";
/** kinds the client picks from (the Experience Collection, the shower games): open links whose picks are saved */
const hasPicks = (k: ShareKind) => k === "experience" || k === "games";
/** pages that are part of the site, open with the link alone: the form field (the kind) that asks for one, its name and what's stored */
const OPEN_SHARES: { kind: ShareKind; name: string; marker: () => Record<string, unknown> }[] = [
  { kind: "games", name: "Bridal Shower Games", marker: () => ({ games: 1 }) },
  { kind: "experience", name: "Experience Collection", marker: experienceBundle },
  { kind: "food-seating", name: "Food Seating", marker: foodSeatingBundle },
];
import { renderPdf } from "./render/pdf.js";
import { renderXlsx } from "./render/xlsx.js";

export const EXPIRY_DAYS = [7, 30, 90] as const;
const UNLOCK_FAILS = 5;
const UNLOCK_LOCK = 15 * 60;
const IP_WINDOW = 3600;
const IP_ATTEMPTS = 30;
/** opening a password-free link: generous, since every visit opens a session and a venue's guests share one network */
const OPEN_ATTEMPTS = 400;
/** guests looking up their seat, for the same reason */
const FINDS = 900;
const STAFF_FAILS = 5;
const STAFF_LOCK = 15 * 60;
const UPLOADS_PER_HOUR = 30;

export interface ShareRecord {
  id: string;
  tokenHash: string;
  /** encrypted link token, so staff can copy the link again later */
  tokenEnc: string;
  client: string;
  title: string;
  kind: ShareKind;
  fileName: string;
  size: number;
  pages?: number;
  sheets?: number;
  passwordHash: string;
  createdAt: number;
  expiresAt: number;
  createdBy: string;
  views: number;
  lastViewedAt?: number;
  /** the Proposal Studio proposal it was shared from ("Share with client"); lets the Studio show the client's answer */
  proposalId?: string;
  /** the client's answer on the shared page; a later answer replaces an earlier one */
  decision?: Decision;
  /** a portal's questionnaire answers, encrypted: JSON of { [questionnaireId]: { answers, at } } */
  answersEnc?: string;
  /** when staff last refreshed a portal's contents (same link, same password) */
  updatedAt?: number;
  /** an Experience Collection share's picks and comments, encrypted JSON of Picks; replaced whole on each save */
  picksEnc?: string;
  picksAt?: number;
  /** a Food Seating share's guest names, encrypted JSON of Seats; replaced whole on each save */
  seatsEnc?: string;
  seatsAt?: number;
  /** a Food Seating share's table as staff designed it; none means the default table */
  design?: TableDesign;
  /** a Food Seating share's second link, for guests to look up their own seat; encrypted, made when staff ask for it */
  guestTokenEnc?: string;
}

export type PortalAnswers = Record<string, { answers: Answers; at: number }>;

export interface Decision {
  kind: "approved" | "changes";
  /** plain text, at most COMMENT_MAX characters */
  comment?: string;
  at: number;
}

export const COMMENT_MAX = 1000;

const shareKey = (id: string) => `share:${id}`;
const tokenKey = (d: Deps, token: string) => `share:tok:${keyedHash(d.env.sessionSecret, token)}`;
const ALL = "shares:all";
const filePath = (id: string, part: "original" | "view") => `shares/${id}/${part}.bin`;
const isId = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f]{32}$/.test(s);
const isToken = (s: unknown): s is string => typeof s === "string" && /^[A-Za-z0-9_-]{43}$/.test(s);
const minutes = (s: number) => `${Math.max(1, Math.ceil(s / 60))} minute${s > 60 ? "s" : ""}`;

/** Counts every attempt from one network address, whatever account or link it targets. */
async function ipLimit(d: Deps, req: Request, scope: string, max = IP_ATTEMPTS) {
  const key = `rl:${scope}:${keyedHash(d.env.sessionSecret, clientIp(req))}`;
  const n = await d.kv.incr(key, IP_WINDOW);
  if (n > max) {
    const t = await d.kv.ttl(key);
    throw new HttpError(429, `Too many attempts from this network. Try again in ${minutes(t)}.`, { retryAfter: t });
  }
}

async function failGate(d: Deps, key: string, message: (t: number) => string) {
  const t = await d.kv.ttl(`${key}:lock`);
  if (t > 0) throw new HttpError(429, message(t), { retryAfter: t });
}

async function recordFail(d: Deps, key: string, max: number, lockSeconds: number) {
  const n = await d.kv.incr(key, lockSeconds);
  if (n >= max) {
    await d.kv.set(`${key}:lock`, 1, lockSeconds);
    await d.kv.del(key);
  }
}

// ---- staff ----------------------------------------------------------------------------

export async function staffLogin(req: Request, d: Deps) {
  assertMethod(req, "POST");
  assertSameOrigin(req);
  await ipLimit(d, req, "staff");
  const body = await readJson<{ email: string; password: string }>(req);
  const email = normaliseEmail(String(body.email ?? ""));
  const password = String(body.password ?? "");
  if (!email || !password) throw new HttpError(400, "Enter your email address and password.");

  const failKey = `fail:staff:${keyedHash(d.env.sessionSecret, email)}`;
  const lockMsg = (t: number) => `Too many unsuccessful attempts. Please wait ${minutes(t)} and try again.`;
  await failGate(d, failKey, lockMsg);

  const stored = d.env.staff[email];
  const ok = await verifyPassword(password, stored ?? DUMMY_HASH);
  if (!stored || !ok) {
    await recordFail(d, failKey, STAFF_FAILS, STAFF_LOCK);
    await sleep(d.failDelayMs);
    await failGate(d, failKey, lockMsg);
    throw new HttpError(401, "That email and password don't match an authorised account.");
  }
  await d.kv.del(failKey);
  return json(200, { email }, { "Set-Cookie": await startStaffSession(req, d, email) });
}

export async function staffMe(req: Request, d: Deps) {
  assertMethod(req, "GET");
  const email = await staffEmail(req, d);
  return email ? json(200, { email }) : json(401, { error: "Not signed in." });
}

export async function staffLogout(req: Request, d: Deps) {
  assertMethod(req, "POST");
  assertSameOrigin(req);
  return json(200, { ok: true }, { "Set-Cookie": await endStaffSession(req, d) });
}

// ---- shares (staff only) ----------------------------------------------------------------

function readAnswers(d: Deps, r: ShareRecord): PortalAnswers {
  if (!r.answersEnc) return {};
  try {
    return JSON.parse(decrypt(d.env.fileKey, Buffer.from(r.answersEnc, "base64")).toString()) as PortalAnswers;
  } catch {
    return {};
  }
}

function readPicks(d: Deps, r: ShareRecord): Picks {
  if (!r.picksEnc) return {};
  try {
    return JSON.parse(decrypt(d.env.fileKey, Buffer.from(r.picksEnc, "base64")).toString()) as Picks;
  } catch {
    return {};
  }
}

/** the names at the table as it's designed now (names at chairs a smaller table lost stay stored until the next save) */
function readSeats(d: Deps, r: ShareRecord): Seats {
  if (!r.seatsEnc) return {};
  try {
    return cleanSeats(JSON.parse(decrypt(d.env.fileKey, Buffer.from(r.seatsEnc, "base64")).toString()), cleanDesign(r.design));
  } catch {
    return {};
  }
}

const guestToken = (d: Deps, r: ShareRecord) => (r.guestTokenEnc ? decrypt(d.env.fileKey, Buffer.from(r.guestTokenEnc, "base64")).toString() : undefined);

function forStaff(d: Deps, r: ShareRecord) {
  const { tokenHash: _hash, tokenEnc, passwordHash: _pw, answersEnc: _answers, picksEnc: _picks, seatsEnc: _seats, guestTokenEnc: _guest, ...rest } = r;
  return {
    ...rest,
    token: decrypt(d.env.fileKey, Buffer.from(tokenEnc, "base64")).toString(),
    expired: r.expiresAt <= d.now(),
    ...(r.kind === "portal" ? { answers: readAnswers(d, r) } : {}),
    ...(hasPicks(r.kind) ? { picks: readPicks(d, r) } : {}),
    ...(r.kind === "food-seating" ? { seats: readSeats(d, r), design: cleanDesign(r.design), guestToken: guestToken(d, r) } : {}),
  };
}

export async function shares(req: Request, d: Deps) {
  assertMethod(req, "GET", "POST", "PUT", "DELETE");
  const email = await requireStaff(req, d);

  if (req.method === "GET") {
    const ids = await d.kv.zrevrange(ALL, 0, 199);
    const records = (await Promise.all(ids.map((id) => d.kv.get<ShareRecord>(shareKey(id))))).filter((r): r is ShareRecord => !!r);
    return json(200, { shares: records.map((r) => forStaff(d, r)) });
  }

  assertSameOrigin(req);

  if (req.method === "DELETE") {
    const id = new URL(req.url).searchParams.get("id");
    if (!isId(id)) throw new HttpError(400, "Unknown share.");
    const r = await d.kv.get<ShareRecord>(shareKey(id));
    if (r) {
      const token = decrypt(d.env.fileKey, Buffer.from(r.tokenEnc, "base64")).toString();
      const guest = guestToken(d, r);
      await d.kv.del(shareKey(id), tokenKey(d, token), ...(guest ? [tokenKey(d, guest)] : []));
      await d.files.del([filePath(id, "original"), filePath(id, "view")]);
      dropBundle(id);
    }
    await d.kv.zrem(ALL, id);
    return json(200, { ok: true });
  }

  const n = await d.kv.incr(`rl:upload:${keyedHash(d.env.sessionSecret, email)}`, 3600);
  if (n > UPLOADS_PER_HOUR) throw new HttpError(429, "Upload limit reached for this hour. Try again later.");
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new HttpError(400, "The upload didn't arrive complete. Please try again.");
  }

  // PUT: change a food seating table's design, or make its guest link; or
  // refresh a client portal's contents, keeping its link, password, answers and the client's decision
  if (req.method === "PUT") {
    const id = new URL(req.url).searchParams.get("id");
    const r = isId(id) ? await d.kv.get<ShareRecord>(shareKey(id)) : null;
    if (r?.kind === "food-seating") return updateTable(d, r, form);
    if (!r || r.kind !== "portal") throw new HttpError(404, "That portal no longer exists. Create a new one.");
    const check = validatePortal(String(form.get("portal") ?? ""));
    if ("error" in check) throw new HttpError(415, check.error);
    const data = Buffer.from(JSON.stringify(check.portal));
    await d.files.put(filePath(r.id, "original"), encrypt(d.env.fileKey, data));
    await d.files.put(filePath(r.id, "view"), encrypt(d.env.fileKey, packPage(check.portal)));
    dropBundle(r.id);
    // re-read just before writing, so a view or an answer in between isn't lost
    const latest = (await d.kv.get<ShareRecord>(shareKey(r.id))) ?? r;
    const next: ShareRecord = { ...latest, size: data.length, updatedAt: d.now() };
    await d.kv.set(shareKey(r.id), next);
    return json(200, { share: forStaff(d, next) });
  }

  // POST: create a share
  const file = form.get("file");
  // a web page share sends the proposal snapshot as a "page" field instead of a file; a portal, a "portal" field
  const pageText = form.get("page");
  const portalText = form.get("portal");
  // the Experience Collection, the shower games and the food seating table are part of the site, so their shares carry only a marker
  const open = file instanceof File ? undefined : OPEN_SHARES.find((x) => form.get(x.kind) !== null);
  const isPortal = !(file instanceof File) && !open && typeof portalText === "string";
  const isPage = !(file instanceof File) && !open && !isPortal && typeof pageText === "string";
  const client = String(form.get("client") ?? "").trim().slice(0, 120);
  const password = String(form.get("password") ?? "");
  const days = Number(form.get("expiryDays"));
  if (!(file instanceof File) && !isPage && !isPortal && !open) throw new HttpError(400, "Choose a PDF or Excel file to share.");
  if (!client) throw new HttpError(400, "Enter the client's name.");
  // the open kinds need only the link; every other kind needs a password
  if (!open && (password.length < 8 || password.length > 128)) throw new HttpError(400, "The password must be 8–128 characters.");
  if (!EXPIRY_DAYS.includes(days as (typeof EXPIRY_DAYS)[number])) throw new HttpError(400, "Choose how long the link stays active.");
  // an opaque id from the browser's proposal list; anything unexpected is simply not stored
  const proposalId = String(form.get("proposalId") ?? "");
  const linked = /^[A-Za-z0-9_-]{1,64}$/.test(proposalId) ? { proposalId } : {};

  let data: Buffer;
  let bundle: Buffer;
  let kind: ShareKind;
  let fileName: string;
  let counts: Pick<ShareRecord, "pages" | "sheets"> = {};
  if (open) {
    const marker = open.marker();
    data = Buffer.from(JSON.stringify(marker));
    bundle = packPage(marker);
    kind = open.kind;
    fileName = open.name;
  } else if (isPortal) {
    const check = validatePortal(portalText as string);
    if ("error" in check) throw new HttpError(415, check.error);
    data = Buffer.from(JSON.stringify(check.portal));
    bundle = packPage(check.portal);
    kind = "portal";
    fileName = "Client portal";
  } else if (isPage) {
    const check = validatePage(pageText as string);
    if ("error" in check) throw new HttpError(415, check.error);
    // the cleaned snapshot is both what's kept and what the client is shown
    data = Buffer.from(JSON.stringify(check.page));
    bundle = packPage(check.page);
    kind = "page";
    fileName = "Web page";
  } else {
    const f = file as File;
    data = Buffer.from(await f.arrayBuffer());
    const check = validateUpload(f.name, data);
    if ("error" in check) throw new HttpError(415, check.error);
    kind = check.kind;
    fileName = f.name.slice(0, 200);
    if (check.kind === "pdf") {
      const pdf = await renderPdf(data, `${client} · Confidential`);
      bundle = packPdf(pdf.pages);
      counts = { pages: pdf.pages.length };
    } else {
      const grid = await renderXlsx(data);
      bundle = packXlsx(grid);
      counts = { sheets: grid.sheets.length };
    }
  }
  const title = (String(form.get("title") ?? "").trim() || (open ? fileName : isPortal ? "Your wedding" : isPage ? "Proposal" : fileName.replace(/\.[^.]+$/, ""))).slice(0, 160);

  const id = randomId();
  const token = randomToken();
  const now = d.now();
  const ttl = days * 86400;
  await d.files.put(filePath(id, "original"), encrypt(d.env.fileKey, data));
  await d.files.put(filePath(id, "view"), encrypt(d.env.fileKey, bundle));
  const record: ShareRecord = {
    id,
    tokenHash: keyedHash(d.env.sessionSecret, token),
    tokenEnc: encrypt(d.env.fileKey, Buffer.from(token)).toString("base64"),
    client,
    title,
    kind,
    fileName,
    size: data.length,
    ...counts,
    // an open link still gets a hash, of a random secret nobody knows, so a password can never unlock it
    passwordHash: await hashPassword(open ? randomToken() : password),
    createdAt: now,
    expiresAt: now + ttl * 1000,
    createdBy: email,
    views: 0,
    ...linked,
    ...(kind === "food-seating" ? { design: cleanDesign(parseJson(form.get("design"))) } : {}),
  };
  await d.kv.set(shareKey(id), record);
  await d.kv.set(tokenKey(d, token), id, ttl);
  await d.kv.zadd(ALL, now, id);
  return json(201, { share: forStaff(d, record) });
}

function parseJson(x: unknown): unknown {
  try {
    return typeof x === "string" && x.length < 4000 ? JSON.parse(x) : undefined;
  } catch {
    return undefined;
  }
}

/** Staff change a sent table's design (the link and the names stay), or ask for its guest link, made once. */
async function updateTable(d: Deps, r: ShareRecord, form: FormData) {
  if (r.expiresAt <= d.now()) throw new HttpError(410, "That link has expired. Create a new one.");
  const design = parseJson(form.get("design"));
  const wantsGuest = form.get("guest") !== null;
  if (!design && !wantsGuest) throw new HttpError(400, "Nothing to change.");
  const token = wantsGuest && !r.guestTokenEnc ? randomToken() : undefined;
  // re-read just before writing, so a name saved in between isn't lost
  const latest = (await d.kv.get<ShareRecord>(shareKey(r.id))) ?? r;
  const next: ShareRecord = {
    ...latest,
    ...(design ? { design: cleanDesign(design) } : {}),
    ...(token && !latest.guestTokenEnc ? { guestTokenEnc: encrypt(d.env.fileKey, Buffer.from(token)).toString("base64") } : {}),
  };
  if (token && !latest.guestTokenEnc) await d.kv.set(tokenKey(d, token), `${GUEST}${r.id}`, Math.ceil((r.expiresAt - d.now()) / 1000));
  await d.kv.set(shareKey(r.id), next);
  return json(200, { share: forStaff(d, next) });
}

// ---- client viewing ------------------------------------------------------------------

const DENIED = "That password doesn't match this proposal link, or the link is no longer active.";

/** marks a link token that opens a food seating table for a guest, not for the client */
const GUEST = "guest:";

/** Kinds anyone with the link may open, without a password. */
const isOpenKind = (k: ShareKind) => OPEN_SHARES.some((x) => x.kind === k);

export async function unlock(req: Request, d: Deps) {
  assertMethod(req, "POST");
  assertSameOrigin(req);
  const body = await readJson<{ token: string; password?: string; open?: boolean }>(req);
  if (body.open === true) return openLink(req, d, body.token);
  await ipLimit(d, req, "unlock");
  const password = String(body.password ?? "");
  if (!password) throw new HttpError(400, "Enter the password you were given.");

  const id = isToken(body.token) ? await d.kv.get<string>(tokenKey(d, body.token)) : null;
  const failKey = `fail:share:${id}`;
  const lockMsg = (t: number) => `Too many incorrect passwords. This link is locked for ${minutes(t)}.`;
  if (id) await failGate(d, failKey, lockMsg);

  const r = id ? await d.kv.get<ShareRecord>(shareKey(id)) : null;
  const ok = await verifyPassword(password, r?.passwordHash ?? DUMMY_HASH);
  // the same answer for an unknown link, a wrong password and an expired or revoked share
  if (!r || !ok || r.expiresAt <= d.now()) {
    if (id) await recordFail(d, failKey, UNLOCK_FAILS, UNLOCK_LOCK);
    await sleep(d.failDelayMs);
    if (id) await failGate(d, failKey, lockMsg);
    throw new HttpError(401, DENIED);
  }
  await d.kv.del(failKey);
  await d.kv.set(shareKey(r.id), { ...r, views: r.views + 1, lastViewedAt: d.now() });
  return json(200, { id: r.id }, { "Set-Cookie": await startViewSession(req, d, r.id) });
}

/**
 * Opens a password-free link (the Experience Collection) with the link alone. Anything else (an unknown, revoked
 * or expired link, or a kind that needs a password) gets the same 401, records no failed attempt and adds no delay,
 * so trying it can't lock a password link; the viewer then shows the password form.
 */
async function openLink(req: Request, d: Deps, token: unknown) {
  await ipLimit(d, req, "open", OPEN_ATTEMPTS);
  const found = isToken(token) ? await d.kv.get<string>(tokenKey(d, token as string)) : null;
  const guest = !!found?.startsWith(GUEST);
  const id = guest ? found!.slice(GUEST.length) : found;
  const r = id ? await d.kv.get<ShareRecord>(shareKey(id)) : null;
  if (!r || !isOpenKind(r.kind) || r.expiresAt <= d.now()) throw new HttpError(401, "This link needs a password.", { reason: "password" });
  // a guest looking up their seat isn't the client opening the link, so it doesn't count as a view
  if (guest) return json(200, { id: r.id, guest: true }, { "Set-Cookie": await startViewSession(req, d, r.id, true) });
  await d.kv.set(shareKey(r.id), { ...r, views: r.views + 1, lastViewedAt: d.now() });
  return json(200, { id: r.id }, { "Set-Cookie": await startViewSession(req, d, r.id) });
}

// decrypted bundles are reused while the same function instance stays warm
const bundleCache = new Map<string, Buffer>();
const dropBundle = (id: string) => {
  for (const k of bundleCache.keys()) if (k.startsWith(`${id}:`)) bundleCache.delete(k);
};

/**
 * The share this viewer session may see right now: bound to that share, not expired, not revoked. A guest's session
 * (Find my seat) is refused like a lost one, except where the caller says guests may come in.
 */
async function liveShare(req: Request, d: Deps, guests = false) {
  const id = new URL(req.url).searchParams.get("id");
  if (!isId(id)) throw new HttpError(404, "This proposal link isn't valid.");
  const session = await requireViewer(req, d, id);
  if (session.guest && !guests) throw new HttpError(401, "This link only looks up seats.", { reason: "session" });
  const r = await d.kv.get<ShareRecord>(shareKey(id));
  if (!r) throw new HttpError(410, "This proposal is no longer available.", { reason: "gone" });
  if (r.expiresAt <= d.now()) throw new HttpError(410, "This proposal link has expired. Ask your planner for a new one.", { reason: "expired" });
  return { id, r, session };
}

async function viewable(req: Request, d: Deps, guests = false) {
  const { id, r, session } = await liveShare(req, d, guests);
  // keyed by version too: a portal refreshed through another instance has a newer updatedAt, so this one reloads it
  const key = `${id}:${r.updatedAt ?? 0}:${r.size ?? 0}`;
  let data = bundleCache.get(key);
  if (!data) {
    const enc = await d.files.get(filePath(id, "view"));
    if (!enc) throw new HttpError(410, "This proposal is no longer available.", { reason: "gone" });
    data = decrypt(d.env.fileKey, enc);
    dropBundle(id);
    bundleCache.set(key, data);
    if (bundleCache.size > 4) bundleCache.delete(bundleCache.keys().next().value as string);
  }
  return { r, session, bundle: unpack(data) };
}

export async function viewDoc(req: Request, d: Deps) {
  assertMethod(req, "GET");
  const { r, session, bundle } = await viewable(req, d, true);
  const h = bundle.header;
  // a guest gets the table to find their chair at, and never the names
  if (session.guest)
    return json(200, { guest: true, title: r.title, kind: r.kind, expiresAt: r.expiresAt, sessionEndsAt: Math.min(session.endsAt, r.expiresAt), design: cleanDesign(r.design) });
  return json(200, {
    client: r.client,
    title: r.title,
    kind: r.kind,
    expiresAt: r.expiresAt,
    sessionEndsAt: Math.min(session.endsAt, r.expiresAt),
    decision: r.decision ?? null,
    ...(r.kind === "portal" ? { answers: readAnswers(d, r) } : {}),
    ...(hasPicks(r.kind) ? { picks: readPicks(d, r) } : {}),
    ...(r.kind === "food-seating" ? { seats: readSeats(d, r), design: cleanDesign(r.design) } : {}),
    ...(h.kind === "pdf" ? { pages: h.pages.map(({ w, h: ht }) => ({ w, h: ht })) } : h.kind === "xlsx" ? { grid: h.grid } : { page: h.page }),
  });
}

export async function viewPage(req: Request, d: Deps) {
  assertMethod(req, "GET");
  const { bundle } = await viewable(req, d);
  const n = Number(new URL(req.url).searchParams.get("n"));
  const img = Number.isInteger(n) ? bundle.page(n) : null;
  if (!img) throw new HttpError(404, "That page doesn't exist.");
  return bytes(Buffer.from(img), "image/webp");
}

/** The client approves the proposal or asks for changes, from the shared page. Their planner sees it in the share list. */
export async function viewRespond(req: Request, d: Deps) {
  assertMethod(req, "POST");
  assertSameOrigin(req);
  await ipLimit(d, req, "respond");
  const { id, r } = await liveShare(req, d);
  const body = await readJson<{ kind: string; comment?: string }>(req);
  if (body.kind !== "approved" && body.kind !== "changes") throw new HttpError(400, "Choose whether to approve the proposal or ask for changes.");
  // plain text only: control characters (other than line breaks) are dropped, then it's trimmed and capped
  const comment = String(body.comment ?? "").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "").trim().slice(0, COMMENT_MAX);
  if (body.kind === "changes" && !comment) throw new HttpError(400, "Tell your planner what you'd like changed.");
  const decision: Decision = { kind: body.kind, at: d.now(), ...(comment ? { comment } : {}) };
  // re-read just before writing, so a view counted in between isn't lost
  const latest = (await d.kv.get<ShareRecord>(shareKey(id))) ?? r;
  await d.kv.set(shareKey(id), { ...latest, decision });
  return json(200, { decision });
}

/**
 * The family answers one of their portal's questionnaires. The same checks as viewRespond (a live session for this
 * share, from this site, rate-limited); answers are cleaned against the questions as shared, capped, and stored
 * encrypted. A later answer to the same questionnaire replaces the earlier one.
 */
export async function viewAnswers(req: Request, d: Deps) {
  assertMethod(req, "POST");
  assertSameOrigin(req);
  const { r, session, bundle } = await viewable(req, d, true);
  if (session.guest) return findSeat(req, d, r);
  if (hasPicks(r.kind)) return savePicks(req, d, r);
  if (r.kind === "food-seating") return saveSeats(req, d, r);
  await ipLimit(d, req, "answers");
  if (r.kind !== "portal" || bundle.header.kind !== "page") throw new HttpError(404, "This link doesn't take answers.");
  const body = await readJson<{ questionnaire?: unknown; answers?: unknown }>(req);
  const qid = typeof body.questionnaire === "string" ? body.questionnaire : "";
  const questions = portalQuestions(bundle.header.page, qid);
  if (!questions) throw new HttpError(404, "That questionnaire isn't part of this portal.");
  const answers = cleanAnswers(questions, body.answers);
  const at = d.now();
  // re-read just before writing, so a view or another answer in between isn't lost
  const latest = (await d.kv.get<ShareRecord>(shareKey(r.id))) ?? r;
  const all = { ...readAnswers(d, latest), [qid]: { answers, at } };
  const text = JSON.stringify(all);
  if (Buffer.byteLength(text) > ANSWERS_MAX_BYTES) throw new HttpError(413, "These answers are too long. Please shorten them.");
  await d.kv.set(shareKey(r.id), { ...latest, answersEnc: encrypt(d.env.fileKey, Buffer.from(text)).toString("base64") });
  return json(200, { answers, at });
}

/** experience picks save as the client goes (debounced in the browser), so they get a roomier hourly limit */
const PICK_SAVES = 400;

/**
 * The client's current Experience Collection picks and comments, sent whole; they replace what was saved. Same
 * checks as viewAnswers: a live session for this share, from this site, rate-limited.
 */
async function savePicks(req: Request, d: Deps, r: ShareRecord) {
  await ipLimit(d, req, "picks", PICK_SAVES);
  const body = await readJson<{ picks?: unknown }>(req);
  const picks = cleanPicks(body.picks);
  const text = JSON.stringify(picks);
  if (Buffer.byteLength(text) > PICKS_MAX_BYTES) throw new HttpError(413, "These comments are too long. Please shorten them.");
  const at = d.now();
  // re-read just before writing, so a view in between isn't lost
  const latest = (await d.kv.get<ShareRecord>(shareKey(r.id))) ?? r;
  await d.kv.set(shareKey(r.id), { ...latest, picksEnc: encrypt(d.env.fileKey, Buffer.from(text)).toString("base64"), picksAt: at });
  return json(200, { picks, at });
}

/** A guest looks up their own seat: only the matching guests and the people beside them, never the list. */
async function findSeat(req: Request, d: Deps, r: ShareRecord) {
  await ipLimit(d, req, "find", FINDS);
  const body = await readJson<{ find?: unknown }>(req);
  if (typeof body.find !== "string") throw new HttpError(401, "This link only looks up seats.", { reason: "session" });
  return json(200, { found: findSeats(readSeats(d, r), cleanDesign(r.design), body.find) });
}

/** The guest names at a Food Seating table, sent whole; they replace what was saved. Same checks and limit as savePicks. */
async function saveSeats(req: Request, d: Deps, r: ShareRecord) {
  await ipLimit(d, req, "picks", PICK_SAVES);
  const body = await readJson<{ seats?: unknown }>(req);
  const at = d.now();
  // re-read just before writing, so a view or a design change in between isn't lost
  const latest = (await d.kv.get<ShareRecord>(shareKey(r.id))) ?? r;
  // at most sixty names of forty characters, so there's no size left to check
  const seats = cleanSeats(body.seats, cleanDesign(latest.design));
  await d.kv.set(shareKey(r.id), { ...latest, seatsEnc: encrypt(d.env.fileKey, Buffer.from(JSON.stringify(seats))).toString("base64"), seatsAt: at });
  return json(200, { seats, at });
}

export async function viewLock(req: Request, d: Deps) {
  assertMethod(req, "POST");
  assertSameOrigin(req);
  return json(200, { ok: true }, { "Set-Cookie": await endViewSession(req, d) });
}
