import { describe, expect, it } from 'vitest';
import {
  debtFree,
  debtProgressPercent,
  debtRemainingCents,
  monthlyNeeded,
  monthsToReach,
  monthsUntil,
  planPayoff,
  reachDate,
} from '../../src/domain';
import { debtView } from '../../src/domain/overview';
import { debt, operation } from './fixtures';

const TODAY = '2026-10-28';

describe('DebtPlanner', () => {
  it('interest-free debt is repaid in whole months', () => {
    const plan = planPayoff(100000, 0, 30000, TODAY)!;

    expect(plan.months).toBe(4);
    expect(plan.endDate.slice(0, 7)).toBe('2027-02');
    expect(plan.interestCents).toBe(0);
    expect(plan.totalPaidCents).toBe(100000);
    expect(plan.schedule[3]!.payment).toBe(10000);
  });

  it('loan with interest matches the amortization formula', () => {
    // 10 000 € à 5 % sur 36 mois : mensualité classique de 299,71 €
    const plan = planPayoff(1000000, 5, 29971, TODAY)!;

    expect(plan.months).toBe(36);
    expect(Math.abs(plan.interestCents - 78956)).toBeLessThanOrEqual(50);
  });

  it('payment below the interest never ends', () => {
    expect(planPayoff(1000000, 12, 9000, TODAY)).toBeNull();
  });

  it('debt-free sends the surplus to the highest rate first', () => {
    const friend = debtView(debt('Avance de Léa', 50000, 0, 5000), []);
    const card = debtView(debt('Crédit conso', 200000, 15, 10000), []);

    const result = debtFree([friend, card], 40000, TODAY)!;

    expect(result.payoffs[0]!.debt.name).toBe('Crédit conso');
    expect(result.payoffs[1]!.debt.name).toBe('Avance de Léa');
    expect(result.interest).toBeGreaterThan(0);
    // Sans intérêts, 2 500 € à 400 €/mois prendraient 7 mois : les intérêts en ajoutent peu
    expect([7, 8]).toContain(result.months);
  });

  it('debt-free with a too small budget', () => {
    const loan = debtView(debt('Prêt', 1000000, 20, null), []);

    expect(debtFree([loan], 10000, TODAY)).toBeNull();
  });

  it('repayments lower the remaining amount', () => {
    const loan = debt('Prêt', 100000, 0, null);
    const ops = [operation({ amountCents: -30000, debtId: loan.id })];

    expect(debtRemainingCents(loan, ops)).toBe(70000);
    expect(debtProgressPercent(loan, ops)).toBe(30);
  });
});

describe('SavingsPlanner', () => {
  it('savings plan for a vacuum cleaner', () => {
    // 300 € pour fin mars : novembre, décembre, janvier, février, mars
    expect(monthlyNeeded(30000, '2027-03-31', TODAY)).toBe(6000);
    expect(monthsUntil('2027-03-31', TODAY)).toBe(5);
    expect(monthlyNeeded(30000, '2026-10-30', TODAY)).toBe(30000);

    expect(monthsToReach(30000, 8000)).toBe(4);
    expect(reachDate(4, TODAY).slice(0, 7)).toBe('2027-02');
    expect(monthsToReach(30000, 0)).toBeNull();
  });
});
