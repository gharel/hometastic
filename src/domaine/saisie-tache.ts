/**
 * Saisie rapide d’une tâche (lot 7 du plan, spec 009) : « RDV garage vendredi à 14h @Hélène »
 * donne le titre « RDV garage », la date de vendredi, 14 h et la personne. Fonction pure.
 */
import {
  ajouterJours,
  ajouterMois,
  ceWeekEnd,
  estDateIso,
  jourSemaine,
  prochainJour,
  versIso,
} from './dates';
import { periode } from './recurrence';
import type { Assignation, Membre, Recurrence } from './types';

export interface TacheAnalysee {
  titre: string;
  echeance?: string | undefined;
  heure?: string | undefined;
  assignation?: Assignation | undefined;
  recurrence?: Recurrence | undefined;
}

// Bornes de mot qui tiennent compte des lettres accentuées (\b ne les connaît pas).
const AVANT = '(?<![\\p{L}\\d])';
const APRES = '(?![\\p{L}\\d])';
// Petit mot qui annonce la date (« avant vendredi », « pour demain ») : retiré avec elle.
const LIEN = `(?:${AVANT}(?:avant|pour|d[’']ici|jusqu[’']à|au plus tard)\\s+)?`;

const JOURS_SEMAINE = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS: readonly (readonly [string, number])[] = [
  ['janv(?:ier|\\.)?', 1],
  ['f[ée]vr(?:ier|\\.)?', 2],
  ['mars', 3],
  ['avr(?:il|\\.)?', 4],
  ['mai', 5],
  ['juin', 6],
  ['juil(?:let|\\.)?', 7],
  ['ao[ûu]t', 8],
  ['sept(?:embre|\\.)?', 9],
  ['oct(?:obre|\\.)?', 10],
  ['nov(?:embre|\\.)?', 11],
  ['d[ée]c(?:embre|\\.)?', 12],
];

const sansAccents = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Prochaine date (aujourd’hui compris) qui tombe le jour `jour` du mois `mois`, ou de ce mois-ci. */
function prochaineDate(
  jour: number,
  mois: number | undefined,
  annee: number | undefined,
  aujourdhui: string,
) {
  const [a, m] = aujourdhui.split('-').map(Number) as [number, number];
  if (mois !== undefined) {
    const an = annee === undefined ? a : annee < 100 ? 2000 + annee : annee;
    const iso = versIso(an, mois, jour);
    if (!estDateIso(iso)) return undefined;
    return annee === undefined && iso < aujourdhui ? versIso(an + 1, mois, jour) : iso;
  }
  for (let i = 0; i < 13; i++) {
    const mois = ajouterMois(`${versIso(a, m, 1)}`, i);
    const iso = `${mois.slice(0, 8)}${String(jour).padStart(2, '0')}`;
    if (estDateIso(iso) && iso >= aujourdhui) return iso;
  }
  return undefined;
}

interface Regle {
  motif: RegExp;
  date: (m: RegExpExecArray, aujourdhui: string) => string | undefined;
}

const REGLES: readonly Regle[] = [
  { motif: new RegExp(`${LIEN}${AVANT}aujourd[’']hui${APRES}`, 'iu'), date: (_, a) => a },
  { motif: new RegExp(`${LIEN}${AVANT}apr[eè]s-demain${APRES}`, 'iu'), date: (_, a) => ajouterJours(a, 2) },
  { motif: new RegExp(`${LIEN}${AVANT}demain${APRES}`, 'iu'), date: (_, a) => ajouterJours(a, 1) },
  {
    motif: new RegExp(`${LIEN}${AVANT}ce\\s+week-?end${APRES}`, 'iu'),
    date: (_, a) => ceWeekEnd(a),
  },
  {
    motif: new RegExp(`${LIEN}${AVANT}la\\s+semaine\\s+prochaine${APRES}`, 'iu'),
    date: (_, a) => prochainJour(a, 1),
  },
  {
    motif: new RegExp(`${LIEN}${AVANT}dans\\s+(\\d{1,3})\\s+(jours?|j|semaines?|mois)${APRES}`, 'iu'),
    date: (m, a) => {
      const n = Number(m[1]);
      const unite = sansAccents(m[2] ?? '');
      if (unite.startsWith('mois')) return ajouterMois(a, n);
      return ajouterJours(a, unite.startsWith('semaine') ? n * 7 : n);
    },
  },
  {
    motif: new RegExp(`${LIEN}${AVANT}(${JOURS_SEMAINE.join('|')})(?:\\s+prochain)?${APRES}`, 'iu'),
    date: (m, a) => prochainJour(a, JOURS_SEMAINE.indexOf(sansAccents(m[1] ?? ''))),
  },
  {
    motif: new RegExp(
      `${LIEN}${AVANT}le\\s+(1er|\\d{1,2})\\s+(${MOIS.map(([r]) => r).join('|')})(?:\\s+(\\d{4}))?${APRES}`,
      'iu',
    ),
    date: (m, a) => {
      const mois = MOIS.find(([r]) => new RegExp(`^${r}$`, 'iu').test(m[2] ?? ''))?.[1];
      const jour = m[1] === '1er' ? 1 : Number(m[1]);
      return prochaineDate(jour, mois, m[3] ? Number(m[3]) : undefined, a);
    },
  },
  {
    motif: new RegExp(
      `${LIEN}${AVANT}le\\s+(1er|\\d{1,2})(?:[/.](\\d{1,2})(?:[/.](\\d{2,4}))?)?${APRES}`,
      'iu',
    ),
    date: (m, a) =>
      prochaineDate(
        m[1] === '1er' ? 1 : Number(m[1]),
        m[2] ? Number(m[2]) : undefined,
        m[3] ? Number(m[3]) : undefined,
        a,
      ),
  },
];

// ---------- Récurrences (spec 012) ----------

const JOUR = '(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)s?';
const UNITES_REC: Record<string, 'jour' | 'semaine' | 'mois' | 'an'> = {
  jour: 'jour',
  jours: 'jour',
  semaine: 'semaine',
  semaines: 'semaine',
  mois: 'mois',
  an: 'an',
  ans: 'an',
  annee: 'an',
  annees: 'an',
};
const numeroJour = (mot: string) => JOURS_SEMAINE.indexOf(sansAccents(mot).replace(/s$/, ''));
const joursCites = (texte: string) =>
  [...texte.matchAll(new RegExp(JOUR, 'giu'))].map((m) => numeroJour(m[1] ?? '')).filter((j) => j >= 0);

interface RegleRec {
  motif: RegExp;
  regle: (
    m: RegExpExecArray,
    aujourdhui: string,
  ) => { recurrence: Recurrence; echeance?: string | undefined };
}

const SUITE_JOURS = `(?:\\s*(?:,|et)\\s*(?:le\\s+|les\\s+)?${JOUR})`;
const REGLES_REC: readonly RegleRec[] = [
  {
    motif: new RegExp(`${AVANT}(\\d)\\s*fois\\s+par\\s+(semaine|mois)${APRES}`, 'iu'),
    regle: (m) => ({
      recurrence: {
        type: 'frequence',
        fois: Math.max(1, Number(m[1])),
        par: sansAccents(m[2] ?? '') === 'mois' ? 'mois' : 'semaine',
      },
    }),
  },
  {
    motif: new RegExp(`${AVANT}(?:en\\s+semaine|(?:les\\s+)?jours\\s+ouvr[ée]s)${APRES}`, 'iu'),
    regle: () => ({
      recurrence: { type: 'calendaire', unite: 'semaine', intervalle: 1, jours: [1, 2, 3, 4, 5] },
    }),
  },
  {
    motif: new RegExp(`${AVANT}un\\s+jour\\s+sur\\s+deux${APRES}`, 'iu'),
    regle: () => ({ recurrence: { type: 'calendaire', unite: 'jour', intervalle: 2 } }),
  },
  {
    motif: new RegExp(`${AVANT}tous\\s+les\\s+(1er|\\d{1,2})\\s+du\\s+mois${APRES}`, 'iu'),
    regle: (m, a) => ({
      recurrence: { type: 'calendaire', unite: 'mois', intervalle: 1 },
      echeance: prochaineDate(m[1] === '1er' ? 1 : Number(m[1]), undefined, undefined, a),
    }),
  },
  {
    motif: new RegExp(
      `${AVANT}(?:tou(?:te)?s\\s+les|chaque)\\s+(\\d{1,3})\\s+(jours?|semaines?|mois|ans?|ann[ée]es?)${APRES}`,
      'iu',
    ),
    regle: (m) => ({
      recurrence: {
        type: 'calendaire',
        unite: UNITES_REC[sansAccents(m[2] ?? '')] ?? 'jour',
        intervalle: Math.max(1, Number(m[1])),
      },
    }),
  },
  {
    // « tous les lundis », « chaque mardi et jeudi », « le lundi et le jeudi » (deux jours au moins).
    motif: new RegExp(
      `${AVANT}(?:(?:tous\\s+les|chaque)\\s+${JOUR}${SUITE_JOURS}*|(?:le|les)\\s+${JOUR}${SUITE_JOURS}+)${APRES}`,
      'iu',
    ),
    regle: (m) => ({
      recurrence: {
        type: 'calendaire',
        unite: 'semaine',
        intervalle: 1,
        jours: [...new Set(joursCites(m[0]))],
      },
    }),
  },
  {
    motif: new RegExp(`${AVANT}(?:tous\\s+les\\s+jours|chaque\\s+jour)${APRES}`, 'iu'),
    regle: () => ({ recurrence: { type: 'calendaire', unite: 'jour', intervalle: 1 } }),
  },
  {
    motif: new RegExp(`${AVANT}(?:toutes\\s+les\\s+semaines|chaque\\s+semaine)${APRES}`, 'iu'),
    regle: () => ({ recurrence: { type: 'calendaire', unite: 'semaine', intervalle: 1 } }),
  },
  {
    motif: new RegExp(`${AVANT}(?:tous\\s+les\\s+mois|chaque\\s+mois)${APRES}`, 'iu'),
    regle: () => ({ recurrence: { type: 'calendaire', unite: 'mois', intervalle: 1 } }),
  },
  {
    motif: new RegExp(`${AVANT}(?:tous\\s+les\\s+ans|chaque\\s+ann[ée]e|chaque\\s+an)${APRES}`, 'iu'),
    regle: () => ({ recurrence: { type: 'calendaire', unite: 'an', intervalle: 1 } }),
  },
];

/** Première échéance d’une récurrence sans date : aujourd’hui, le premier jour coché, ou la fin de la période. */
function premiereEcheance(r: Recurrence, aujourdhui: string): string {
  if (r.type === 'frequence') return periode(aujourdhui, r.par)[1];
  if (r.type === 'calendaire' && r.jours?.length) {
    for (let i = 0; i < 7; i++) {
      const d = ajouterJours(aujourdhui, i);
      if (r.jours.includes(jourSemaine(d))) return d;
    }
  }
  return aujourdhui;
}

const HEURE = new RegExp(`${AVANT}(?:à\\s+)?(\\d{1,2})\\s*(?:h\\s*(\\d{2})?|:(\\d{2}))${APRES}`, 'iu');
const PERSONNE = /(?:^|\s)@([\p{L}][\p{L}’'-]*)/u;

/** Retire un morceau du texte et recolle proprement ce qui reste. */
const retirer = (texte: string, m: RegExpExecArray) =>
  `${texte.slice(0, m.index)} ${texte.slice(m.index + m[0].length)}`;

export function analyserTache(
  texte: string,
  aujourdhui: string,
  membres: readonly Pick<Membre, 'id' | 'nom'>[],
): TacheAnalysee {
  let reste = texte;
  const resultat: TacheAnalysee = { titre: '' };

  const p = PERSONNE.exec(reste);
  if (p) {
    const nom = sansAccents(p[1] ?? '');
    const ensemble = ['tous', 'nous', 'tout', 'toutle', 'touslesdeux'].includes(nom.replace(/[’'-]/g, ''));
    const libre = nom === 'libre';
    const membre = membres.find((m) => sansAccents(m.nom).startsWith(nom) && nom.length >= 2);
    const assignation: Assignation | undefined = ensemble ? 'nous' : libre ? 'libre' : membre?.id;
    if (assignation) {
      resultat.assignation = assignation;
      reste = retirer(reste, p);
    }
  }

  for (const regle of REGLES_REC) {
    const m = regle.motif.exec(reste);
    if (!m) continue;
    const { recurrence, echeance } = regle.regle(m, aujourdhui);
    if (recurrence.type === 'calendaire' && recurrence.jours && !recurrence.jours.length) continue;
    resultat.recurrence = recurrence;
    if (echeance) resultat.echeance = echeance;
    reste = retirer(reste, m);
    break;
  }

  for (const regle of REGLES) {
    if (resultat.echeance) break;
    const m = regle.motif.exec(reste);
    if (!m) continue;
    const date = regle.date(m, aujourdhui);
    if (!date) continue;
    resultat.echeance = date;
    reste = retirer(reste, m);
    break;
  }

  const h = HEURE.exec(reste);
  if (h) {
    const heures = Number(h[1]);
    const minutes = Number(h[2] ?? h[3] ?? 0);
    if (heures <= 23 && minutes <= 59) {
      resultat.heure = `${String(heures).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
      reste = retirer(reste, h);
    }
  }

  if (resultat.recurrence && !resultat.echeance)
    resultat.echeance = premiereEcheance(resultat.recurrence, aujourdhui);

  resultat.titre = reste
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/^[\s,;:–-]+|[\s,;:–-]+$/g, '')
    .trim();
  return resultat;
}

/** Vrai si la saisie contient autre chose que le titre (date, heure ou personne). */
export const saisieComprise = (a: TacheAnalysee) =>
  !!(a.echeance || a.heure || a.assignation || a.recurrence);
