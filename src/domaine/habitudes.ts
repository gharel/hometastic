/**
 * Habitudes courantes proposées dans « Nos habitudes » (spec 013) : petites tâches régulières qu’on
 * ne coche pas, estimées dans l’analyse. Durée et pénibilité viennent du tableau de `durees.ts`.
 */
import type { Habitude } from './types';

export type HabitudeProposee = Pick<Habitude, 'titre' | 'fois'>;

export function habitudesCourantes({
  avecAnimal = false,
  avecEnfant = false,
}: { avecAnimal?: boolean; avecEnfant?: boolean } = {}): HabitudeProposee[] {
  return [
    { titre: 'Préparer le petit-déjeuner', fois: 7 },
    { titre: 'Faire à manger', fois: 7 },
    { titre: 'Débarrasser la table', fois: 7 },
    { titre: 'Remplir et vider le lave-vaisselle', fois: 7 },
    { titre: 'Faire les lits', fois: 7 },
    { titre: 'Lessive', fois: 3 },
    { titre: 'Ranger le linge', fois: 2 },
    { titre: 'Vider la poubelle', fois: 3 },
    { titre: 'Sortir les poubelles', fois: 2 },
    { titre: 'Passer l’aspirateur', fois: 2 },
    ...(avecAnimal
      ? [
          { titre: 'Nourrir les animaux', fois: 7 },
          { titre: 'Litière', fois: 3 },
        ]
      : []),
    ...(avecEnfant
      ? [
          { titre: 'Bain des enfants', fois: 5 },
          { titre: 'Coucher les enfants', fois: 7 },
        ]
      : []),
  ];
}
