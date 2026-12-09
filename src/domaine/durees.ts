/**
 * Durées estimées des tâches du foyer, leur domaine (Repas, Linge, Ménage…) et leur pénibilité,
 * d’après le titre ou la fiche rattachée (spec 013). Une durée est le temps passé à faire la tâche,
 * pas le temps où la machine tourne. Estimations toujours modifiables dans la tâche, et apprises :
 * une durée saisie sert ensuite aux tâches du même nom.
 */
import type { Fiche, Tache } from './types';

export type Domaine =
  | 'repas'
  | 'courses'
  | 'linge'
  | 'menage'
  | 'enfants'
  | 'sante'
  | 'animaux'
  | 'administratif'
  | 'finances'
  | 'voiture'
  | 'maison'
  | 'sorties'
  | 'autre';

export const DOMAINES: Record<Domaine, { nom: string; icone: string }> = {
  repas: { nom: 'Repas', icone: 'pot-of-food' },
  courses: { nom: 'Courses', icone: 'shopping-cart' },
  linge: { nom: 'Linge', icone: 'basket' },
  menage: { nom: 'Ménage', icone: 'broom' },
  enfants: { nom: 'Enfants', icone: 'child' },
  sante: { nom: 'Santé', icone: 'stethoscope' },
  animaux: { nom: 'Animaux', icone: 'dog-face' },
  administratif: { nom: 'Administratif', icone: 'receipt' },
  finances: { nom: 'Finances', icone: 'money-bag' },
  voiture: { nom: 'Voiture', icone: 'automobile' },
  maison: { nom: 'Maison et jardin', icone: 'house' },
  sorties: { nom: 'Sorties', icone: 'admission-tickets' },
  autre: { nom: 'Autre', icone: 'card-index-dividers' },
};

/** Pénibilité d’une tâche : la charge compte le temps multiplié par ce coefficient. */
export type Penibilite = 'legere' | 'normale' | 'penible';

export const PENIBILITES: Record<Penibilite, { nom: string; coef: number }> = {
  legere: { nom: 'Légère', coef: 0.75 },
  normale: { nom: 'Normale', coef: 1 },
  penible: { nom: 'Pénible', coef: 1.5 },
};

type Regle = readonly [RegExp, number, Domaine, Penibilite?];

/**
 * [motif du titre (minuscules, sans accents), minutes, domaine, pénibilité] : le premier motif qui
 * correspond l’emporte, donc le plus précis d’abord (tableau validé le 9 décembre 2026).
 */
const REGLES: readonly Regle[] = [
  // Animaux (avant « bain », « sortir », « nourrir » des autres domaines)
  [/veterinaire|\bveto\b/, 60, 'animaux'],
  [/toilettage|(bain|laver) (du|le|la) (chien|chat)/, 30, 'animaux'],
  [/promen|sortir (le|la) chien/, 30, 'animaux'],
  [/litiere/, 5, 'animaux', 'penible'],
  [
    /vermifuge|antiparasit|anti.puces|croquettes|nourrir (le|la|les) (chien|chat|poisson|poule|animaux)/,
    5,
    'animaux',
  ],

  // Linge
  [/repass/, 30, 'linge', 'penible'],
  [/lave.vaisselle/, 5, 'repas'],
  [/lancer (une |la |le )?(lessive|machine)/, 10, 'linge'],
  [/etendre|suspendre le linge/, 15, 'linge'],
  [/seche.linge/, 5, 'linge'],
  [/plier|ranger le linge/, 10, 'linge'],
  [/recoudre|couture|ourlet/, 15, 'linge'],
  [/lessive|machine|linge/, 25, 'linge'],
  [/draps|changer (le|les) lits?/, 15, 'menage'],

  // Repas
  [/batch|fournee|cuisiner pour la semaine/, 120, 'repas'],
  [/vaisselle/, 15, 'repas'],
  [/debarrass|mettre la table/, 5, 'repas'],
  [/gamelles|lunch.?box/, 15, 'repas'],
  [/petit.dej|gouter/, 10, 'repas'],
  [/menus?\b|planifier les repas/, 15, 'repas', 'legere'],
  [/(faire|preparer) (a|le|les) manger|repas|cuisin|diner|dejeuner|souper/, 30, 'repas'],

  // Courses
  [/ranger les courses/, 10, 'courses'],
  [/\bdrive\b|retrait|click/, 20, 'courses'],
  [/(commander|courses) en ligne/, 20, 'courses'],
  [/\bmarche\b/, 45, 'courses'],
  [/courses|supermarche/, 45, 'courses'],

  // Ménage
  [/grand menage/, 120, 'menage', 'penible'],
  [/sortir (les |la )?(poubelles?|bacs?)/, 10, 'menage', 'penible'],
  [/poubelle|\btri\b|recyclage|compost/, 5, 'menage', 'penible'],
  [/toilettes|\bwc\b/, 10, 'menage', 'penible'],
  [/salle de bains?|douche|baignoire/, 20, 'menage', 'penible'],
  [/\bfour\b|hotte/, 30, 'menage', 'penible'],
  [/frigo|refrigerateur|congelateur/, 20, 'menage', 'penible'],
  [/vitres?\b|fenetres/, 30, 'menage', 'penible'],
  [/aspirateur/, 20, 'menage'],
  [/serpill|laver (le |les )?sols?/, 15, 'menage'],
  [/poussiere/, 15, 'menage'],
  [/faire les lits/, 5, 'menage'],
  [/ranger/, 15, 'menage'],
  [/menage|nettoy/, 15, 'menage'],

  // Enfants
  [/couches?\b/, 5, 'enfants', 'penible'],
  [/biberon/, 10, 'enfants'],
  [/\bbain\b/, 20, 'enfants'],
  [/habiller/, 10, 'enfants'],
  [/coucher/, 20, 'enfants'],
  [/cartable|sac (de sport|d ecole)/, 5, 'enfants'],
  [/devoirs/, 30, 'enfants'],
  [/creche|ecole|nounou|garderie|centre aere/, 20, 'enfants'],

  // Santé
  [/pharmacie/, 15, 'sante'],
  [/ordonnance/, 10, 'sante'],
  [/medicament|traitement|gouttes|pilule/, 5, 'sante'],
  [
    /pediatre|medecin|dentiste|vaccin|\bkine|osteo|ophtalmo|orthodont|prise de sang|radio\b|echographie/,
    60,
    'sante',
  ],

  // Papiers et argent
  [/impots|declaration/, 60, 'administratif', 'penible'],
  [/virement|epargne/, 5, 'finances'],
  [/budget|releves?\b|faire les comptes/, 15, 'finances'],
  [/payer|facture/, 5, 'administratif'],
  [/prendre (un )?(rendez.vous|rdv)/, 10, 'administratif'],
  [/appeler|telephoner/, 20, 'administratif'],
  [/trier (les )?papiers|classer/, 30, 'administratif'],
  [
    /dossier|\bcaf\b|mutuelle|passeport|carte d identite|carte grise|assurance|banque|papiers/,
    45,
    'administratif',
  ],

  // Voiture
  [/pression|gonfler/, 10, 'voiture'],
  [/\bplein\b|essence|carburant/, 10, 'voiture'],
  [/laver la voiture|lavage/, 30, 'voiture'],
  [/vidange|controle technique|garage|pneus|carrosserie|revision/, 90, 'voiture'],

  // Maison et jardin
  [/\bgaz\b/, 5, 'maison'],
  [/ampoule|\bpiles?\b/, 5, 'maison'],
  [/arroser|plantes/, 10, 'maison', 'legere'],
  [/desherb|mauvaises herbes/, 30, 'maison', 'penible'],
  [/tondre|pelouse/, 45, 'maison'],
  [/haie|tailler|taille\b/, 60, 'maison'],
  [/jardin/, 60, 'maison'],
  [/filtre|clim|chauffe.eau|detecteur/, 15, 'maison'],
  [/peindre|peinture|bricol|reparer|monter|installer/, 120, 'maison'],

  // Sorties et autres
  [/billets?|reserver|cinema|spectacle|concert/, 15, 'sorties', 'legere'],
  [/valise|bagages?/, 30, 'autre'],
  [/rendez.vous|\brdv\b/, 60, 'autre'],
];

const DEFAUT = { minutes: 15, domaine: 'autre' as Domaine, penibilite: 'normale' as Penibilite };

/** Titre ramené à l’essentiel : minuscules, sans accents ni apostrophes, espaces simples. */
export const normaliserTitre = (titre: string) =>
  titre
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[’'`-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Estimation d’après le titre seul. */
export function estimer(titre: string): { minutes: number; domaine: Domaine; penibilite: Penibilite } {
  const t = normaliserTitre(titre);
  for (const [motif, minutes, domaine, penibilite = 'normale'] of REGLES)
    if (motif.test(t)) return { minutes, domaine, penibilite };
  return DEFAUT;
}

/**
 * Durées saisies dans les tâches, par titre normalisé : la plus récente l’emporte. Sert d’estimation
 * aux tâches suivantes du même nom.
 */
export function dureesApprises(
  taches: readonly Pick<Tache, 'titre' | 'duree' | 'creeeLe' | 'sante'>[],
): Map<string, number> {
  const apprises = new Map<string, { duree: number; le: string }>();
  for (const t of taches) {
    if (t.duree === undefined || t.sante) continue;
    const cle = normaliserTitre(t.titre);
    const deja = apprises.get(cle);
    if (!deja || t.creeeLe > deja.le) apprises.set(cle, { duree: t.duree, le: t.creeeLe });
  }
  return new Map([...apprises].map(([cle, v]) => [cle, v.duree]));
}

/** Estimation d’une durée : apprise pour ce titre, sinon d’après le titre. */
export const estimerDuree = (titre: string, apprises?: ReadonlyMap<string, number>): number =>
  apprises?.get(normaliserTitre(titre)) ?? estimer(titre).minutes;

const DOMAINE_DE_FICHE: Partial<Record<Fiche['type'], Domaine>> = {
  vehicule: 'voiture',
  animal: 'animaux',
  compte: 'finances',
  personne: 'enfants',
  maison: 'maison',
  papiers: 'administratif',
};

/** Domaine d’une tâche : santé d’abord, puis le titre, puis la fiche rattachée. */
export function domaineDe(tache: Pick<Tache, 'titre' | 'sante'>, fiche?: Pick<Fiche, 'type'>): Domaine {
  if (tache.sante) return 'sante';
  const parTitre = estimer(tache.titre).domaine;
  if (parTitre !== 'autre') return parTitre;
  return (fiche && DOMAINE_DE_FICHE[fiche.type]) ?? 'autre';
}

/** Pénibilité retenue : celle choisie dans la tâche, sinon devinée d’après le titre. */
export const penibiliteDe = (tache: { titre: string; penibilite?: Penibilite | undefined }): Penibilite =>
  tache.penibilite ?? estimer(tache.titre).penibilite;

/** Durée retenue : celle saisie dans la tâche, sinon apprise pour ce titre, sinon estimée. */
export const dureeDe = (
  tache: Pick<Tache, 'titre' | 'duree'>,
  apprises?: ReadonlyMap<string, number>,
): number => tache.duree ?? estimerDuree(tache.titre, apprises);

/** « 45 min », « 1 h », « 12 h 30 ». Espaces ordinaires : la typographie les rend insécables. */
export function formatDuree(minutes: number): string {
  const m = Math.round(minutes);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const reste = m % 60;
  return reste ? `${h} h ${String(reste).padStart(2, '0')}` : `${h} h`;
}
