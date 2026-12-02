import { toDisplayDate, type IsoDate } from '../domain';

const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const roundEuros = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});

export interface MoneyOptions {
  signed?: boolean;
  round?: boolean;
}

/** 123456 → « 1 234,56 € » ; signé : « + 1 234,56 € » / « − 1 234,56 € ». */
export function money(cents: number, { signed = false, round = false }: MoneyOptions = {}): string {
  const formatter = round ? roundEuros : euros;
  if (!signed) return formatter.format(cents / 100);
  const sign = cents > 0 ? '+ ' : cents < 0 ? '− ' : '';
  return sign + formatter.format(Math.abs(cents) / 100);
}

/** Montant saisi (« 12,5 », « 1 200.40 ») → centimes. null si invalide. */
export function parseEuros(input: string): number | null {
  const clean = input.replace(/[\s\u00a0\u202f€]/g, '').replace(',', '.');
  const match = /^(\d{1,9})(?:\.(\d{0,2}))?$/.exec(clean);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

/** Centimes → valeur d'un champ de saisie (« 12,50 »). */
export const centsToInput = (cents: number | null): string =>
  cents === null ? '' : (Math.abs(cents) / 100).toFixed(2).replace('.', ',').replace(/,00$/, '');

const formatters = new Map<string, Intl.DateTimeFormat>();
function dateFormatter(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = JSON.stringify(options);
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('fr-FR', { ...options, timeZone: 'UTC' });
    formatters.set(key, formatter);
  }
  return formatter;
}

const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export const formatDate = (
  date: IsoDate,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' },
): string => dateFormatter(options).format(toDisplayDate(date));

/** « octobre 2026 » */
export const monthYear = (date: IsoDate): string => formatDate(date, { month: 'long', year: 'numeric' });
export const MonthYear = (date: IsoDate): string => capitalize(monthYear(date));
/** « oct. 2026 » */
export const shortMonthYear = (date: IsoDate): string =>
  formatDate(date, { month: 'short', year: 'numeric' });
/** « 5 novembre » */
export const dayMonth = (date: IsoDate): string => formatDate(date, { day: 'numeric', month: 'long' });
/** « Mercredi 28 octobre » */
export const weekdayDayMonth = (date: IsoDate): string =>
  capitalize(formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' }));

export const formatTimestamp = (iso: string): string =>
  new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(iso));

export const percent = (value: number): string =>
  new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(value) + ' %';
