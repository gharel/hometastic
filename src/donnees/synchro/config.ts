import { lireConfigFirebase, type ConfigFirebase } from './lire-config';

export type { ConfigFirebase };

/**
 * Configuration du projet Firebase (formule Spark, ADR 0002), injectée au build ; absente = mode local seul.
 * Le build refuse une configuration renseignée mais invalide (`vite.config.ts`) : l’erreur ne peut donc
 * arriver ici que par un build fait à la main, et l’app reste alors locale.
 */
function lireConfig(brut: string | undefined): ConfigFirebase | undefined {
  try {
    return lireConfigFirebase(brut);
  } catch {
    return undefined;
  }
}

export const configFirebase = lireConfig(import.meta.env.VITE_FIREBASE_CONFIG);
export const cleVapid = import.meta.env.VITE_FIREBASE_VAPID || undefined;

const CLE_SYNCHRO = 'nid:synchro';

/** Foyer partagé auquel ce téléphone est relié, s’il l’est. */
export function foyerRelie(): string | undefined {
  try {
    const v = JSON.parse(localStorage.getItem(CLE_SYNCHRO) ?? 'null') as { foyerId?: unknown } | null;
    return typeof v?.foyerId === 'string' ? v.foyerId : undefined;
  } catch {
    return undefined;
  }
}

export function relierFoyer(foyerId: string | undefined): void {
  try {
    if (foyerId) localStorage.setItem(CLE_SYNCHRO, JSON.stringify({ foyerId }));
    else localStorage.removeItem(CLE_SYNCHRO);
  } catch {
    // Stockage bloqué : la synchronisation ne pourra pas être retenue sur ce téléphone.
  }
}
