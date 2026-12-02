import { firstOfMonthPlus, type IsoDate } from './dates';
import type { Id } from './model';
import { phpRound } from './recurring';

// Au-delà de 50 ans, on considère que la dette ne sera jamais remboursée à ce rythme
const MAX_MONTHS = 600;

export interface ScheduleRow {
  date: IsoDate;
  payment: number;
  interest: number;
  remaining: number;
}

/** Durée, date de fin et coût d'un remboursement. */
export interface PayoffPlan {
  months: number;
  endDate: IsoDate;
  interestCents: number;
  totalPaidCents: number;
  schedule: ScheduleRow[];
}

const monthsLater = (today: IsoDate, months: number): IsoDate => firstOfMonthPlus(today, months);

/**
 * Remboursement d'une dette avec monthlyCents par mois.
 * Simulation mois par mois : les intérêts du mois s'ajoutent, puis le versement est déduit.
 * null : le versement ne couvre même pas les intérêts, la dette ne baisse jamais.
 */
export function planPayoff(
  remainingCents: number,
  annualRate: number,
  monthlyCents: number,
  today: IsoDate,
): PayoffPlan | null {
  if (remainingCents <= 0)
    return { months: 0, endDate: today, interestCents: 0, totalPaidCents: 0, schedule: [] };
  if (monthlyCents <= 0) return null;

  const monthlyRate = annualRate / 100 / 12;
  let balance = remainingCents;
  let interestTotal = 0;
  let paidTotal = 0;
  const schedule: ScheduleRow[] = [];

  for (let month = 1; balance > 0.5; ++month) {
    if (month > MAX_MONTHS) return null;
    const interest = balance * monthlyRate;
    if (interest >= monthlyCents) return null;
    balance += interest;
    interestTotal += interest;
    const payment = Math.min(monthlyCents, Math.ceil(balance));
    balance -= payment;
    paidTotal += payment;
    schedule.push({
      date: monthsLater(today, month),
      payment,
      interest: phpRound(interest),
      remaining: Math.max(0, phpRound(balance)),
    });
  }

  return {
    months: schedule.length,
    endDate: monthsLater(today, schedule.length),
    interestCents: phpRound(interestTotal),
    totalPaidCents: paidTotal,
    schedule,
  };
}

export interface DebtSnapshot {
  id: Id;
  name: string;
  remainingCents: number;
  annualRate: number;
  monthlyPaymentCents: number | null;
}

export interface DebtPlanView {
  monthly: number;
  automated: boolean;
  plan: PayoffPlan | null;
}

/** Le plan d'une dette, pour l'affichage : au rythme automatique s'il y en a un, sinon au versement prévu. */
export function planForDebt(debt: DebtSnapshot, automatedMonthlyCents: number, today: IsoDate): DebtPlanView {
  const monthly = automatedMonthlyCents > 0 ? automatedMonthlyCents : (debt.monthlyPaymentCents ?? 0);
  const repaid = debt.remainingCents === 0;
  return {
    monthly,
    automated: automatedMonthlyCents > 0,
    plan: monthly > 0 || repaid ? planPayoff(debt.remainingCents, debt.annualRate, monthly, today) : null,
  };
}

export interface DebtFreePlan<T extends DebtSnapshot = DebtSnapshot> {
  months: number;
  date: IsoDate;
  interest: number;
  payoffs: Array<{ debt: T; months: number; date: IsoDate }>;
}

/**
 * Tout rembourser avec budgetCents par mois, méthode « avalanche » : chaque dette reçoit
 * son versement prévu, et le reste du budget va à la dette au taux le plus élevé
 * (à taux égal, la plus petite, soldée plus vite). Une dette soldée libère son versement.
 *
 * null : budget trop faible, les intérêts l'emportent.
 */
export function debtFree<T extends DebtSnapshot>(
  debts: readonly T[],
  budgetCents: number,
  today: IsoDate,
): DebtFreePlan<T> | null {
  const states = debts
    .filter((debt) => debt.remainingCents > 0)
    .map((debt) => ({
      debt,
      balance: debt.remainingCents,
      rate: debt.annualRate / 100 / 12,
      minimum: debt.monthlyPaymentCents ?? 0,
    }));
  if (states.length === 0) return { months: 0, date: today, interest: 0, payoffs: [] };

  // Ordre avalanche, fixé une fois pour toutes
  states.sort((a, b) => b.rate - a.rate || a.balance - b.balance);

  let interestTotal = 0;
  const payoffs = new Map<number, { debt: T; months: number; date: IsoDate }>();
  const total = (): number => states.reduce((sum, s) => sum + s.balance, 0);
  let month = 1;
  for (; payoffs.size < states.length; ++month) {
    if (month > MAX_MONTHS) return null;
    let budget = budgetCents;
    const balanceBefore = total();

    // Intérêts du mois, puis versements prévus
    for (const state of states) {
      if (state.balance <= 0) continue;
      const interest = state.balance * state.rate;
      state.balance += interest;
      interestTotal += interest;
      const payment = Math.min(state.minimum, state.balance, budget);
      state.balance -= payment;
      budget -= payment;
    }
    // Le reste du budget, dans l'ordre avalanche
    for (const state of states) {
      if (budget <= 0) break;
      const payment = Math.min(state.balance, budget);
      state.balance -= payment;
      budget -= payment;
    }

    states.forEach((state, index) => {
      if (state.balance < 0.5 && !payoffs.has(index)) {
        state.balance = 0;
        payoffs.set(index, { debt: state.debt, months: month, date: monthsLater(today, month) });
      }
    });

    // Rien n'a baissé ce mois-ci : le budget ne suit pas les intérêts
    if (total() >= balanceBefore) return null;
  }

  const months = month - 1;
  return {
    months,
    date: monthsLater(today, months),
    interest: phpRound(interestTotal),
    payoffs: [...payoffs.values()].sort((a, b) => a.months - b.months),
  };
}
