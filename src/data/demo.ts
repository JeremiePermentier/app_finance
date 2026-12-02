import {
  addDays,
  firstOfMonth,
  firstOfMonthPlus,
  guessCategory,
  isoDate,
  dateParts,
  type IsoDate,
} from '../domain';
import type { Repository } from './repository';

/**
 * Données de démonstration : deux comptes, salaire et loyer automatisés,
 * une dette, un objectif et quelques opérations du mois.
 */
export async function loadDemo(repo: Repository, today: IsoDate): Promise<void> {
  await repo.clearData();
  const createdAt = new Date().toISOString();
  const [y, m] = dateParts(today);
  const thisMonth = (day: number): IsoDate => isoDate(y, m, day);
  const nextMonth = (day: number): IsoDate => {
    const [ny, nm] = dateParts(firstOfMonthPlus(today, 1));
    return isoDate(ny, nm, day);
  };
  // Prochaine occurrence d'un jour du mois (aujourd'hui inclus : le runner la créera)
  const upcoming = (day: number): IsoDate => (thisMonth(day) >= today ? thisMonth(day) : nextMonth(day));

  const current = await repo.saveAccount({
    name: 'Compte courant',
    openingBalanceCents: 120000,
    color: 'plum',
    createdAt,
  });
  const livret = await repo.saveAccount({
    name: 'Livret A',
    openingBalanceCents: 350000,
    color: 'teal',
    createdAt,
  });

  const base = { recurringId: null, debtId: null, goalId: null, createdAt };
  const ops: Array<[string, number, number]> = [
    ['CB Carrefour Market', -6420, 3],
    ['Boulangerie Paul', -780, 4],
    ['Essence Total', -5500, 6],
    ['Restaurant Le Comptoir', -4200, 9],
    ['Pharmacie du Centre', -1890, 12],
    ['Amazon', -2999, 15],
  ];
  for (const [label, amountCents, day] of ops) {
    const date = thisMonth(day);
    if (date > today) continue;
    await repo.saveOperation({
      ...base,
      accountId: current,
      label,
      amountCents,
      date,
      category: guessCategory(label, amountCents > 0),
    });
  }

  const recurring = {
    frequency: 'monthly' as const,
    endDate: null,
    active: true,
    debtId: null,
    goalId: null,
    createdAt,
  };
  await repo.saveRecurring({
    ...recurring,
    accountId: current,
    label: 'Salaire',
    amountCents: 245000,
    category: 'income',
    nextDueDate: upcoming(28),
    dayOfMonth: 28,
    businessDayRule: 'previous',
  });
  await repo.saveRecurring({
    ...recurring,
    accountId: current,
    label: 'Loyer',
    amountCents: -82000,
    category: 'housing',
    nextDueDate: upcoming(5),
    dayOfMonth: 5,
    businessDayRule: 'next',
  });
  await repo.saveRecurring({
    ...recurring,
    accountId: current,
    label: 'Netflix',
    amountCents: -1399,
    category: 'subscriptions',
    nextDueDate: upcoming(12),
    dayOfMonth: 12,
    businessDayRule: 'next',
  });

  const debt = await repo.saveDebt({
    name: 'Crédit voiture',
    creditor: 'Banque',
    amountCents: 600000,
    annualRate: 4.5,
    monthlyPaymentCents: 25000,
    createdAt,
  });
  await repo.saveOperation({
    ...base,
    accountId: current,
    label: 'Remboursement · Crédit voiture',
    amountCents: -25000,
    date: addDays(firstOfMonth(today), 9) <= today ? addDays(firstOfMonth(today), 9) : today,
    category: 'repayment',
    debtId: debt,
  });
  await repo.recordTransfer(
    {
      accountId: current,
      amountCents: 25000,
      date: upcoming(10) > today ? upcoming(10) : nextMonth(10),
      monthly: true,
    },
    { kind: 'debt', debt: (await repo.db.debts.get(debt))! },
    today,
  );

  const [ty] = dateParts(today);
  const goal = await repo.saveGoal({
    name: 'Vacances',
    emoji: '🏖️',
    targetCents: 150000,
    targetDate: isoDate(ty + 1, 7, 1),
    color: 'sky',
    completedAt: null,
    createdAt,
  });
  await repo.saveOperation({
    ...base,
    accountId: livret,
    label: 'Épargne · Vacances',
    amountCents: -20000,
    date: today,
    category: 'savings',
    goalId: goal,
  });
  await repo.recordTransfer(
    { accountId: livret, amountCents: 15000, date: nextMonth(2), monthly: true },
    { kind: 'goal', goal: (await repo.db.goals.get(goal))! },
    today,
  );

  await repo.applyRecurring(today);
}
