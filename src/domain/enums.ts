import { BankCalendar } from './calendar';
import { addDays, dateParts, daysInMonth, firstOfMonthPlus, isoDate, type IsoDate } from './dates';

// ——— Catégories ———

/** Catégorie d'une opération bancaire. Devinée à partir du libellé quand elle n'est pas choisie. */
export const OPERATION_CATEGORIES = [
  'income',
  'housing',
  'groceries',
  'transport',
  'subscriptions',
  'bills',
  'bank_fees',
  'health',
  'leisure',
  'shopping',
  'savings',
  'repayment',
  'other',
] as const;
export type OperationCategory = (typeof OPERATION_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<OperationCategory, string> = {
  income: 'Revenus',
  housing: 'Logement',
  groceries: 'Courses',
  transport: 'Transport',
  subscriptions: 'Abonnements',
  bills: 'Factures',
  bank_fees: 'Frais bancaires',
  health: 'Santé',
  leisure: 'Loisirs',
  shopping: 'Achats',
  savings: 'Épargne',
  repayment: 'Remboursements',
  other: 'Divers',
};

export const CATEGORY_EMOJIS: Record<OperationCategory, string> = {
  income: '💶',
  housing: '🏠',
  groceries: '🛒',
  transport: '🚗',
  subscriptions: '📺',
  bills: '💡',
  bank_fees: '🏦',
  health: '🩺',
  leisure: '🎉',
  shopping: '🛍️',
  savings: '🐷',
  repayment: '🤝',
  other: '📦',
};

export const isOperationCategory = (value: unknown): value is OperationCategory =>
  typeof value === 'string' && (OPERATION_CATEGORIES as readonly string[]).includes(value);

// ——— Fréquences ———

export const RECURRENCE_FREQUENCIES = ['daily', 'weekly', 'monthly', 'quarterly', 'yearly'] as const;
export type RecurrenceFrequency = (typeof RECURRENCE_FREQUENCIES)[number];

export const FREQUENCY_LABELS: Record<RecurrenceFrequency, string> = {
  daily: 'Chaque jour',
  weekly: 'Chaque semaine',
  monthly: 'Chaque mois',
  quarterly: 'Chaque trimestre',
  yearly: 'Chaque année',
};

export const isRecurrenceFrequency = (value: unknown): value is RecurrenceFrequency =>
  typeof value === 'string' && (RECURRENCE_FREQUENCIES as readonly string[]).includes(value);

/**
 * Échéance suivante. Les mois gardent le jour d'origine quand il existe :
 * un prélèvement du 31 tombe le 28 (ou 29) février, puis revient au 31 mars.
 */
export function nextOccurrence(frequency: RecurrenceFrequency, date: IsoDate, dayOfMonth: number): IsoDate {
  if (frequency === 'daily') return addDays(date, 1);
  if (frequency === 'weekly') return addDays(date, 7);

  const months = frequency === 'monthly' ? 1 : frequency === 'quarterly' ? 3 : 12;
  const [y, m] = dateParts(firstOfMonthPlus(date, months));
  return isoDate(y, m, Math.min(dayOfMonth, daysInMonth(y, m)));
}

/** Nombre moyen d'échéances par mois, pour ramener un montant au mois. */
export function perMonth(frequency: RecurrenceFrequency): number {
  switch (frequency) {
    case 'daily':
      return 365 / 12;
    case 'weekly':
      return 52 / 12;
    case 'monthly':
      return 1;
    case 'quarterly':
      return 1 / 3;
    case 'yearly':
      return 1 / 12;
  }
}

// ——— Règle de jour ouvré ———

/** Que faire d'une échéance qui tombe un week-end ou un jour férié. */
export const BUSINESS_DAY_RULES = ['next', 'previous', 'exact'] as const;
export type BusinessDayRule = (typeof BUSINESS_DAY_RULES)[number];

export const BUSINESS_DAY_RULE_LABELS: Record<BusinessDayRule, string> = {
  next: 'Jour ouvré suivant (prélèvements)',
  previous: 'Jour ouvré précédent (salaires)',
  exact: 'Garder la date, même un week-end',
};

export const isBusinessDayRule = (value: unknown): value is BusinessDayRule =>
  typeof value === 'string' && (BUSINESS_DAY_RULES as readonly string[]).includes(value);

export function applyBusinessDayRule(rule: BusinessDayRule, date: IsoDate): IsoDate {
  switch (rule) {
    case 'next':
      return BankCalendar.nextBusinessDay(date);
    case 'previous':
      return BankCalendar.previousBusinessDay(date);
    case 'exact':
      return date;
  }
}

/** Règle par défaut : un revenu arrive avant le week-end, une dépense part après. */
export const defaultBusinessDayRule = (income: boolean): BusinessDayRule => (income ? 'previous' : 'next');

// ——— Couleurs ———

export const WIDGET_COLORS = ['plum', 'teal', 'coral', 'sky', 'mint', 'sun', 'ink'] as const;
export type WidgetColor = (typeof WIDGET_COLORS)[number];

export const COLOR_LABELS: Record<WidgetColor, string> = {
  plum: 'Prune',
  teal: 'Sarcelle',
  coral: 'Corail',
  sky: 'Ciel',
  mint: 'Menthe',
  sun: 'Soleil',
  ink: 'Encre',
};

export const isWidgetColor = (value: unknown): value is WidgetColor =>
  typeof value === 'string' && (WIDGET_COLORS as readonly string[]).includes(value);
