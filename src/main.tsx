import '@fontsource-variable/inter';
import './styles/socle-shadcn.css';
import './styles/nid.css';
import './styles/app.css';
import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { Coque } from './app/Coque';
import { demarrer, route } from './app/etat';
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
