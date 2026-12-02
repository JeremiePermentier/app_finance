import {
  planTransfer,
  runRecurring,
  todayIso,
  type BankAccount,
  type Debt,
  type FinanceData,
  type Id,
  type New,
  type Operation,
  type RecurringOperation,
  type SavingsGoal,
  type TransferInput,
  type TransferTarget,
} from '../domain';
import type { FinanceDb } from './db';

const now = (): string => new Date().toISOString();

/** Accès typé au stockage. Toute écriture passe par ici. */
export class Repository {
  constructor(readonly db: FinanceDb) {}

  async loadAll(): Promise<FinanceData> {
    return this.db.transaction(
      'r',
      [this.db.accounts, this.db.operations, this.db.recurrings, this.db.debts, this.db.goals],
      async () => ({
        accounts: await this.db.accounts.toArray(),
        operations: await this.db.operations.toArray(),
        recurrings: await this.db.recurrings.toArray(),
        debts: await this.db.debts.toArray(),
        goals: await this.db.goals.toArray(),
      }),
    );
  }

  // ——— Comptes ———

  saveAccount(account: New<BankAccount>): Promise<Id> {
    return this.db.accounts.put({ ...account, createdAt: account.createdAt || now() } as BankAccount);
  }

  /** Supprime le compte, ses opérations et ses récurrences. */
  deleteAccount(id: Id): Promise<void> {
    return this.db.transaction('rw', [this.db.accounts, this.db.operations, this.db.recurrings], async () => {
      await this.db.operations.where('accountId').equals(id).delete();
      await this.db.recurrings.filter((r) => r.accountId === id).delete();
      await this.db.accounts.delete(id);
    });
  }

  // ——— Opérations ———

  saveOperation(operation: New<Operation>): Promise<Id> {
    return this.db.operations.put({ ...operation, createdAt: operation.createdAt || now() } as Operation);
  }

  async deleteOperation(id: Id): Promise<Operation | undefined> {
    const existing = await this.db.operations.get(id);
    await this.db.operations.delete(id);
    return existing;
  }

  /** Remet une opération supprimée (bouton « Annuler »), avec son id d'origine. */
  restoreOperation(operation: Operation): Promise<Id> {
    return this.db.operations.put({ ...operation });
  }

  // ——— Récurrences ———

  saveRecurring(recurring: New<RecurringOperation>): Promise<Id> {
    return this.db.recurrings.put({
      ...recurring,
      createdAt: recurring.createdAt || now(),
    } as RecurringOperation);
  }

  /** Les opérations déjà créées restent, sans lien vers la récurrence (comme ON DELETE SET NULL). */
  deleteRecurring(id: Id): Promise<void> {
    return this.db.transaction('rw', [this.db.operations, this.db.recurrings], async () => {
      await this.db.operations.where('recurringId').equals(id).modify({ recurringId: null });
      await this.db.recurrings.delete(id);
    });
  }

  // ——— Dettes et objectifs ———

  saveDebt(debt: New<Debt>): Promise<Id> {
    return this.db.debts.put({ ...debt, createdAt: debt.createdAt || now() } as Debt);
  }

  /** Les remboursements restent des opérations, sans lien ; l'automatisation part avec la dette. */
  deleteDebt(id: Id): Promise<void> {
    return this.db.transaction('rw', [this.db.operations, this.db.recurrings, this.db.debts], async () => {
      await this.db.operations.where('debtId').equals(id).modify({ debtId: null });
      await this.db.recurrings.where('debtId').equals(id).delete();
      await this.db.debts.delete(id);
    });
  }

  saveGoal(goal: New<SavingsGoal>): Promise<Id> {
    return this.db.goals.put({ ...goal, createdAt: goal.createdAt || now() } as SavingsGoal);
  }

  deleteGoal(id: Id): Promise<void> {
    return this.db.transaction('rw', [this.db.operations, this.db.recurrings, this.db.goals], async () => {
      await this.db.operations.where('goalId').equals(id).modify({ goalId: null });
      await this.db.recurrings.where('goalId').equals(id).delete();
      await this.db.goals.delete(id);
    });
  }

  async toggleGoalCompleted(id: Id): Promise<void> {
    const goal = await this.db.goals.get(id);
    if (goal) await this.db.goals.update(id, { completedAt: goal.completedAt ? null : now() });
  }

  // ——— Automatismes ———

  /**
   * Crée les opérations des échéances passées. Tout se fait dans une seule transaction :
   * IndexedDB les sérialise, deux onglets ne créent donc jamais deux fois le même loyer.
   */
  applyRecurring(today = todayIso()): Promise<number> {
    const { db } = this;
    return db.transaction('rw', [db.operations, db.recurrings, db.debts, db.goals], async () => {
      const result = runRecurring(
        {
          recurrings: await db.recurrings.toArray(),
          debts: await db.debts.toArray(),
          goals: await db.goals.toArray(),
          operations: await db.operations.toArray(),
        },
        today,
      );
      if (result.created.length > 0) await db.operations.bulkAdd(result.created as Operation[]);
      if (result.updated.length > 0) await db.recurrings.bulkPut(result.updated);
      return result.created.length;
    });
  }

  /** Remboursement ou versement, ponctuel ou automatisé. Renvoie le message de confirmation. */
  async recordTransfer(transfer: TransferInput, target: TransferTarget, today = todayIso()): Promise<string> {
    const plan = await this.db.transaction('rw', [this.db.operations, this.db.recurrings], async () => {
      const plan = planTransfer(transfer, target, await this.db.recurrings.toArray());
      if (plan.operation) await this.db.operations.add(plan.operation as Operation);
      if (plan.recurring) await this.db.recurrings.put(plan.recurring as RecurringOperation);
      if (plan.deactivate.length > 0) await this.db.recurrings.bulkPut(plan.deactivate);
      return plan;
    });
    // Première échéance aujourd'hui ou passée : l'opération est créée tout de suite
    if (plan.recurring) await this.applyRecurring(today);
    return plan.message;
  }

  // ——— Réglages ———

  async getSetting<T>(key: string, fallback: T): Promise<T> {
    const row = await this.db.settings.get(key);
    return row === undefined ? fallback : (row.value as T);
  }

  async setSetting(key: string, value: unknown): Promise<void> {
    await this.db.settings.put({ key, value });
  }

  /** Efface toutes les données financières (les réglages d'affichage restent). */
  clearData(): Promise<void> {
    const { db } = this;
    return db.transaction('rw', [db.accounts, db.operations, db.recurrings, db.debts, db.goals], async () => {
      await Promise.all([
        db.accounts.clear(),
        db.operations.clear(),
        db.recurrings.clear(),
        db.debts.clear(),
        db.goals.clear(),
      ]);
    });
  }

  /** Remplace toutes les données (import d'une sauvegarde), en une transaction. */
  replaceAll(data: FinanceData): Promise<void> {
    const { db } = this;
    return db.transaction('rw', [db.accounts, db.operations, db.recurrings, db.debts, db.goals], async () => {
      await Promise.all([
        db.accounts.clear(),
        db.operations.clear(),
        db.recurrings.clear(),
        db.debts.clear(),
        db.goals.clear(),
      ]);
      await db.accounts.bulkAdd(data.accounts);
      await db.operations.bulkAdd(data.operations);
      await db.recurrings.bulkAdd(data.recurrings);
      await db.debts.bulkAdd(data.debts);
      await db.goals.bulkAdd(data.goals);
    });
  }
}
