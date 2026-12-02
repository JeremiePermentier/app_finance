import type { RecurringOperation } from './model';
import { monthlyAmountCents } from './recurring';

/**
 * Le mois type, d'après les opérations récurrentes actives : ce qui rentre, les dépenses fixes,
 * ce qui part en remboursements et en épargne, et ce qui reste libre.
 */
export class MonthlyBudget {
  constructor(
    readonly incomeCents: number,
    readonly fixedExpensesCents: number,
    readonly repaymentsCents: number,
    readonly savingsCents: number,
  ) {}

  static fromRecurring(recurrings: readonly RecurringOperation[]): MonthlyBudget {
    let income = 0;
    let fixed = 0;
    let repayments = 0;
    let savings = 0;
    for (const recurring of recurrings) {
      if (!recurring.active) continue;
      const monthly = monthlyAmountCents(recurring);
      if (recurring.debtId !== null) repayments -= monthly;
      else if (recurring.goalId !== null) savings -= monthly;
      else if (monthly > 0) income += monthly;
      else fixed -= monthly;
    }
    return new MonthlyBudget(income, fixed, repayments, savings);
  }

  /** Ce qui reste chaque mois une fois les dépenses fixes payées : la capacité à rembourser ou épargner. */
  get capacityCents(): number {
    return this.incomeCents - this.fixedExpensesCents;
  }

  /** Ce qui reste une fois les remboursements et l'épargne automatiques passés. */
  get freeCents(): number {
    return this.capacityCents - this.repaymentsCents - this.savingsCents;
  }

  get isEmpty(): boolean {
    return (
      this.incomeCents === 0 &&
      this.fixedExpensesCents === 0 &&
      this.repaymentsCents === 0 &&
      this.savingsCents === 0
    );
  }
}
