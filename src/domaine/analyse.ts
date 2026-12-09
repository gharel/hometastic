/**
 * Analyse du foyer : qui fait quoi (temps passé et charge, pénibilité comprise), qui y pense (charge
 * mentale), par domaine, mois par mois, et pistes pour rééquilibrer (spec 013 : durées apprises,
 * étapes partagées, courses mesurées, habitudes). Fonctions pures, calculées sur le téléphone.
 */
import { ajouterJours, ajouterMois } from './dates';
import {
  PENIBILITES,
  domaineDe,
  dureeDe,
  dureesApprises,
  estimer,
  estimerDuree,
  normaliserTitre,
  penibiliteDe,
  type Domaine,
} from './durees';
import { debutSemaine, faitPar } from './recurrence';
import type { Article, Fiche, Habitude, IdMembre, Membre, Recurrence, SeanceCourses, Tache } from './types';

/** Un passage fait par quelqu’un : une tâche cochée, une séance de courses ou une habitude estimée. */
export interface Activite {
  membreId: IdMembre | undefined;
  /** AAAA-MM-JJ */
  date: string;
  minutes: number;
  /** Minutes multipliées par la pénibilité. */
  charge: number;
  domaine: Domaine;
  titre: string;
  /** Estimée d’après « Nos habitudes », pas cochée. */
  habitude?: boolean | undefined;
  /** Faite à plusieurs : temps partagé (spec 014). */
  partage?: boolean | undefined;
}

/** Séance de courses sans mode « Faire les courses » : 45 min (tableau validé le 9 décembre 2026). */
export const DUREE_COURSES = 45;
/** Séance mesurée : au plus 2 h (téléphone oublié en mode magasin). */
export const DUREE_COURSES_MAX = 120;

export function activites(
  taches: readonly Tache[],
  articles: readonly Article[],
  listesCourses: ReadonlySet<string>,
  fiches: readonly Fiche[] = [],
  seances: readonly SeanceCourses[] = [],
): Activite[] {
  const resultat: Activite[] = [];
  const ficheDe = new Map(fiches.map((f) => [f.id, f]));
  const apprises = dureesApprises(taches);
  for (const t of taches) {
    const domaine = domaineDe(t, t.ficheId ? ficheDe.get(t.ficheId) : undefined);
    const coef = PENIBILITES[penibiliteDe(t)].coef;
    for (const p of [...t.historique, ...(t.faite ? [t.faite] : [])]) {
      // Durée saisie : celle du moment du passage ; sinon l’estimation d’aujourd’hui (tableau à jour).
      const minutes = t.duree !== undefined ? (p.duree ?? t.duree) : estimerDuree(t.titre, apprises);
      const date = p.le.slice(0, 10);
      // Étapes cochées par chacun, sinon parts égales entre ceux qui l’ont faite (spec 014).
      const qui = faitPar(p);
      const parts =
        p.parts && Object.keys(p.parts).length
          ? p.parts
          : qui.length > 1
            ? Object.fromEntries(qui.map((m) => [m, minutes / qui.length]))
            : { [p.par ?? '']: minutes };
      const partage = Object.keys(parts).length > 1;
      for (const [membre, m] of Object.entries(parts))
        resultat.push({
          membreId: membre || undefined,
          date,
          minutes: m,
          charge: m * coef,
          domaine,
          titre: t.titre,
          partage: partage || undefined,
        });
    }
  }
  // Courses mesurées (« Faire les courses » puis « Terminer »).
  const mesurees = new Set<string>();
  for (const s of seances) {
    const date = s.le.slice(0, 10);
    mesurees.add(`${s.par ?? '?'}|${date}`);
    const minutes = Math.min(DUREE_COURSES_MAX, Math.max(1, Math.round(s.minutes)));
    resultat.push({
      membreId: s.par,
      date,
      minutes,
      charge: minutes,
      domaine: 'courses',
      titre: 'Courses',
    });
  }
  // Sinon, les articles cochés le même jour par la même personne forment une séance de 45 min.
  const estimees = new Map<string, { membreId: IdMembre | undefined; date: string; n: number }>();
  for (const a of articles) {
    if (!a.coche || !listesCourses.has(a.listeId)) continue;
    const date = a.coche.le.slice(0, 10);
    const cle = `${a.coche.par ?? '?'}|${date}`;
    if (mesurees.has(cle)) continue;
    const s = estimees.get(cle) ?? { membreId: a.coche.par, date, n: 0 };
    s.n++;
    estimees.set(cle, s);
  }
  for (const s of estimees.values())
    resultat.push({
      membreId: s.membreId,
      date: s.date,
      minutes: DUREE_COURSES,
      charge: DUREE_COURSES,
      domaine: 'courses',
      titre: `Courses (${s.n} article${s.n > 1 ? 's' : ''})`,
    });
  return resultat;
}

/**
 * Habitudes estimées du premier jour du mois de leur création jusqu’à `jusquA` : pour chaque
 * semaine (lundi-dimanche) découpée par mois, fois × durée au prorata des jours comptés. Une semaine
 * où une tâche cochée porte le même nom, l’habitude n’est pas comptée en plus. « À tour de rôle » :
 * partagée à parts égales.
 */
export function activitesHabitudes(
  habitudes: readonly Habitude[],
  membres: readonly Membre[],
  cochees: readonly Activite[],
  jusquA: string,
): Activite[] {
  const resultat: Activite[] = [];
  if (!membres.length) return resultat;
  const faitesParSemaine = new Set(
    cochees.filter((a) => !a.habitude).map((a) => `${debutSemaine(a.date)}|${normaliserTitre(a.titre)}`),
  );
  for (const h of habitudes) {
    const fois = Math.max(0, Math.min(21, h.fois));
    if (!fois) continue;
    const estimation = estimer(h.titre);
    const duree = h.duree ?? estimation.minutes;
    const coef = PENIBILITES[h.penibilite ?? estimation.penibilite].coef;
    const pour = h.pour === 'tour' ? membres.map((m) => m.id) : [h.pour];
    const titre = normaliserTitre(h.titre);
    // Morceaux (semaine × mois) : nombre de jours comptés et dernier jour.
    const morceaux = new Map<string, { jours: number; dernier: string }>();
    for (let d = `${h.creeeLe.slice(0, 7)}-01`; d <= jusquA; d = ajouterJours(d, 1)) {
      const semaine = debutSemaine(d);
      if (faitesParSemaine.has(`${semaine}|${titre}`)) continue;
      const cle = `${semaine}|${d.slice(0, 7)}`;
      const m = morceaux.get(cle) ?? { jours: 0, dernier: d };
      m.jours++;
      m.dernier = d;
      morceaux.set(cle, m);
    }
    for (const { jours, dernier } of morceaux.values()) {
      const minutes = (fois * duree * jours) / 7 / pour.length;
      for (const membreId of pour)
        resultat.push({
          membreId,
          date: dernier,
          minutes,
          charge: minutes * coef,
          domaine: estimation.domaine,
          titre: h.titre,
          habitude: true,
        });
    }
  }
  return resultat;
}

export interface BilanMembre {
  membreId: IdMembre;
  minutes: number;
  /** Minutes multipliées par la pénibilité : c’est sur elle que se juge l’équilibre. */
  charge: number;
  /** Part des minutes venue des habitudes (estimée). */
  minutesHabitudes: number;
  /** Tâches cochées (les habitudes n’en sont pas). */
  passages: number;
  /** Charge mentale : tâches créées et articles ajoutés (penser à, prévoir, organiser). */
  tachesCreees: number;
  articlesAjoutes: number;
}

export interface BilanMois {
  mois: string;
  membres: BilanMembre[];
  totalMinutes: number;
  totalCharge: number;
  parDomaine: { domaine: Domaine; minutes: Record<IdMembre, number>; total: number }[];
}

const duMois = (date: string | undefined, mois: string) => !!date && date.startsWith(mois);

export function bilanDuMois(
  mois: string,
  membres: readonly Membre[],
  liste: readonly Activite[],
  taches: readonly Tache[],
  articles: readonly Article[],
): BilanMois {
  const duMoisActivites = liste.filter((a) => duMois(a.date, mois));
  const bilans: BilanMembre[] = membres.map((m) => ({
    membreId: m.id,
    minutes: 0,
    charge: 0,
    minutesHabitudes: 0,
    passages: 0,
    tachesCreees: taches.filter((t) => t.creeePar === m.id && duMois(t.creeeLe, mois)).length,
    articlesAjoutes: articles.filter((a) => a.ajoutePar === m.id && duMois(a.ajouteLe, mois)).length,
  }));
  const domaines = new Map<Domaine, Record<IdMembre, number>>();
  for (const a of duMoisActivites) {
    const b = bilans.find((x) => x.membreId === a.membreId);
    if (!b) continue;
    b.minutes += a.minutes;
    b.charge += a.charge;
    if (a.habitude) b.minutesHabitudes += a.minutes;
    else b.passages++;
    const parMembre = domaines.get(a.domaine) ?? {};
    parMembre[b.membreId] = (parMembre[b.membreId] ?? 0) + a.minutes;
    domaines.set(a.domaine, parMembre);
  }
  for (const b of bilans) {
    b.minutes = Math.round(b.minutes);
    b.charge = Math.round(b.charge);
    b.minutesHabitudes = Math.round(b.minutesHabitudes);
  }
  return {
    mois,
    membres: bilans,
    totalMinutes: bilans.reduce((s, b) => s + b.minutes, 0),
    totalCharge: bilans.reduce((s, b) => s + b.charge, 0),
    parDomaine: [...domaines.entries()]
      .map(([domaine, minutes]) => ({
        domaine,
        minutes: Object.fromEntries(Object.entries(minutes).map(([k, v]) => [k, Math.round(v)])),
        total: Math.round(Object.values(minutes).reduce((s, v) => s + v, 0)),
      }))
      .sort((a, b) => b.total - a.total),
  };
}

/** Une ligne du détail : une tâche (ou habitude) d’une personne sur le mois. */
export interface LigneDetail {
  titre: string;
  domaine: Domaine;
  /** Passages cochés (0 pour une habitude). */
  fois: number;
  minutes: number;
  charge: number;
  habitude: boolean;
}

/**
 * Détail du mois par personne (spec 013) : ce qui compose son temps, tâche par tâche, de la plus
 * lourde à la plus légère. Les tâches du même nom sont regroupées, les courses aussi.
 */
export function detailDuMois(mois: string, liste: readonly Activite[]): Map<IdMembre, LigneDetail[]> {
  const parMembre = new Map<IdMembre, Map<string, LigneDetail>>();
  for (const a of liste) {
    if (!a.membreId || !duMois(a.date, mois)) continue;
    const titre = a.domaine === 'courses' && a.titre.startsWith('Courses') ? 'Courses' : a.titre;
    const cle = `${a.habitude ? 'h' : 't'}|${normaliserTitre(titre)}`;
    const lignes = parMembre.get(a.membreId) ?? new Map<string, LigneDetail>();
    const l = lignes.get(cle) ?? {
      titre,
      domaine: a.domaine,
      fois: 0,
      minutes: 0,
      charge: 0,
      habitude: !!a.habitude,
    };
    if (!a.habitude) l.fois++;
    l.minutes += a.minutes;
    l.charge += a.charge;
    lignes.set(cle, l);
    parMembre.set(a.membreId, lignes);
  }
  return new Map(
    [...parMembre].map(([m, lignes]) => [
      m,
      [...lignes.values()]
        .map((l) => ({ ...l, minutes: Math.round(l.minutes), charge: Math.round(l.charge) }))
        .sort((x, y) => y.charge - x.charge || x.titre.localeCompare(y.titre, 'fr')),
    ]),
  );
}

/** Ce qui fait la différence entre deux personnes : tâches où l’une a le plus de charge en plus. */
export function differences(
  detail: ReadonlyMap<IdMembre, readonly LigneDetail[]>,
  plus: IdMembre,
  moins: IdMembre,
  n = 5,
): { titre: string; ecart: number; plus: number; moins: number }[] {
  const somme = (m: IdMembre) => {
    const r = new Map<string, { titre: string; charge: number }>();
    for (const l of detail.get(m) ?? []) {
      const cle = normaliserTitre(l.titre);
      const x = r.get(cle) ?? { titre: l.titre, charge: 0 };
      x.charge += l.charge;
      r.set(cle, x);
    }
    return r;
  };
  const a = somme(plus);
  const b = somme(moins);
  return [...a]
    .map(([cle, x]) => ({ titre: x.titre, plus: x.charge, moins: b.get(cle)?.charge ?? 0 }))
    .map((d) => ({ ...d, ecart: d.plus - d.moins }))
    .filter((d) => d.ecart > 0)
    .sort((x, y) => y.ecart - x.ecart)
    .slice(0, n);
}

/** Une ligne du tableau « Tâche par tâche » : une tâche, la part de chacun (spec 014). */
export interface LigneTableau {
  titre: string;
  domaine: Domaine;
  habitude: boolean;
  parMembre: Record<IdMembre, { minutes: number; charge: number; fois: number; partagees: number }>;
  total: number;
  /** Écart de charge entre le plus et le moins chargé sur cette tâche. */
  ecart: number;
}

/** Tableau du mois, une ligne par tâche (même nom regroupé), plus gros écarts d’abord. */
export function tableauDuMois(
  mois: string,
  membres: readonly Membre[],
  liste: readonly Activite[],
): LigneTableau[] {
  const lignes = new Map<string, LigneTableau>();
  const vide = () => ({ minutes: 0, charge: 0, fois: 0, partagees: 0 });
  for (const a of liste) {
    if (!a.membreId || !duMois(a.date, mois)) continue;
    const titre = a.domaine === 'courses' && a.titre.startsWith('Courses') ? 'Courses' : a.titre;
    const cle = `${a.habitude ? 'h' : 't'}|${normaliserTitre(titre)}`;
    const l = lignes.get(cle) ?? {
      titre,
      domaine: a.domaine,
      habitude: !!a.habitude,
      parMembre: Object.fromEntries(membres.map((m) => [m.id, vide()])),
      total: 0,
      ecart: 0,
    };
    const v = (l.parMembre[a.membreId] ??= vide());
    v.minutes += a.minutes;
    v.charge += a.charge;
    if (!a.habitude) v.fois++;
    if (a.partage) v.partagees++;
    lignes.set(cle, l);
  }
  return [...lignes.values()]
    .map((l) => {
      const valeurs = Object.values(l.parMembre);
      for (const v of valeurs) {
        v.minutes = Math.round(v.minutes);
        v.charge = Math.round(v.charge);
      }
      const charges = valeurs.map((v) => v.charge);
      return {
        ...l,
        total: valeurs.reduce((s, v) => s + v.minutes, 0),
        ecart: charges.length > 1 ? Math.max(...charges) - Math.min(...charges) : 0,
      };
    })
    .sort((x, y) => y.ecart - x.ecart || y.total - x.total || x.titre.localeCompare(y.titre, 'fr'));
}

/** Minutes par membre sur les `n` derniers mois (le plus ancien d’abord). */
export function historiqueMois(
  moisFin: string,
  n: number,
  membres: readonly Membre[],
  liste: readonly Activite[],
): { mois: string; minutes: Record<IdMembre, number> }[] {
  return Array.from({ length: n }, (_, i) => {
    const mois = ajouterMois(`${moisFin}-01`, i - n + 1).slice(0, 7);
    const minutes: Record<IdMembre, number> = Object.fromEntries(membres.map((m) => [m.id, 0]));
    for (const a of liste)
      if (a.membreId && a.membreId in minutes && duMois(a.date, mois))
        minutes[a.membreId] = (minutes[a.membreId] ?? 0) + a.minutes;
    for (const k of Object.keys(minutes)) minutes[k] = Math.round(minutes[k] ?? 0);
    return { mois, minutes };
  });
}

/** Nombre moyen de passages par mois d’une récurrence. */
export function frequenceMensuelle(r: Recurrence): number {
  switch (r.type) {
    case 'calendaire': {
      const parUnite = { jour: 30, semaine: 4.3, mois: 1, an: 1 / 12 }[r.unite];
      const parSemaine = r.unite === 'semaine' && r.jours?.length ? r.jours.length : 1;
      return (parUnite * parSemaine) / Math.max(1, r.intervalle);
    }
    case 'frequence':
      return r.par === 'semaine' ? r.fois * 4.3 : r.fois;
    case 'apres':
      return 30 / Math.max(1, r.jours);
    case 'kilometrage':
      return r.ouMois ? 1 / r.ouMois : 0.1;
  }
}

export interface Piste {
  tache: Tache;
  minutesParMois: number;
}

export interface Equilibre {
  /** Écart de charge (temps × pénibilité) sur le mois entre le plus chargé et l’autre, en minutes. */
  ecart: number;
  plusCharge?: IdMembre | undefined;
  moinsCharge?: IdMembre | undefined;
  equilibre: boolean;
  pistes: Piste[];
}

/**
 * Équilibre entre le plus chargé et le moins chargé (à deux comme à plusieurs, spec 007) : écart
 * jugé notable au-delà de 20 % du temps total (et d’une heure).
 * Pistes : tâches récurrentes confiées au plus chargé (ou « au premier libre »), dont le temps mensuel
 * comble le mieux la moitié de l’écart. Rien n’est imposé : ce sont des propositions.
 */
export function equilibrer(bilan: BilanMois, taches: readonly Tache[]): Equilibre {
  const tries = [...bilan.membres].sort((x, y) => y.charge - x.charge);
  const a = tries[0];
  const b = tries.at(-1);
  if (a === b) return { ecart: 0, equilibre: true, pistes: [] };
  if (!a || !b) return { ecart: 0, equilibre: true, pistes: [] };
  const ecart = a.charge - b.charge;
  const equilibre = ecart <= Math.max(60, 0.2 * bilan.totalCharge);
  if (equilibre) return { ecart, plusCharge: a.membreId, moinsCharge: b.membreId, equilibre, pistes: [] };
  const cible = ecart / 2;
  const apprises = dureesApprises(taches);
  const pistes = taches
    .filter((t) => t.recurrence && !t.faite && (t.assignation === a.membreId || t.assignation === 'libre'))
    .map((t) => ({
      tache: t,
      minutesParMois: Math.round(dureeDe(t, apprises) * frequenceMensuelle(t.recurrence as Recurrence)),
    }))
    .filter((p) => p.minutesParMois > 0)
    .sort((x, y) => Math.abs(x.minutesParMois - cible) - Math.abs(y.minutesParMois - cible))
    .slice(0, 3);
  return { ecart, plusCharge: a.membreId, moinsCharge: b.membreId, equilibre, pistes };
}

const MOIS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

const MOIS_COURTS = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];

/** « novembre 2026 » ; court : « nov. ». */
export function nomDuMois(mois: string, court = false): string {
  const [annee = '', m = '1'] = mois.split('-');
  const i = Number(m) - 1;
  return court ? (MOIS_COURTS[i] ?? '') : `${MOIS[i] ?? ''} ${annee}`;
}
