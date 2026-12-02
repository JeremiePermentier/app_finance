import { expect, test, type Page } from '@playwright/test';

// Version publiée sur GitHub Pages (VITE_DEMO=1) : données d'exemple, lecture seule
const DEMO_URL = 'http://localhost:4175';

const isDesktop = (page: Page): boolean => (page.viewportSize()?.width ?? 0) >= 1024;

test('démo : données d’exemple consultables, aucune écriture possible', async ({ page }) => {
  await page.goto(`${DEMO_URL}/`);
  await expect(page.getByTestId('demo-notice')).toBeVisible();
  const total = await page.getByTestId('total').textContent();
  expect(total).toMatch(/€/);

  // Ajouter : un toast explique, aucun formulaire ne s'ouvre
  const add = isDesktop(page)
    ? page.getByRole('button', { name: 'Nouvelle opération' }).first()
    : page.getByRole('navigation').getByRole('button', { name: 'Nouvelle opération' });
  await add.click();
  await expect(page.getByText('Version de démonstration : ajout et modification désactivés.')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Modifier une opération : refusé aussi
  await page.goto(`${DEMO_URL}/#/operations`);
  await page.locator('.op').first().click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Réglages : ni restauration, ni effacement, ni code PIN
  await page.goto(`${DEMO_URL}/#/reglages`);
  await expect(page.getByRole('button', { name: 'Exporter' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Restaurer' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Tout effacer' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /code PIN/ })).toHaveCount(0);

  // Après rechargement, les mêmes données
  await page.goto(`${DEMO_URL}/`);
  await expect(page.getByTestId('total')).toHaveText(total!);
});
