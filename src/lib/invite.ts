// The RSVP invitation's designed parts: the drawn designs, per-function details (time, venue, address, map link),
// a countdown and "Add to calendar" files. Pure, so invite.test.ts checks it; server/rsvp.ts keeps its own copy of
// the checks (it can't import src/), so keep them in step.
import type { FunctionDetails, InviteDesign } from "../types";

export const INVITE_DESIGNS: { id: InviteDesign; label: string; hint: string }[] = [
  { id: "kasavu", label: "Kasavu", hint: "Ivory and gold, like a Kerala kasavu border" },
  { id: "floral", label: "Floral", hint: "Soft flowers in the corners" },
  { id: "temple", label: "Temple", hint: "A gold temple arch and lamps" },
  { id: "minimal", label: "Minimal", hint: "Clean lines and lots of space" },
];

export const isTime = (s: unknown): s is string => typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/** only Google Maps links, over https (mirrors server/rsvp.ts isMapUrl) */
export const isMapUrl = (s: unknown): s is string =>
  typeof s === "string" && s.length <= 500 && /^https:\/\/((www\.)?google\.[a-z.]{2,8}\/maps|maps\.google\.[a-z.]{2,8}|maps\.app\.goo\.gl|goo\.gl\/maps)([/?#]|$)/i.test(s) && !/[\s"'<>]/.test(s);

/** a function's details as sent to the server: only what's set and valid */
export function cleanDetails(d: FunctionDetails | undefined): FunctionDetails {
  if (!d) return {};
  const t = (s: string | undefined, n: number) => s?.trim().slice(0, n) ?? "";
  return {
    ...(isTime(d.time) ? { time: d.time } : {}),
    ...(t(d.venueName, 120) ? { venueName: t(d.venueName, 120) } : {}),
    ...(t(d.address, 300) ? { address: t(d.address, 300) } : {}),
    ...(isMapUrl(d.map?.trim()) ? { map: d.map!.trim() } : {}),
  };
}

/** "6:30 pm" */
export function timeLabel(t: string | undefined): string {
  if (!isTime(t)) return "";
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
}

/** whole days from today to a date (YYYY-MM-DD); negative once it has passed */
export function daysUntil(date: string, today: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/**
 * An .ics calendar file for one function. With a time, a 3-hour event in India time (UTC+5:30); without, an
 * all-day event. Lines are CRLF, as the format asks.
 */
export function icsFor(e: { uid: string; title: string; date: string; time?: string; place?: string; details?: string }, now = new Date()): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Event Bridge//RSVP//EN", "CALSCALE:GREGORIAN", "BEGIN:VEVENT", `UID:${e.uid}`, `DTSTAMP:${stamp(now)}`];
  if (isTime(e.time)) {
    const start = new Date(`${e.date}T${e.time}:00+05:30`);
    const end = new Date(start.getTime() + 3 * 3_600_000);
    lines.push(`DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`);
  } else {
    const d = e.date.replace(/-/g, "");
    const next = new Date(Date.parse(`${e.date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10).replace(/-/g, "");
    lines.push(`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${next}`);
  }
  lines.push(`SUMMARY:${icsText(e.title)}`);
  if (e.place) lines.push(`LOCATION:${icsText(e.place)}`);
  if (e.details) lines.push(`DESCRIPTION:${icsText(e.details)}`);
  lines.push("END:VEVENT", "END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}
