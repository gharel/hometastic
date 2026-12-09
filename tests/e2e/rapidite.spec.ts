import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { aller, creerFoyer, dansJours, enregistrer, ouvrirAjout, plusDOptions } from './aide';

/** Courses plus rapides et mode magasin (spec 008), À faire plus rapide et voyage (spec 009). */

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

const tuile = (page: Page, nom: string) => page.locator(`.tuile.sur-liste[data-article="${nom}"]`);

async function sansViolation(page: Page, nom: string) {
  const resultats = await new AxeBuilder({ page }).analyze();
  expect(
    resultats.violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
    nom,
  ).toEqual([]);
}

async function changerDeTelephone(page: Page, prenom: string) {
  await aller(page, 'Nous');
  await page
    .getByRole('group', { name: 'Membre qui utilise ce téléphone' })
    .getByRole('button', { name: prenom })
    .click();
}

/** Glisse une ligne au doigt de `dx` pixels (événements de pointeur, comme sur un téléphone). */
async function glisser(ligne: Locator, dx: number) {
  const b = await ligne.boundingBox();
  if (!b) throw new Error('ligne invisible');
  const base = { pointerType: 'touch', pointerId: 7, isPrimary: true, button: 0 };
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  await ligne.dispatchEvent('pointerdown', { ...base, clientX: x, clientY: y });
  for (const f of [0.2, 0.5, 0.8, 1])
    await ligne.dispatchEvent('pointermove', { ...base, clientX: x + dx * f, clientY: y + 2 });
  await ligne.dispatchEvent('pointerup', { ...base, clientX: x + dx, clientY: y + 2 });
}

test('Courses : saisie en tête, menu, une seule grille, Annuler', async ({ page }) => {
  await aller(page, 'Courses');
  // Pas de bouton Ajouter flottant sur Courses : la saisie suffit.
  await expect(page.locator('.fab')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Liste', exact: true })).toHaveCount(0);
  await ajouter(page, 'pain', 'bananes', 'lait', 'pommes');

  // Une seule grille rangée par rayon, sans titres de rayon hors magasin.
  await expect(page.locator('.vue ul.tuiles')).toHaveCount(1);
  await expect(page.locator('.tuile.sur-liste .tuile-nom')).toHaveText(['Bananes', 'Pommes', 'Pain', 'Lait']);
  await expect(page.locator('.rayon h3')).toHaveCount(0);

  // Menu des actions : Échap le referme, le focus revient au bouton.
  const menu = page.getByRole('button', { name: 'Actions de la liste' });
  await menu.click();
  await expect(page.locator('.menu-liste')).toBeVisible();
  await expect(page.locator('.menu-liste')).toContainText('Toutes les icônes du catalogue');
  await sansViolation(page, 'courses, menu ouvert');
  await page.keyboard.press('Escape');
  await expect(page.locator('.menu-liste')).toBeHidden();
  await expect(menu).toBeFocused();

  // Astuce affichée une fois.
  const astuce = page.getByText(/Touchez un article pour le cocher/);
  await expect(astuce).toBeVisible();
  await page.getByRole('button', { name: 'Compris' }).click();
  await page.reload();
  await expect(tuile(page, 'Pain')).toBeVisible();
  await expect(astuce).toHaveCount(0);

  // Cocher, puis Annuler : l’article revient tel quel.
  await tuile(page, 'Pain').click();
  await expect(tuile(page, 'Pain')).toHaveCount(0);
  const annonce = page.getByRole('status').filter({ hasText: 'Acheté : Pain' });
  await expect(annonce).toBeVisible();
  await annonce.getByRole('button', { name: 'Annuler' }).click();
  await expect(tuile(page, 'Pain')).toBeVisible();
  await sansViolation(page, 'courses');
});

test('Mode magasin : grandes tuiles par rayon, pas trouvé, annuler, courses terminées, vu de l’autre', async ({
  page,
}) => {
  await aller(page, 'Courses');
  await ajouter(page, 'pain', 'bananes', 'lait');
  await page.getByRole('button', { name: 'Faire les courses' }).click();

  const bandeau = page.getByRole('region', { name: 'Mode magasin' });
  await expect(bandeau).toContainText('0 sur 3');
  await expect(page.getByRole('textbox', { name: 'Ajouter un article' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Boulangerie 1' })).toBeVisible();
  await sansViolation(page, 'mode magasin');

  await tuile(page, 'Bananes').click();
  await expect(bandeau).toContainText('1 sur 3');
  await page.getByRole('button', { name: 'Pas trouvé : Lait' }).click();
  await expect(page.getByRole('button', { name: 'Pas trouvé : Lait' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(tuile(page, 'Lait')).toContainText('Pas trouvé');

  // Annuler défait le dernier geste (le « pas trouvé »), puis le précédent (l’achat).
  await bandeau.getByRole('button', { name: 'Annuler' }).click();
  await expect(page.getByRole('button', { name: 'Pas trouvé : Lait' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await bandeau.getByRole('button', { name: 'Annuler' }).click();
  await expect(bandeau).toContainText('0 sur 3');

  await tuile(page, 'Bananes').click();
  await page.getByRole('button', { name: 'Pas trouvé : Lait' }).click();

  // L’autre téléphone (ici : Hélène sur le même appareil) voit que Guillaume fait les courses.
  await changerDeTelephone(page, 'Hélène');
  await aller(page, 'Aujourd’hui');
  await expect(page.getByText('Guillaume fait les courses')).toBeVisible();
  await aller(page, 'Courses');
  await expect(page.getByText('Guillaume fait les courses')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Mode magasin' })).toHaveCount(0);

  // Guillaume retrouve son mode magasin et termine.
  await changerDeTelephone(page, 'Guillaume');
  await aller(page, 'Courses');
  await page.getByRole('button', { name: 'Courses terminées' }).click();
  await expect(page.getByRole('status')).toContainText('Courses terminées : 1 article, 1 pas trouvé');
  await expect(page.getByRole('textbox', { name: 'Ajouter un article' })).toBeVisible();
  await expect(tuile(page, 'Lait')).toContainText('Pas trouvé');

  await changerDeTelephone(page, 'Hélène');
  await aller(page, 'Courses');
  await expect(page.locator('.bandeau')).toContainText(
    /Courses faites par Guillaume\s:\s1\sarticle,\s1\spas\strouvé/,
  );
  // Pain, déjà vu par Hélène avant de changer de page : plus d’anneau, mais toujours « ajouté par ».
  await expect(tuile(page, 'Pain')).not.toHaveClass(/nouvelle/);
  await expect(tuile(page, 'Pain')).toHaveAccessibleName(/ajouté par Guillaume/);

  // Nouvel ajout de Guillaume : anneau à la première vue d’Hélène, éteint au changement de page.
  await changerDeTelephone(page, 'Guillaume');
  await aller(page, 'Courses');
  const saisie = page.getByRole('textbox', { name: 'Ajouter un article' });
  await saisie.fill('beurre');
  await saisie.press('Enter');
  await changerDeTelephone(page, 'Hélène');
  await aller(page, 'Courses');
  await expect(tuile(page, 'Beurre')).toHaveClass(/nouvelle/);
  await aller(page, 'Aujourd’hui');
  await aller(page, 'Courses');
  await expect(tuile(page, 'Beurre')).not.toHaveClass(/nouvelle/);
  await expect(tuile(page, 'Beurre')).toHaveAccessibleName(/ajouté par Guillaume/);
});

test('À faire : glisser pour terminer ou reporter, dates lisibles, filtres sur une ligne', async ({
  page,
}) => {
  for (const [titre, jours] of [
    ['Arroser les plantes', 0],
    ['Changer le filtre', 20],
    ['Renouveler l’assurance', 200],
  ] as const) {
    await ouvrirAjout(page, 'Tâche');
    await page.getByLabel('Quoi').fill(titre);
    await page.getByLabel('Quand').fill(dansJours(jours));
    await enregistrer(page);
  }
  await aller(page, 'À faire');
  await expect(page.locator('.fab')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Dans le mois' })).toContainText('Changer le filtre');
  await expect(page.getByRole('region', { name: 'Dans le mois' })).not.toContainText(/Dans 20\sj/);
  await expect(page.getByRole('region', { name: 'Plus tard' })).not.toContainText(/Dans 200\sj/);
  await expect(page.locator('.bouton-modifier')).toHaveCount(0);
  await expect(page.getByText(/Glissez-la vers la droite/)).toBeVisible();
  await sansViolation(page, 'à faire');

  // Glisser vers la droite : faite, avec « Annuler ».
  const ligne = page.locator('li.tache', { hasText: 'Arroser les plantes' });
  await glisser(ligne, 160);
  await expect(page.getByRole('region', { name: 'Aujourd’hui' })).toHaveCount(0);
  await page.getByRole('status').getByRole('button', { name: 'Annuler' }).click();
  await expect(page.getByRole('region', { name: 'Aujourd’hui' })).toContainText('Arroser les plantes');

  // Glisser vers la gauche : reporter à demain.
  await glisser(page.locator('li.tache', { hasText: 'Arroser les plantes' }), -160);
  const reports = page.getByRole('group', { name: 'Reporter : Arroser les plantes' });
  await expect(reports.getByRole('button')).toHaveText(['Demain', 'Ce week-end', 'Lundi prochain', '']);
  await reports.getByRole('button', { name: 'Demain' }).click();
  await expect(page.getByRole('region', { name: 'Cette semaine' })).toContainText('Arroser les plantes');
  await expect(page.getByRole('region', { name: 'Cette semaine' })).toContainText('Demain');

  // Un seul rang de filtres, même avec deux personnes.
  const filtres = page.getByRole('group', { name: 'Filtrer les tâches' });
  const hauteur = (await filtres.boundingBox())?.height ?? 0;
  expect(hauteur).toBeLessThan(60);
});

test('Nouvelle tâche : raccourcis, saisie rapide, plus d’options et étapes', async ({ page }) => {
  await ouvrirAjout(page, 'Tâche');
  const feuille = page.getByRole('dialog');
  await expect(feuille.locator('details.plus-options')).not.toHaveAttribute('open', '');
  await feuille.getByLabel('Quoi').fill('Faire le plein');
  await feuille.getByRole('button', { name: 'Demain' }).click();
  await expect(feuille.getByLabel('Quand')).toHaveValue(dansJours(1));
  await sansViolation(page, 'feuille de tâche');
  await enregistrer(page);

  await ouvrirAjout(page, 'Tâche');
  await feuille.getByLabel('Quoi').fill('RDV garage vendredi à 14h @Hélène');
  await expect(feuille.getByText(/Compris\s:\svendredi\s.*14\sh\s00\s·\spour\sHélène/)).toBeVisible();
  await plusDOptions(page);
  for (const etape of ['Appeler le garage', 'Déposer la voiture']) {
    await feuille.getByLabel('Nouvelle étape').fill(etape);
    await feuille.getByLabel('Nouvelle étape').press('Enter');
  }
  await feuille.getByRole('checkbox', { name: 'Appeler le garage' }).check();
  await enregistrer(page);

  await aller(page, 'À faire');
  const rdv = page.locator('li.tache', { hasText: 'RDV garage' });
  await expect(rdv.locator('.tache-titre')).toHaveText('RDV garage');
  await expect(rdv).toContainText('à 14 h 00');
  await expect(rdv).toContainText('1 sur 2 étapes');
  await expect(rdv.getByText('Pour Hélène')).toBeAttached();

  // « Ignorer » garde le texte tel quel.
  await ouvrirAjout(page, 'Tâche');
  await feuille.getByLabel('Quoi').fill('Lire le chapitre demain');
  await feuille.getByRole('button', { name: 'Ignorer' }).click();
  await enregistrer(page);
  await aller(page, 'À faire');
  await expect(page.getByRole('region', { name: 'Un jour' })).toContainText('Lire le chapitre demain');
});

test('Voyage : préparatifs habituels et une valise par personne', async ({ page }) => {
  await ouvrirAjout(page, 'Projet');
  await page.getByRole('radio', { name: 'Voyage' }).check();
  await page.getByLabel('Nom').fill('Vacances aux îles');
  await page.getByLabel('Début').fill(dansJours(45));
  await expect(page.getByLabel('Préparatifs habituels')).toBeChecked();
  await enregistrer(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Vacances aux îles' })).toBeVisible();
  await expect(page.getByRole('status')).toContainText('4 préparatifs et 2 valises');

  const taches = page.getByRole('region', { name: 'Tâches' });
  for (const t of ['papiers d’identité', 'assurance voyage', 'Préparer les valises', 'Vider le frigo'])
    await expect(taches.getByText(new RegExp(t))).toBeVisible();
  await expect(taches.getByText(/animaux/)).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Valise de Guillaume/ })).toBeVisible();
  await page.getByRole('link', { name: /Valise d’Hélène/ }).click();
  await expect(page.getByRole('button', { name: 'Cocher : Crème solaire' })).toBeVisible();
});

test('Bouton Ajouter : seulement sur Aujourd’hui, À faire et Foyer', async ({ page }) => {
  for (const [onglet, attendu] of [
    ['Aujourd’hui', 1],
    ['Courses', 0],
    ['À faire', 1],
    ['Foyer', 1],
    ['Nous', 0],
  ] as const) {
    await aller(page, onglet);
    await expect(page.locator('.fab'), onglet).toHaveCount(attendu);
  }
});

test('heure d’une tâche : 8 h, 13 h, 17 h d’un geste, sinon minutes de 5 en 5', async ({ page }) => {
  await ouvrirAjout(page, 'Tâche');
  await page.getByLabel('Quoi').fill('Sortir les poubelles');
  const minutes = page.getByRole('combobox', { name: 'Minutes' });
  await expect(minutes).toBeDisabled();
  await page.getByRole('button', { name: '17 h' }).click();
  await expect(page.getByRole('combobox', { name: 'Heure', exact: true })).toHaveValue('17');
  await expect(page.getByRole('button', { name: '17 h' })).toHaveAttribute('aria-pressed', 'true');
  await expect(minutes.locator('option')).toHaveText([
    '00',
    '05',
    '10',
    '15',
    '20',
    '25',
    '30',
    '35',
    '40',
    '45',
    '50',
    '55',
  ]);
  await minutes.selectOption('45');
  await expect(page.getByRole('button', { name: '17 h' })).toHaveAttribute('aria-pressed', 'false');
  await enregistrer(page);
  await aller(page, 'À faire');
  await expect(page.getByText(/17\sh\s45/).first()).toBeVisible();
});
