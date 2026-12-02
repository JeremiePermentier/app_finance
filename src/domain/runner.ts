import type { IsoDate } from './dates';
import type { Debt, New, Operation, RecurringOperation, SavingsGoal } from './model';
import { goalRemainingCents, debtRemainingCents } from './progress';
import { advance, isDue, nextEffectiveDate } from './recurring';

// Garde-fou : une opération hebdomadaire oubliée dix ans ne crée pas des milliers de lignes d'un coup
export const MAX_PER_RUN = 120;

export interface RunnerResult {
  /** Opérations à créer */
  created: New<Operation>[];
  /** Opérations récurrentes modifiées (échéance avancée, désactivées) */
  updated: RecurringOperation[];
}

/**
 * Tient les comptes à jour : crée les opérations des échéances passées
 * (salaire, loyer, abonnements, remboursements, épargne automatique).
 *
 * Lancé à chaque ouverture de l'appli et à chaque retour au premier plan.
 * Rattrape les échéances manquées : après trois mois sans ouvrir l'appli, trois loyers sont créés.
 * Fonction pure : la couche de stockage enregistre le résultat.
 */
export function runRecurring(
  data: {
    recurrings: readonly RecurringOperation[];
    debts: readonly Debt[];
    goals: readonly SavingsGoal[];
    operations: readonly Operation[];
  },
  today: IsoDate,
  now: string = new Date().toISOString(),
): RunnerResult {
  const debts = new Map(data.debts.map((d) => [d.id, d]));
  const goals = new Map(data.goals.map((g) => [g.id, g]));
  // Les opérations connues + celles créées pendant ce passage : le restant dû en tient compte
  const ledger: Array<Pick<Operation, 'amountCents' | 'debtId' | 'goalId'>> = [...data.operations];
  const created: New<Operation>[] = [];
  const updated: RecurringOperation[] = [];

  const due = [...data.recurrings].sort((a, b) => a.id - b.id).filter((r) => isDue(r, today));
  for (const original of due) {
    let recurring = original;
    while (created.length < MAX_PER_RUN && isDue(recurring, today)) {
      const result = createOperation(recurring);
      recurring = result.recurring;
      if (result.operation) {
        created.push(result.operation);
        ledger.push(result.operation);
      }
      recurring = advance(recurring);
    }
    updated.push(recurring);
  }

  return { created, updated };

  /**
   * L'opération de l'échéance en cours. Pour une dette ou un objectif, le dernier versement
   * est ajusté à ce qui reste, puis l'automatisation s'arrête d'elle-même.
   */
  function createOperation(recurring: RecurringOperation): {
    recurring: RecurringOperation;
    operation: New<Operation> | null;
  } {
    let amountCents = recurring.amountCents;
    const debt = recurring.debtId !== null ? (debts.get(recurring.debtId) ?? null) : null;
    const goal = recurring.goalId !== null ? (goals.get(recurring.goalId) ?? null) : null;

    const remaining = debt
      ? debtRemainingCents(debt, ledger)
      : goal
        ? goalRemainingCents(goal, ledger)
        : null;
    if (remaining !== null) {
      if (remaining === 0 || (goal && goal.completedAt !== null)) {
        return { recurring: { ...recurring, active: false }, operation: null };
      }
      amountCents = -Math.min(Math.abs(amountCents), remaining);
    }

    const operation: New<Operation> = {
      accountId: recurring.accountId,
      label: recurring.label,
      amountCents,
      date: nextEffectiveDate(recurring),
      category: recurring.category,
      recurringId: recurring.id,
      debtId: debt ? debt.id : null,
      goalId: goal ? goal.id : null,
      createdAt: now,
    };

    // Dette soldée ou objectif atteint avec ce versement : plus rien à prélever
    const after = [...ledger, operation];
    const finished =
      (debt && debtRemainingCents(debt, after) === 0) || (goal && goalRemainingCents(goal, after) === 0);
    return { recurring: finished ? { ...recurring, active: false } : recurring, operation };
  }
}
