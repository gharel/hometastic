/** Modèle de données de Hometastic : quatre briques (Liste, Tâche, Fiche, Projet) et leurs compléments (ADR 0003). */

export type IdMembre = string;
/** Un membre précis, tout le monde ensemble (« nous »), ou le premier qui s’en charge. */
export type Assignation = IdMembre | 'nous' | 'libre';

/** Couleur d’avatar : a vert sapin, b terre cuite, c prune, d bleu canard, e ocre, f framboise. */
export type CouleurMembre = 'a' | 'b' | 'c' | 'd' | 'e' | 'f';

export interface Membre {
  id: IdMembre;
  nom: string;
  couleur: CouleurMembre;
}

export interface Foyer {
  id: 'foyer';
  nom: string;
  membres: Membre[];
  devise: 'XPF' | 'EUR';
  creeLe: string;
  /** Tri des tâches (À faire, fiches, projets), partagé par le foyer (spec 010). */
  triTaches?: 'echeance' | 'alpha' | 'ajout' | 'libre' | undefined;
  /** Illustration et rayon retenus par nom d’article (nom normalisé), réappliqués à chaque ajout. */
  appris?: Record<string, { icone?: string | undefined; rayon?: string | undefined }> | undefined;
}

/** Une liste, une tâche peut être rattachée à une fiche ou à un projet. */
export interface Rattachement {
  ficheId?: string | undefined;
  projetId?: string | undefined;
}

// ---------- Liste ----------
export type TypeListe = 'courses' | 'checklist' | 'sorties';

export interface Liste extends Rattachement {
  id: string;
  nom: string;
  type: TypeListe;
  /** Pictogramme choisi (sinon celui du type : panier, presse-papiers, film). */
  icone?: string | undefined;
  ordre: number;
  creeLe: string;
  /** Tri des articles, partagé (spec 010) ; par défaut rayon (courses) ou date d’ajout (à cocher). */
  tri?: 'rayon' | 'alpha' | 'ajout' | 'libre' | undefined;
  /** Courses en cours (mode magasin) : visible des autres téléphones du foyer (spec 008). */
  enCourses?: { par?: IdMembre | undefined; depuis: string } | undefined;
  /** Bilan des dernières courses terminées. */
  dernieresCourses?: BilanCourses | undefined;
  /** Séances « Faire les courses » terminées, durée réelle (spec 013) ; les 60 dernières. */
  seances?: SeanceCourses[] | undefined;
}

export interface SeanceCourses {
  par?: IdMembre | undefined;
  /** Fin de la séance, instant ISO. */
  le: string;
  minutes: number;
}

export interface BilanCourses {
  par?: IdMembre | undefined;
  le: string;
  achetes: number;
  introuvables: number;
}

export interface Article {
  id: string;
  listeId: string;
  nom: string;
  /** Identifiant du produit du catalogue (icône, rayon), absent pour un article libre. */
  produitId?: string | undefined;
  /** Illustration choisie à la main (sinon celle du produit). */
  icone?: string | undefined;
  /** Rayon choisi à la main (sinon celui du produit, ou « Divers »). */
  rayon?: string | undefined;
  precision?: string | undefined;
  urgent?: boolean | undefined;
  ajoutePar?: IdMembre | undefined;
  ajouteLe: string;
  /** Courses : acheté ; À voir : vu ; à cocher : fait. */
  coche?: { par?: IdMembre | undefined; le: string } | undefined;
  /** Position dans l’ordre libre (spec 010) ; absente : la date d’ajout en millisecondes. */
  ordre?: number | undefined;
  /** Mode magasin : « Pas trouvé » (date et heure), effacé à l’achat ou aux courses suivantes. */
  introuvable?: string | undefined;
  // Liste « À voir » (films, spectacles, soirées) :
  categorie?: CategorieSortie | undefined;
  /** Date de la séance ou de la soirée (AAAA-MM-JJ). */
  date?: string | undefined;
  lieu?: string | undefined;
  billet?: EtatBillet | undefined;
  /** Tâche « Acheter les billets » créée pour cette sortie. */
  tacheId?: string | undefined;
}

export type CategorieSortie = 'film' | 'serie' | 'spectacle' | 'concert' | 'soiree' | 'expo' | 'autre';
export type EtatBillet = 'aucun' | 'a-acheter' | 'achete';

// ---------- Tâche ----------
export type UniteCalendaire = 'jour' | 'semaine' | 'mois' | 'an';

/**
 * Récurrence d’une tâche (spec 012). Calendaire : `jours` (0 = dimanche … 6 = samedi) pour certains
 * jours de la semaine (jours ouvrés = 1 à 5) ; `rang` pour « le 2e mardi » du mois (5 = le dernier).
 * Fréquence : X fois par semaine ou par mois, quand on veut.
 */
export type Recurrence =
  | {
      type: 'calendaire';
      unite: UniteCalendaire;
      intervalle: number;
      jours?: number[] | undefined;
      rang?: number | undefined;
    }
  | { type: 'frequence'; fois: number; par: 'semaine' | 'mois' }
  | { type: 'apres'; jours: number }
  | { type: 'kilometrage'; km: number; ouMois?: number | undefined };

export interface Etape {
  id: string;
  titre: string;
  fait: boolean;
  /** Qui l’a cochée (spec 013) : chacun reçoit la part de ses étapes dans l’analyse. */
  par?: IdMembre | undefined;
}

export interface Passage {
  par?: IdMembre | undefined;
  le: string;
  km?: number | undefined;
  /** Minutes passées (durée de la tâche au moment où elle a été faite), pour l’analyse. */
  duree?: number | undefined;
  /** Minutes par membre quand plusieurs ont fait des étapes (spec 013) ; sinon tout pour `par`. */
  parts?: Record<IdMembre, number> | undefined;
  /** Ceux qui ont aidé, en plus de `par` (spec 014) : le temps est partagé à parts égales. */
  avec?: IdMembre[] | undefined;
}

export interface Tache extends Rattachement {
  id: string;
  titre: string;
  note?: string | undefined;
  assignation: Assignation;
  /** Date AAAA-MM-JJ. */
  echeance?: string | undefined;
  /** Heure HH:MM. */
  heure?: string | undefined;
  /** Échéance au kilométrage (véhicule rattaché). */
  echeanceKm?: number | undefined;
  recurrence?: Recurrence | undefined;
  /** Contenu de santé : titre et note chiffrés avant tout stockage (ADR 0004). */
  sante?: boolean | undefined;
  /** Montant (virement, facture) : à chaque passage, une entrée est ajoutée à l’historique de la fiche. */
  montant?: number | undefined;
  /** Durée en minutes ; à défaut, estimée d’après le titre (`durees.ts`). */
  duree?: number | undefined;
  /** Pénibilité choisie ; à défaut, devinée d’après le titre (spec 013). */
  penibilite?: 'legere' | 'normale' | 'penible' | undefined;
  /** Position dans l’ordre libre (spec 010) ; absente : la date de création en millisecondes. */
  ordre?: number | undefined;
  /** Étapes (sous-tâches) ; chiffrées avec le titre pour une tâche de santé. */
  sousTaches?: Etape[] | undefined;
  creeePar?: IdMembre | undefined;
  creeeLe: string;
  faite?: Passage | undefined;
  /** Passages précédents d’une tâche récurrente. */
  historique: Passage[];
}

// ---------- Fiche ----------
export type TypeFiche = 'maison' | 'vehicule' | 'personne' | 'animal' | 'compte' | 'papiers' | 'autre';

export interface Sante {
  allergies: string;
  traitements: string;
  vaccins: string;
  notes: string;
}

export interface Fiche {
  id: string;
  type: TypeFiche;
  nom: string;
  /** Infos clés propres au type (modèle, année, date de naissance, pointure…). */
  infos: Record<string, string>;
  /** Véhicule : dernier kilométrage relevé. */
  km?: { valeur: number; le: string; par?: IdMembre | undefined } | undefined;
  /** Personne : partie santé, chiffrée avant tout stockage (ADR 0004). */
  sante?: Sante | undefined;
  creeLe: string;
}

/** Une ligne d’historique d’une fiche : entretien, réparation, rendez-vous passé, renouvellement… */
export interface Entree {
  id: string;
  ficheId: string;
  date: string;
  titre: string;
  note?: string | undefined;
  cout?: number | undefined;
  km?: number | undefined;
  prestataire?: string | undefined;
  sante?: boolean | undefined;
  par?: IdMembre | undefined;
}

// ---------- Projet ----------
export type TypeProjet = 'voyage' | 'travaux' | 'evenement' | 'autre';

export interface Projet {
  id: string;
  type: TypeProjet;
  nom: string;
  debut?: string | undefined;
  fin?: string | undefined;
  lieu?: string | undefined;
  budget?: number | undefined;
  note?: string | undefined;
  archive: boolean;
  creeLe: string;
}

export interface Depense {
  id: string;
  projetId: string;
  libelle: string;
  montant: number;
  date: string;
  par?: IdMembre | undefined;
}

// ---------- Habitude (spec 013, ADR 0007) ----------
/** Petite tâche régulière qu’on ne coche pas (débarrasser, lave-vaisselle) : estimée dans l’analyse. */
export interface Habitude {
  id: string;
  titre: string;
  /** Qui s’en charge d’habitude ; « tour » : à tour de rôle, partagé à parts égales. */
  pour: IdMembre | 'tour';
  /** Fois par semaine. */
  fois: number;
  duree?: number | undefined;
  penibilite?: 'legere' | 'normale' | 'penible' | undefined;
  creeeLe: string;
}

// ---------- Collections ----------
export interface Collections {
  listes: Liste;
  articles: Article;
  taches: Tache;
  fiches: Fiche;
  entrees: Entree;
  projets: Projet;
  depenses: Depense;
  habitudes: Habitude;
}

export type NomCollection = keyof Collections;

export const COLLECTIONS: readonly NomCollection[] = [
  'listes',
  'articles',
  'taches',
  'fiches',
  'entrees',
  'projets',
  'depenses',
  'habitudes',
];
