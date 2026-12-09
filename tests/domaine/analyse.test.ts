import { describe, expect, it } from 'vitest';
import {
  activites,
  DUREE_COURSES,
  activitesHabitudes,
  bilanDuMois,
  detailDuMois,
  differences,
  equilibrer,
  frequenceMensuelle,
  historiqueMois,
  nomDuMois,
  tableauDuMois,
} from '../../src/domaine/analyse';
import {
  DOMAINES,
  domaineDe,
  dureeDe,
  dureesApprises,
  estimer,
  formatDuree,
  penibiliteDe,
} from '../../src/domaine/durees';
import { habitudesCourantes } from '../../src/domaine/habitudes';
import { attribuerPassage, faitPar, partsDesEtapes, terminerTache } from '../../src/domaine/recurrence';
import type { Article, Habitude, Membre, Tache } from '../../src/domaine/types';
import fluent from '../../src/icones/fluent.json';

const MEMBRES: Membre[] = [
  { id: 'a', nom: 'Guillaume', couleur: 'a' },
  { id: 's', nom: 'Hélène', couleur: 'b' },
];

const tache = (t: Partial<Tache>): Tache => ({
  id: Math.random().toString(36),
  titre: 'Tâche',
  assignation: 'nous',
  creeeLe: '2026-11-01T08:00:00Z',
  historique: [],
  ...t,
});

describe('durées estimées', () => {
  // Tableau validé le 9 décembre 2026 (spec 013) : [titre, minutes, domaine, pénibilité].
  const TABLEAU: [string, number, string, string][] = [
    ['Lessive', 25, 'linge', 'normale'],
    ['Lancer une lessive', 10, 'linge', 'normale'],
    ['Lancer la machine', 10, 'linge', 'normale'],
    ['Étendre le linge', 15, 'linge', 'normale'],
    ['Ranger le linge', 10, 'linge', 'normale'],
    ['Plier le linge', 10, 'linge', 'normale'],
    ['Repassage', 30, 'linge', 'penible'],
    ['Vider le sèche-linge', 5, 'linge', 'normale'],
    ['Changer les draps', 15, 'menage', 'normale'],
    ['Faire à manger', 30, 'repas', 'normale'],
    ['Préparer le repas du soir', 30, 'repas', 'normale'],
    ['Petit-déjeuner', 10, 'repas', 'normale'],
    ['Préparer les gamelles', 15, 'repas', 'normale'],
    ['Vaisselle', 15, 'repas', 'normale'],
    ['Vider le lave-vaisselle', 5, 'repas', 'normale'],
    ['Débarrasser la table', 5, 'repas', 'normale'],
    ['Planifier les menus', 15, 'repas', 'legere'],
    ['Batch cooking', 120, 'repas', 'normale'],
    ['Faire les courses', 45, 'courses', 'normale'],
    ['Drive Carrefour', 20, 'courses', 'normale'],
    ['Ranger les courses', 10, 'courses', 'normale'],
    ['Ménage', 15, 'menage', 'normale'],
    ['Grand ménage', 120, 'menage', 'penible'],
    ['Passer l’aspirateur', 20, 'menage', 'normale'],
    ['Serpillière', 15, 'menage', 'normale'],
    ['Nettoyer les toilettes', 10, 'menage', 'penible'],
    ['Nettoyer le four', 30, 'menage', 'penible'],
    ['Nettoyer le frigo', 20, 'menage', 'penible'],
    ['Ranger la chambre', 15, 'menage', 'normale'],
    ['Faire les lits', 5, 'menage', 'normale'],
    ['Sortir les poubelles', 10, 'menage', 'penible'],
    ['Vider la poubelle', 5, 'menage', 'penible'],
    ['Changer une couche', 5, 'enfants', 'penible'],
    ['Bain des enfants', 20, 'enfants', 'normale'],
    ['Coucher les enfants', 20, 'enfants', 'normale'],
    ['Pharmacie', 15, 'sante', 'normale'],
    ['Dentiste', 60, 'sante', 'normale'],
    ['Promener le chien', 30, 'animaux', 'normale'],
    ['Litière', 5, 'animaux', 'penible'],
    ['Payer la facture d’eau', 5, 'administratif', 'normale'],
    ['Déclaration d’impôts', 60, 'administratif', 'penible'],
    ['Faire le plein', 10, 'voiture', 'normale'],
    ['Laver la voiture', 30, 'voiture', 'normale'],
    ['Changer la bouteille de gaz', 5, 'maison', 'normale'],
    ['Changer le gaz', 5, 'maison', 'normale'],
    ['Arroser les plantes', 10, 'maison', 'legere'],
    ['Désherber', 30, 'maison', 'penible'],
    ['Tondre la pelouse', 45, 'maison', 'normale'],
    ['Faire la valise', 30, 'autre', 'normale'],
    ['Quelque chose d’inédit', 15, 'autre', 'normale'],
  ];

  it('reconnaît les tâches courantes du foyer (tableau validé)', () => {
    for (const [titre, minutes, domaine, penibilite] of TABLEAU)
      expect(estimer(titre), titre).toEqual({ minutes, domaine, penibilite });
    expect(estimer('Virement vers le compte commun').domaine).toBe('finances');
  });

  it('la durée saisie l’emporte, puis la durée apprise pour ce nom', () => {
    expect(dureeDe({ titre: 'Ménage', duree: 90 })).toBe(90);
    expect(dureeDe({ titre: 'Ménage' })).toBe(15);
    const apprises = dureesApprises([
      tache({ titre: 'Ménage du salon', duree: 40, creeeLe: '2026-11-01T08:00:00Z' }),
      tache({ titre: 'ménage  du Salon', duree: 25, creeeLe: '2026-11-20T08:00:00Z' }),
      tache({ titre: 'Rendez-vous', duree: 90, sante: true }),
    ]);
    expect(dureeDe({ titre: 'Ménage du salon' }, apprises)).toBe(25);
    expect(dureeDe({ titre: 'Rendez-vous' }, apprises)).toBe(60);
  });

  it('pénibilité : choisie, sinon devinée', () => {
    expect(penibiliteDe({ titre: 'Toilettes' })).toBe('penible');
    expect(penibiliteDe({ titre: 'Toilettes', penibilite: 'normale' })).toBe('normale');
  });

  it('domaine : santé d’abord, puis titre, puis fiche', () => {
    expect(domaineDe({ titre: 'Rendez-vous', sante: true })).toBe('sante');
    expect(domaineDe({ titre: 'Vermifuge (Martine)' })).toBe('animaux');
    expect(domaineDe({ titre: 'Truc' }, { type: 'vehicule' })).toBe('voiture');
  });

  it('formate et a toutes ses icônes', () => {
    expect(formatDuree(45)).toBe('45 min');
    expect(formatDuree(60)).toBe('1 h');
    expect(formatDuree(750)).toBe('12 h 30');
    for (const d of Object.values(DOMAINES)) expect(fluent.icones).toHaveProperty(d.icone);
  });
});

describe('analyse du mois', () => {
  const machine = terminerTache(
    terminerTache(
      tache({
        titre: 'Lessive',
        echeance: '2026-11-02',
        recurrence: { type: 'calendaire', unite: 'semaine', intervalle: 1 },
      }),
      '2026-11-02',
      's',
    ),
    '2026-11-09',
    's',
  );
  const repas = terminerTache(tache({ titre: 'Repas', duree: 60, creeePar: 'a' }), '2026-11-10', 'a');
  const ancien = terminerTache(tache({ titre: 'Ménage' }), '2026-10-15', 'a');
  const courses: Article[] = [
    {
      id: '1',
      listeId: 'c',
      nom: 'Lait',
      ajoutePar: 'a',
      ajouteLe: '2026-11-05T08:00:00Z',
      coche: { par: 's', le: '2026-11-06T17:00:00Z' },
    },
    {
      id: '2',
      listeId: 'c',
      nom: 'Pain',
      ajoutePar: 'a',
      ajouteLe: '2026-11-05T08:00:00Z',
      coche: { par: 's', le: '2026-11-06T17:05:00Z' },
    },
    {
      id: '3',
      listeId: 'v',
      nom: 'Maillot',
      ajouteLe: '2026-11-05T08:00:00Z',
      coche: { par: 'a', le: '2026-11-06T10:00:00Z' },
    },
  ];
  const liste = activites([machine, repas, ancien], courses, new Set(['c']));

  it('compte chaque passage, et les courses cochées le même jour comme une séance de 45 min', () => {
    expect(liste).toHaveLength(5);
    const seance = liste.find((a) => a.domaine === 'courses');
    expect(seance).toMatchObject({ membreId: 's', date: '2026-11-06', minutes: DUREE_COURSES });
  });

  it('courses mesurées : la durée réelle remplace l’estimation du même jour', () => {
    const mesurees = activites(
      [],
      courses,
      new Set(['c']),
      [],
      [
        { par: 's', le: '2026-11-06T17:40:00Z', minutes: 32 },
        { par: 'a', le: '2026-11-07T10:00:00Z', minutes: 500 },
      ],
    );
    expect(mesurees.map((a) => [a.membreId, a.minutes])).toEqual([
      ['s', 32],
      ['a', 120],
    ]);
  });

  it('bilan : temps fait par chacun, charge mentale, domaines', () => {
    const bilan = bilanDuMois('2026-11', MEMBRES, liste, [machine, repas, ancien], courses);
    const alex = bilan.membres.find((b) => b.membreId === 'a');
    const sam = bilan.membres.find((b) => b.membreId === 's');
    expect(alex).toMatchObject({ minutes: 60, passages: 1, tachesCreees: 1, articlesAjoutes: 2 });
    expect(sam).toMatchObject({ minutes: 25 + 25 + 45, passages: 3 });
    expect(bilan.totalMinutes).toBe(155);
    expect(bilan.parDomaine.map((d) => d.domaine)).toEqual(['repas', 'linge', 'courses']);
  });

  it('historique sur six mois', () => {
    const h = historiqueMois('2026-11', 6, MEMBRES, liste);
    expect(h.map((x) => x.mois)).toEqual(['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']);
    expect(h[4]?.minutes).toEqual({ a: 15, s: 0 });
  });

  it('équilibre : propose des tâches récurrentes du plus chargé', () => {
    const repassage = tache({
      titre: 'Repassage',
      assignation: 's',
      recurrence: { type: 'calendaire', unite: 'semaine', intervalle: 1 },
    });
    const sortir = tache({
      titre: 'Poubelles',
      assignation: 's',
      recurrence: { type: 'calendaire', unite: 'semaine', intervalle: 1 },
    });
    const lourd = activites(
      [terminerTache(tache({ titre: 'Ménage', duree: 300 }), '2026-11-20', 's'), repas],
      [],
      new Set(),
    );
    const bilan = bilanDuMois('2026-11', MEMBRES, lourd, [], []);
    const eq = equilibrer(bilan, [repassage, sortir]);
    expect(eq.equilibre).toBe(false);
    expect(eq.plusCharge).toBe('s');
    expect(eq.moinsCharge).toBe('a');
    expect(eq.ecart).toBe(240);
    expect(eq.pistes[0]?.tache.titre).toBe('Repassage');
    expect(eq.pistes[0]?.minutesParMois).toBe(Math.round(30 * 4.3));
  });

  it('équilibre sur la charge : une heure pénible pèse plus qu’une heure normale', () => {
    const l = activites(
      [
        terminerTache(tache({ titre: 'Toilettes', duree: 120 }), '2026-11-20', 's'),
        terminerTache(tache({ titre: 'Repas', duree: 120 }), '2026-11-20', 'a'),
      ],
      [],
      new Set(),
    );
    const bilan = bilanDuMois('2026-11', MEMBRES, l, [], []);
    expect(bilan.membres.map((b) => [b.minutes, b.charge])).toEqual([
      [120, 120],
      [120, 180],
    ]);
    expect(equilibrer(bilan, []).ecart).toBe(60);
  });

  it('étapes cochées par deux personnes : chacun sa part (lancer 10, étendre 15)', () => {
    const lessive = tache({
      titre: 'Lessive',
      sousTaches: [
        { id: '1', titre: 'Lancer la machine', fait: true, par: 'a' },
        { id: '2', titre: 'Étendre le linge', fait: true, par: 's' },
      ],
    });
    expect(partsDesEtapes(lessive, 's')).toEqual({ a: 10, s: 15 });
    expect(
      partsDesEtapes({ ...lessive, sousTaches: lessive.sousTaches?.map((e) => ({ ...e, par: 's' })) }, 's'),
    ).toBe(undefined);
    const faite = terminerTache(lessive, '2026-11-12', 's');
    const l = activites([faite], [], new Set());
    expect(l.map((a) => [a.membreId, a.minutes])).toEqual([
      ['a', 10],
      ['s', 15],
    ]);
  });

  it('équilibré quand l’écart est faible', () => {
    const bilan = bilanDuMois('2026-11', MEMBRES, liste, [], []);
    expect(equilibrer(bilan, []).equilibre).toBe(true);
  });

  it('fréquences et noms de mois', () => {
    expect(frequenceMensuelle({ type: 'calendaire', unite: 'mois', intervalle: 3 })).toBeCloseTo(1 / 3);
    expect(frequenceMensuelle({ type: 'apres', jours: 15 })).toBe(2);
    expect(nomDuMois('2026-11')).toBe('novembre 2026');
    expect(nomDuMois('2026-02', true)).toBe('févr.');
  });
});

describe('habitudes (spec 013)', () => {
  const habitude = (h: Partial<Habitude>): Habitude => ({
    id: 'h1',
    titre: 'Débarrasser la table',
    pour: 'tour',
    fois: 7,
    creeeLe: '2026-11-01T08:00:00Z',
    ...h,
  });

  it('estimées semaine par semaine, partagées à tour de rôle, jusqu’à aujourd’hui', () => {
    // Du 1er (dimanche) au 14 novembre 2026 : 14 jours × 1 fois × 5 min, à deux.
    const l = activitesHabitudes([habitude({})], MEMBRES, [], '2026-11-14');
    const total = (m: string) => l.filter((a) => a.membreId === m).reduce((s, a) => s + a.minutes, 0);
    expect(total('a')).toBeCloseTo(35);
    expect(total('s')).toBeCloseTo(35);
    expect(l.every((a) => a.habitude)).toBe(true);
    const bilan = bilanDuMois('2026-11', MEMBRES, l, [], []);
    expect(bilan.membres[0]).toMatchObject({ minutes: 35, minutesHabitudes: 35, passages: 0 });
  });

  it('une personne, pénibilité devinée, et pas deux fois la semaine où la tâche est cochée', () => {
    const poubelles = habitude({ titre: 'Sortir les poubelles', pour: 's', fois: 2 });
    const cochee = activites(
      [terminerTache(tache({ titre: 'sortir les poubelles' }), '2026-11-10', 'a')],
      [],
      new Set(),
    );
    const l = activitesHabitudes([poubelles], MEMBRES, cochee, '2026-11-15');
    // Semaine du 26 oct. (1 jour en novembre) et semaine du 2 nov. comptées ; celle du 9 nov. non.
    expect(l.map((a) => a.date)).toEqual(['2026-11-01', '2026-11-08']);
    const semaine = l.find((a) => a.date === '2026-11-08');
    expect(semaine).toMatchObject({ membreId: 's', minutes: 20, charge: 30 });
  });

  it('habitudes courantes proposées selon le foyer', () => {
    const titres = (o: Parameters<typeof habitudesCourantes>[0]) => habitudesCourantes(o).map((h) => h.titre);
    expect(titres({})).toContain('Remplir et vider le lave-vaisselle');
    expect(titres({})).not.toContain('Litière');
    expect(titres({ avecAnimal: true })).toContain('Litière');
    expect(titres({ avecEnfant: true })).toContain('Coucher les enfants');
    for (const h of habitudesCourantes({ avecAnimal: true, avecEnfant: true }))
      expect(estimer(h.titre).domaine, h.titre).not.toBe('autre');
  });
});

describe('détail du mois (spec 013)', () => {
  it('par personne, tâches regroupées, de la plus lourde à la plus légère, et ce qui fait la différence', () => {
    const t = (titre: string, par: string, le: string, duree?: number) =>
      terminerTache(tache({ titre, duree }), le, par);
    const l = activites(
      [
        t('Toilettes', 'a', '2026-11-03'),
        t('toilettes', 'a', '2026-11-10'),
        t('Grand ménage', 'a', '2026-11-12'),
        t('Repas', 's', '2026-11-12'),
        t('Grand ménage', 's', '2026-10-12'),
      ],
      [],
      new Set(),
    );
    const d = detailDuMois('2026-11', l);
    expect(d.get('a')?.map((x) => [x.titre, x.fois, x.minutes, x.charge])).toEqual([
      ['Grand ménage', 1, 120, 180],
      ['Toilettes', 2, 20, 30],
    ]);
    expect(d.get('s')?.map((x) => x.titre)).toEqual(['Repas']);
    expect(differences(d, 'a', 's').map((x) => [x.titre, x.ecart])).toEqual([
      ['Grand ménage', 180],
      ['Toilettes', 30],
    ]);
  });
});

describe('tâche faite à plusieurs (spec 014)', () => {
  const sansCourses = new Set<string>();
  it('le temps est partagé à parts égales entre ceux qui l’ont faite', () => {
    const t = terminerTache(tache({ titre: 'Grand ménage', duree: 120 }), '2026-12-05', 'a', undefined, [
      's',
      'a',
    ]);
    expect(t.faite && faitPar(t.faite)).toEqual(['a', 's']);
    const liste = activites([t], [], sansCourses);
    expect(liste.map((x) => [x.membreId, x.minutes, x.partage])).toEqual([
      ['a', 60, true],
      ['s', 60, true],
    ]);
  });

  it('un passage se réattribue, et les parts d’étapes ne s’appliquent plus', () => {
    const t = tache({
      titre: 'Lessive',
      recurrence: { type: 'calendaire', unite: 'semaine', intervalle: 1 },
      historique: [{ par: 'a', le: '2026-12-01', parts: { a: 25 } }],
    });
    const suite = attribuerPassage(t, 0, ['s', 'a']);
    expect(suite.historique[0]).toMatchObject({ par: 's', avec: ['a'], parts: undefined });
    const seul = attribuerPassage(suite, 0, ['s']);
    expect(seul.historique[0]?.avec).toBeUndefined();
    const faite = attribuerPassage(tache({ faite: { par: 'a', le: '2026-12-02' } }), -1, ['s']);
    expect(faite.faite?.par).toBe('s');
  });

  it('tableau par tâche : une colonne par personne, plus gros écarts d’abord', () => {
    const taches = [
      terminerTache(tache({ titre: 'Grand ménage', duree: 120 }), '2026-12-05', 's'),
      terminerTache(tache({ titre: 'Repas', duree: 30 }), '2026-12-05', 'a'),
      terminerTache(tache({ titre: 'Vaisselle', duree: 20 }), '2026-12-06', 'a', undefined, ['s']),
    ];
    const lignes = tableauDuMois('2026-12', MEMBRES, activites(taches, [], sansCourses));
    expect(lignes.map((l) => l.titre)).toEqual(['Grand ménage', 'Repas', 'Vaisselle']);
    expect(lignes[0]?.parMembre['s']).toMatchObject({ minutes: 120, fois: 1 });
    expect(lignes[0]?.parMembre['a']).toMatchObject({ minutes: 0, fois: 0 });
    expect(lignes[2]?.parMembre['a']).toMatchObject({ minutes: 10, partagees: 1 });
    expect(lignes[2]?.ecart).toBe(0);
    expect(tableauDuMois('2026-11', MEMBRES, activites(taches, [], sansCourses))).toEqual([]);
  });
});
