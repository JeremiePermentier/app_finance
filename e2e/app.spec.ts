import { expect, test, type Page } from '@playwright/test';

const isDesktop = (page: Page): boolean => (page.viewportSize()?.width ?? 0) >= 1024;

async function newOperation(page: Page): Promise<void> {
  if (isDesktop(page)) await page.getByRole('button', { name: 'Nouvelle opération' }).first().click();
  else await page.getByRole('navigation').getByRole('button', { name: 'Nouvelle opération' }).click();
  await expect(page.getByRole('dialog', { name: 'Nouvelle opération' })).toBeVisible();
}

const total = (page: Page) => page.getByTestId('total');

test('compte → opération → récurrence → solde', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Bienvenue dans Finances' })).toBeVisible();

  // Compte
  await page.getByRole('button', { name: 'Ajouter mon premier compte' }).click();
  const accountSheet = page.getByRole('dialog', { name: 'Nouveau compte' });
  await accountSheet.getByLabel('Nom').fill('Compte courant');
  await accountSheet.getByLabel("Solde d'ouverture").fill('1000');
  await accountSheet.getByRole('button', { name: 'Ajouter le compte' }).click();
  await expect(accountSheet).toBeHidden();
  await expect(total(page)).toHaveText('1 000,00 €');

  // Opération : la catégorie est devinée
  await newOperation(page);
  const opSheet = page.getByRole('dialog', { name: 'Nouvelle opération' });
  await opSheet.getByLabel('Montant').fill('42,50');
  await opSheet.getByLabel('Libellé').fill('CB Carrefour Market');
  await expect(opSheet.getByLabel(/Catégorie/)).toHaveValue('groceries');
  await opSheet.getByRole('button', { name: 'Ajouter' }).click();
  await expect(opSheet).toBeHidden();
  await expect(page.getByText('Dépense ajoutée.')).toBeVisible();
  await expect(total(page)).toHaveText('957,50 €');

  // Récurrence dont l'échéance est passée : rattrapée tout de suite (3 mois → 3 loyers)
  await page.goto('/#/automatisations');
  await page.getByRole('button', { name: 'Nouvelle automatisation' }).first().click();
  const recSheet = page.getByRole('dialog', { name: 'Nouvelle automatisation' });
  await recSheet.getByLabel('Montant').fill('100');
  await recSheet.getByLabel('Libellé').fill('Loyer garage');
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth() - 2, 1);
  const iso = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-01`;
  await recSheet.getByLabel('Prochaine échéance').fill(iso);
  await recSheet.getByLabel('Un week-end ou un jour férié').selectOption('exact');
  await recSheet.getByRole('button', { name: 'Automatiser' }).click();
  await expect(recSheet).toBeHidden();
  await expect(page.getByText('Loyer garage')).toBeVisible();

  await page.goto('/#/');
  // 1 000 − 42,50 − 3 × 100 (échéances du 1er il y a deux mois, le mois dernier et ce mois-ci)
  await expect(total(page)).toHaveText('657,50 €');

  // Les données survivent au rechargement (IndexedDB)
  await page.reload();
  await expect(total(page)).toHaveText('657,50 €');

  // L'œil masque les montants, et la préférence est gardée
  await page.getByRole('button', { name: 'Masquer les montants' }).click();
  await expect(total(page)).toHaveText('•••• €');
  await page.reload();
  await expect(total(page)).toHaveText('•••• €');
});

test('suppression avec « Annuler »', async ({ page }) => {
  await page.goto('/#/reglages');
  await page.getByRole('button', { name: 'Charger les données de démo' }).click();
  await expect(page.getByText('Données de démonstration chargées.')).toBeVisible();
  await page.goto('/#/operations');
  const rows = page.locator('.op-row');
  const count = await rows.count();
  expect(count).toBeGreaterThan(0);

  await rows.first().locator('.op').click();
  const sheet = page.getByRole('dialog', { name: 'Modifier l’opération' });
  await sheet.getByRole('button', { name: 'Supprimer' }).click();
  await expect(rows).toHaveCount(count - 1);
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(rows).toHaveCount(count);
});

test('démarre hors ligne après une première visite', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Bienvenue dans Finances' })).toBeVisible();
  // Le service worker a fini de précacher le build
  await page.waitForFunction(async () => {
    const registration = await navigator.serviceWorker.ready;
    return registration.active?.state === 'activated';
  });
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Bienvenue dans Finances' })).toBeVisible();
  await page.goto('/#/reglages');
  await expect(page.getByTestId('version')).toHaveText(/\d+\.\d+\.\d+/);
  await context.setOffline(false);
});

test('manifeste installable', async ({ request }) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  expect(manifest.display).toBe('standalone');
  expect(manifest.display_override).toEqual(['window-controls-overlay', 'standalone']);
  expect(manifest.icons.some((i: { purpose: string }) => i.purpose === 'maskable')).toBe(true);
  expect(manifest.shortcuts.map((s: { name: string }) => s.name)).toEqual(['Nouvelle opération', 'Accueil']);
});
