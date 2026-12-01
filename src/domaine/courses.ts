/**
 * Courses (spec 008) : ordre des tuiles, ajouts des autres mis en évidence, courses en cours
 * et bilan. Fonctions pures.
 */
import { RAYONS, rayonDe } from './catalogue';
import type { Article, BilanCourses, IdMembre, Liste } from './types';

const HEURE = 3_600_000;
const RANG = new Map(RAYONS.map(([cle], i) => [cle, i]));
const rang = (a: Article) => RANG.get(rayonDe(a)) ?? RAYONS.length;

/** Une seule grille : par rayon (ordre du magasin type), puis par nom. */
export function trierParRayon(articles: readonly Article[]): Article[] {
  return [...articles].sort((a, b) => rang(a) - rang(b) || a.nom.localeCompare(b.nom, 'fr'));
}

/** Nom du rayon d’un article (« Fruits et légumes »). */
export const nomRayon = (a: Article): string => RAYONS.find(([cle]) => cle === rayonDe(a))?.[1] ?? 'Divers';

/** Ajouté par une autre personne il y a moins de `heures` heures (24 par défaut). */
export function ajoutRecentDAutrui(
  article: Article,
  moi: IdMembre | undefined,
  maintenant: number,
  heures = 24,
): boolean {
  if (article.coche || !article.ajoutePar || article.ajoutePar === moi) return false;
  const le = Date.parse(article.ajouteLe);
  return Number.isFinite(le) && maintenant - le >= 0 && maintenant - le < heures * HEURE;
}

/** Quelqu’un fait les courses avec cette liste (depuis moins de 3 heures). */
export function coursesEnCours(liste: Liste, maintenant: number): boolean {
  const depuis = liste.enCourses ? Date.parse(liste.enCourses.depuis) : NaN;
  return Number.isFinite(depuis) && maintenant - depuis < 3 * HEURE;
}

/** Bilan des dernières courses, montré pendant 12 heures. */
export function bilanRecent(liste: Liste, maintenant: number): BilanCourses | undefined {
  const b = liste.dernieresCourses;
  const le = b ? Date.parse(b.le) : NaN;
  return b && Number.isFinite(le) && maintenant - le < 12 * HEURE ? b : undefined;
}

/** Bilan des courses commencées à `depuis` : articles achetés depuis, et ceux pas trouvés. */
export function bilanCourses(
  articles: readonly Article[],
  depuis: string,
  le: string,
  par: IdMembre | undefined,
): BilanCourses {
  return {
    par,
    le,
    achetes: articles.filter((a) => a.coche && a.coche.le >= depuis).length,
    introuvables: articles.filter((a) => !a.coche && a.introuvable).length,
  };
}

/** « 7 articles, 1 pas trouvé ». */
export function decrireBilan(b: Pick<BilanCourses, 'achetes' | 'introuvables'>): string {
  const achetes = `${b.achetes} article${b.achetes > 1 ? 's' : ''}`;
  return b.introuvables
    ? `${achetes}, ${b.introuvables} pas trouvé${b.introuvables > 1 ? 's' : ''}`
    : achetes;
}
