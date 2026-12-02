import type { OperationCategory } from './enums';

/**
 * Mots-clés par catégorie, en minuscules et sans accents (le libellé est normalisé pareil).
 * L'ordre compte : la première catégorie reconnue l'emporte.
 */
const KEYWORDS: ReadonlyArray<[OperationCategory, readonly string[]]> = [
  ['income', ['salaire', 'paie', 'virement employeur', 'caf', 'prime', 'remboursement secu', 'allocation']],
  [
    'housing',
    ['loyer', 'credit immo', 'pret immo', 'syndic', 'charges copro', 'assurance habitation', 'taxe fonciere'],
  ],
  [
    'bank_fees',
    [
      'frais bancaires',
      'frais bancaire',
      'frais banque',
      'agios',
      'commission d intervention',
      'commission intervention',
      'cotisation carte',
      'tenue de compte',
      'frais carte',
      'frais de retrait',
      'interets debiteurs',
    ],
  ],
  [
    'groceries',
    [
      'carrefour',
      'leclerc',
      'auchan',
      'lidl',
      'aldi',
      'intermarche',
      'monoprix',
      'franprix',
      'casino',
      'super u',
      'courses',
      'boulangerie',
      'marche',
    ],
  ],
  [
    'transport',
    [
      'essence',
      'carburant',
      'total',
      'sncf',
      'ratp',
      'navigo',
      'uber',
      'peage',
      'parking',
      'blablacar',
      'assurance auto',
    ],
  ],
  [
    'subscriptions',
    [
      'netflix',
      'spotify',
      'deezer',
      'disney',
      'prime video',
      'canal',
      'abonnement',
      'icloud',
      'google one',
      'xbox',
      'playstation',
      'salle de sport',
      'basic fit',
    ],
  ],
  [
    'bills',
    [
      'edf',
      'engie',
      'electricite',
      'gaz',
      'eau',
      'internet',
      'free',
      'orange',
      'sfr',
      'bouygues',
      'sosh',
      'facture',
      'impot',
    ],
  ],
  ['health', ['pharmacie', 'medecin', 'docteur', 'dentiste', 'mutuelle', 'opticien', 'kine']],
  [
    'leisure',
    [
      'restaurant',
      'resto',
      'cinema',
      'concert',
      'bar',
      'steam',
      'fnac',
      'vacances',
      'hotel',
      'airbnb',
      'mcdo',
      'burger',
    ],
  ],
  [
    'shopping',
    ['amazon', 'zalando', 'decathlon', 'ikea', 'leroy merlin', 'boulanger', 'darty', 'vetements', 'cadeau'],
  ],
  ['savings', ['epargne', 'livret', 'pel', 'assurance vie']],
  ['repayment', ['remboursement', 'rembourse', 'echeance pret', 'credit conso']],
];

// Lettres que la décomposition Unicode ne sépare pas de leur accent
const LIGATURES: Record<string, string> = { œ: 'oe', æ: 'ae', ß: 'ss', ø: 'o', đ: 'd', ł: 'l' };

export function normalizeLabel(label: string): string {
  const ascii = label
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[œæßøđł]/g, (c) => LIGATURES[c] ?? c);
  return ascii.replace(/[^a-z0-9]+/g, ' ').trim();
}

/**
 * Devine la catégorie d'une opération d'après son libellé : « Loyer octobre » → Logement.
 * Sans mot-clé reconnu : Revenus pour une entrée d'argent, Divers pour une dépense.
 */
export function guessCategory(label: string, income: boolean): OperationCategory {
  const normalized = ` ${normalizeLabel(label)} `;

  for (const [category, keywords] of KEYWORDS) {
    for (const keyword of keywords) {
      // Mot entier : « bar » ne doit pas reconnaître « barbecue »
      if (normalized.includes(` ${keyword} `)) {
        // Un « remboursement » reçu est une entrée d'argent, pas une dette remboursée
        return income && category === 'repayment' ? 'income' : category;
      }
    }
  }

  return income ? 'income' : 'other';
}
