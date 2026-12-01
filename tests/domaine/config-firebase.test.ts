import { describe, expect, it } from 'vitest';
import {
  ErreurConfigFirebase,
  lireConfigFirebase,
  objetJsEnJson,
} from '../../src/donnees/synchro/lire-config';

// Valeurs d’exemple (fictives) au format de la console Firebase.
const ATTENDUE = {
  apiKey: 'AIzaSyA-exemple_fictif-0123456789',
  authDomain: 'hometastic.firebaseapp.com',
  projectId: 'hometastic',
  storageBucket: 'hometastic.firebasestorage.app',
  messagingSenderId: '123456789012',
  appId: '1:123456789012:web:abcdef0123456789',
};

const CONSOLE = `// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyA-exemple_fictif-0123456789",
  authDomain: "hometastic.firebaseapp.com",
  projectId: "hometastic",
  storageBucket: "hometastic.firebasestorage.app",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abcdef0123456789"
};`;

describe('configuration Firebase', () => {
  it('reste locale quand la variable est absente ou vide', () => {
    expect(lireConfigFirebase(undefined)).toBeUndefined();
    expect(lireConfigFirebase('')).toBeUndefined();
    expect(lireConfigFirebase('  \n ')).toBeUndefined();
  });

  it('lit le JSON strict sur une ligne', () => {
    expect(lireConfigFirebase(JSON.stringify(ATTENDUE))).toEqual(ATTENDUE);
  });

  it('lit l’objet JavaScript copié de la console (clés sans guillemets, « const », point-virgule)', () => {
    expect(lireConfigFirebase(CONSOLE)).toEqual(ATTENDUE);
  });

  it('lit aussi l’extrait entier de la console (import et initializeApp autour)', () => {
    const extrait = `// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
// https://firebase.google.com/docs/web/setup#available-libraries

${CONSOLE}

// Initialize Firebase
const app = initializeApp(firebaseConfig);`;
    expect(lireConfigFirebase(extrait)).toEqual(ATTENDUE);
  });

  it('accepte guillemets simples, virgule finale et commentaires', () => {
    const texte = `{
      apiKey: 'AIzaSyA-exemple_fictif-0123456789', /* clé publique */
      authDomain: 'hometastic.firebaseapp.com',
      projectId: 'hometastic', // identifiant
      appId: '1:123456789012:web:abcdef0123456789',
    }`;
    expect(lireConfigFirebase(texte)).toEqual({
      apiKey: ATTENDUE.apiKey,
      authDomain: ATTENDUE.authDomain,
      projectId: ATTENDUE.projectId,
      appId: ATTENDUE.appId,
    });
  });

  it('ne prend pas « // » dans une valeur pour un commentaire', () => {
    expect(objetJsEnJson(`{ a: 'https://exemple.test/x', b: "l'autre" }`)).toBe(
      '{ "a": "https://exemple.test/x", "b": "l\'autre" }',
    );
  });

  it('écarte measurementId (Google Analytics) et les clés inconnues', () => {
    const config = lireConfigFirebase(JSON.stringify({ ...ATTENDUE, measurementId: 'G-ABCDEF', autre: 1 }));
    expect(config).toEqual(ATTENDUE);
  });

  it('refuse une configuration illisible avec un message clair', () => {
    for (const texte of ['firebaseConfig', '{ apiKey: AIzaSy }', '{ apiKey: "ouvert }', '[1, 2]', '42']) {
      expect(() => lireConfigFirebase(texte), texte).toThrow(ErreurConfigFirebase);
    }
    expect(() => lireConfigFirebase('{ apiKey: "ouvert }')).toThrow(/illisible.*Format attendu/);
  });

  it('nomme les clés obligatoires absentes ou vides', () => {
    expect(() => lireConfigFirebase('{ apiKey: "x", authDomain: "", projectId: "p" }')).toThrow(
      'Configuration Firebase incomplète : authDomain, appId manquent.',
    );
    expect(() => lireConfigFirebase('{"apiKey":"x","authDomain":"d","projectId":"p"}')).toThrow(
      'Configuration Firebase incomplète : appId manque.',
    );
  });
});
