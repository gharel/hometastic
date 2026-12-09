import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { aller, creerFoyer, dansJours, enregistrer, menuListe, ouvrirAjout } from './aide';

/** Tri et ordre libre des articles et des tâches, astuce en encart (spec 010). */

test.beforeEach(async ({ page }) => {
  await creerFoyer(page);
});

async function ajouter(page: Page, ...textes: string[]) {
  const saisie = page.getByRole('textbox', { name: 'Ajouter un article' });
  for (const t of textes) {
    await saisie.fill(t);
    await saisie.press('Enter');
  }
}

async function trier(page: Page, menu: string, choix: string) {
  await page.getByRole('button', { name: menu }).click();
  await page.locator('.menu-liste').getByText('Trier', { exact: true }).click();
  await page.getByRole('dialog').getByRole('radio', { name: choix }).check();
  await enregistrer(page);
}

async function sansViolation(page: Page, nom: string) {
  const r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
    nom,
  ).toEqual([]);
}

/** Fait glisser la poignée d’un élément sur un autre (événements de pointeur, comme au doigt). */
async function glisserSur(poignee: Locator, cible: Locator) {
  const a = await poignee.boundingBox();
  const b = await cible.boundingBox();
  if (!a || !b) throw new Error('élément invisible');
  const base = { pointerType: 'touch', pointerId: 9, isPrimary: true, button: 0 };
  await poignee.dispatchEvent('pointerdown', {
    ...base,
    clientX: a.x + a.width / 2,
    clientY: a.y + a.height / 2,
  });
  await poignee.dispatchEvent('pointermove', {
    ...base,
    clientX: b.x + b.width / 2,
    clientY: b.y + b.height / 2,
  });
  await poignee.dispatchEvent('pointerup', {
    ...base,
    clientX: b.x + b.width / 2,
    clientY: b.y + b.height / 2,
  });
}

const noms = (page: Page) => page.locator('.vue .tuile-nom');

test('astuce en encart, puis tri des courses : alphabétique, ajout, libre et réorganisation', async ({
  page,
}) => {
  await aller(page, 'Courses');
  await ajouter(page, 'pain', 'bananes', 'lait', 'pommes');

  const astuce = page.getByRole('note');
  await expect(astuce).toContainText('Touchez un article pour le cocher');
  await expect(astuce.getByRole('button', { name: 'Compris' })).toBeVisible();
  await sansViolation(page, 'astuce');

  await expect(noms(page)).toHaveText(['Bananes', 'Pommes', 'Pain', 'Lait']);
  await trier(page, 'Actions de la liste', 'Alphabétique');
  await expect(noms(page)).toHaveText(['Bananes', 'Lait', 'Pain', 'Pommes']);
  await trier(page, 'Actions de la liste', 'Date d’ajout');
  await expect(noms(page)).toHaveText(['Pain', 'Bananes', 'Lait', 'Pommes']);

  await trier(page, 'Actions de la liste', 'Libre (je réorganise)');
  await menuListe(page, 'Réorganiser');
  await expect(page.getByText(/Faites glisser un élément/)).toBeVisible();
  await sansViolation(page, 'réorganiser les courses');
  await page.getByRole('button', { name: 'Après : Pain' }).click();
  await expect(noms(page)).toHaveText(['Bananes', 'Pain', 'Lait', 'Pommes']);
  await page.getByRole('button', { name: 'Avant : Pommes' }).click();
  await expect(noms(page)).toHaveText(['Bananes', 'Pain', 'Pommes', 'Lait']);
  await glisserSur(page.locator('[data-reorg] .reorg-poignee').nth(3), page.locator('[data-reorg]').first());
  await expect(noms(page)).toHaveText(['Lait', 'Bananes', 'Pain', 'Pommes']);
  await page.getByRole('button', { name: 'Terminer' }).click();

  // Ordre enregistré : il revient après rechargement, un nouvel article arrive à la fin.
  await page.reload();
  await ajouter(page, 'café');
  await expect(noms(page)).toHaveText(['Lait', 'Bananes', 'Pain', 'Pommes', 'Café']);
});

test('liste à cocher : ordre libre, les éléments cochés restent en bas', async ({ page }) => {
  await aller(page, 'Courses');
  await menuListe(page, 'Nouvelle liste');
  await page.getByLabel('Nom').fill('Valise');
  await page.getByRole('radio', { name: 'À cocher (valise, préparatifs)' }).check();
  await enregistrer(page);
  await ajouter(page, 'Maillot', 'Crème solaire', 'Chargeur');
  await trier(page, 'Actions de la liste', 'Libre (je réorganise)');
  await menuListe(page, 'Réorganiser');
  await page.getByRole('button', { name: 'Avant : Chargeur' }).click();
  await page.getByRole('button', { name: 'Terminer' }).click();
  await page.getByRole('button', { name: 'Cocher : Maillot' }).click();
  await expect(page.locator('.vue .tache-titre')).toHaveText(['Chargeur', 'Crème solaire', 'Maillot']);
  await expect(page.locator('.vue .tache-titre').first()).toHaveText('Chargeur');
});

test('tâches : tri partagé (alphabétique, libre) sur À faire et dans un projet', async ({ page }) => {
  for (const [titre, j] of [
    ['Réserver le restaurant', 3],
    ['Appeler le plombier', 10],
    ['Changer les draps', 1],
  ] as const) {
    await ouvrirAjout(page, 'Tâche');
    await page.getByLabel('Quoi').fill(titre);
    await page.getByLabel('Autre date').fill(dansJours(j));
    await enregistrer(page);
  }
  await aller(page, 'À faire');
  const titres = page.locator('.vue .tache-titre');
  await expect(titres).toHaveText(['Changer les draps', 'Réserver le restaurant', 'Appeler le plombier']);

  await trier(page, 'Actions des tâches', 'Alphabétique');
  await expect(page.getByRole('region', { name: 'Tâches' })).toBeVisible();
  await expect(titres).toHaveText(['Appeler le plombier', 'Changer les draps', 'Réserver le restaurant']);

  await trier(page, 'Actions des tâches', 'Libre (je réorganise)');
  await page.getByRole('button', { name: 'Actions des tâches' }).click();
  await page.locator('.menu-liste').getByText('Réorganiser', { exact: true }).click();
  await sansViolation(page, 'réorganiser les tâches');
  await page.getByRole('button', { name: 'Avant : Appeler le plombier' }).click();
  await page.getByRole('button', { name: 'Terminer' }).click();
  await expect(titres).toHaveText(['Appeler le plombier', 'Réserver le restaurant', 'Changer les draps']);
  await page.reload();
  await expect(titres).toHaveText(['Appeler le plombier', 'Réserver le restaurant', 'Changer les draps']);
});
