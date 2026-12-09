import { expect, test } from '@playwright/test';
import { creerFoyer } from './aide';

/** Écran de lancement : barre d’avancement réelle, absent après une mise à jour. */

test('la barre avance, même avec « Réduire les animations », puis l’écran disparaît', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // Code de l’app retenu une seconde : l’écran reste et sa barre doit avancer seule.
  await page.route('**/assets/index-*.js', async (r) => {
    await new Promise((f) => setTimeout(f, 2000));
    await r.continue();
  });
  await page.goto('./', { waitUntil: 'commit' });
  await page.locator('#lancement').waitFor();
  const barre = () =>
    page.evaluate(() =>
      Number.parseFloat(document.getElementById('lancement')?.style.getPropertyValue('--avance') || '10'),
    );
  const debut = await barre();
  await page.waitForTimeout(600);
  expect(await barre()).toBeGreaterThan(debut + 10);
  await expect(page.locator('#lancement')).toHaveCount(0, { timeout: 15_000 });
});

test('pas d’écran de lancement au rechargement qui suit une mise à jour', async ({ page }) => {
  await creerFoyer(page);
  await page.evaluate(() => sessionStorage.setItem('nid:maj', '1'));
  await page.reload();
  await expect(page.locator('#lancement')).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem('nid:maj'))).toBeNull();
});
