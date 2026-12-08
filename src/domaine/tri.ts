/**
 * Tri et ordre libre des articles et des tâches (spec 010). Fonctions pures.
 *
 * Ordre libre : chaque élément a une position (`ordre`) ; sans position (anciennes données), il vaut
 * sa date d’ajout en millisecondes, si bien qu’un nouvel élément arrive naturellement à la fin.
 * Déplacer un élément ne réécrit que lui : il prend le milieu de ses deux nouveaux voisins (une seule
 * écriture Firestore). Quand l’écart devient trop petit, toute la liste est renumérotée.
 */
import { trierParRayon } from './courses';
import type { Article, Tache } from './types';

export type TriArticles = 'rayon' | 'alpha' | 'ajout' | 'libre';
export type TriTaches = 'echeance' | 'alpha' | 'ajout' | 'libre';

export const LIBELLES_TRI_ARTICLES: Record<TriArticles, string> = {
  rayon: 'Par rayon',
  alpha: 'Alphabétique',
  ajout: 'Date d’ajout',
  libre: 'Libre (je réorganise)',
};

export const LIBELLES_TRI_TACHES: Record<TriTaches, string> = {
  echeance: 'Par échéance',
  alpha: 'Alphabétique',
  ajout: 'Date d’ajout',
  libre: 'Libre (je réorganise)',
};

const ms = (iso: string | undefined) => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? t : 0;
};

export const positionArticle = (a: Pick<Article, 'ordre' | 'ajouteLe'>): number => a.ordre ?? ms(a.ajouteLe);
export const positionTache = (t: Pick<Tache, 'ordre' | 'creeeLe'>): number => t.ordre ?? ms(t.creeeLe);

const alpha = (a: string, b: string) => a.localeCompare(b, 'fr', { sensitivity: 'base' });

export function trierArticles(articles: readonly Article[], tri: TriArticles): Article[] {
  if (tri === 'rayon') return trierParRayon(articles);
  const copie = [...articles];
  if (tri === 'alpha') return copie.sort((a, b) => alpha(a.nom, b.nom));
  if (tri === 'ajout') return copie.sort((a, b) => ms(a.ajouteLe) - ms(b.ajouteLe) || alpha(a.nom, b.nom));
  return copie.sort((a, b) => positionArticle(a) - positionArticle(b) || alpha(a.nom, b.nom));
}

/** Tâches hors tri par échéance (celui-là garde ses groupes, `regrouper`). */
export function trierTaches(taches: readonly Tache[], tri: Exclude<TriTaches, 'echeance'>): Tache[] {
  const copie = [...taches];
  if (tri === 'alpha') return copie.sort((a, b) => alpha(a.titre, b.titre));
  if (tri === 'ajout') return copie.sort((a, b) => ms(a.creeeLe) - ms(b.creeeLe) || alpha(a.titre, b.titre));
  return copie.sort((a, b) => positionTache(a) - positionTache(b) || alpha(a.titre, b.titre));
}

/** Écart en dessous duquel on renumérote (les nombres à virgule perdent leur précision). */
const ECART_MIN = 1e-3;
const PAS = 1024;

export interface Deplacement {
  /** Nouvelles positions à écrire : une seule d’habitude, toute la liste en cas de renumérotation. */
  positions: { id: string; ordre: number }[];
}

/**
 * Déplace l’élément `id` à l’index `vers` d’une liste déjà dans l’ordre libre (`positions` dans cet
 * ordre). Renvoie les positions à écrire, ou aucune si rien ne bouge.
 */
export function deplacer(
  elements: readonly { id: string; position: number }[],
  id: string,
  vers: number,
): Deplacement {
  const depart = elements.findIndex((e) => e.id === id);
  if (depart < 0) return { positions: [] };
  const reste = elements.filter((e) => e.id !== id);
  const cible = Math.max(0, Math.min(vers, reste.length));
  if (cible === depart) return { positions: [] };
  const avant = reste[cible - 1];
  const apres = reste[cible];
  let ordre: number;
  if (!avant && !apres) return { positions: [] };
  if (!avant) ordre = (apres as { position: number }).position - PAS;
  else if (!apres) ordre = avant.position + PAS;
  else ordre = (avant.position + apres.position) / 2;
  const trop = (avant && ordre - avant.position < ECART_MIN) || (apres && apres.position - ordre < ECART_MIN);
  if (!trop) return { positions: [{ id, ordre }] };
  // Renumérotation : toute la liste, dans le nouvel ordre, de PAS en PAS.
  const nouvelOrdre = [...reste.slice(0, cible), { id, position: 0 }, ...reste.slice(cible)];
  return { positions: nouvelOrdre.map((e, i) => ({ id: e.id, ordre: (i + 1) * PAS })) };
}
