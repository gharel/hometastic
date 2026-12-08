import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { aller, creerFoyer } from './aide';

// Les tests tournent sur un build sans projet Firebase : la synchronisation est « à brancher ».

test('Nous : la synchronisation attend le projet Firebase, l’app reste locale', async ({ page }) => {
  await creerFoyer(page);
  await expect(page.locator('header .synchro')).toContainText('Non partagé');
  await aller(page, 'Nous');
  const synchro = page.getByRole('region', { name: 'Synchronisation' });
  await expect(synchro.getByText('Téléphone d’Hélène')).toBeVisible();
  await expect(synchro.getByText('À venir')).toBeVisible();
  await expect(synchro.getByText(/projet Firebase du foyer sera branché/)).toBeVisible();
  await expect(synchro.getByRole('button', { name: 'Activer la synchronisation' })).toHaveCount(0);
});

test('Lien d’invitation ouvert avant le branchement : message clair, sans plantage', async ({ page }) => {
  await page.goto('./#/rejoindre/AbCdEfGhIjKl.AAAAAAAAAAAAAAAAAAAAAA.' + 'a'.repeat(43));
  await expect(page.getByRole('heading', { level: 1, name: 'Rejoindre le foyer' })).toBeVisible();
  await expect(page.getByText(/pas encore branchée/)).toBeVisible();
  const resultats = await new AxeBuilder({ page }).analyze();
  expect(resultats.violations).toEqual([]);

  // Retour à Hometastic : premier lancement habituel.
  await page.getByRole('link', { name: 'Retour à Hometastic' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Bienvenue dans Hometastic' })).toBeVisible();
});

test('premier lancement : « J’ai reçu une invitation » ouvre l’écran Rejoindre', async ({ page }) => {
  await page.goto('./');
  await page.getByText('J’ai reçu une invitation').click();
  const champ = page.getByLabel('Lien ou code d’invitation');
  await champ.fill('pas un code');
  await page.getByRole('button', { name: 'Rejoindre', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('n’est pas valide');
  await champ.fill(`https://exemple.org/#/rejoindre/abcdefghij12.${'s'.repeat(22)}.${'c'.repeat(43)}`);
  await page.getByRole('button', { name: 'Rejoindre', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Rejoindre le foyer' })).toBeVisible();
});

test('foyer partagé : un téléphone sans membre choisi demande qui l’utilise (spec 011)', async ({ page }) => {
  await creerFoyer(page);
  await page.evaluate(() => {
    localStorage.setItem('nid:synchro', JSON.stringify({ foyerId: 'foyer-essai' }));
    localStorage.removeItem('nid:membre');
  });
  await page.reload();
  const question = page.getByRole('group', { name: /Qui utilise ce téléphone/ });
  await expect(question).toBeVisible();
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
  await question.getByRole('button', { name: 'Hélène' }).click();
  await expect(question).toHaveCount(0);
  await expect(page.getByText('Bonjour Hélène.')).toBeVisible();
});

test('contour de focus au clavier seulement, même après un focus par programme', async ({ page }) => {
  await creerFoyer(page);
  const saisie = () => page.evaluate(() => document.documentElement.dataset.saisie);
  const contour = () =>
    page.evaluate(() =>
      document.activeElement ? getComputedStyle(document.activeElement).outlineStyle : '',
    );
  await page.keyboard.press('Tab');
  expect(await saisie()).toBe('clavier');
  expect(await contour()).not.toBe('none');
  await page.locator('#bouton-theme').click();
  expect(await saisie()).toBe('pointeur');
  expect(await contour()).toBe('none');
});
