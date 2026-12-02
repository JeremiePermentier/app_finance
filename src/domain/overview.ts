import { addDays, firstOfMonth, lastOfMonth, type IsoDate } from './dates';
import { activeRecurrings, sortAccountsByName, type FinanceData } from './data';
import { MonthlyBudget } from './budget';
import { planForDebt, type DebtPlanView, type DebtSnapshot } from './debtPlanner';
import type { OperationCategory } from './enums';
import { balanceForecast, balances, forecastEvents, sum, type BalanceForecast } from './forecast';
import type { Debt, Id, Operation, RecurringOperation, SavingsGoal } from './model';
import {
  debtProgressPercent,
  debtRemainingCents,
  goalProgressPercent,
  goalRemainingCents,
  repaidCents,
  savedCents,
} from './progress';
import { monthlyAmountCents } from './recurring';
import { planForGoal, type GoalPlan } from './savingsPlanner';

/** Entrées, dépenses et épargne entre deux dates incluses. */
export function totalsBetween(
  operations: readonly Operation[],
  from: IsoDate,
  to: IsoDate,
): { income: number; expenses: number; saved: number } {
  const totals = { income: 0, expenses: 0, saved: 0 };
  for (const op of operations) {
    if (op.date < from || op.date > to) continue;
    if (op.amountCents > 0) totals.income += op.amountCents;
    else if (op.goalId === null) totals.expenses -= op.amountCents;
    else totals.saved -= op.amountCents;
  }
  return totals;
}

/** Dépenses par catégorie (hors épargne), la plus grosse d'abord. */
export function spendingByCategory(
  operations: readonly Operation[],
  from: IsoDate,
  to: IsoDate,
): Map<OperationCategory, number> {
  const spent = new Map<OperationCategory, number>();
  for (const op of operations) {
    if (op.date < from || op.date > to || op.amountCents >= 0 || op.goalId !== null) continue;
    spent.set(op.category, (spent.get(op.category) ?? 0) - op.amountCents);
  }
  return new Map([...spent].sort((a, b) => b[1] - a[1]));
}

export interface SpendingRow {
  category: OperationCategory;
  /** dépensé + prévu */
  cents: number;
  planned: number;
}

/**
 * Dépenses par catégorie entre deux dates incluses, la plus grosse d'abord.
 * Avec « today », les automatisations encore à venir d'ici « to » comptent aussi (planned) :
 * on voit ce que le mois coûtera, pas seulement ce qu'il a déjà coûté.
 */
export function spending(
  data: Pick<FinanceData, 'operations' | 'recurrings'>,
  from: IsoDate,
  to: IsoDate,
  today: IsoDate | null = null,
): SpendingRow[] {
  const spent = spendingByCategory(data.operations, from, to);

  const planned = new Map<OperationCategory, number>();
  // Les échéances d'aujourd'hui sont déjà des opérations : voir runRecurring
  const events =
    today !== null ? forecastEvents(data.operations, data.recurrings, addDays(today, 1), to) : [];
  for (const event of events) {
    const recurring = event.recurring;
    // L'épargne n'est pas une dépense (comme dans spendingByCategory)
    if (recurring === null || event.amount >= 0 || recurring.goalId !== null) continue;
    planned.set(recurring.category, (planned.get(recurring.category) ?? 0) - event.amount);
  }

  const categories = new Set<OperationCategory>([...spent.keys(), ...planned.keys()]);
  const rows = [...categories].map((category) => ({
    category,
    cents: (spent.get(category) ?? 0) + (planned.get(category) ?? 0),
    planned: planned.get(category) ?? 0,
  }));
  return rows.sort((a, b) => b.cents - a.cents);
}

/** Versements automatiques par mois, par dette et par objectif (montants positifs). */
export function automatedMonthly(recurrings: readonly RecurringOperation[]): {
  debts: Map<Id, number>;
  goals: Map<Id, number>;
} {
  const debts = new Map<Id, number>();
  const goals = new Map<Id, number>();
  for (const recurring of activeRecurrings(recurrings)) {
    if (recurring.debtId !== null)
      debts.set(recurring.debtId, (debts.get(recurring.debtId) ?? 0) - monthlyAmountCents(recurring));
    if (recurring.goalId !== null)
      goals.set(recurring.goalId, (goals.get(recurring.goalId) ?? 0) - monthlyAmountCents(recurring));
  }
  return { debts, goals };
}

export interface DebtView extends DebtSnapshot {
  debt: Debt;
  repaidCents: number;
  progressPercent: number;
  isRepaid: boolean;
}

export const debtView = (debt: Debt, operations: readonly Operation[]): DebtView => {
  const remainingCents = debtRemainingCents(debt, operations);
  return {
    debt,
    id: debt.id,
    name: debt.name,
    annualRate: debt.annualRate,
    monthlyPaymentCents: debt.monthlyPaymentCents,
    remainingCents,
    repaidCents: repaidCents(debt, operations),
    progressPercent: debtProgressPercent(debt, operations),
    isRepaid: remainingCents === 0,
  };
};

/** Toutes les dettes : en cours d'abord, la plus petite d'abord. */
export function debtViews(data: Pick<FinanceData, 'debts' | 'operations'>): DebtView[] {
  return [...data.debts]
    .sort((a, b) => a.id - b.id)
    .map((debt) => debtView(debt, data.operations))
    .sort((a, b) => Number(a.isRepaid) - Number(b.isRepaid) || a.remainingCents - b.remainingCents);
}

export type DebtRow = DebtView & DebtPlanView;

/** Les dettes avec leur plan au rythme automatique (ou au versement prévu). */
export function debtRows(data: FinanceData, today: IsoDate, includeRepaid = false): DebtRow[] {
  const automated = automatedMonthly(data.recurrings).debts;
  return debtViews(data)
    .filter((view) => includeRepaid || !view.isRepaid)
    .map((view) => ({ ...view, ...planForDebt(view, automated.get(view.id) ?? 0, today) }));
}

export const remainingOf = (rows: readonly { remainingCents: number }[]): number =>
  sum(rows.map((row) => row.remainingCents));

export interface GoalView {
  goal: SavingsGoal;
  savedCents: number;
  remainingCents: number;
  progressPercent: number;
  isReached: boolean;
  isCompleted: boolean;
}

export const goalView = (goal: SavingsGoal, operations: readonly Operation[]): GoalView => {
  const remainingCents = goalRemainingCents(goal, operations);
  return {
    goal,
    savedCents: savedCents(goal, operations),
    remainingCents,
    progressPercent: goalProgressPercent(goal, operations),
    isReached: remainingCents === 0,
    isCompleted: goal.completedAt !== null,
  };
};

export type GoalRow = GoalView & GoalPlan & { automated: number };

/** Les objectifs (en cours ou achetés), le plus avancé d'abord, avec leur plan. */
export function goalRows(data: FinanceData, today: IsoDate, completed = false): GoalRow[] {
  const automated = automatedMonthly(data.recurrings).goals;
  return [...data.goals]
    .filter((goal) => (goal.completedAt !== null) === completed)
    .sort((a, b) => a.id - b.id)
    .map((goal) => {
      const view = goalView(goal, data.operations);
      const monthly = automated.get(goal.id) ?? 0;
      return {
        ...view,
        automated: monthly,
        ...planForGoal(view.remainingCents, goal.targetDate, monthly, today),
      };
    })
    .sort((a, b) => b.progressPercent - a.progressPercent);
}

export interface Dashboard {
  total: number;
  forecast: BalanceForecast;
  month: IsoDate;
  totals: { income: number; expenses: number; saved: number };
  spending: SpendingRow[];
  budget: MonthlyBudget;
  debts: DebtRow[];
  debtsRemaining: number;
  goals: GoalRow[];
}

/** Les finances en un coup d'œil. null : aucun compte, rien à montrer. */
export function dashboard(data: FinanceData, today: IsoDate, forecastDays = 30): Dashboard | null {
  if (sortAccountsByName(data.accounts).length === 0) return null;

  const monthStart = firstOfMonth(today);
  const monthEnd = lastOfMonth(today);
  const debts = debtRows(data, today);

  return {
    total: sum(balances(data.accounts, data.operations, today).values()),
    forecast: balanceForecast(data, today, forecastDays),
    month: monthStart,
    totals: totalsBetween(data.operations, monthStart, monthEnd),
    spending: spending(data, monthStart, monthEnd, today),
    budget: MonthlyBudget.fromRecurring(data.recurrings),
    debts,
    debtsRemaining: remainingOf(debts),
    goals: goalRows(data, today),
  };
}
