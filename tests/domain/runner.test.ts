import { describe, expect, it } from 'vitest';
import { MAX_PER_RUN, planTransfer, runRecurring } from '../../src/domain';
import { debt, goal, operation, recurring } from './fixtures';

const empty = { debts: [], goals: [], operations: [] };

describe('runRecurring', () => {
  it('catches up missed occurrences: three months away, three rents', () => {
    const rent = recurring({ label: 'Loyer', amountCents: -82000, nextDueDate: '2026-08-05' });

    const { created, updated } = runRecurring({ ...empty, recurrings: [rent] }, '2026-10-28');

    // 5 août mercredi, 5 sept. samedi → lundi 7, 5 oct. lundi
    expect(created.map((op) => op.date)).toEqual(['2026-08-05', '2026-09-07', '2026-10-05']);
    expect(created.every((op) => op.amountCents === -82000 && op.recurringId === rent.id)).toBe(true);
    expect(updated[0]!.nextDueDate).toBe('2026-11-05');
    expect(updated[0]!.active).toBe(true);
  });

  it('does nothing before the effective date, then creates on it', () => {
    const salary = recurring({ amountCents: 245000, businessDayRule: 'previous', nextDueDate: '2026-11-01' });

    expect(runRecurring({ ...empty, recurrings: [salary] }, '2026-10-29').created).toHaveLength(0);
    expect(runRecurring({ ...empty, recurrings: [salary] }, '2026-10-30').created[0]!.date).toBe(
      '2026-10-30',
    );
  });

  it('ignores inactive recurrences and stops after the end date', () => {
    const off = recurring({ amountCents: -100, nextDueDate: '2026-01-01', active: false });
    const ending = recurring({ amountCents: -100, nextDueDate: '2026-09-01', endDate: '2026-10-15' });

    const { created, updated } = runRecurring({ ...empty, recurrings: [off, ending] }, '2026-12-31');

    expect(created).toHaveLength(2);
    expect(updated).toHaveLength(1);
    expect(updated[0]!.active).toBe(false);
  });

  it('caps the number of operations per run', () => {
    const daily = recurring({
      frequency: 'daily',
      businessDayRule: 'exact',
      amountCents: -100,
      nextDueDate: '2020-01-01',
    });

    expect(runRecurring({ ...empty, recurrings: [daily] }, '2026-12-31').created).toHaveLength(MAX_PER_RUN);
  });

  it('adjusts the last repayment to what is left, then stops', () => {
    const loan = debt('Prêt', 25000, 0, null);
    const auto = recurring({
      amountCents: -10000,
      debtId: loan.id,
      category: 'repayment',
      nextDueDate: '2026-07-01',
      businessDayRule: 'exact',
    });

    const { created, updated } = runRecurring({ ...empty, debts: [loan], recurrings: [auto] }, '2026-12-31');

    expect(created.map((op) => op.amountCents)).toEqual([-10000, -10000, -5000]);
    expect(created.every((op) => op.debtId === loan.id)).toBe(true);
    expect(updated[0]!.active).toBe(false);
  });

  it('stops saving for a completed goal', () => {
    const bought = goal({ completedAt: '2026-05-01T00:00:00Z' });
    const auto = recurring({ amountCents: -1000, goalId: bought.id, nextDueDate: '2026-06-01' });

    const { created, updated } = runRecurring(
      { ...empty, goals: [bought], recurrings: [auto] },
      '2026-12-31',
    );

    expect(created).toHaveLength(0);
    expect(updated[0]!.active).toBe(false);
  });

  it('takes existing payments into account', () => {
    const target = goal({ targetCents: 5000 });
    const auto = recurring({
      amountCents: -3000,
      goalId: target.id,
      nextDueDate: '2026-06-01',
      businessDayRule: 'exact',
    });
    const already = operation({ amountCents: -4000, goalId: target.id });

    const { created } = runRecurring(
      { ...empty, goals: [target], recurrings: [auto], operations: [already] },
      '2026-12-31',
    );

    expect(created.map((op) => op.amountCents)).toEqual([-1000]);
  });
});

describe('planTransfer', () => {
  const loan = debt('Prêt', 100000, 0, null);

  it('records a one-off repayment', () => {
    const plan = planTransfer(
      { accountId: 1, amountCents: 5000, date: '2026-10-28', monthly: false },
      { kind: 'debt', debt: loan },
      [],
    );

    expect(plan.operation).toMatchObject({
      amountCents: -5000,
      debtId: loan.id,
      category: 'repayment',
      label: 'Remboursement · Prêt',
    });
    expect(plan.recurring).toBeNull();
    expect(plan.message).toBe('Remboursement enregistré.');
  });

  it('programs a monthly automation', () => {
    const target = goal({ name: 'Vacances' });
    const plan = planTransfer(
      { accountId: 2, amountCents: 8000, date: '2026-11-15', monthly: true },
      { kind: 'goal', goal: target },
      [],
    );

    expect(plan.recurring).toMatchObject({
      amountCents: -8000,
      goalId: target.id,
      frequency: 'monthly',
      dayOfMonth: 15,
      label: 'Épargne · Vacances',
    });
    expect(plan.message).toBe('Épargne automatique programmée chaque mois.');
  });

  it('a new automation replaces the current one, duplicates stop', () => {
    const first = recurring({ id: 1, debtId: loan.id, amountCents: -1000 });
    const duplicate = recurring({ id: 2, debtId: loan.id, amountCents: -2000 });

    const plan = planTransfer(
      { accountId: 1, amountCents: 3000, date: '2026-12-03', monthly: true },
      { kind: 'debt', debt: loan },
      [duplicate, first],
    );

    expect(plan.recurring).toMatchObject({
      id: 1,
      amountCents: -3000,
      nextDueDate: '2026-12-03',
      dayOfMonth: 3,
    });
    expect(plan.deactivate.map((r) => [r.id, r.active])).toEqual([[2, false]]);
    expect(plan.message).toBe('Remboursement automatique mis à jour.');
  });
});
