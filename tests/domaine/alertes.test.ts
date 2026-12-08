import { afterEach, describe, expect, it, vi } from 'vitest';
import { alerteAjouts, alerteDebutCourses, alerteFinCourses } from '../../src/domaine/alertes';
import { typographier } from '../../src/domaine/typographie';
import { creerRegroupeur, lireReglages } from '../../src/donnees/synchro/alertes';

/** Alertes du foyer : textes et regroupement des ajouts (spec 011). */

const liste = { id: 'l1', nom: 'Courses' };

describe('textes des alertes', () => {
  it('début et fin des courses partagent la même étiquette, espaces insécables comprises', () => {
    const debut = alerteDebutCourses('Hélène', liste);
    expect(debut).toEqual({
      type: 'courses-debut',
      titre: 'Hélène fait les courses',
      corps: typographier('Liste « Courses » : ajoutez vite ce qui manque.'),
      lien: './#/courses/l1',
      tag: 'courses-l1',
    });
    expect(debut.corps).not.toContain(' »');
    const fin = alerteFinCourses('Hélène', liste, { achetes: 7, introuvables: 1 });
    expect(fin.titre).toBe('Hélène a fini les courses');
    expect(fin.corps).toBe(typographier('7 articles, 1 pas trouvé (« Courses »)'));
    expect(fin.tag).toBe(debut.tag);
  });

  it('ajouts : cinq noms au plus, sans doublon, puis « et N autres »', () => {
    expect(alerteAjouts('Guillaume', liste, ['Pain', 'Lait', 'Café'])).toMatchObject({
      titre: typographier('Guillaume a ajouté 3 articles'),
      corps: 'Pain, lait, café',
      tag: 'ajouts-l1',
    });
    expect(alerteAjouts('Guillaume', liste, ['Pain'])?.titre).toBe('Guillaume a ajouté un article');
    expect(alerteAjouts(undefined, liste, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'B'])).toMatchObject({
      titre: typographier('Quelqu’un a ajouté 7 articles'),
      corps: typographier('A, b, c, d, e et 2 autres'),
    });
    expect(alerteAjouts('Guillaume', liste, [])).toBeUndefined();
  });
});

describe('regroupement des ajouts', () => {
  afterEach(() => vi.useRealTimers());

  it('une seule alerte par liste, deux minutes après le dernier ajout', () => {
    vi.useFakeTimers();
    const envois: [string, string[]][] = [];
    const g = creerRegroupeur<string>((l, noms) => envois.push([l, noms]), 120_000);
    g.ajouter('l1', 'Courses', 'Pain');
    vi.advanceTimersByTime(100_000);
    g.ajouter('l1', 'Courses', 'Lait');
    g.ajouter('l2', 'Drive', 'Eau');
    vi.advanceTimersByTime(100_000);
    expect(envois).toEqual([]);
    vi.advanceTimersByTime(20_000);
    expect(envois).toEqual([
      ['Courses', ['Pain', 'Lait']],
      ['Drive', ['Eau']],
    ]);
  });

  it('part tout de suite quand l’app passe en arrière-plan, et une seule fois', () => {
    vi.useFakeTimers();
    const envois: string[][] = [];
    const g = creerRegroupeur<string>((_, noms) => envois.push(noms), 120_000);
    g.ajouter('l1', 'Courses', 'Pain');
    g.vider();
    expect(envois).toEqual([['Pain']]);
    vi.advanceTimersByTime(200_000);
    g.vider();
    expect(envois).toEqual([['Pain']]);
  });
});

describe('réglages individuels des notifications', () => {
  afterEach(() => vi.unstubAllGlobals());

  function stockage(valeurs: Record<string, string>) {
    vi.stubGlobal('localStorage', {
      getItem: (c: string) => valeurs[c] ?? null,
      setItem: (c: string, v: string) => void (valeurs[c] = v),
    });
  }

  it('tout est décoché sur un téléphone jamais enregistré', () => {
    stockage({});
    expect(lireReglages()).toEqual({ rappels: false, courses: false, ajouts: false });
  });

  it('un téléphone déjà enregistré garde rappels et courses, sans les ajouts', () => {
    stockage({ 'nid:appareil': 'a1' });
    expect(lireReglages()).toEqual({ rappels: true, courses: true, ajouts: false });
  });

  it('chaque case est retenue à part', () => {
    stockage({ 'nid:alertes': JSON.stringify({ rappels: false, courses: true, ajouts: true }) });
    expect(lireReglages()).toEqual({ rappels: false, courses: true, ajouts: true });
  });
});
