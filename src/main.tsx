import '@fontsource-variable/inter';
import './styles/socle-shadcn.css';
import './styles/nid.css';
import './styles/app.css';
import { effect } from '@preact/signals';
import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { Coque } from './app/Coque';
import { demarrer, pret, route } from './app/etat';
import { installerSprite } from './app/icones';
import { ecouterInstallation } from './app/installation';
import { suivreModalite } from './app/modalite';
import { lireAncre } from './app/routage';
import { demarrerTypographie } from './app/typographie-dom';
import { Depot } from './donnees/depot';
import { StockageMemoire, type Stockage } from './donnees/stockage';
import { StockageDexie } from './donnees/stockage-dexie';
import { ouvrirStockageSynchronise } from './donnees/synchro/synchro';

const montage = document.getElementById('app');
if (!montage) throw new Error('Point de montage #app introuvable');

installerSprite();
ecouterInstallation();
suivreModalite();
route.value = lireAncre(location.hash);
addEventListener('hashchange', () => {
  route.value = lireAncre(location.hash);
});

render(<Coque />, montage);

// Écran de lancement (index.html) : retiré en fondu dès que le foyer est chargé, au plus tard après 10 s.
const lancement = document.getElementById('lancement');
const barreLancement = lancement?.querySelector<HTMLElement>('.avance');
/** Avance la barre d’au moins `pourcent` ; le script d’index.html continue vers 95 % en attendant. */
const avancer = (pourcent: number) => {
  if (!lancement || !barreLancement) return;
  lancement.dataset['cible'] = '95';
  if (Number.parseFloat(barreLancement.style.width || '0') < pourcent)
    barreLancement.style.width = `${pourcent}%`;
};
// Code chargé : la barre passe au moins à 50 %.
avancer(50);
function retirerLancement() {
  if (!lancement?.isConnected || lancement.dataset['fin']) return;
  lancement.dataset['fin'] = '1';
  avancer(100);
  // La barre se remplit pendant que l’écran s’efface.
  lancement.setAttribute('aria-hidden', 'true');
  lancement.classList.add('fini');
  setTimeout(() => lancement.remove(), 300);
}
effect(() => {
  if (pret.value) retirerLancement();
});
setTimeout(retirerLancement, 10_000);
demarrerTypographie(montage);

async function choisirStockage(): Promise<Stockage> {
  // IndexedDB absent (navigation très privée) : l’app reste utilisable, sans conserver les données.
  const local = typeof indexedDB === 'undefined' ? new StockageMemoire() : new StockageDexie();
  // Téléphone relié à un foyer partagé : Firestore (cache hors ligne), la clé santé restant locale.
  return (await ouvrirStockageSynchronise(local)) ?? local;
}

void choisirStockage().then((s) => {
  // Stockage ouvert : reste à lire le foyer.
  avancer(75);
  return demarrer(new Depot(s));
});

// Hors ligne : l’app est mise en cache. Une nouvelle version s’applique sans couper l’usage : tout de
// suite si l’app vient d’être ouverte, sinon quand elle passe en arrière-plan ; le rechargement qui
// suit n’affiche pas l’écran de lancement (index.html).
const ouverture = Date.now();
const mettreAJour = registerSW({
  immediate: true,
  onNeedRefresh() {
    const appliquer = () => {
      try {
        sessionStorage.setItem('nid:maj', '1');
      } catch {
        // Stockage bloqué : l’écran de lancement s’affichera, sans gravité.
      }
      void mettreAJour(true);
    };
    if (document.visibilityState === 'hidden' || Date.now() - ouverture < 5000) appliquer();
    else
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') appliquer();
      });
  },
});
