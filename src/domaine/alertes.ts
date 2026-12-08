/**
 * Textes des alertes du foyer (spec 011) : « Hélène fait les courses », courses terminées, articles
 * ajoutés. Fonctions pures ; l’envoi passe par le relais (`src/donnees/synchro/alertes.ts`, ADR 0006).
 */
import { decrireBilan } from './courses';
import { typographier } from './typographie';
import type { BilanCourses } from './types';

export type TypeAlerte = 'courses-debut' | 'courses-fin' | 'ajouts';

export interface Alerte {
  type: TypeAlerte;
  titre: string;
  corps: string;
  lien: string;
  tag: string;
}

const NOMS_MONTRES = 5;
const qui = (prenom: string | undefined) => prenom?.trim() || 'Quelqu’un';
const lienListe = (listeId: string) => `./#/courses/${listeId}`;
/** Les notifications ne passent pas par le DOM : espaces insécables posées ici. */
const typo = (a: Alerte): Alerte => ({ ...a, titre: typographier(a.titre), corps: typographier(a.corps) });

export function alerteDebutCourses(prenom: string | undefined, liste: { id: string; nom: string }): Alerte {
  return typo({
    type: 'courses-debut',
    titre: `${qui(prenom)} fait les courses`,
    corps: `Liste « ${liste.nom} » : ajoutez vite ce qui manque.`,
    lien: lienListe(liste.id),
    tag: `courses-${liste.id}`,
  });
}

/** Même étiquette que le début : la notification « fait les courses » est remplacée. */
export function alerteFinCourses(
  prenom: string | undefined,
  liste: { id: string; nom: string },
  bilan: Pick<BilanCourses, 'achetes' | 'introuvables'>,
): Alerte {
  return typo({
    type: 'courses-fin',
    titre: `${qui(prenom)} a fini les courses`,
    corps: `${decrireBilan(bilan)} (« ${liste.nom} »)`,
    lien: lienListe(liste.id),
    tag: `courses-${liste.id}`,
  });
}

/** « Guillaume a ajouté 3 articles » : « Pain, lait, café » (cinq noms au plus, puis « et 2 autres »). */
export function alerteAjouts(
  prenom: string | undefined,
  liste: { id: string; nom: string },
  noms: readonly string[],
): Alerte | undefined {
  const uniques = [...new Map(noms.map((n) => [n.trim().toLowerCase(), n.trim()])).values()].filter(Boolean);
  if (!uniques.length) return undefined;
  const n = uniques.length;
  const montres = uniques
    .slice(0, NOMS_MONTRES)
    .map((nom, i) => (i === 0 ? nom.charAt(0).toUpperCase() + nom.slice(1) : nom.toLowerCase()));
  const reste = n - montres.length;
  return typo({
    type: 'ajouts',
    titre: `${qui(prenom)} a ajouté ${n === 1 ? 'un article' : `${n} articles`}`,
    corps: `${montres.join(', ')}${reste ? ` et ${reste} autre${reste > 1 ? 's' : ''}` : ''}`,
    lien: lienListe(liste.id),
    tag: `ajouts-${liste.id}`,
  });
}
