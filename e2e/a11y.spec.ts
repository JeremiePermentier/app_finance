import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// Audit d'accessibilité (axe-core, le moteur de Lighthouse) sur chaque écran, en clair et en sombre
async function audit(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(
    blocking.map(
      (v) => `${label} — ${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`,
    ),
  ).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`accessibilité (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('/#/reglages');
    await page.getByRole('button', { name: 'Charger les données de démo' }).click();
    await expect(page.getByText('Données de démonstration chargées.')).toBeVisible();
    await audit(page, 'Réglages');

    for (const [path, title] of [
      ['/#/', 'Accueil'],
      ['/#/operations', 'Opérations'],
      ['/#/automatisations', 'Automatisations'],
      ['/#/objectifs', 'Objectifs & dettes'],
      ['/#/objectifs?vue=dettes', 'Objectifs & dettes'],
      ['/#/dettes/1', 'Crédit voiture'],
      ['/#/objectifs/1', '🏖️ Vacances'],
    ] as const) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
      await audit(page, path);
    }

    await page.goto('/#/operations');
    await page.locator('.op').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await audit(page, 'Feuille opération');
  });
}
