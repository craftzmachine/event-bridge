const pad = (n: number) => String(n).padStart(2, "0");
/** the local date as YYYY-MM-DD (toISOString would give the UTC one) */
export const todayISO = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(new Date(`${s}T00:00:00`).getTime());
export const addDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return todayISO(d);
};
export const daysBetween = (from: string, to: string) => Math.round((new Date(`${to}T00:00:00`).getTime() - new Date(`${from}T00:00:00`).getTime()) / 86_400_000);

/** "Sun 14 Feb", with the year once that could be misread (more than nine months away) */
export function shortDate(iso: string, today = todayISO()): string {
  if (!isDate(iso)) return "";
  const d = new Date(`${iso}T00:00:00`);
  const s = `${d.toLocaleString("en-GB", { weekday: "short" })} ${d.getDate()} ${d.toLocaleString("en-GB", { month: "short" })}`;
  return Math.abs(daysBetween(today, iso)) < 270 ? s : `${s} ${iso.slice(0, 4)}`;
}

/** "Today", "In 12 days", "On now", "3 days ago" */
export function countdown(start: string, end: string, today = todayISO()): string {
  if (!start) return "No date yet";
  const d = daysBetween(today, start);
  if (d === 0) return "Today";
  if (d === 1) return "Tomorrow";
  if (d > 1) return `In ${d} days`;
  const last = daysBetween(end || start, today);
  if (last <= 0) return "On now";
  return last === 1 ? "Yesterday" : `${last} days ago`;
}
