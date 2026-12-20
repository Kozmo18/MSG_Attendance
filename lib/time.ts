export const TZ = "Africa/Khartoum";
// Khartoum is UTC+2 all year (no DST).
const OFFSET = "+02:00";

export function todayKhartoum(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

export function fmtTime(ts?: string | null): string {
  if (!ts) return "—";
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(ts));
}

export function fmtDateTime(ts?: string | null): string {
  if (!ts) return "—";
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(ts));
}

export function fmtDate(date: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "2-digit", month: "short", year: "numeric" }).format(new Date(`${date}T00:00:00Z`));
}

export function fmtMinutes(m?: number | null): string {
  if (!m) return "0h 00m";
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

export function isFriday(date: string): boolean {
  return new Date(`${date}T00:00:00Z`).getUTCDay() === 5;
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function isValidDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

/** Local Khartoum wall-clock time on a work date -> ISO string with explicit offset. */
export function khartoumTimestamp(date: string, time: string): string {
  return `${date}T${time.length === 5 ? `${time}:00` : time}${OFFSET}`;
}

export function dayStart(date: string) { return `${date}T00:00:00${OFFSET}`; }
export function dayEnd(date: string) { return `${addDays(date, 1)}T00:00:00${OFFSET}`; }

export function currentMonth(): string { return todayKhartoum().slice(0, 7); }
export function isValidMonth(v: unknown): v is string { return typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v); }
export function monthBounds(month: string): { first: string; last: string } {
  const first = `${month}-01`;
  const d = new Date(`${first}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0);
  return { first, last: d.toISOString().slice(0, 10) };
}
export function shiftMonth(month: string, n: number): string {
  const d = new Date(`${month}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
}
export function monthLabel(month: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${month}-01T00:00:00Z`));
}
/** Paid overtime in minutes = overtime minutes x rate (1.5 normal days, 2 on Fridays). */
export function paidMinutes(overtime: number, multiplier: number): number { return Math.round(overtime * Number(multiplier)); }
/** Working days (Sat-Thu) inside a leave range. */
export function leaveDays(start: string, end: string): number {
  let n = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) if (!isFriday(d)) n++;
  return n;
}
export function hours(m: number): string { return (m / 60).toFixed(2); }

/** An IN older than this with no OUT is a forgotten sign-out, not someone still on site. Covers night and double shifts. */
export const STALE_HOURS = 30;           // must match app.max_session_length() in the database
export const AMBIGUOUS_FROM_HOURS = 14;  // normal shift + overtime; beyond this the gate asks IN or OUT
export function isStale(sinceIso: string): boolean { return Date.now() - new Date(sinceIso).getTime() > STALE_HOURS * 3600_000; }
export function khartoumDay(iso: string): string { return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(iso)); }
<<<<<<< HEAD

export function shortDay(date: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "2-digit" }).format(new Date(`${date}T00:00:00Z`));
}
export function dayNumber(date: string): string { return String(Number(date.slice(8, 10))); }
=======
>>>>>>> d328ae022601ce40b31a090d1ad3ceff9f517666
