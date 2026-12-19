import { addMonths, format, parseISO, startOfMonth } from "date-fns";

export function peso(n: number): string {
  const v = Number.isFinite(n) ? n : 0;
  const sign = v < 0 ? "−" : "";
  return `${sign}₱${Math.abs(v).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function num(n: number): string {
  return Number.isFinite(n) ? n.toLocaleString("en-PH", { maximumFractionDigits: 2 }) : "0";
}

export function todayISO(): string {
  return format(new Date(), "yyyy-MM-dd");
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = parseISO(iso);
  return Number.isNaN(d.getTime()) ? "—" : format(d, "MMM d, yyyy");
}

export function fmtPeriod(from: string, to: string): string {
  const a = parseISO(from);
  const sameYear = from.slice(0, 4) === to.slice(0, 4) && !Number.isNaN(a.getTime());
  return `${sameYear ? format(a, "MMM d") : fmtDate(from)} – ${fmtDate(to)}`;
}

/** "2026-12" for a date string. */
export function monthKey(iso: string | null | undefined): string {
  return iso ? iso.slice(0, 7) : "";
}

export function currentMonthKey(): string {
  return format(new Date(), "yyyy-MM");
}

export function fmtMonth(key: string): string {
  const d = parseISO(`${key}-01`);
  return Number.isNaN(d.getTime()) ? key : format(d, "MMMM yyyy");
}

export function addMonthsISO(iso: string, months: number): string {
  return format(addMonths(parseISO(iso), months), "yyyy-MM-dd");
}

export function firstOfMonthISO(offsetMonths = 0): string {
  return format(addMonths(startOfMonth(new Date()), offsetMonths), "yyyy-MM-dd");
}

export function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

export function shouldShowBackupReminder(lastBackupAt: string | null, hasRecords: boolean): boolean {
  return hasRecords && (!lastBackupAt || daysSince(lastBackupAt) >= 14);
}

export function newId(): string {
  return crypto.randomUUID();
}
