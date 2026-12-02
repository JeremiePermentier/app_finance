import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { backupFileName, createBackup, parseBackup } from '../../src/data/backup';
import { openDb, SCHEMAS, type FinanceDb } from '../../src/data/db';
import { loadDemo } from '../../src/data/demo';
import { Repository } from '../../src/data/repository';
import { dashboard } from '../../src/domain';

let counter = 0;
const opened: FinanceDb[] = [];
function freshRepo(): Repository {
  const db = openDb(`test-${++counter}-${Math.random()}`);
  opened.push(db);
  return new Repository(db);
}

afterEach(async () => {
  for (const db of opened.splice(0)) await db.delete();
});

const TODAY = '2026-10-28';

describe('Repository', () => {
  it('applies recurring operations once, even when called twice at the same time', async () => {
    const repo = freshRepo();
    const accountId = await repo.saveAccount({
      name: 'Courant',
      openingBalanceCents: 0,
      color: 'plum',
      createdAt: '',
    });
    await repo.saveRecurring({
      accountId,
      label: 'Loyer',
      amountCents: -82000,
      category: 'housing',
      frequency: 'monthly',
      nextDueDate: '2026-08-05',
      dayOfMonth: 5,
      endDate: null,
      active: true,
      businessDayRule: 'next',
      debtId: null,
      goalId: null,
      createdAt: '',
    });

    const counts = await Promise.all([repo.applyRecurring(TODAY), repo.applyRecurring(TODAY)]);

    expect(counts.sort()).toEqual([0, 3]);
    expect(await repo.db.operations.count()).toBe(3);
  });

  it('records a monthly automation and creates the first payment if due', async () => {
    const repo = freshRepo();
    const accountId = await repo.saveAccount({
      name: 'Courant',
      openingBalanceCents: 0,
      color: 'plum',
      createdAt: '',
    });
    const debtId = await repo.saveDebt({
      name: 'Prêt',
      creditor: null,
      amountCents: 100000,
      annualRate: 0,
      monthlyPaymentCents: null,
      createdAt: '',
    });
    const debt = (await repo.db.debts.get(debtId))!;

    const message = await repo.recordTransfer(
      { accountId, amountCents: 10000, date: '2026-10-01', monthly: true },
      { kind: 'debt', debt },
      TODAY,
    );
    const again = await repo.recordTransfer(
      { accountId, amountCents: 20000, date: '2026-11-02', monthly: true },
      { kind: 'debt', debt },
      TODAY,
    );

    expect(message).toBe('Remboursement automatique programmé chaque mois.');
    expect(again).toBe('Remboursement automatique mis à jour.');
    expect(await repo.db.recurrings.count()).toBe(1);
    expect((await repo.db.operations.toArray()).map((o) => o.amountCents)).toEqual([-10000]);
  });

  it('deleting a debt keeps the repayments as plain operations', async () => {
    const repo = freshRepo();
    const accountId = await repo.saveAccount({
      name: 'Courant',
      openingBalanceCents: 0,
      color: 'plum',
      createdAt: '',
    });
    const debtId = await repo.saveDebt({
      name: 'Prêt',
      creditor: null,
      amountCents: 100000,
      annualRate: 0,
      monthlyPaymentCents: null,
      createdAt: '',
    });
    await repo.recordTransfer(
      { accountId, amountCents: 5000, date: TODAY, monthly: false },
      { kind: 'debt', debt: (await repo.db.debts.get(debtId))! },
      TODAY,
    );

    await repo.deleteDebt(debtId);

    const [op] = await repo.db.operations.toArray();
    expect(op).toMatchObject({ amountCents: -5000, debtId: null });
  });
});

describe('Backup', () => {
  it('round-trips the demo data without loss', async () => {
    const source = freshRepo();
    await loadDemo(source, TODAY);
    const data = await source.loadAll();
    const json = JSON.stringify(createBackup(data, '1.0.0', '2026-10-28T10:00:00.000Z'));

    const parsed = parseBackup(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.preview.counts).toEqual({
      accounts: 2,
      operations: data.operations.length,
      recurrings: data.recurrings.length,
      debts: 1,
      goals: 1,
    });

    const target = freshRepo();
    await target.replaceAll(parsed.backup.data);
    expect(await target.loadAll()).toEqual(data);
    expect(dashboard(await target.loadAll(), TODAY)).toEqual(dashboard(data, TODAY));
    expect(backupFileName('2026-10-28T10:00:00.000Z')).toBe('finances-2026-10-28.json');
  });

  it('rejects invalid files with readable errors', () => {
    expect(parseBackup('pas du json')).toEqual({
      ok: false,
      errors: ["Ce fichier n'est pas un JSON valide."],
    });
    expect(parseBackup('{"format":"autre"}').ok).toBe(false);

    const broken = createBackup(
      {
        accounts: [
          {
            id: 1,
            name: '',
            openingBalanceCents: 1.5,
            color: 'rouge' as never,
            createdAt: '2026-01-01T00:00:00Z',
          },
        ],
        operations: [],
        recurrings: [],
        debts: [],
        goals: [],
      },
      '1.0.0',
    );
    const result = parseBackup(JSON.stringify(broken));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toEqual([
        'compte n° 1 : champ « name » invalide.',
        'compte n° 1 : champ « openingBalanceCents » invalide.',
        'compte n° 1 : champ « color » invalide.',
      ]);
    }
  });

  it('rejects broken links between data', async () => {
    const repo = freshRepo();
    await loadDemo(repo, TODAY);
    const data = await repo.loadAll();
    data.accounts = data.accounts.slice(1);

    const result = parseBackup(JSON.stringify(createBackup(data, '1.0.0')));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.some((e) => e.includes('compte introuvable'))).toBe(true);
  });
});

describe('Dexie migrations', () => {
  it('upgrades a version 1 database and keeps its data', async () => {
    const name = `migration-${Math.random()}`;
    const v1 = new Dexie(name);
    v1.version(1).stores(SCHEMAS[1]);
    await v1
      .table('accounts')
      .add({ name: 'Ancien', openingBalanceCents: 1000, color: 'plum', createdAt: '2025-01-01T00:00:00Z' });
    // Une récurrence enregistrée avant l'apparition de la règle de jour ouvré
    await v1.table('recurrings').add({
      accountId: 1,
      label: 'Loyer',
      amountCents: -500,
      category: 'housing',
      frequency: 'monthly',
      nextDueDate: '2026-01-05',
      dayOfMonth: 5,
      active: true,
    });
    await v1
      .table('operations')
      .add({ accountId: 1, label: 'Vieux', amountCents: -100, date: '2025-02-01', category: 'other' });
    v1.close();

    const db = openDb(name);
    opened.push(db);
    await db.open();

    expect(db.verno).toBe(2);
    expect(await db.accounts.count()).toBe(1);
    expect(await db.recurrings.get(1)).toMatchObject({
      businessDayRule: 'next',
      endDate: null,
      debtId: null,
      goalId: null,
    });
    expect(await db.operations.get(1)).toMatchObject({ recurringId: null, debtId: null, goalId: null });
    expect(
      await db.operations.where('[accountId+date]').between([1, '2025-01-01'], [1, '2025-12-31']).count(),
    ).toBe(1);
  });
});
