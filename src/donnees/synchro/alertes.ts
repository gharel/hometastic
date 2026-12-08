/**
 * Alertes du foyer (spec 011, ADR 0006) : l’app prévient le relais Cloudflare, qui envoie la notification
 * aux téléphones des autres membres. Sans relais configuré, hors ligne ou en cas d’échec : rien ne se
 * passe, l’app continue comme avant (une alerte n’est jamais indispensable).
 */
import type { Alerte } from '../../domaine/alertes';
import { configFirebase, cleVapid, foyerRelie } from './config';

export const relaisUrl = (import.meta.env.VITE_RELAIS_URL || '').replace(/\/+$/, '') || undefined;

/** Les alertes sont possibles : relais, notifications et foyer partagé. */
export const alertesPossibles = () => !!(relaisUrl && cleVapid && configFirebase && foyerRelie());

/** Chaque notification s’active ou se désactive à part, téléphone par téléphone. */
export interface ReglagesAlertes {
  rappels: boolean;
  courses: boolean;
  ajouts: boolean;
}

/** Réglages d’un téléphone enregistré avant qu’ils existent : les mêmes que ceux du relais et des rappels. */
export const REGLAGES_PAR_DEFAUT: ReglagesAlertes = { rappels: true, courses: true, ajouts: false };
const AUCUNE: ReglagesAlertes = { rappels: false, courses: false, ajouts: false };
const CLE_REGLAGES = 'nid:alertes';
/** Posée par le premier « Recevoir les rappels » : le téléphone est déjà enregistré. */
const CLE_APPAREIL = 'nid:appareil';

export function lireReglages(): ReglagesAlertes {
  try {
    const v = JSON.parse(localStorage.getItem(CLE_REGLAGES) ?? 'null') as Partial<ReglagesAlertes> | null;
    const base = v || localStorage.getItem(CLE_APPAREIL) ? REGLAGES_PAR_DEFAUT : AUCUNE;
    const lire = (cle: keyof ReglagesAlertes) => (typeof v?.[cle] === 'boolean' ? v[cle] : base[cle]);
    return { rappels: lire('rappels'), courses: lire('courses'), ajouts: lire('ajouts') };
  } catch {
    return { ...AUCUNE };
  }
}

/** Retient les réglages et les enregistre avec le téléphone (activer les rappels si besoin). */
export async function changerReglages(reglages: ReglagesAlertes, membreId: string | undefined) {
  try {
    localStorage.setItem(CLE_REGLAGES, JSON.stringify(reglages));
  } catch {
    // Stockage bloqué : le réglage vaut jusqu’à la fermeture.
  }
  const { activerRappels } = await import('./notifications');
  await activerRappels(membreId, reglages);
}

/** Envoie une alerte au relais, avec le jeton de connexion Firebase du téléphone (preuve d’appartenance). */
export async function envoyerAlerte(alerte: Alerte, par: string | undefined): Promise<void> {
  const foyerId = foyerRelie();
  if (!relaisUrl || !configFirebase || !foyerId) return;
  try {
    const { connecter } = await import('./firebase');
    const { getAuth } = await import('firebase/auth');
    const { app } = await connecter(configFirebase);
    const jeton = await getAuth(app).currentUser?.getIdToken();
    if (!jeton) return;
    // Corps en texte, sans en-tête particulier : pas de requête préalable, et `keepalive` laisse
    // partir l’alerte même si l’app passe en arrière-plan.
    await fetch(`${relaisUrl}/alerte`, {
      method: 'POST',
      body: JSON.stringify({ jeton, foyerId, par, ...alerte }),
      keepalive: true,
    });
  } catch {
    // Hors ligne ou relais indisponible : l’alerte est perdue, sans gêner l’utilisateur.
  }
}

/**
 * Regroupe les ajouts d’articles par liste : une seule alerte `delai` après le dernier ajout, ou tout
 * de suite quand on appelle `vider` (app passée en arrière-plan).
 */
export function creerRegroupeur<L>(envoyer: (liste: L, noms: string[]) => void, delai: number) {
  const enAttente = new Map<string, { liste: L; noms: string[]; minuteur: ReturnType<typeof setTimeout> }>();
  const partir = (id: string) => {
    const g = enAttente.get(id);
    if (!g) return;
    clearTimeout(g.minuteur);
    enAttente.delete(id);
    envoyer(g.liste, g.noms);
  };
  return {
    ajouter(id: string, liste: L, nom: string) {
      const g = enAttente.get(id);
      if (g) clearTimeout(g.minuteur);
      enAttente.set(id, {
        liste,
        noms: [...(g?.noms ?? []), nom],
        minuteur: setTimeout(() => partir(id), delai),
      });
    },
    vider() {
      for (const id of [...enAttente.keys()]) partir(id);
    },
  };
}
