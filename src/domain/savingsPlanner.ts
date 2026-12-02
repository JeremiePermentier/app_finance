import { dateParts, firstOfMonthPlus, type IsoDate } from './dates';

/**
 * Mois complets de versements d'ici targetDate : du 15 mars au 10 juin, trois versements (avril, mai, juin).
 */
export function monthsUntil(targetDate: IsoDate, today: IsoDate): number {
  const [ty, tm] = dateParts(targetDate);
  const [y, m] = dateParts(today);
  return Math.max(0, ty * 12 + tm - (y * 12 + m));
}

/** Versement mensuel pour avoir remainingCents à targetDate. Date passée ou ce mois-ci : tout, en une fois. */
export function monthlyNeeded(remainingCents: number, targetDate: IsoDate, today: IsoDate): number {
  if (remainingCents <= 0) return 0;
  return Math.ceil(remainingCents / Math.max(1, monthsUntil(targetDate, today)));
}

/** Mois nécessaires pour réunir remainingCents avec monthlyCents par mois (null : jamais). */
export function monthsToReach(remainingCents: number, monthlyCents: number): number | null {
  if (remainingCents <= 0) return 0;
  return monthlyCents > 0 ? Math.ceil(remainingCents / monthlyCents) : null;
}

export const reachDate = (months: number, today: IsoDate): IsoDate => firstOfMonthPlus(today, months);

export interface GoalPlan {
  needed: number | null;
  monthsLeft: number | null;
  eta: IsoDate | null;
  onTrack: boolean | null;
}

/**
 * Le plan d'un objectif : versement mensuel nécessaire (s'il a une date),
 * date d'arrivée au rythme des versements automatiques, et si ce rythme suffit.
 */
export function planForGoal(
  remainingCents: number,
  targetDate: IsoDate | null,
  automatedMonthlyCents: number,
  today: IsoDate,
): GoalPlan {
  const needed = targetDate !== null ? monthlyNeeded(remainingCents, targetDate, today) : null;
  const months = monthsToReach(remainingCents, automatedMonthlyCents);
  return {
    needed,
    monthsLeft: targetDate !== null ? monthsUntil(targetDate, today) : null,
    eta: months !== null ? reachDate(months, today) : null,
    onTrack: needed !== null && automatedMonthlyCents > 0 ? automatedMonthlyCents >= needed : null,
  };
}
