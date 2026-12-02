/**
 * Dates calendaires au format ISO « AAAA-MM-JJ », sans heure ni fuseau.
 * Les chaînes se comparent directement (« 2026-01-31 » < « 2026-02-01 »).
 * Les calculs passent par UTC : aucun décalage d'heure d'été possible.
 */
export type IsoDate = string;

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

const pad = (n: number, size = 2): string => String(n).padStart(size, '0');

export function isIsoDate(value: unknown): value is IsoDate {
  if (typeof value !== 'string') return false;
  const match = ISO.exec(value);
  if (!match) return false;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

export function isoDate(year: number, month: number, day: number): IsoDate {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

export function dateParts(date: IsoDate): [year: number, month: number, day: number] {
  return [Number(date.slice(0, 4)), Number(date.slice(5, 7)), Number(date.slice(8, 10))];
}

function toUtc(date: IsoDate): number {
  const [y, m, d] = dateParts(date);
  return Date.UTC(y, m - 1, d);
}

function fromUtc(ms: number): IsoDate {
  const dt = new Date(ms);
  return isoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function addDays(date: IsoDate, days: number): IsoDate {
  return fromUtc(toUtc(date) + days * 86_400_000);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Jour de la semaine ISO : 1 = lundi … 7 = dimanche (format('N') en PHP). */
export function isoWeekday(date: IsoDate): number {
  const day = new Date(toUtc(date)).getUTCDay();
  return day === 0 ? 7 : day;
}

export function firstOfMonth(date: IsoDate): IsoDate {
  const [y, m] = dateParts(date);
  return isoDate(y, m, 1);
}

export function lastOfMonth(date: IsoDate): IsoDate {
  const [y, m] = dateParts(date);
  return isoDate(y, m, daysInMonth(y, m));
}

/** modify('first day of this month')->modify('+N months') */
export function firstOfMonthPlus(date: IsoDate, months: number): IsoDate {
  const [y, m] = dateParts(date);
  const index = y * 12 + (m - 1) + months;
  return isoDate(Math.floor(index / 12), (index % 12) + 1, 1);
}

/** Différence en jours (b − a). */
export function daysBetween(a: IsoDate, b: IsoDate): number {
  return Math.round((toUtc(b) - toUtc(a)) / 86_400_000);
}

/** La date du jour, dans le fuseau de l'appareil. */
export function todayIso(now: Date = new Date()): IsoDate {
  return isoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** Pour l'affichage avec Intl (à midi UTC : la même date dans tous les fuseaux d'Europe). */
export function toDisplayDate(date: IsoDate): Date {
  return new Date(toUtc(date) + 12 * 3_600_000);
}

export const minDate = (a: IsoDate, b: IsoDate): IsoDate => (a < b ? a : b);
export const maxDate = (a: IsoDate, b: IsoDate): IsoDate => (a > b ? a : b);
