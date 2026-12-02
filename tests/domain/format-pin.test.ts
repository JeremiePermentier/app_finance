import { describe, expect, it } from 'vitest';
import { centsToInput, money, parseEuros } from '../../src/lib/format';
import { hashPin, isValidPin, verifyPin } from '../../src/lib/pin';

describe('montants', () => {
  it('parses typed amounts into integer cents', () => {
    expect(parseEuros('12,5')).toBe(1250);
    expect(parseEuros('1 200.40')).toBe(120040);
    expect(parseEuros('0,07')).toBe(7);
    expect(parseEuros('12,345')).toBeNull();
    expect(parseEuros('abc')).toBeNull();
    expect(centsToInput(-120040)).toBe('1200,40');
    expect(centsToInput(5000)).toBe('50');
  });

  it('formats in French euros', () => {
    expect(money(123456).replace(/\s/g, ' ')).toBe('1 234,56 €');
    expect(money(-500, { signed: true }).replace(/\s/g, ' ')).toBe('− 5,00 €');
    expect(money(149999, { round: true }).replace(/\s/g, ' ')).toBe('1 500 €');
  });
});

describe('code PIN', () => {
  it('is never stored in clear and verifies', async () => {
    const stored = await hashPin('4821', 1000);
    expect(JSON.stringify(stored)).not.toContain('4821');
    expect(await verifyPin('4821', stored)).toBe(true);
    expect(await verifyPin('4822', stored)).toBe(false);
    expect(isValidPin('123')).toBe(false);
    expect(isValidPin('123456')).toBe(true);
  });
});
