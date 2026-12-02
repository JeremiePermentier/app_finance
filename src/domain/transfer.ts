import type { IsoDate } from './dates';
import type { OperationCategory } from './enums';
import type { Debt, Id, New, Operation, RecurringOperation, SavingsGoal } from './model';
import { withNextDueDate } from './recurring';

export interface TransferInput {
  accountId: Id;
  /** Montant positif */
  amountCents: number;
  date: IsoDate;
  /** Automatiser chaque mois */
  monthly: boolean;
}

export type TransferTarget = { kind: 'debt'; debt: Debt } | { kind: 'goal'; goal: SavingsGoal };

export interface TransferPlan {
  operation: New<Operation> | null;
  recurring: New<RecurringOperation> | null;
  /** Doublons d'automatisation à arrêter */
  deactivate: RecurringOperation[];
  message: string;
}

/**
 * Remboursement de dette ou versement vers un objectif : une opération tout de suite,
 * ou une opération récurrente mensuelle (l'automatisation).
 * Une seule automatisation par dette ou objectif : en programmer une nouvelle remplace l'actuelle.
 * Après enregistrement, lancer runRecurring : une première échéance passée crée l'opération tout de suite.
 */
export function planTransfer(
  transfer: TransferInput,
  target: TransferTarget,
  recurrings: readonly RecurringOperation[],
  now: string = new Date().toISOString(),
): TransferPlan {
  const isDebt = target.kind === 'debt';
  const entity = target.kind === 'debt' ? target.debt : target.goal;
  const label = (isDebt ? 'Remboursement · ' : 'Épargne · ') + entity.name;
  const category: OperationCategory = isDebt ? 'repayment' : 'savings';
  const link = { debtId: isDebt ? entity.id : null, goalId: isDebt ? null : entity.id };

  if (transfer.monthly) {
    const existing = recurrings
      .filter((r) => r.active && (isDebt ? r.debtId === entity.id : r.goalId === entity.id))
      .sort((a, b) => a.id - b.id);
    const base: New<RecurringOperation> = existing[0] ?? {
      accountId: transfer.accountId,
      label,
      amountCents: 0,
      category,
      frequency: 'monthly',
      nextDueDate: transfer.date,
      dayOfMonth: 1,
      endDate: null,
      active: true,
      businessDayRule: 'next',
      ...link,
      createdAt: now,
    };
    const recurring = withNextDueDate(
      {
        ...base,
        accountId: transfer.accountId,
        label,
        category,
        frequency: 'monthly' as const,
        amountCents: -transfer.amountCents,
        ...link,
      },
      transfer.date,
    );
    const updated = existing.length > 0;
    return {
      operation: null,
      recurring,
      // Les doublons d'avant la règle « une seule automatisation » s'arrêtent
      deactivate: existing.slice(1).map((r) => ({ ...r, active: false })),
      message: updated
        ? isDebt
          ? 'Remboursement automatique mis à jour.'
          : 'Épargne automatique mise à jour.'
        : isDebt
          ? 'Remboursement automatique programmé chaque mois.'
          : 'Épargne automatique programmée chaque mois.',
    };
  }

  return {
    operation: {
      accountId: transfer.accountId,
      label,
      category,
      date: transfer.date,
      amountCents: -transfer.amountCents,
      recurringId: null,
      ...link,
      createdAt: now,
    },
    recurring: null,
    deactivate: [],
    message: isDebt ? 'Remboursement enregistré.' : 'Versement enregistré.',
  };
}
