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
function retirerLancement() {
  if (!lancement?.isConnected || lancement.classList.contains('fini')) return;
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

void choisirStockage().then((s) => demarrer(new Depot(s)));

// Hors ligne : l’app est mise en cache ; une nouvelle version s’installe d’elle-même.
registerSW({ immediate: true });
