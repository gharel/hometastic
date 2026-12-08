/**
 * Anneau « ajouté par un autre » sur les tuiles : visible 20 secondes après la première vue sur ce
 * téléphone, ou jusqu’au changement de page ; l’avatar de qui l’a ajouté reste. Mémoire locale.
 */
import { effect, signal } from '@preact/signals';
import { route } from './etat';

export const DUREE_NOUVEAUTE = 20_000;
const CLE = 'nid:vus';
const MAX = 400;

function lire(): Map<string, number> {
  try {
    return new Map(JSON.parse(localStorage.getItem(CLE) ?? '[]') as [string, number][]);
  } catch {
    return new Map();
  }
}
const vus = lire();
/** Change quand un anneau doit disparaître, pour redessiner les tuiles. */
const horloge = signal(0);

function enregistrer() {
  try {
    localStorage.setItem(CLE, JSON.stringify([...vus].slice(-MAX)));
  } catch {
    // Stockage bloqué : les anneaux reviendront au prochain lancement.
  }
}

export function estNouvelle(id: string, maintenant = Date.now()): boolean {
  void horloge.value;
  const le = vus.get(id);
  return le === undefined || maintenant - le < DUREE_NOUVEAUTE;
}

/** Première vue de la tuile : l’anneau s’éteindra dans 20 secondes. */
export function marquerVue(id: string, maintenant = Date.now()) {
  if (vus.has(id)) return;
  vus.set(id, maintenant);
  enregistrer();
  setTimeout(() => horloge.value++, DUREE_NOUVEAUTE + 50);
}

/** Changement de page : tout ce qui a été vu n’est plus nouveau. */
function toutVu() {
  let change = false;
  for (const [id, le] of vus)
    if (le > 0) {
      vus.set(id, 0);
      change = true;
    }
  if (change) {
    enregistrer();
    horloge.value++;
  }
}

if (typeof window !== 'undefined') {
  let premiere = true;
  effect(() => {
    void route.value;
    if (premiere) premiere = false;
    else toutVu();
  });
}
