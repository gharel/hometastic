import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { aller, creerFoyer, enregistrer, menuListe, ouvrirAjout } from './aide';

/** Récurrences courantes et glisser avec icônes (spec 012). */

test.beforeEach(async ({ page }) => {
  await creerFoyer(page);
});

async function sansViolation(page: Page, nom: string) {
  const resultats = await new AxeBuilder({ page }).analyze();
  expect(
    resultats.violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
    nom,
  ).toEqual([]);
}

/** Commence à glisser une ligne au doigt sans relâcher ; renvoie de quoi relâcher. */
async function commencerGlisser(ligne: Locator, dx: number) {
  const b = await ligne.boundingBox();
  if (!b) throw new Error('ligne invisible');
  const base = { pointerType: 'touch', pointerId: 7, isPrimary: true, button: 0 };
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  await ligne.dispatchEvent('pointerdown', { ...base, clientX: x, clientY: y });
  for (const f of [0.2, 0.5, 0.8, 1])
    await ligne.dispatchEvent('pointermove', { ...base, clientX: x + dx * f, clientY: y + 2 });
  return () => ligne.dispatchEvent('pointerup', { ...base, clientX: x + dx, clientY: y + 2 });
}

test('Répéter : choix courants visibles sans « Plus d’options »', async ({ page }) => {
  await ouvrirAjout(page, 'Tâche');
  const feuille = page.getByRole('dialog');
  await feuille.getByLabel('Quoi').fill('Sport');
  const repeter = feuille.getByLabel('Répéter');
  await expect(repeter).toBeVisible();
  await expect(feuille.locator('details.plus-options')).not.toHaveAttribute('open', '');

  // Certains jours : pilules L M M J V S D, au moins un jour reste coché.
  await repeter.selectOption('jours');
  const jours = feuille.getByRole('group', { name: 'Jours de la semaine' });
  await expect(jours.getByRole('button')).toHaveCount(7);
  for (const j of ['lundi', 'jeudi']) await jours.getByRole('button', { name: j }).click();
  await sansViolation(page, 'répéter : certains jours');

  // Plusieurs fois, quand on veut.
  await repeter.selectOption('frequence');
  await feuille.getByLabel('Nombre de fois').selectOption('3');
  await expect(feuille.getByText(/3\sfois\spar\ssemaine/)).toBeVisible();
  await enregistrer(page);

  await aller(page, 'À faire');
  const ligne = page.locator('li.tache', { hasText: 'Sport' });
  await expect(ligne).toContainText(/0\ssur\s3\scette\ssemaine/);
  await ligne.getByRole('button', { name: /^Terminer/ }).click();
  await expect(page.locator('li.tache', { hasText: 'Sport' })).toContainText(/1\ssur\s3\scette\ssemaine/);
});

test('Saisie rapide : « tous les lundis » remplit Répéter', async ({ page }) => {
  await ouvrirAjout(page, 'Tâche');
  const feuille = page.getByRole('dialog');
  await feuille.getByLabel('Quoi').fill('Sortir les poubelles tous les lundis');
  await expect(feuille.locator('.compris')).toContainText('lundi');
  await expect(feuille.getByLabel('Répéter')).toHaveValue('jours');
  await enregistrer(page);
  await aller(page, 'À faire');
  await expect(page.locator('li.tache', { hasText: 'Sortir les poubelles' })).toContainText(/Lun/);
});

test('Glisser : icône et verbe, couleur pleine passé le seuil', async ({ page }) => {
  await ouvrirAjout(page, 'Tâche');
  await page.getByRole('dialog').getByLabel('Quoi').fill('Arroser les tomates tous les jours');
  await enregistrer(page);
  await aller(page, 'À faire');
  const ligne = page.locator('li.tache', { hasText: 'Arroser les tomates' });

  const relacher = await commencerGlisser(ligne, 40);
  const indice = ligne.locator('.indice-glisser');
  await expect(indice).toHaveAttribute('data-sens', 'droite');
  await expect(indice).toContainText('Terminer');
  await expect(indice).not.toHaveClass(/pret/);
  await expect(indice.locator('svg[data-icone="valider"]')).toHaveCount(1);
  await relacher();

  const relacher2 = await commencerGlisser(
    page.locator('li.tache', { hasText: 'Arroser les tomates' }),
    -120,
  );
  const indice2 = page.locator('li.tache', { hasText: 'Arroser les tomates' }).locator('.indice-glisser');
  await expect(indice2).toContainText('Reporter');
  await expect(indice2).toHaveClass(/pret/);
  await expect(indice2.locator('svg[data-icone="calendrier"]')).toHaveCount(1);
  await relacher2();
  await expect(page.getByRole('group', { name: 'Reporter : Arroser les tomates' })).toBeVisible();
});

test('Liste à cocher : glisser pour cocher ou retirer, avec Annuler', async ({ page }) => {
  await aller(page, 'Courses');
  await menuListe(page, 'Nouvelle liste');
  await page.getByLabel('Nom').fill('Valise d’Hélène');
  await page.getByRole('radio', { name: 'À cocher (valise, préparatifs)' }).check();
  await enregistrer(page);
  for (const element of ['Maillot', 'Crème solaire']) {
    await page.getByRole('textbox', { name: 'Ajouter un article' }).fill(element);
    await page.getByRole('textbox', { name: 'Ajouter un article' }).press('Enter');
  }
  const maillot = page.locator('li.tache', { hasText: 'Maillot' });
  const relacher = await commencerGlisser(maillot, 120);
  await expect(maillot.locator('.indice-glisser')).toContainText('Cocher');
  await expect(maillot.locator('.indice-glisser')).toHaveClass(/pret/);
  await relacher();
  await expect(page.getByRole('heading', { name: '1 sur 2' })).toBeVisible();

  await (
    await commencerGlisser(page.locator('li.tache', { hasText: 'Crème solaire' }), -120)
  )();
  await expect(page.locator('li.tache', { hasText: 'Crème solaire' })).toHaveCount(0);
  await page.getByRole('status').getByRole('button', { name: 'Annuler' }).click();
  await expect(page.locator('li.tache', { hasText: 'Crème solaire' })).toHaveCount(1);
});
