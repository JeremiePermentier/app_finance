import { describe, expect, it } from 'vitest';
import {
  advance,
  applyBusinessDayRule,
  BankCalendar,
  defaultBusinessDayRule,
  isDue,
  nextEffectiveDate,
  occurrencesBetween,
} from '../../src/domain';
import { recurring } from './fixtures';

describe('BankCalendar', () => {
  it('movable holidays follow Easter', () => {
    // Pâques 2026 : dimanche 5 avril
    const holidays = BankCalendar.holidays(2026);

    expect(Object.keys(holidays)).toHaveLength(11);
    expect(holidays['2026-04-06']).toBe('Lundi de Pâques');
    expect(holidays['2026-05-14']).toBe('Ascension');
    expect(holidays['2026-05-25']).toBe('Lundi de Pentecôte');
    // Pâques 2027 : dimanche 28 mars
    expect(BankCalendar.holidayName('2027-03-29')).toBe('Lundi de Pâques');
  });

  it('weekends and holidays are skipped', () => {
    // Samedi 7 novembre 2026 → lundi 9 ; mercredi 11 novembre (Armistice) → jeudi 12
    expect(BankCalendar.nextBusinessDay('2026-11-07')).toBe('2026-11-09');
    expect(BankCalendar.nextBusinessDay('2026-11-11')).toBe('2026-11-12');
    // Vendredi 25 décembre 2026 → jeudi 24 pour un salaire
    expect(BankCalendar.previousBusinessDay('2026-12-25')).toBe('2026-12-24');
    expect(BankCalendar.isBusinessDay('2026-10-28')).toBe(true);
  });

  it('a salary due on Sunday arrives on Friday without changing the rhythm', () => {
    let salary = recurring({ amountCents: 245000, businessDayRule: 'previous', nextDueDate: '2026-11-01' });

    expect(nextEffectiveDate(salary)).toBe('2026-10-30');
    expect(isDue(salary, '2026-10-29')).toBe(false);
    expect(isDue(salary, '2026-10-30')).toBe(true);

    // Le mois suivant revient au 1er (mardi 1er décembre)
    salary = advance(salary);
    expect(nextEffectiveDate(salary)).toBe('2026-12-01');
  });

  it('occurrences use the effective dates', () => {
    const rent = recurring({ amountCents: -82000, nextDueDate: '2026-11-07' });

    // 7 nov. samedi → 9 ; 7 déc. lundi ; 7 janv. jeudi ; 7 févr. dimanche → 8
    expect(occurrencesBetween(rent, '2026-11-01', '2027-02-28')).toEqual([
      '2026-11-09',
      '2026-12-07',
      '2027-01-07',
      '2027-02-08',
    ]);
  });

  it('exact rule keeps the date', () => {
    expect(applyBusinessDayRule('exact', '2026-11-07')).toBe('2026-11-07');
    expect(defaultBusinessDayRule(true)).toBe('previous');
    expect(defaultBusinessDayRule(false)).toBe('next');
  });
});
