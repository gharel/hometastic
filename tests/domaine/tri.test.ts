import { describe, expect, it } from 'vitest';
import { deplacer, positionArticle, trierArticles, trierTaches } from '../../src/domaine/tri';
import type { Article, Tache } from '../../src/domaine/types';

const art = (nom: string, ajouteLe: string, x: Partial<Article> = {}): Article => ({
  id: nom,
  listeId: 'l',
  nom,
  ajouteLe,
  ...x,
});
const tache = (titre: string, creeeLe: string, x: Partial<Tache> = {}): Tache => ({
  id: titre,
  titre,
  assignation: 'g',
  creeeLe,
  historique: [],
  ...x,
});

describe('tris', () => {
  const a = [
    art('Pain', '2026-12-03T10:00:00Z', { rayon: 'boulangerie' }),
    art('bananes', '2026-12-01T10:00:00Z', { rayon: 'fruits' }),
    art('Lait', '2026-12-02T10:00:00Z', { rayon: 'cremerie', ordre: 5 }),
  ];
  it('articles : rayon, alphabétique (sans casse), ajout, libre', () => {
    expect(trierArticles(a, 'rayon').map((x) => x.nom)).toEqual(['bananes', 'Pain', 'Lait']);
    expect(trierArticles(a, 'alpha').map((x) => x.nom)).toEqual(['bananes', 'Lait', 'Pain']);
    expect(trierArticles(a, 'ajout').map((x) => x.nom)).toEqual(['bananes', 'Lait', 'Pain']);
    // Libre : Lait a une position (5), les autres valent leur date d’ajout.
    expect(trierArticles(a, 'libre').map((x) => x.nom)).toEqual(['Lait', 'bananes', 'Pain']);
    expect(positionArticle(a[1] as Article)).toBe(Date.parse('2026-12-01T10:00:00Z'));
  });
  it('tâches : alphabétique, ajout, libre', () => {
    const t = [tache('b', '2026-12-02'), tache('a', '2026-12-03'), tache('c', '2026-12-01', { ordre: 1 })];
    expect(trierTaches(t, 'alpha').map((x) => x.titre)).toEqual(['a', 'b', 'c']);
    expect(trierTaches(t, 'ajout').map((x) => x.titre)).toEqual(['c', 'b', 'a']);
    expect(trierTaches(t, 'libre').map((x) => x.titre)).toEqual(['c', 'b', 'a']);
  });
});

describe('déplacer', () => {
  const l = [
    { id: 'a', position: 1000 },
    { id: 'b', position: 2000 },
    { id: 'c', position: 3000 },
  ];
  it('une seule écriture : le milieu des voisins, ou au-delà des extrémités', () => {
    expect(deplacer(l, 'c', 0).positions).toEqual([{ id: 'c', ordre: 1000 - 1024 }]);
    expect(deplacer(l, 'a', 1).positions).toEqual([{ id: 'a', ordre: 2500 }]);
    expect(deplacer(l, 'a', 2).positions).toEqual([{ id: 'a', ordre: 3000 + 1024 }]);
    expect(deplacer(l, 'b', 1).positions).toEqual([]);
    expect(deplacer(l, 'z', 0).positions).toEqual([]);
  });
  it('renumérote toute la liste quand les positions sont trop proches', () => {
    const serre = [
      { id: 'a', position: 1 },
      { id: 'b', position: 1.0001 },
      { id: 'c', position: 5 },
    ];
    expect(deplacer(serre, 'c', 1).positions).toEqual([
      { id: 'a', ordre: 1024 },
      { id: 'c', ordre: 2048 },
      { id: 'b', ordre: 3072 },
    ]);
  });
  it('des centaines de déplacements au même endroit restent dans l’ordre voulu', () => {
    let liste = [
      { id: 'a', position: 1 },
      { id: 'b', position: 2 },
    ];
    for (let i = 0; i < 300; i++) {
      const id = `n${i}`;
      liste = [...liste.slice(0, 1), { id, position: 3 + i }, ...liste.slice(1)];
      // n_i placé juste après « a » : entre a et l’élément suivant.
      const d = deplacer([...liste.filter((e) => e.id !== id), { id, position: 3 + i }], id, 1);
      const nouvelles = new Map(d.positions.map((p) => [p.id, p.ordre]));
      liste = liste.map((e) => ({ ...e, position: nouvelles.get(e.id) ?? e.position }));
      liste.sort((x, y) => x.position - y.position);
      expect(liste[1]?.id).toBe(id);
    }
  });
});
