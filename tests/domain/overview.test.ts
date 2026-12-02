import { describe, expect, it } from 'vitest';
import { balanceForecast, dashboard, MonthlyBudget, spending, type FinanceData } from '../../src/domain';
import { debt, goal, operation, recurring } from './fixtures';

const TODAY = '2026-10-28';

function data(overrides: Partial<FinanceData> = {}): FinanceData {
  return {
    accounts: [{ id: 1, name: 'Courant', openingBalanceCents: 100000, color: 'plum', createdAt: '' }],
    operations: [],
    recurrings: [],
    debts: [],
    goals: [],
    ...overrides,
  };
}

describe('MonthlyBudget', () => {
  it('splits recurring operations into income, fixed costs, repayments and savings', () => {
    const budget = MonthlyBudget.fromRecurring([
      recurring({ amountCents: 250000 }),
      recurring({ amountCents: -80000 }),
      recurring({ amountCents: -9000, frequency: 'quarterly' }),
      recurring({ amountCents: -10000, debtId: 1 }),
      recurring({ amountCents: -5000, goalId: 1 }),
      recurring({ amountCents: -99999, active: false }),
    ]);

    expect([
      budget.incomeCents,
      budget.fixedExpensesCents,
      budget.repaymentsCents,
      budget.savingsCents,
    ]).toEqual([250000, 83000, 10000, 5000]);
    expect(budget.capacityCents).toBe(167000);
    expect(budget.freeCents).toBe(152000);
    expect(budget.isEmpty).toBe(false);
  });
});

describe('balanceForecast', () => {
  it('adds future operations and recurring occurrences day by day', () => {
    const d = data({
      operations: [
        operation({ amountCents: -2000, date: '2026-10-20' }),
        operation({ amountCents: -5000, date: '2026-11-03', label: 'Plus tard' }),
      ],
      recurrings: [recurring({ amountCents: -82000, nextDueDate: '2026-11-05', label: 'Loyer' })],
    });

    const forecast = balanceForecast(d, TODAY, 30);

    expect(forecast.points[0]).toEqual({ date: TODAY, balance: 98000 });
    expect(forecast.points).toHaveLength(31);
    expect(forecast.events.map((e) => e.label)).toEqual(['Plus tard', 'Loyer']);
    expect(forecast.end).toBe(98000 - 5000 - 82000);
    expect(forecast.lowest).toEqual({ date: '2026-11-05', balance: 11000 });
  });
});

describe('spending', () => {
  it('counts what is spent and what automations will cost by the end of the month', () => {
    const d = data({
      operations: [
        operation({ amountCents: -3000, date: '2026-10-05', category: 'groceries' }),
        operation({ amountCents: -1000, date: '2026-10-06', goalId: 9, category: 'savings' }),
        operation({ amountCents: 200000, date: '2026-10-01', category: 'income' }),
      ],
      recurrings: [
        recurring({ amountCents: -1500, nextDueDate: '2026-10-30', category: 'subscriptions' }),
        recurring({ amountCents: -800, nextDueDate: '2026-10-30', goalId: 9 }),
      ],
    });

    expect(spending(d, '2026-10-01', '2026-10-31', TODAY)).toEqual([
      { category: 'groceries', cents: 3000, planned: 0 },
      { category: 'subscriptions', cents: 1500, planned: 1500 },
    ]);
  });
});

describe('dashboard', () => {
  it('is null without account', () => {
    expect(dashboard(data({ accounts: [] }), TODAY)).toBeNull();
  });

  it('lists current debts and goals with their automation', () => {
    const loan = debt('Prêt', 100000, 0, 10000);
    const target = goal({ targetCents: 30000, targetDate: '2027-03-31' });
    const d = data({
      debts: [loan],
      goals: [target],
      recurrings: [recurring({ amountCents: -8000, goalId: target.id, nextDueDate: '2026-11-10' })],
    });

    const view = dashboard(d, TODAY)!;

    expect(view.debts[0]).toMatchObject({ monthly: 10000, automated: false, remainingCents: 100000 });
    expect(view.debts[0]!.plan!.months).toBe(10);
    expect(view.debtsRemaining).toBe(100000);
    expect(view.goals[0]).toMatchObject({
      automated: 8000,
      needed: 6000,
      monthsLeft: 5,
      onTrack: true,
      eta: '2027-02-01',
    });
  });
});
