import { describe, expect, it } from 'vitest';
import {
  ajoutRecentDAutrui,
  bilanCourses,
  bilanRecent,
  coursesEnCours,
  decrireBilan,
  nomRayon,
  trierParRayon,
} from '../../src/domaine/courses';
import type { Article, Liste } from '../../src/domaine/types';

const MAINTENANT = Date.parse('2026-12-02T10:00:00.000Z');
const ilYa = (heures: number) => new Date(MAINTENANT - heures * 3_600_000).toISOString();

const article = (a: Partial<Article>): Article => ({
  id: a.nom ?? 'a',
  listeId: 'l',
  nom: 'Article',
  ajouteLe: ilYa(1),
  ...a,
});

const liste = (l: Partial<Liste> = {}): Liste => ({
  id: 'l',
  nom: 'Supermarché',
  type: 'courses',
  ordre: 0,
  creeLe: ilYa(100),
  ...l,
});

describe('grille des courses', () => {
  it('range par rayon puis par nom, les articles libres à la fin', () => {
    const tries = trierParRayon([
      article({ nom: 'Pain', rayon: 'boulangerie' }),
      article({ nom: 'Truc maison' }),
      article({ nom: 'Pommes', rayon: 'fruits' }),
      article({ nom: 'Bananes', rayon: 'fruits' }),
    ]);
    expect(tries.map((a) => a.nom)).toEqual(['Bananes', 'Pommes', 'Pain', 'Truc maison']);
    expect(nomRayon(tries[0] as Article)).toBe('Fruits et légumes');
  });

  it('met en évidence ce que les autres ont ajouté depuis moins de 24 h', () => {
    expect(ajoutRecentDAutrui(article({ ajoutePar: 'h' }), 'g', MAINTENANT)).toBe(true);
    expect(ajoutRecentDAutrui(article({ ajoutePar: 'g' }), 'g', MAINTENANT)).toBe(false);
    expect(ajoutRecentDAutrui(article({ ajoutePar: 'h', ajouteLe: ilYa(25) }), 'g', MAINTENANT)).toBe(false);
    expect(ajoutRecentDAutrui(article({ ajoutePar: 'h', coche: { le: ilYa(0.5) } }), 'g', MAINTENANT)).toBe(
      false,
    );
  });
});

describe('courses en cours et bilan', () => {
  it('« fait les courses » pendant 3 heures au plus', () => {
    expect(coursesEnCours(liste({ enCourses: { par: 'h', depuis: ilYa(1) } }), MAINTENANT)).toBe(true);
    expect(coursesEnCours(liste({ enCourses: { par: 'h', depuis: ilYa(4) } }), MAINTENANT)).toBe(false);
    expect(coursesEnCours(liste(), MAINTENANT)).toBe(false);
  });

  it('compte les achats depuis le début des courses et les « pas trouvé »', () => {
    const depuis = ilYa(1);
    const b = bilanCourses(
      [
        article({ nom: 'a', coche: { le: ilYa(0.5) } }),
        article({ nom: 'b', coche: { le: ilYa(0.2) } }),
        article({ nom: 'c', coche: { le: ilYa(30) } }),
        article({ nom: 'd', introuvable: ilYa(0.3) }),
        article({ nom: 'e' }),
      ],
      depuis,
      ilYa(0),
      'h',
    );
    expect(b).toEqual({ par: 'h', le: ilYa(0), achetes: 2, introuvables: 1 });
    expect(decrireBilan(b)).toBe('2 articles, 1 pas trouvé');
    expect(decrireBilan({ achetes: 1, introuvables: 0 })).toBe('1 article');
  });

  it('montre le bilan pendant 12 heures', () => {
    const b = { par: 'h', le: ilYa(2), achetes: 3, introuvables: 0 };
    expect(bilanRecent(liste({ dernieresCourses: b }), MAINTENANT)).toEqual(b);
    expect(bilanRecent(liste({ dernieresCourses: { ...b, le: ilYa(13) } }), MAINTENANT)).toBeUndefined();
  });
});

describe('icône d’un nom libre', () => {
  it('reprend le mot connu le plus long', async () => {
    const { iconeDe, rayonDe, produitParMots } = await import('../../src/domaine/catalogue');
    expect(iconeDe({ nom: 'Luminaires chambre' })).toBe('nid-luminaire');
    expect(iconeDe({ nom: 'Luminaires SDB' })).toBe('nid-luminaire');
    expect(iconeDe({ nom: 'Matelas' })).toBe('nid-matelas');
    expect(iconeDe({ nom: 'Tableaux décoratifs' })).toBe('framed-picture');
    expect(iconeDe({ nom: 'Embout étagère' })).toBe('nid-etagere');
    expect(rayonDe({ nom: 'Embout étagère' })).toBe('meubles');
    expect(produitParMots('Truc inconnu')).toBeUndefined();
    // Un choix fait à la main reste prioritaire.
    expect(iconeDe({ nom: 'Matelas', icone: 'bed' })).toBe('bed');
  });
});
