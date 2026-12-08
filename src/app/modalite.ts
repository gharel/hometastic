/**
 * Contour de focus au clavier seulement. Ouverte depuis une notification, l’app reçoit le focus par
 * programme (titre de l’écran) : Safari se croit alors au clavier et entoure chaque élément touché,
 * jusqu’au prochain rechargement. On suit donc nous-mêmes le dernier geste : doigt ou souris → pas de
 * contour ; touche de navigation → contour.
 */
const TOUCHES_CLAVIER = new Set([
  'Tab',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Enter',
  ' ',
  'Escape',
]);

export function suivreModalite(racine: HTMLElement = document.documentElement): void {
  racine.dataset.saisie = 'pointeur';
  addEventListener('pointerdown', () => (racine.dataset.saisie = 'pointeur'), {
    capture: true,
    passive: true,
  });
  addEventListener(
    'keydown',
    (e) => {
      if (TOUCHES_CLAVIER.has(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey)
        racine.dataset.saisie = 'clavier';
    },
    { capture: true },
  );
}
