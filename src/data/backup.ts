import {
  isBusinessDayRule,
  isIsoDate,
  isOperationCategory,
  isRecurrenceFrequency,
  isWidgetColor,
  type BankAccount,
  type Debt,
  type FinanceData,
  type Operation,
  type RecurringOperation,
  type SavingsGoal,
} from '../domain';
import { SCHEMA_VERSION } from './db';

export const BACKUP_FORMAT = 'finances-backup';
export const BACKUP_VERSION = 1;

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: number;
  schemaVersion: number;
  exportedAt: string;
  appVersion: string;
  data: FinanceData;
}

export function createBackup(
  data: FinanceData,
  appVersion: string,
  exportedAt = new Date().toISOString(),
): Backup {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    schemaVersion: SCHEMA_VERSION,
    exportedAt,
    appVersion,
    data,
  };
}

export const backupFileName = (exportedAt: string): string => `finances-${exportedAt.slice(0, 10)}.json`;

export interface BackupPreview {
  exportedAt: string;
  appVersion: string;
  counts: { accounts: number; operations: number; recurrings: number; debts: number; goals: number };
  firstDate: string | null;
  lastDate: string | null;
}

export type ParseResult =
  { ok: true; backup: Backup; preview: BackupPreview } | { ok: false; errors: string[] };

// ——— Validation ———

type Check = (value: unknown) => boolean;
const isInt: Check = (v) => Number.isSafeInteger(v);
const isPositiveInt: Check = (v) => isInt(v) && (v as number) > 0;
const isText =
  (max: number): Check =>
  (v) =>
    typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const isOptionalText =
  (max: number): Check =>
  (v) =>
    v === null || (typeof v === 'string' && v.length <= max);
const nullable =
  (check: Check): Check =>
  (v) =>
    v === null || check(v);
const isBool: Check = (v) => typeof v === 'boolean';
const isTimestamp: Check = (v) => typeof v === 'string' && !Number.isNaN(Date.parse(v));
const isRate: Check = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100;
const isDayOfMonth: Check = (v) => isInt(v) && (v as number) >= 1 && (v as number) <= 31;

const SHAPES = {
  accounts: {
    id: isPositiveInt,
    name: isText(100),
    openingBalanceCents: isInt,
    color: isWidgetColor,
    createdAt: isTimestamp,
  },
  operations: {
    id: isPositiveInt,
    accountId: isPositiveInt,
    label: isText(255),
    amountCents: isInt,
    date: isIsoDate,
    category: isOperationCategory,
    recurringId: nullable(isPositiveInt),
    debtId: nullable(isPositiveInt),
    goalId: nullable(isPositiveInt),
    createdAt: isTimestamp,
  },
  recurrings: {
    id: isPositiveInt,
    accountId: isPositiveInt,
    label: isText(255),
    amountCents: isInt,
    category: isOperationCategory,
    frequency: isRecurrenceFrequency,
    nextDueDate: isIsoDate,
    dayOfMonth: isDayOfMonth,
    endDate: nullable(isIsoDate),
    active: isBool,
    businessDayRule: isBusinessDayRule,
    debtId: nullable(isPositiveInt),
    goalId: nullable(isPositiveInt),
    createdAt: isTimestamp,
  },
  debts: {
    id: isPositiveInt,
    name: isText(100),
    creditor: isOptionalText(100),
    amountCents: isPositiveInt,
    annualRate: isRate,
    monthlyPaymentCents: nullable(isPositiveInt),
    createdAt: isTimestamp,
  },
  goals: {
    id: isPositiveInt,
    name: isText(100),
    emoji: isOptionalText(16),
    targetCents: isPositiveInt,
    targetDate: nullable(isIsoDate),
    color: isWidgetColor,
    completedAt: nullable(isTimestamp),
    createdAt: isTimestamp,
  },
} satisfies Record<keyof FinanceData, Record<string, Check>>;

const TABLE_LABELS: Record<keyof FinanceData, string> = {
  accounts: 'compte',
  operations: 'opération',
  recurrings: 'opération récurrente',
  debts: 'dette',
  goals: 'objectif',
};

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Lit et vérifie une sauvegarde : structure, types, valeurs, liens entre les données. */
export function parseBackup(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["Ce fichier n'est pas un JSON valide."] };
  }
  if (!isRecord(raw) || raw.format !== BACKUP_FORMAT) {
    return { ok: false, errors: ["Ce fichier n'est pas une sauvegarde de l'appli Finances."] };
  }
  if (typeof raw.version !== 'number' || raw.version > BACKUP_VERSION) {
    return {
      ok: false,
      errors: ["Sauvegarde créée par une version plus récente de l'appli : mets-la à jour d'abord."],
    };
  }
  if (!isRecord(raw.data)) return { ok: false, errors: ['Données manquantes.'] };

  const errors: string[] = [];
  const data = {} as Record<keyof FinanceData, Record<string, unknown>[]>;

  for (const table of Object.keys(SHAPES) as Array<keyof FinanceData>) {
    const rows = raw.data[table];
    if (!Array.isArray(rows)) {
      errors.push(`Liste « ${table} » manquante.`);
      continue;
    }
    const ids = new Set<unknown>();
    const shape: Record<string, Check> = SHAPES[table];
    data[table] = [];
    rows.forEach((row, index) => {
      const where = `${TABLE_LABELS[table]} n° ${index + 1}`;
      if (!isRecord(row)) {
        errors.push(`${where} : format invalide.`);
        return;
      }
      for (const [field, check] of Object.entries(shape)) {
        if (!check(row[field])) errors.push(`${where} : champ « ${field} » invalide.`);
      }
      if (ids.has(row.id)) errors.push(`${where} : identifiant en double.`);
      ids.add(row.id);
      // Seuls les champs connus sont gardés
      data[table].push(Object.fromEntries(Object.keys(shape).map((field) => [field, row[field]])));
    });
  }

  if (errors.length === 0) {
    const ids = (table: keyof FinanceData): Set<unknown> => new Set(data[table].map((row) => row.id));
    const [accounts, recurrings, debts, goals] = [
      ids('accounts'),
      ids('recurrings'),
      ids('debts'),
      ids('goals'),
    ];
    const link = (
      table: 'operations' | 'recurrings',
      field: string,
      targets: Set<unknown>,
      label: string,
    ): void => {
      data[table].forEach((row, index) => {
        if (row[field] !== null && !targets.has(row[field])) {
          errors.push(`${TABLE_LABELS[table]} n° ${index + 1} : ${label} introuvable.`);
        }
      });
    };
    link('operations', 'accountId', accounts, 'compte');
    link('operations', 'recurringId', recurrings, 'opération récurrente');
    link('operations', 'debtId', debts, 'dette');
    link('operations', 'goalId', goals, 'objectif');
    link('recurrings', 'accountId', accounts, 'compte');
    link('recurrings', 'debtId', debts, 'dette');
    link('recurrings', 'goalId', goals, 'objectif');
  }

  if (errors.length > 0) {
    return {
      ok: false,
      errors:
        errors.length > 20 ? [...errors.slice(0, 20), `… et ${errors.length - 20} autres erreurs.`] : errors,
    };
  }

  const finance = data as unknown as {
    accounts: BankAccount[];
    operations: Operation[];
    recurrings: RecurringOperation[];
    debts: Debt[];
    goals: SavingsGoal[];
  };
  const dates = finance.operations.map((o) => o.date).sort();
  const backup: Backup = {
    format: BACKUP_FORMAT,
    version: raw.version,
    schemaVersion: typeof raw.schemaVersion === 'number' ? raw.schemaVersion : SCHEMA_VERSION,
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '',
    appVersion: typeof raw.appVersion === 'string' ? raw.appVersion : '?',
    data: finance,
  };
  return {
    ok: true,
    backup,
    preview: {
      exportedAt: backup.exportedAt,
      appVersion: backup.appVersion,
      counts: {
        accounts: finance.accounts.length,
        operations: finance.operations.length,
        recurrings: finance.recurrings.length,
        debts: finance.debts.length,
        goals: finance.goals.length,
      },
      firstDate: dates[0] ?? null,
      lastDate: dates.at(-1) ?? null,
    },
  };
}
