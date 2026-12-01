/**
 * Lecture de la configuration web du projet Firebase (valeurs publiques), fonction pure partagée par
 * l’app, le build (`vite.config.ts`, qui refuse une configuration invalide) et les tests.
 *
 * Formats acceptés, tels que copiés depuis la console Firebase (Paramètres du projet → Vos applications) :
 * - JSON strict : `{"apiKey":"…","authDomain":"…",…}` ;
 * - objet JavaScript : `{ apiKey: "…", authDomain: '…', … }`, avec ou sans `const firebaseConfig =`
 *   et le point-virgule, commentaires et virgule finale compris ; l’extrait entier de la console
 *   (lignes `import` et `initializeApp` autour) convient aussi.
 * Aucun `eval` : l’objet est réécrit en JSON (clés entre guillemets, guillemets doubles), puis lu.
 */
export interface ConfigFirebase {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  messagingSenderId?: string;
  storageBucket?: string;
}

const OBLIGATOIRES = ['apiKey', 'authDomain', 'projectId', 'appId'] as const;
const FACULTATIVES = ['messagingSenderId', 'storageBucket'] as const;

/** Configuration renseignée mais inutilisable : message en français, à afficher tel quel. */
export class ErreurConfigFirebase extends Error {
  override name = 'ErreurConfigFirebase';
}

const debutIdentifiant = /[A-Za-z_$]/;
const suiteIdentifiant = /[\w$]/;

/** Relit une chaîne entre guillemets simples ou doubles à partir de `debut` ; rend sa valeur et la position suivante. */
function lireChaine(s: string, debut: number): [string, number] {
  const guillemet = s[debut];
  let valeur = '';
  let i = debut + 1;
  while (i < s.length && s[i] !== guillemet) {
    const c = s[i] as string;
    if (c === '\n') break;
    if (c === '\\') {
      const suivant = s[i + 1];
      const echappes: Record<string, string> = { '\\': '\\', "'": "'", '"': '"', '/': '/', n: '\n', t: '\t' };
      if (suivant === undefined || !(suivant in echappes))
        throw new ErreurConfigFirebase(`échappement « \\${suivant ?? ''} » non pris en charge`);
      valeur += echappes[suivant];
      i += 2;
      continue;
    }
    valeur += c;
    i++;
  }
  if (s[i] !== guillemet) throw new ErreurConfigFirebase('un texte entre guillemets n’est pas refermé');
  return [valeur, i + 1];
}

/** Retire les commentaires de ligne et de bloc, sans toucher aux chaînes (« https:// » reste entier). */
function retirerCommentaires(s: string): string {
  let sortie = '';
  let i = 0;
  while (i < s.length) {
    const c = s[i] as string;
    if (c === '"' || c === "'") {
      const suite = lireChaine(s, i)[1];
      sortie += s.slice(i, suite);
      i = suite;
    } else if (c === '/' && s[i + 1] === '/') {
      while (i < s.length && s[i] !== '\n') i++;
    } else if (c === '/' && s[i + 1] === '*') {
      const fin = s.indexOf('*/', i + 2);
      if (fin < 0) throw new ErreurConfigFirebase('un commentaire /* n’est pas refermé');
      sortie += ' ';
      i = fin + 2;
    } else {
      sortie += c;
      i++;
    }
  }
  return sortie;
}

/**
 * Isole l’objet entre accolades : celui affecté à `firebaseConfig` quand l’extrait copié contient
 * l’affectation (voire les lignes `import` et `initializeApp` autour), sinon le premier.
 */
function extraireObjet(s: string): string {
  const affectation = /firebaseConfig\s*=\s*\{/.exec(s);
  const debut = affectation ? affectation.index + affectation[0].length - 1 : s.indexOf('{');
  if (debut < 0) return s;
  let profondeur = 0;
  let i = debut;
  while (i < s.length) {
    const c = s[i];
    if (c === '"' || c === "'") {
      i = lireChaine(s, i)[1];
      continue;
    }
    if (c === '{') profondeur++;
    else if (c === '}' && --profondeur === 0) return s.slice(debut, i + 1);
    i++;
  }
  throw new ErreurConfigFirebase('une accolade n’est pas refermée');
}

/**
 * Réécrit un objet littéral JavaScript simple en JSON : clés sans guillemets entourées de guillemets
 * doubles, guillemets simples remplacés, commentaires, affectation et virgules finales retirés.
 */
export function objetJsEnJson(texte: string): string {
  const s = extraireObjet(retirerCommentaires(texte));
  let json = '';
  let i = 0;
  while (i < s.length) {
    const c = s[i] as string;
    if (c === '"' || c === "'") {
      const [valeur, suite] = lireChaine(s, i);
      json += JSON.stringify(valeur);
      i = suite;
    } else if (debutIdentifiant.test(c)) {
      let fin = i + 1;
      while (fin < s.length && suiteIdentifiant.test(s[fin] as string)) fin++;
      const mot = s.slice(i, fin);
      let apres = fin;
      while (apres < s.length && /\s/.test(s[apres] as string)) apres++;
      // Une clé est suivie de « : » ; true, false et null restent tels quels.
      json += s[apres] === ':' ? JSON.stringify(mot) : mot;
      i = fin;
    } else if (c === ',') {
      let apres = i + 1;
      while (apres < s.length && /\s/.test(s[apres] as string)) apres++;
      if (s[apres] !== '}' && s[apres] !== ']') json += c;
      i++;
    } else {
      json += c;
      i++;
    }
  }
  return json;
}

const FORMAT =
  'Format attendu : l’objet firebaseConfig de la console Firebase, en JSON ({"apiKey":"…","authDomain":"…","projectId":"…","appId":"…"}) ou tel qu’affiché ({ apiKey: "…", … }).';

/**
 * Configuration Firebase lue depuis la variable de build : `undefined` si elle est vide (l’app reste
 * locale), la configuration si elle est valide ; lève `ErreurConfigFirebase` si elle est renseignée
 * mais inutilisable (texte illisible, clé obligatoire absente ou vide).
 */
export function lireConfigFirebase(brut: string | undefined): ConfigFirebase | undefined {
  const texte = brut?.trim();
  if (!texte) return undefined;
  let objet: unknown;
  try {
    objet = JSON.parse(texte);
  } catch {
    try {
      objet = JSON.parse(objetJsEnJson(texte));
    } catch (e) {
      const detail = e instanceof ErreurConfigFirebase ? ` (${e.message})` : '';
      throw new ErreurConfigFirebase(`Configuration Firebase illisible${detail}. ${FORMAT}`);
    }
  }
  if (typeof objet !== 'object' || objet === null || Array.isArray(objet))
    throw new ErreurConfigFirebase(`La configuration Firebase doit être un objet. ${FORMAT}`);
  const valeurs = objet as Record<string, unknown>;
  const manquantes = OBLIGATOIRES.filter((k) => {
    const v = valeurs[k];
    return typeof v !== 'string' || !v.trim();
  });
  if (manquantes.length)
    throw new ErreurConfigFirebase(
      `Configuration Firebase incomplète : ${manquantes.join(', ')} ${manquantes.length > 1 ? 'manquent' : 'manque'}. ${FORMAT}`,
    );
  // Seules les clés utiles sont gardées (measurementId, propre à Google Analytics, est écarté).
  const config: Record<string, string> = {};
  for (const k of [...OBLIGATOIRES, ...FACULTATIVES]) {
    const v = valeurs[k];
    if (typeof v === 'string' && v.trim()) config[k] = v.trim();
  }
  return config as unknown as ConfigFirebase;
}
