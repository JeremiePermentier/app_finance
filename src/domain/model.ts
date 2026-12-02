import type { IsoDate } from './dates';
import type { BusinessDayRule, OperationCategory, RecurrenceFrequency, WidgetColor } from './enums';

/** Identifiant attribué par le stockage (auto-incrément). */
export type Id = number;

/** Compte bancaire. Son solde = solde d'ouverture + somme de ses opérations. */
export interface BankAccount {
  id: Id;
  name: string;
  openingBalanceCents: number;
  color: WidgetColor;
  createdAt: string;
}

/**
 * Opération : dépense (montant négatif) ou revenu (positif).
 * Rattachée à une dette, c'est un remboursement ; à un objectif, de l'argent mis de côté.
 */
export interface Operation {
  id: Id;
  accountId: Id;
  label: string;
  amountCents: number;
  date: IsoDate;
  category: OperationCategory;
  /** Créée automatiquement par cette opération récurrente */
  recurringId: Id | null;
  debtId: Id | null;
  goalId: Id | null;
  createdAt: string;
}

/** Opération qui revient (salaire, loyer, abonnement, remboursement, épargne…). */
export interface RecurringOperation {
  id: Id;
  accountId: Id;
  label: string;
  amountCents: number;
  category: OperationCategory;
  frequency: RecurrenceFrequency;
  /** Prochaine échéance, à la date prévue (avant décalage au jour ouvré). */
  nextDueDate: IsoDate;
  /** Jour du mois d'origine, gardé d'une échéance à l'autre (31 → 28 février → 31 mars). */
  dayOfMonth: number;
  /** Dernière échéance possible ; au-delà, plus rien n'est créé. */
  endDate: IsoDate | null;
  active: boolean;
  businessDayRule: BusinessDayRule;
  debtId: Id | null;
  goalId: Id | null;
  createdAt: string;
}

/** Ce que je dois rembourser. Le taux ne sert qu'aux estimations. */
export interface Debt {
  id: Id;
  name: string;
  creditor: string | null;
  amountCents: number;
  /** Taux annuel en pourcentage (3.5 pour 3,5 %) */
  annualRate: number;
  monthlyPaymentCents: number | null;
  createdAt: string;
}

/** Objectif d'épargne : mettre de côté pour un achat. */
export interface SavingsGoal {
  id: Id;
  name: string;
  emoji: string | null;
  targetCents: number;
  targetDate: IsoDate | null;
  color: WidgetColor;
  /** Achat fait : l'objectif sort de la liste des objectifs en cours */
  completedAt: string | null;
  createdAt: string;
}

/** Une entité pas encore enregistrée. */
export type New<T extends { id: Id }> = Omit<T, 'id'> & { id?: Id };

/**
 * Montant signé à partir d'un montant positif et d'un sens (dépense ou revenu) :
 * les formulaires saisissent les deux séparément, dans n'importe quel ordre.
 */
export const signedAmount = (magnitudeCents: number, income: boolean): number =>
  income ? Math.abs(magnitudeCents) : -Math.abs(magnitudeCents);
