import type { Debt, Id, Operation, SavingsGoal } from './model';

type Linked = Pick<Operation, 'amountCents' | 'debtId' | 'goalId'>;

/** Déjà remboursé : les opérations rattachées sont des dépenses (montants négatifs). */
export function repaidCents(debt: Pick<Debt, 'id'>, operations: readonly Linked[]): number {
  return operations.reduce((sum, op) => (op.debtId === debt.id ? sum - op.amountCents : sum), 0);
}

export function debtRemainingCents(
  debt: Pick<Debt, 'id' | 'amountCents'>,
  operations: readonly Linked[],
): number {
  return Math.max(0, debt.amountCents - repaidCents(debt, operations));
}

export function debtProgressPercent(
  debt: Pick<Debt, 'id' | 'amountCents'>,
  operations: readonly Linked[],
): number {
  return debt.amountCents > 0
    ? Math.min(100, Math.floor((repaidCents(debt, operations) * 100) / debt.amountCents))
    : 0;
}

/** Mis de côté : les versements sont des dépenses du compte (montants négatifs). */
export function savedCents(goal: Pick<SavingsGoal, 'id'>, operations: readonly Linked[]): number {
  const saved = operations.reduce((sum, op) => (op.goalId === goal.id ? sum - op.amountCents : sum), 0);
  return Math.max(0, saved);
}

export function goalRemainingCents(
  goal: Pick<SavingsGoal, 'id' | 'targetCents'>,
  operations: readonly Linked[],
): number {
  return Math.max(0, goal.targetCents - savedCents(goal, operations));
}

export function goalProgressPercent(
  goal: Pick<SavingsGoal, 'id' | 'targetCents'>,
  operations: readonly Linked[],
): number {
  return goal.targetCents > 0
    ? Math.min(100, Math.floor((savedCents(goal, operations) * 100) / goal.targetCents))
    : 0;
}

/** Sommes rattachées, par dette et par objectif, en une passe. */
export function linkedTotals(operations: readonly Linked[]): {
  debts: Map<Id, number>;
  goals: Map<Id, number>;
} {
  const debts = new Map<Id, number>();
  const goals = new Map<Id, number>();
  for (const op of operations) {
    if (op.debtId !== null) debts.set(op.debtId, (debts.get(op.debtId) ?? 0) - op.amountCents);
    if (op.goalId !== null) goals.set(op.goalId, (goals.get(op.goalId) ?? 0) - op.amountCents);
  }
  return { debts, goals };
}
