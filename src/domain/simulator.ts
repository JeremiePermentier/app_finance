/**
 * Simulateur « combien par mois → en combien de temps », pour une dette ou un objectif d'épargne.
 * Même calcul que planPayoff() : chaque mois, les intérêts s'ajoutent puis le versement est déduit.
 */
const MAX_MONTHS = 600;

export function simulate(
  remainingCents: number,
  annualRate: number,
  monthlyCents: number,
): { months: number; interest: number } | null {
  const rate = annualRate / 100 / 12;
  let balance = remainingCents;
  let interest = 0;
  let months = 0;

  while (balance > 0.5) {
    const monthInterest = balance * rate;
    if (monthlyCents <= monthInterest || ++months > MAX_MONTHS) return null;
    balance += monthInterest - monthlyCents;
    interest += monthInterest;
  }
  return { months, interest };
}

/** « 8 mois », « 1 an », « 2 ans et 3 mois » */
export function duration(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years === 0) return `${months} mois`;
  const yearLabel = `${years} an${years > 1 ? 's' : ''}`;
  return rest === 0 ? yearLabel : `${yearLabel} et ${rest} mois`;
}
