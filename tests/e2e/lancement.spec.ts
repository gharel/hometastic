import { expect, test } from '@playwright/test';
import { creerFoyer } from './aide';

/** Écran de lancement : barre d’avancement réelle, absent après une mise à jour. */

test('la barre avance, même avec « Réduire les animations », puis l’écran disparaît', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // Code de l’app retenu : l’écran reste et sa barre doit avancer seule, sans JavaScript.
  await page.route('**/assets/index-*.js', async (r) => {
    // Le script retenu n’a encore rien pu faire avancer.
    await new Promise((f) => setTimeout(f, 2000));
    await r.continue();
  });
  await page.goto('./', { waitUntil: 'commit' });
  await page.locator('#lancement').waitFor();
  const barre = () =>
    page.evaluate(() =>
      (() => {
        const barre = document.querySelector('#lancement .lancement-avance');
        const cadre = document.querySelector('#lancement .lancement-barre');
        return barre && cadre
          ? (barre.getBoundingClientRect().width / cadre.getBoundingClientRect().width) * 100
          : 0;
      })(),
    );
  const debut = await barre();
  await page.waitForTimeout(600);
  expect(await barre()).toBeGreaterThan(debut + 10);
  // Visible : les styles de l’app (classe « barre » de l’en-tête) ne doivent pas l’écraser.
  const hauteur = await page
    .locator('#lancement .lancement-avance')
    .evaluate((e) => e.getBoundingClientRect().height);
  expect(hauteur).toBeGreaterThanOrEqual(3);
  await expect(page.locator('#lancement')).toHaveCount(0, { timeout: 15_000 });
});

test('pas d’écran de lancement au rechargement qui suit une mise à jour', async ({ page }) => {
  await creerFoyer(page);
  await page.evaluate(() => sessionStorage.setItem('nid:maj', '1'));
  await page.reload();
  await expect(page.locator('#lancement')).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem('nid:maj'))).toBeNull();
});

test('la version du build est affichée en bas de Nous', async ({ page }) => {
  await creerFoyer(page);
  await page.goto('./#/nous');
  await expect(page.getByText(/^Version\sdu\s\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}\sUTC/)).toBeVisible();
});
