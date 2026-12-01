import { BoutonTheme } from './BoutonTheme';
import { LienPerso } from './LienPerso';
import { Logo } from './Logo';

/**
 * En-tête des écrans ouverts sans la coque (premier lancement, lien d’invitation) : bouton de thème et
 * logo « gh. » à droite, comme partout ailleurs ; la marque à gauche quand l’écran n’a pas déjà le
 * grand logo.
 */
export function EnteteSimple({ marque = false }: { marque?: boolean }) {
  return (
    <header class="barre barre-simple">
      {marque && (
        <a class="marque" href="#/aujourdhui">
          <Logo />
          <span class="marque-nom">Hometastic</span>
        </a>
      )}
      <BoutonTheme />
      <LienPerso />
    </header>
  );
}
