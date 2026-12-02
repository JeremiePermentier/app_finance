import type { Debt, Operation, RecurringOperation, SavingsGoal } from '../../src/domain';
import { withNextDueDate } from '../../src/domain';

let nextId = 1000;
const NOW = '2026-01-01T00:00:00.000Z';

export function recurring(
  overrides: Partial<RecurringOperation> & { nextDueDate?: string } = {},
): RecurringOperation {
  const base: RecurringOperation = {
    id: overrides.id ?? nextId++,
    accountId: 1,
    label: 'Récurrence',
    amountCents: 0,
    category: 'other',
    frequency: 'monthly',
    nextDueDate: '2026-01-01',
    dayOfMonth: 1,
    endDate: null,
    active: true,
    businessDayRule: 'next',
    debtId: null,
    goalId: null,
    createdAt: NOW,
    ...overrides,
  };
  // setNextDueDate() fixe aussi le jour du mois
  return overrides.dayOfMonth === undefined ? withNextDueDate(base, base.nextDueDate) : base;
}

export function debt(
  name: string,
  amountCents: number,
  annualRate: number,
  monthlyPaymentCents: number | null,
  id = nextId++,
): Debt {
  return { id, name, creditor: null, amountCents, annualRate, monthlyPaymentCents, createdAt: NOW };
}

export function goal(overrides: Partial<SavingsGoal> = {}): SavingsGoal {
  return {
    id: nextId++,
    name: 'Objectif',
    emoji: null,
    targetCents: 10000,
    targetDate: null,
    color: 'teal',
    completedAt: null,
    createdAt: NOW,
    ...overrides,
  };
}

export function operation(overrides: Partial<Operation> = {}): Operation {
  return {
    id: nextId++,
    accountId: 1,
    label: 'Opération',
    amountCents: 0,
    date: '2026-01-01',
    category: 'other',
    recurringId: null,
    debtId: null,
    goalId: null,
    createdAt: NOW,
    ...overrides,
  };
}
