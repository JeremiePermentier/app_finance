import type { BankAccount, Debt, Operation, RecurringOperation, SavingsGoal } from './model';

/** Tout ce que l'appli connaît : les fonctions du domaine travaillent sur ce bloc, en mémoire. */
export interface FinanceData {
  accounts: BankAccount[];
  operations: Operation[];
  recurrings: RecurringOperation[];
  debts: Debt[];
  goals: SavingsGoal[];
}

const frCollator = new Intl.Collator('fr-FR', { sensitivity: 'base', numeric: true });

export const sortAccountsByName = (accounts: readonly BankAccount[]): BankAccount[] =>
  [...accounts].sort((a, b) => frCollator.compare(a.name, b.name));

/** Les plus récentes d'abord (date puis id décroissants). */
export const sortOperationsDesc = <T extends Pick<Operation, 'date' | 'id'>>(operations: readonly T[]): T[] =>
  [...operations].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));

/** Actives d'abord, puis par prochaine échéance, puis par id. */
export const sortRecurrings = (recurrings: readonly RecurringOperation[]): RecurringOperation[] =>
  [...recurrings].sort(
    (a, b) =>
      Number(b.active) - Number(a.active) ||
      (a.nextDueDate < b.nextDueDate ? -1 : a.nextDueDate > b.nextDueDate ? 1 : 0) ||
      a.id - b.id,
  );

export const activeRecurrings = (recurrings: readonly RecurringOperation[]): RecurringOperation[] =>
  sortRecurrings(recurrings).filter((r) => r.active);

export { frCollator };
