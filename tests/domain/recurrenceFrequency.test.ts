import { describe, expect, it } from 'vitest';
import {
  advance,
  monthlyAmountCents,
  nextOccurrence,
  occurrencesBetween,
  signedAmount,
} from '../../src/domain';
import { recurring } from './fixtures';

describe('RecurrenceFrequency', () => {
  it('monthly keeps the original day after a short month', () => {
    let r = recurring({ nextDueDate: '2026-01-31' });

    const dates: string[] = [];
    for (let i = 0; i < 3; ++i) {
      r = advance(r);
      dates.push(r.nextDueDate);
    }

    expect(dates).toEqual(['2026-02-28', '2026-03-31', '2026-04-30']);
  });

  it('weekly, quarterly and yearly', () => {
    expect(nextOccurrence('weekly', '2026-10-28', 28)).toBe('2026-11-04');
    expect(nextOccurrence('quarterly', '2026-10-28', 28)).toBe('2027-01-28');
    expect(nextOccurrence('yearly', '2026-10-28', 28)).toBe('2027-10-28');
  });

  it('daily and leap years', () => {
    expect(nextOccurrence('daily', '2028-02-28', 28)).toBe('2028-02-29');
    expect(nextOccurrence('yearly', '2028-02-29', 29)).toBe('2029-02-28');
  });

  it('end date stops the recurrence', () => {
    const r = recurring({ nextDueDate: '2026-10-01', endDate: '2026-11-15' });

    // Le 1er novembre 2026 est un dimanche, et la Toussaint : le prélèvement passe le lundi 2
    expect(occurrencesBetween(r, '2026-09-01', '2027-03-01')).toEqual(['2026-10-01', '2026-11-02']);

    expect(advance(advance(r)).active).toBe(false);
  });

  it('monthly amount of a quarterly charge', () => {
    expect(monthlyAmountCents(recurring({ frequency: 'quarterly', amountCents: -9000 }))).toBe(-3000);
  });

  it('signed amount follows the chosen direction', () => {
    expect(signedAmount(250000, true)).toBe(250000);
    expect(signedAmount(80000, false)).toBe(-80000);
    expect(signedAmount(-80000, true)).toBe(80000);
  });
});
