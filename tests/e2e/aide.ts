import { expect, type Page } from '@playwright/test';

export const aujourdhui = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const dansJours = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Premier lancement : crée le foyer « Guillaume et Hélène » (données fictives). */
export async function creerFoyer(page: Page) {
  await page.goto('./');
  await page.getByLabel('Votre prénom').fill('Guillaume');
  await page.getByRole('button', { name: 'Ajouter une personne' }).click();
  await page.getByLabel('Prénom de la personne 2').fill('Hélène');
  await page.getByRole('button', { name: 'Créer le foyer' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Aujourd’hui' })).toBeVisible();
}

export async function ouvrirAjout(
  page: Page,
  brique: 'Article' | 'Tâche' | 'Fiche' | 'Projet' | 'À voir' | 'Virement',
) {
  // Le bouton Ajouter n’est que sur Aujourd’hui, À faire et Foyer (spec 008).
  const fab = page.getByRole('button', { name: 'Ajouter un article, une tâche, une fiche ou un projet' });
  if (!(await fab.isVisible())) await aller(page, 'Aujourd’hui');
  await fab.click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: new RegExp(`^${brique}`) })
    .click();
}

/** Menu « Actions de la liste » de l’écran Courses (spec 008). */
export async function menuListe(
  page: Page,
  action:
    | 'Modifier la liste'
    | 'Modifier les articles'
    | 'Toutes les icônes du catalogue'
    | 'Nouvelle liste'
    | 'Trier'
    | 'Réorganiser',
) {
  await page.getByRole('button', { name: 'Actions de la liste' }).click();
  await page.locator('.menu-liste').getByText(action, { exact: true }).click();
}

/** Ouvre « Plus d’options » de la feuille de tâche (répétition, rattachement, étapes…). */
export async function plusDOptions(page: Page) {
  const details = page.getByRole('dialog').locator('details.plus-options');
  if (!(await details.evaluate((d) => (d as HTMLDetailsElement).open)))
    await details.locator('summary').click();
}

export async function enregistrer(page: Page) {
  await page.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

export async function aller(page: Page, onglet: 'Aujourd’hui' | 'Courses' | 'À faire' | 'Foyer' | 'Nous') {
  await page
    .getByRole('navigation', { name: 'Navigation principale' })
    .getByRole('link', { name: onglet, exact: true })
    .click();
}
