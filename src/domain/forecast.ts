import { addDays, type IsoDate } from './dates';
import { activeRecurrings, sortOperationsDesc, type FinanceData } from './data';
import type { Id, Operation, RecurringOperation } from './model';
import { occurrencesBetween } from './recurring';

/** Solde de chaque compte : solde d'ouverture + opérations jusqu'à « until » inclus. */
export function balances(
  accounts: FinanceData['accounts'],
  operations: readonly Pick<Operation, 'accountId' | 'amountCents' | 'date'>[],
  until: IsoDate | null = null,
): Map<Id, number> {
  const result = new Map<Id, number>(accounts.map((a) => [a.id, a.openingBalanceCents]));
  for (const op of operations) {
    if ((until === null || op.date <= until) && result.has(op.accountId)) {
      result.set(op.accountId, (result.get(op.accountId) ?? 0) + op.amountCents);
    }
  }
  return result;
}

export const sum = (values: Iterable<number>): number => {
  let total = 0;
  for (const v of values) total += v;
  return total;
};

export interface ForecastEvent {
  date: IsoDate;
  label: string;
  amount: number;
  recurring: RecurringOperation | null;
}

/**
 * Ce qui va passer sur les comptes entre deux dates incluses : opérations saisies pour plus tard
 * et échéances des opérations récurrentes (à leur date effective, décalée au jour ouvré).
 */
export function forecastEvents(
  operations: readonly Operation[],
  recurrings: readonly RecurringOperation[],
  from: IsoDate,
  to: IsoDate,
): ForecastEvent[] {
  const events: ForecastEvent[] = [];
  for (const op of sortOperationsDesc(operations.filter((o) => o.date >= from && o.date <= to))) {
    events.push({ date: op.date, label: op.label, amount: op.amountCents, recurring: null });
  }
  for (const recurring of activeRecurrings(recurrings)) {
    for (const date of occurrencesBetween(recurring, from, to)) {
      events.push({ date, label: recurring.label, amount: recurring.amountCents, recurring });
    }
  }
  // Tri stable : à date égale, l'ordre d'insertion est gardé
  return events.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export interface BalanceForecast {
  points: Array<{ date: IsoDate; balance: number }>;
  events: ForecastEvent[];
  lowest: { date: IsoDate; balance: number };
  end: number;
}

/**
 * Le solde des prochains jours, tous comptes confondus : le solde d'aujourd'hui,
 * plus les opérations déjà saisies pour plus tard et les échéances des opérations récurrentes.
 */
export function balanceForecast(data: FinanceData, today: IsoDate, days = 60): BalanceForecast {
  const end = addDays(today, days);
  let balance = sum(balances(data.accounts, data.operations, today).values());
  // Les échéances d'aujourd'hui (et d'avant) sont déjà des opérations : voir runRecurring
  const events = forecastEvents(data.operations, data.recurrings, addDays(today, 1), end);

  const byDay = new Map<IsoDate, number>();
  for (const event of events) byDay.set(event.date, (byDay.get(event.date) ?? 0) + event.amount);

  const points = [{ date: today, balance }];
  let lowest = { date: today, balance };
  for (let day = 1; day <= days; ++day) {
    const date = addDays(today, day);
    balance += byDay.get(date) ?? 0;
    points.push({ date, balance });
    if (balance < lowest.balance) lowest = { date, balance };
  }

  return { points, events, lowest, end: balance };
}
