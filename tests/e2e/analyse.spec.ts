import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { aller, creerFoyer, enregistrer, ouvrirAjout, plusDOptions } from './aide';

async function nouvelleTache(
  page: Page,
  titre: string,
  options: { duree?: string; pour?: string; repeter?: string } = {},
) {
  await ouvrirAjout(page, 'Tâche');
  await page.getByLabel('Quoi').fill(titre);
  if (options.pour) await page.getByRole('radio', { name: options.pour, exact: true }).check();
  if (options.duree || options.repeter) await plusDOptions(page);
  if (options.duree) await page.getByLabel(/^Durée \(min\)/).fill(options.duree);
  if (options.repeter) await page.getByLabel('Répéter').selectOption(options.repeter);
  await enregistrer(page);
}

async function ceTelephoneEst(page: Page, prenom: string) {
  await aller(page, 'Nous');
  await page
    .getByRole('group', { name: 'Membre qui utilise ce téléphone' })
    .getByRole('button', { name: prenom })
    .click();
}

test('Analyse : durée estimée, qui fait quoi, charge mentale, rééquilibrage', async ({ page }) => {
  await creerFoyer(page);

  // La durée est estimée d’après le titre.
  await ouvrirAjout(page, 'Tâche');
  await page.getByLabel('Quoi').fill('Lancer une machine');
  await plusDOptions(page);
  await expect(page.getByRole('dialog').getByText(/Estimée à 10\smin \(linge\)/)).toBeVisible();
  await page.getByRole('button', { name: 'Fermer' }).click();

  // Hélène fait beaucoup : grand ménage (3 h) et lessive ; Guillaume prépare un repas.
  await nouvelleTache(page, 'Grand ménage', { duree: '180' });
  await nouvelleTache(page, 'Lessive', { pour: 'Hélène', repeter: 'semaine' });
  await nouvelleTache(page, 'Repassage', { pour: 'Hélène', repeter: 'semaine' });
  await nouvelleTache(page, 'Préparer le repas');
  await ceTelephoneEst(page, 'Hélène');
  await aller(page, 'À faire');
  await page.getByRole('button', { name: 'Terminer : Grand ménage' }).click();
  await page.getByRole('button', { name: 'Terminer : Lessive' }).click();
  await ceTelephoneEst(page, 'Guillaume');
  await aller(page, 'À faire');
  await page.getByRole('button', { name: 'Terminer : Préparer le repas' }).click();

  await aller(page, 'Nous');
  await page.getByRole('link', { name: /Qui fait quoi, charge mentale/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Analyse' })).toBeVisible();

  const quiFait = page.getByRole('region', { name: 'Ce mois-ci' });
  const carteHelene = quiFait.locator('.carte-membre', { hasText: 'Hélène' });
  await expect(carteHelene).toContainText(/3\sh\s25/);
  await expect(carteHelene).toContainText(/Charge\s4\sh\s55/);
  await expect(quiFait.locator('.carte-membre', { hasText: 'Guillaume' })).toContainText(/30\smin/);
  await expect(
    page.getByRole('region', { name: 'Charge mentale' }).getByText(/4\stâches prévues/),
  ).toBeVisible();

  await expect(quiFait.getByText(/Hélène\sa\s4\sh\s25\sde\scharge\sen\splus\sque\sGuillaume/)).toBeVisible();
  // Tâche par tâche : un tableau, plus gros écarts d’abord, la part la plus forte en gras.
  const tableau = page.getByRole('region', { name: 'Tâche par tâche' }).getByRole('table');
  await expect(tableau.getByRole('columnheader')).toHaveText(['Tâche', 'Guillaume', 'Hélène']);
  const premiere = tableau.locator('tbody tr').first();
  await expect(premiere.getByRole('rowheader')).toHaveText('Grand ménage');
  await expect(premiere.locator('td.fort')).toHaveText(/^3\sh/);
  await expect(tableau.getByRole('rowheader', { name: 'Lessive' })).toBeVisible();
  const equilibre = page.getByRole('region', { name: 'Pour rééquilibrer' });
  await equilibre.getByRole('button', { name: 'Confier à Guillaume' }).first().click();
  await expect(page.getByRole('status')).toContainText('confiée à Guillaume');

  await expect(page.getByRole('region', { name: 'Par domaine' }).getByText('Ménage')).toBeVisible();
  // Six derniers mois : les mois vides sont masqués.
  await expect(page.getByRole('region', { name: 'Six derniers mois' }).getByRole('link')).toHaveCount(1);

  const resultats = await new AxeBuilder({ page }).analyze();
  expect(resultats.violations.map((v) => v.id)).toEqual([]);
  const debord = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(debord).toBeLessThanOrEqual(0);
  await page.screenshot({ path: 'docs/captures/app-telephone-analyse-light.png', fullPage: true });

  // Mois précédent : vide.
  await page.getByRole('link', { name: /Mois précédent/ }).click();
  await expect(page.getByText(/Rien de coché ce mois-ci/)).toBeVisible();
});

test('Durées et charge : pénibilité, lessive à deux, nos habitudes (spec 013)', async ({ page }) => {
  await creerFoyer(page);

  // Pénibilité devinée, modifiable.
  await ouvrirAjout(page, 'Tâche');
  await page.getByLabel('Quoi').fill('Nettoyer les toilettes');
  await plusDOptions(page);
  await expect(page.getByLabel(/^Pénibilité/)).toHaveValue('');
  await expect(
    page
      .getByLabel(/^Pénibilité/)
      .locator('option')
      .first(),
  ).toHaveText(/Devinée\s:\spénible/);
  await page.getByRole('button', { name: 'Fermer' }).click();

  // Lessive à deux : deux étapes, chacun la sienne.
  await ouvrirAjout(page, 'Tâche');
  await page.getByLabel('Quoi').fill('Lessive');
  await enregistrer(page);
  await aller(page, 'À faire');
  await page.getByRole('button', { name: /^Lessive/ }).click();
  await plusDOptions(page);
  const etapes = page.getByRole('dialog').locator('fieldset.etapes');
  await expect(etapes.getByRole('checkbox')).toHaveCount(2);
  await etapes.getByRole('checkbox', { name: 'Lancer la machine' }).check();
  await enregistrer(page);
  await ceTelephoneEst(page, 'Hélène');
  await aller(page, 'À faire');
  await page.getByRole('button', { name: 'Terminer : Lessive' }).click();

  await aller(page, 'Nous');
  await page.getByRole('link', { name: /Qui fait quoi, charge mentale/ }).click();
  const quiFait = page.getByRole('region', { name: 'Ce mois-ci' });
  await expect(quiFait.locator('.carte-membre', { hasText: 'Guillaume' })).toContainText(/10\smin/);
  await expect(quiFait.locator('.carte-membre', { hasText: 'Hélène' })).toContainText(/15\smin/);

  // Nos habitudes : proposées d’un geste, réglables, comptées en estimation.
  const habitudes = page.getByRole('region', { name: 'Nos habitudes' });
  await habitudes.getByRole('button', { name: 'Proposer les habitudes courantes' }).click();
  await expect(habitudes.getByText('Remplir et vider le lave-vaisselle', { exact: true })).toBeVisible();
  await habitudes.getByLabel('Qui, d’habitude : Débarrasser la table').selectOption({ label: 'Guillaume' });
  await habitudes.getByLabel('Combien de fois par semaine : Faire les lits').selectOption('3');
  await habitudes.getByRole('button', { name: 'Retirer l’habitude : Passer l’aspirateur' }).click();
  await expect(habitudes.getByText('Passer l’aspirateur', { exact: true })).toHaveCount(0);
  await habitudes.getByLabel('Nouvelle habitude').fill('Arroser le potager');
  await habitudes.getByRole('button', { name: 'Ajouter l’habitude' }).click();
  await expect(habitudes.getByText('Arroser le potager', { exact: true })).toBeVisible();
  await expect(quiFait.getByText(/d’habitudes/).first()).toBeVisible();

  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme });
    const resultats = await new AxeBuilder({ page }).analyze();
    expect(
      resultats.violations.map((v) => v.id),
      theme,
    ).toEqual([]);
  }
  await page.setViewportSize({ width: 320, height: 800 });
  const debord = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(debord).toBeLessThanOrEqual(0);
});

test('Fiche de tâche et tâche faite à plusieurs (spec 014)', async ({ page }) => {
  await creerFoyer(page);
  await nouvelleTache(page, 'Grand ménage', { duree: '120' });
  await aller(page, 'À faire');

  // Depuis la fiche : « Fait par » Guillaume et Hélène, puis Terminer.
  await page.getByRole('button', { name: /^Grand ménage/ }).click();
  const fiche = page.getByRole('dialog');
  await expect(fiche.getByRole('button', { name: 'Guillaume' })).toHaveAttribute('aria-pressed', 'true');
  await fiche.getByRole('group', { name: 'Fait par' }).getByRole('button', { name: 'Hélène' }).click();
  await fiche.getByRole('button', { name: 'Terminer' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Après un glisser ou une case : « À plusieurs ? » dans le message.
  await nouvelleTache(page, 'Sortir les poubelles', { repeter: 'semaine' });
  await aller(page, 'À faire');
  await page.getByRole('button', { name: 'Terminer : Sortir les poubelles' }).click();
  await page.getByRole('status').getByRole('button', { name: 'À plusieurs ?' }).click();
  const qui = page.getByRole('dialog', { name: 'Qui l’a fait ?' });
  await qui.getByRole('button', { name: 'Hélène' }).click();
  await qui.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('status')).toContainText(/fait par Guillaume et Hélène/);

  // La fiche montre les dernières fois, corrigeables.
  await page
    .getByRole('button', { name: /^Sortir les poubelles/ })
    .first()
    .click();
  const passages = page.getByRole('dialog').getByRole('region', { name: 'Dernières fois' });
  await expect(passages.locator('li')).toHaveCount(1);
  await expect(passages).toContainText('Guillaume et Hélène');
  await page.getByRole('button', { name: 'Fermer' }).click();

  // Analyse : le temps est partagé.
  await aller(page, 'Nous');
  await page.getByRole('link', { name: /Qui fait quoi, charge mentale/ }).click();
  const tableau = page.getByRole('region', { name: 'Tâche par tâche' }).getByRole('table');
  const menage = tableau.getByRole('row', { name: /Grand ménage/ });
  await expect(menage.locator('td').nth(0)).toContainText(/1\sh.*à plusieurs/);
  await expect(menage.locator('td').nth(1)).toContainText(/1\sh/);
  const resultats = await new AxeBuilder({ page }).analyze();
  expect(resultats.violations.map((v) => v.id)).toEqual([]);
});
