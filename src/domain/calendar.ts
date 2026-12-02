import { addDays, isoDate, isoWeekday, type IsoDate } from './dates';

/**
 * Jours ouvrés bancaires en France : ni samedi, ni dimanche, ni jour férié.
 * Un prélèvement prévu un jour non ouvré passe au jour ouvré suivant ; un salaire, au précédent.
 */
const cache = new Map<number, Map<IsoDate, string>>();

/** Dimanche de Pâques (calendrier grégorien, algorithme de Meeus). */
function easter(year: number): IsoDate {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return isoDate(year, month, day);
}

/** Les onze jours fériés nationaux de l'année, triés par date. */
function holidays(year: number): Map<IsoDate, string> {
  const cached = cache.get(year);
  if (cached) return cached;

  const sunday = easter(year);
  const entries: Array<[IsoDate, string]> = [
    [isoDate(year, 1, 1), "Jour de l'an"],
    [addDays(sunday, 1), 'Lundi de Pâques'],
    [isoDate(year, 5, 1), 'Fête du Travail'],
    [isoDate(year, 5, 8), 'Victoire 1945'],
    [addDays(sunday, 39), 'Ascension'],
    [addDays(sunday, 50), 'Lundi de Pentecôte'],
    [isoDate(year, 7, 14), 'Fête nationale'],
    [isoDate(year, 8, 15), 'Assomption'],
    [isoDate(year, 11, 1), 'Toussaint'],
    [isoDate(year, 11, 11), 'Armistice 1918'],
    [isoDate(year, 12, 25), 'Noël'],
  ];
  entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const map = new Map(entries);
  cache.set(year, map);
  return map;
}

const yearOf = (date: IsoDate): number => Number(date.slice(0, 4));

export const BankCalendar = {
  holidays(year: number): Record<IsoDate, string> {
    return Object.fromEntries(holidays(year));
  },

  holidayName(date: IsoDate): string | null {
    return holidays(yearOf(date)).get(date) ?? null;
  },

  isBusinessDay(date: IsoDate): boolean {
    return isoWeekday(date) < 6 && !holidays(yearOf(date)).has(date);
  },

  nextBusinessDay(date: IsoDate): IsoDate {
    while (!BankCalendar.isBusinessDay(date)) date = addDays(date, 1);
    return date;
  },

  previousBusinessDay(date: IsoDate): IsoDate {
    while (!BankCalendar.isBusinessDay(date)) date = addDays(date, -1);
    return date;
  },
};
