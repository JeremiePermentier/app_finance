import { describe, expect, it } from 'vitest';
import { guessCategory, type OperationCategory } from '../../src/domain';

const labels: Array<[string, boolean, OperationCategory]> = [
  ['Loyer novembre', false, 'housing'],
  ['CB CARREFOUR MARKET', false, 'groceries'],
  ['Netflix.com', false, 'subscriptions'],
  ['Facture EDF', false, 'bills'],
  ['FRAIS BANCAIRES OCTOBRE', false, 'bank_fees'],
  ["Commission d'intervention", false, 'bank_fees'],
  ['Cotisation carte Visa Premier', false, 'bank_fees'],
  ['Agios', false, 'bank_fees'],
  ['Pharmacie du Centre', false, 'health'],
  ['Salaire octobre', true, 'income'],
  ['Remboursement Léa', false, 'repayment'],
  // Reçu : c'est un revenu, pas une dette remboursée
  ['Remboursement Léa', true, 'income'],
  // Mot entier : « barbecue » n'est pas un « bar »
  ['Barbecue jardin', false, 'other'],
  ['Épargne livret A', false, 'savings'],
  ['Truc inconnu', true, 'income'],
];

describe('guessCategory', () => {
  it.each(labels)('%s (revenu : %s) → %s', (label, income, expected) => {
    expect(guessCategory(label, income)).toBe(expected);
  });
});
