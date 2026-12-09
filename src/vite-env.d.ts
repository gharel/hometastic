/// <reference types="vite/client" />

interface ImportMetaEnv {
  /**
   * Configuration web du projet Firebase (valeurs publiques), fournie au build par la variable du dépôt
   * FIREBASE_CONFIG : JSON ou objet copié de la console (voir `src/donnees/synchro/lire-config.ts`).
   */
  readonly VITE_FIREBASE_CONFIG?: string;
  /** Clé publique Web Push (VAPID) du projet Firebase. */
  readonly VITE_FIREBASE_VAPID?: string;
  /** Adresse du relais Cloudflare des alertes du foyer (variable du dépôt RELAIS_URL, ADR 0006). */
  readonly VITE_RELAIS_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** Date du build et commit (vite.config.ts), affichés en bas de Nous. */
declare const __VERSION__: string;
