import { dateParts, addDays, type IsoDate } from './dates';
import { applyBusinessDayRule, nextOccurrence, perMonth } from './enums';
import type { RecurringOperation } from './model';

type Schedule = Pick<
  RecurringOperation,
  'nextDueDate' | 'dayOfMonth' | 'endDate' | 'active' | 'businessDayRule' | 'frequency'
>;

/** Changer la date fixe aussi le jour du mois des échéances suivantes. */
export function withNextDueDate<T extends Pick<RecurringOperation, 'nextDueDate' | 'dayOfMonth'>>(
  recurring: T,
  nextDueDate: IsoDate,
): T {
  return { ...recurring, nextDueDate, dayOfMonth: dateParts(nextDueDate)[2] };
}

/**
 * Date à laquelle la prochaine opération passera vraiment : un samedi devient lundi
 * (ou vendredi pour un salaire). Le rythme, lui, reste calé sur la date prévue.
 */
export function nextEffectiveDate(recurring: Pick<Schedule, 'nextDueDate' | 'businessDayRule'>): IsoDate {
  return applyBusinessDayRule(recurring.businessDayRule, recurring.nextDueDate);
}

/** L'opération de la prochaine échéance doit-elle être créée (aujourd'hui ou avant) ? */
export function isDue(recurring: Schedule, today: IsoDate): boolean {
  return recurring.active && nextEffectiveDate(recurring) <= today;
}

/** Passe à l'échéance suivante (sans toucher au jour du mois d'origine). Après la date de fin, s'arrête. */
export function advance<T extends Schedule>(recurring: T): T {
  const nextDueDate = nextOccurrence(recurring.frequency, recurring.nextDueDate, recurring.dayOfMonth);
  const active = recurring.endDate !== null && nextDueDate > recurring.endDate ? false : recurring.active;
  return { ...recurring, nextDueDate, active };
}

/** Dates effectives des échéances à venir, de from à to inclus, sans rien modifier. */
export function occurrencesBetween(recurring: Schedule, from: IsoDate, to: IsoDate): IsoDate[] {
  if (!recurring.active) return [];

  // Quelques jours de marge : une échéance prévue après « to » peut être avancée avant (salaire du dimanche)
  const last = addDays(to, 5);
  const dates: IsoDate[] = [];
  for (
    let date = recurring.nextDueDate;
    date <= last && (recurring.endDate === null || date <= recurring.endDate);
    date = nextOccurrence(recurring.frequency, date, recurring.dayOfMonth)
  ) {
    const effective = applyBusinessDayRule(recurring.businessDayRule, date);
    if (effective >= from && effective <= to) dates.push(effective);
  }
  return dates;
}

/** Montant moyen par mois, signé : 100 € par trimestre font environ 33 € par mois. */
export function monthlyAmountCents(recurring: Pick<RecurringOperation, 'amountCents' | 'frequency'>): number {
  return phpRound(recurring.amountCents * perMonth(recurring.frequency));
}

/** round() de PHP : moitié loin de zéro (Math.round arrondit −2,5 à −2). */
export function phpRound(value: number): number {
  return Math.sign(value) * Math.round(Math.abs(value));
}
