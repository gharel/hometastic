/// <reference types="vite/client" />

interface ImportMetaEnv {
  /**
   * Configuration web du projet Firebase (valeurs publiques), fournie au build par la variable du dépôt
   * FIREBASE_CONFIG : JSON ou objet copié de la console (voir `src/donnees/synchro/lire-config.ts`).
   */
  readonly VITE_FIREBASE_CONFIG?: string;
  /** Clé publique Web Push (VAPID) du projet Firebase. */
  readonly VITE_FIREBASE_VAPID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
