import Dexie, { type EntityTable } from 'dexie';
import type { BankAccount, Debt, Operation, RecurringOperation, SavingsGoal } from '../domain';

export interface Setting {
  key: string;
  value: unknown;
}

export type FinanceDb = Dexie & {
  accounts: EntityTable<BankAccount, 'id'>;
  operations: EntityTable<Operation, 'id'>;
  recurrings: EntityTable<RecurringOperation, 'id'>;
  debts: EntityTable<Debt, 'id'>;
  goals: EntityTable<SavingsGoal, 'id'>;
  settings: EntityTable<Setting, 'key'>;
};

export const DB_NAME = 'finances';

/** Les schémas successifs. Ne jamais modifier une version publiée : en ajouter une. */
export const SCHEMAS = {
  1: {
    accounts: '++id, name',
    operations: '++id, date, accountId, category, recurringId, debtId, goalId',
    recurrings: '++id, active, debtId, goalId',
    debts: '++id',
    goals: '++id',
    settings: 'key',
  },
  2: {
    // Index composé pour la liste d'un compte, triée par date
    operations: '++id, date, accountId, category, recurringId, debtId, goalId, [accountId+date]',
  },
} as const;

export const SCHEMA_VERSION = 2;

export function openDb(name = DB_NAME): FinanceDb {
  const db = new Dexie(name) as FinanceDb;
  db.version(1).stores(SCHEMAS[1]);
  db.version(2)
    .stores(SCHEMAS[2])
    .upgrade(async (tx) => {
      // v1 → v2 : champs facultatifs complétés (données saisies avant leur apparition)
      await tx
        .table('recurrings')
        .toCollection()
        .modify((r: Partial<RecurringOperation>) => {
          r.businessDayRule ??= 'next';
          r.endDate ??= null;
          r.debtId ??= null;
          r.goalId ??= null;
        });
      await tx
        .table('operations')
        .toCollection()
        .modify((o: Partial<Operation>) => {
          o.recurringId ??= null;
          o.debtId ??= null;
          o.goalId ??= null;
        });
    });
  return db;
}

export const db = openDb();
