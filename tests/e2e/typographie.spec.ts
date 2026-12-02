import { expect, test } from '@playwright/test';
import { aller, creerFoyer } from './aide';

// Le texte affiché et les attributs lus (lecteur d’écran, info-bulle, champ vide) ont leurs espaces insécables.
test('texte et attributs suivent la typographie française (espaces insécables)', async ({ page }) => {
  await creerFoyer(page);
  for (const ecran of ['Aujourd’hui', 'Courses', 'À faire', 'Foyer', 'Nous'] as const) {
    await aller(page, ecran);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const fautes = await page.evaluate(() => {
      const textes = [...document.querySelectorAll('#app *')]
        .filter((e) => !e.closest('script, style, textarea, code, pre'))
        .flatMap((e) =>
          [...e.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent ?? ''),
        );
      const attributs = [
        ...document.querySelectorAll('#app [aria-label], #app [title], #app [placeholder]'),
      ].flatMap((e) => ['aria-label', 'title', 'placeholder'].map((a) => e.getAttribute(a) ?? ''));
      return [...textes, ...attributs].filter((v) => / [:;!?»]|« /.test(v));
    });
    expect(fautes, `${ecran} : espace ordinaire avant la ponctuation`).toEqual([]);
  }
});
