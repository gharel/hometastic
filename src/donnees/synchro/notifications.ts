/**
 * Rappels par notification (Firebase Cloud Messaging, gratuit) : ce téléphone enregistre son jeton dans
 * foyers/{foyerId}/appareils ; une tâche GitHub Actions programmée envoie les rappels (ADR 0005).
 * Sur iPhone, il faut d’abord ajouter Hometastic à l’écran d’accueil et l’ouvrir depuis l’icône.
 */
import { lireReglages, type ReglagesAlertes } from './alertes';
import { cleVapid, configFirebase, foyerRelie } from './config';

const CLE_APPAREIL = 'nid:appareil';

function idAppareil(): string {
  try {
    let id = localStorage.getItem(CLE_APPAREIL);
    if (!id) localStorage.setItem(CLE_APPAREIL, (id = crypto.randomUUID()));
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

/**
 * Le téléphone change de membre (Nous, ou « Qui utilise ce téléphone ? ») : son enregistrement suit,
 * sinon le relais le prendrait pour l’auteur et ne le préviendrait plus (spec 011).
 */
export async function changerMembreAppareil(membreId: string): Promise<void> {
  const foyerId = foyerRelie();
  let id: string | null;
  try {
    id = localStorage.getItem(CLE_APPAREIL);
  } catch {
    return;
  }
  if (!configFirebase || !foyerId || !id) return;
  const { connecter } = await import('./firebase');
  const { db } = await connecter(configFirebase);
  const { doc, setDoc } = await import('firebase/firestore');
  await setDoc(
    doc(db, 'foyers', foyerId, 'appareils', id),
    { membreId, majLe: new Date().toISOString() },
    { merge: true },
  );
}

export const rappelsPossibles = () => !!(configFirebase && cleVapid && foyerRelie());

/** Enregistre ce téléphone, avec ses réglages d’alertes du foyer (spec 011), lus par le relais. */
export async function activerRappels(
  membreId: string | undefined,
  alertes: ReglagesAlertes = lireReglages(),
): Promise<void> {
  const foyerId = foyerRelie();
  if (!configFirebase || !cleVapid || !foyerId) throw new Error('Synchronisation à activer d’abord.');
  const { getMessaging, getToken, isSupported } = await import('firebase/messaging');
  if (!(await isSupported()) || !('Notification' in window))
    throw new Error(
      'Notifications indisponibles ici. Sur iPhone : Partager, « Sur l’écran d’accueil », puis ouvrir Hometastic depuis l’icône.',
    );
  if ((await Notification.requestPermission()) !== 'granted')
    throw new Error('Notifications refusées dans les réglages.');
  const { connecter } = await import('./firebase');
  const { app, db } = await connecter(configFirebase);
  const enregistrement = await navigator.serviceWorker.ready;
  const jeton = await getToken(getMessaging(app), {
    vapidKey: cleVapid,
    serviceWorkerRegistration: enregistrement,
  });
  const { doc, setDoc } = await import('firebase/firestore');
  const id = idAppareil();
  await setDoc(doc(db, 'foyers', foyerId, 'appareils', id), {
    id,
    jeton,
    membreId: membreId ?? null,
    alertes,
    majLe: new Date().toISOString(),
  });
}
