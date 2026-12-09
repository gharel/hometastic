import { ajouterJours, ajouterMois, ecartJours, jourSemaine } from './dates';
import { dureeDe, estimer } from './durees';
import type { IdMembre, Passage, Recurrence, Tache, UniteCalendaire } from './types';

function ajouterUnite(iso: string, unite: UniteCalendaire, n: number): string {
  switch (unite) {
    case 'jour':
      return ajouterJours(iso, n);
    case 'semaine':
      return ajouterJours(iso, 7 * n);
    case 'mois':
      return ajouterMois(iso, n);
    case 'an':
      return ajouterMois(iso, 12 * n);
  }
}

// ---------- Périodes (semaine du lundi au dimanche, mois civil) ----------

export const debutSemaine = (iso: string) => ajouterJours(iso, -((jourSemaine(iso) + 6) % 7));
export const finSemaine = (iso: string) => ajouterJours(debutSemaine(iso), 6);
export const debutMois = (iso: string) => `${iso.slice(0, 8)}01`;
export const finMois = (iso: string) => ajouterJours(ajouterMois(debutMois(iso), 1), -1);

export function periode(iso: string, par: 'semaine' | 'mois'): [string, string] {
  return par === 'semaine' ? [debutSemaine(iso), finSemaine(iso)] : [debutMois(iso), finMois(iso)];
}

/** Prochain jour coché strictement après `iso`, une semaine sur `intervalle` (comptée depuis celle d’`iso`). */
function prochainJourCoche(iso: string, jours: readonly number[], intervalle: number): string {
  const ancre = debutSemaine(iso);
  for (let i = 1; i <= 7 * (intervalle + 1); i++) {
    const d = ajouterJours(iso, i);
    const semaines = ecartJours(ancre, debutSemaine(d)) / 7;
    if (semaines % intervalle === 0 && jours.includes(jourSemaine(d))) return d;
  }
  return ajouterJours(iso, 7 * intervalle);
}

/** `rang`-ième jour `jour` (0 à 6) du mois de `iso` ; 5 ou plus = le dernier du mois. */
export function jourDeRang(iso: string, jour: number, rang: number): string {
  const premier = debutMois(iso);
  const d = ajouterJours(premier, (jour - jourSemaine(premier) + 7) % 7);
  const voulu = ajouterJours(d, 7 * (Math.min(rang, 5) - 1));
  if (rang < 5 && voulu.slice(0, 7) === premier.slice(0, 7)) return voulu;
  const dernier = finMois(iso);
  return ajouterJours(dernier, -((jourSemaine(dernier) - jour + 7) % 7));
}

/** Rang de `iso` dans son mois pour son jour de la semaine (1 à 4, ou 5 = le dernier). */
export function rangDuJour(iso: string): number {
  const rang = Math.ceil(Number(iso.slice(8, 10)) / 7);
  return ajouterJours(iso, 7).slice(0, 7) !== iso.slice(0, 7) ? 5 : rang;
}

function pasCalendaire(r: Extract<Recurrence, { type: 'calendaire' }>, iso: string): string {
  const pas = Math.max(1, Math.floor(r.intervalle));
  if (r.unite === 'semaine' && r.jours?.length) return prochainJourCoche(iso, r.jours, pas);
  if (r.unite === 'mois' && r.rang) {
    const mois = ajouterMois(debutMois(iso), pas);
    return jourDeRang(mois, jourSemaine(iso), r.rang);
  }
  return ajouterUnite(iso, r.unite, pas);
}

/** Échéance affichée d’une tâche « X fois quand on veut » : une période ratée n’est pas en retard. */
export function echeanceEffective(tache: Tache, aujourdhui: string): string | undefined {
  const r = tache.recurrence;
  if (r?.type !== 'frequence' || !tache.echeance) return tache.echeance;
  const fin = periode(aujourdhui, r.par)[1];
  return tache.echeance < fin ? fin : tache.echeance;
}

/** « 1 sur 3 cette semaine » : passages de la période en cours, pour une tâche « X fois ». */
export function avancementFrequence(
  tache: Tache,
  aujourdhui: string,
): { faites: number; fois: number; par: 'semaine' | 'mois' } | undefined {
  const r = tache.recurrence;
  if (r?.type !== 'frequence') return undefined;
  const [debut, fin] = periode(aujourdhui, r.par);
  const faites = tache.historique.filter((p) => p.le >= debut && p.le <= fin).length;
  return { faites: Math.min(faites, r.fois), fois: r.fois, par: r.par };
}

export interface ProchaineEcheance {
  echeance?: string | undefined;
  echeanceKm?: number | undefined;
}

/**
 * Prochaine échéance d’une tâche récurrente faite le `faiteLe`.
 * - calendaire : à partir de l’échéance prévue, en sautant les périodes déjà passées ;
 * - après la dernière fois : `jours` après le passage ;
 * - au kilométrage : `km` après le compteur du passage, ou `ouMois` mois après, au premier atteint.
 */
export function prochaineEcheance(
  recurrence: Recurrence,
  echeancePrevue: string | undefined,
  faiteLe: string,
  kmActuel?: number,
): ProchaineEcheance {
  switch (recurrence.type) {
    case 'calendaire': {
      let depart = echeancePrevue ?? faiteLe;
      // Jours cochés ou rang dans le mois, très en retard : on avance d’un nombre entier de cycles
      // (même jour de la semaine, même rythme) au lieu de compter jour par jour.
      const cycle = 7 * Math.max(1, Math.floor(recurrence.intervalle));
      const retard = ecartJours(depart, faiteLe);
      if ((recurrence.jours?.length || recurrence.rang) && retard > 2 * cycle)
        depart = ajouterJours(depart, cycle * (Math.floor(retard / cycle) - 1));
      let suivante = pasCalendaire(recurrence, depart);
      while (suivante <= faiteLe) suivante = pasCalendaire(recurrence, suivante);
      return { echeance: suivante };
    }
    case 'frequence':
      return { echeance: periode(faiteLe, recurrence.par)[1] };
    case 'apres':
      return { echeance: ajouterJours(faiteLe, Math.max(1, Math.floor(recurrence.jours))) };
    case 'kilometrage':
      return {
        echeanceKm: kmActuel === undefined ? undefined : kmActuel + Math.max(1, Math.floor(recurrence.km)),
        echeance: recurrence.ouMois ? ajouterMois(faiteLe, recurrence.ouMois) : undefined,
      };
  }
}

/**
 * Part de chacun quand plusieurs ont coché des étapes (spec 013) : la durée de la tâche répartie au
 * prorata de la durée estimée de chaque étape (lancer la machine 10 min, étendre le linge 15 min).
 * Une étape sans auteur revient à celui qui termine. Rien quand une seule personne a tout fait.
 */
export function partsDesEtapes(
  tache: Pick<Tache, 'titre' | 'duree' | 'sousTaches'>,
  par: IdMembre | undefined,
  duree = dureeDe(tache),
): Record<IdMembre, number> | undefined {
  const etapes = tache.sousTaches ?? [];
  if (!par || !etapes.some((e) => e.fait && e.par && e.par !== par)) return undefined;
  const poids = new Map<IdMembre, number>();
  let total = 0;
  for (const e of etapes) {
    const qui = (e.fait && e.par) || par;
    const p = estimer(e.titre).minutes;
    poids.set(qui, (poids.get(qui) ?? 0) + p);
    total += p;
  }
  return Object.fromEntries([...poids].map(([m, p]) => [m, Math.round((duree * p) / total)]));
}

/** Marque une tâche faite. Une tâche récurrente garde le passage dans son historique et repart à sa prochaine échéance. */
export function terminerTache(
  tache: Tache,
  faiteLe: string,
  par?: IdMembre,
  kmActuel?: number,
  /** Ceux qui ont aidé (spec 014). */
  avec: readonly IdMembre[] = [],
): Tache {
  const aides = [...new Set(avec)].filter((m) => m !== par);
  // La durée n’est gardée que si elle a été saisie : sinon l’analyse l’estime avec le tableau du moment.
  const passage = {
    par,
    le: faiteLe,
    km: kmActuel,
    duree: tache.duree,
    parts: partsDesEtapes(tache, par),
    avec: aides.length ? aides : undefined,
  };
  if (!tache.recurrence) return { ...tache, faite: passage };
  const r = tache.recurrence;
  const suite = prochaineEcheance(r, tache.echeance, faiteLe, kmActuel);
  if (r.type === 'frequence') {
    // X fois par période : la tâche revient pour la période suivante une fois les X faites.
    const [debut, fin] = periode(faiteLe, r.par);
    const faites = [...tache.historique, passage].filter((p) => p.le >= debut && p.le <= fin).length;
    suite.echeance = faites >= r.fois ? periode(ajouterJours(fin, 1), r.par)[1] : fin;
  }
  return {
    ...tache,
    faite: undefined,
    historique: [...tache.historique, passage],
    // La prochaine fois repart avec toutes ses étapes à faire.
    sousTaches: tache.sousTaches?.map((e) => ({ ...e, fait: false, par: undefined })),
    echeance: suite.echeance ?? (tache.recurrence.type === 'kilometrage' ? undefined : tache.echeance),
    echeanceKm: suite.echeanceKm,
  };
}

/** Annule « faite » sur une tâche simple. */
export function rouvrirTache(tache: Tache): Tache {
  return { ...tache, faite: undefined };
}

const UNITES: Record<UniteCalendaire, [string, string]> = {
  jour: ['Tous les jours', 'jours'],
  semaine: ['Toutes les semaines', 'semaines'],
  mois: ['Tous les mois', 'mois'],
  an: ['Tous les ans', 'ans'],
};

const ABREGES = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const NOMS_JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const RANGS = ['', '1er', '2e', '3e', '4e', 'dernier'];
/** Jours dans l’ordre de la semaine française (lundi d’abord). */
export const ordreSemaine = (jours: readonly number[]) =>
  [...new Set(jours)].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));

const milliers = (n: number) => n.toLocaleString('fr-FR').replace(/\u202f/g, ' ');

/** « Lun, mer, ven », « Jours ouvrés », « Le 2e mardi du mois » (jour pris dans l’échéance), « 3 fois par semaine ». */
export function decrireRecurrence(r: Recurrence, echeance?: string): string {
  switch (r.type) {
    case 'calendaire': {
      const n = Math.max(1, r.intervalle);
      if (r.unite === 'semaine' && r.jours?.length) {
        const jours = ordreSemaine(r.jours);
        const ouvres = jours.length === 5 && jours.every((j, i) => j === i + 1);
        const liste = jours.map((j) => ABREGES[j]).join(', ');
        const lisible = ouvres ? 'Jours ouvrés' : liste.charAt(0) + liste.slice(1).toLowerCase();
        return n > 1 ? `${lisible}, toutes les ${n} semaines` : lisible;
      }
      if (r.unite === 'mois' && r.rang) {
        const jour = echeance ? NOMS_JOURS[jourSemaine(echeance)] : 'même jour';
        const quoi = `Le ${RANGS[Math.min(r.rang, 5)]} ${jour} du mois`;
        return n > 1 ? `${quoi}, tous les ${n} mois` : quoi;
      }
      if (r.unite === 'jour' && n === 2) return 'Un jour sur deux';
      const [un, plusieurs] = UNITES[r.unite];
      if (r.intervalle <= 1) return un;
      const tous = r.unite === 'semaine' ? 'Toutes les' : 'Tous les';
      return `${tous} ${r.intervalle} ${plusieurs}`;
    }
    case 'frequence':
      return `${r.fois} fois par ${r.par}`;
    case 'apres':
      return `${r.jours} j après la dernière fois`;
    case 'kilometrage':
      return `Tous les ${milliers(r.km)} km${r.ouMois ? ` ou ${r.ouMois} mois` : ''}`;
  }
}

/** Qui a fait un passage : `par` puis ceux qui ont aidé, sans doublon. */
export const faitPar = (p: Passage): IdMembre[] =>
  [...new Set([p.par, ...(p.avec ?? [])])].filter((m): m is IdMembre => !!m);

/**
 * Réattribue un passage (spec 014) : `index` dans l’historique, ou -1 pour la tâche faite. Le temps
 * est alors partagé à parts égales entre `qui` (les parts d’étapes ne s’appliquent plus).
 */
export function attribuerPassage(tache: Tache, index: number, qui: readonly IdMembre[]): Tache {
  const [par, ...avec] = [...new Set(qui)];
  const changer = (p: Passage): Passage => ({
    ...p,
    par,
    avec: avec.length ? avec : undefined,
    parts: undefined,
  });
  if (index < 0) return tache.faite ? { ...tache, faite: changer(tache.faite) } : tache;
  return { ...tache, historique: tache.historique.map((p, i) => (i === index ? changer(p) : p)) };
}
