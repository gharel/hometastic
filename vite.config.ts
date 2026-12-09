import { cpSync } from 'node:fs';
import preact from '@preact/preset-vite';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { ErreurConfigFirebase, lireConfigFirebase } from './src/donnees/synchro/lire-config.ts';

/**
 * La configuration Firebase (variable du dépôt FIREBASE_CONFIG, passée en VITE_FIREBASE_CONFIG) est
 * vérifiée avant tout build : renseignée mais invalide, elle arrête le build au lieu de publier une app
 * restée locale sans le dire. Vide, l’app reste locale (choix assumé tant que le projet n’est pas créé).
 */
function verifierConfigFirebase(mode: string) {
  const brut = loadEnv(mode, process.cwd(), 'VITE_').VITE_FIREBASE_CONFIG;
  try {
    lireConfigFirebase(brut);
  } catch (e) {
    if (!(e instanceof ErreurConfigFirebase)) throw e;
    throw new Error(`VITE_FIREBASE_CONFIG (variable du dépôt FIREBASE_CONFIG) : ${e.message}`, { cause: e });
  }
}

/** Ancienne maquette, gardée en ligne sous /hometastic/maquette/ ; plus la référence visuelle (décision 73). */
function copierMaquette(): Plugin {
  return {
    name: 'copier-maquette',
    apply: 'build',
    closeBundle() {
      cpSync('maquette', 'dist/maquette', { recursive: true });
    },
  };
}

// Publié sous https://gharel.github.io/hometastic/ : même chemin pour le build et son aperçu (tests e2e).
export default defineConfig(({ command, mode, isPreview }) => {
  verifierConfigFirebase(mode);
  // Version affichée dans Nous : date du build et commit, pour savoir ce qui tourne sur un téléphone.
  const version = `${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC${
    process.env['GITHUB_SHA'] ? ` (${process.env['GITHUB_SHA'].slice(0, 7)})` : ''
  }`;
  return {
    base: command === 'build' || isPreview ? '/hometastic/' : '/',
    define: { __VERSION__: JSON.stringify(version) },
    plugins: [
      preact(),
      VitePWA({
        // « prompt » : c’est main.tsx qui choisit le moment de la mise à jour (pas en pleine saisie).
        registerType: 'prompt',
        injectRegister: false,
        pwaAssets: { config: true, overrideManifestIcons: true, injectThemeColor: false },
        manifest: {
          name: 'Hometastic',
          short_name: 'Hometastic',
          description: 'Le foyer : courses, tâches, maison, voitures, enfants, voyages.',
          lang: 'fr',
          start_url: './',
          scope: './',
          display: 'standalone',
          // Fond neutre du socle commun (meta theme-color claire) : écran de démarrage d’Android.
          background_color: '#ffffff',
          theme_color: '#ffffff',
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
          globIgnores: ['maquette/**', '**/*vietnamese*', '**/*cyrillic*', '**/*greek*'],
          navigateFallbackDenylist: [/\/maquette\//],
          // Rappels reçus par notification (Firebase Cloud Messaging, ADR 0005).
          importScripts: ['notifications-sw.js'],
          cleanupOutdatedCaches: true,
        },
      }),
      copierMaquette(),
    ],
  };
});
