import { describe, expect, it } from 'vitest';
import { ceWeekEnd, dateDeReport, formatJour, prochainJour, quand } from '../../src/domaine/dates';
import { nomValise, preparatifsVoyage } from '../../src/domaine/modeles';
import { terminerTache } from '../../src/domaine/recurrence';
import { analyserTache, saisieComprise } from '../../src/domaine/saisie-tache';
import { avancementEtapes, groupeDe, nombrePastille, regrouper } from '../../src/domaine/taches';
import type { Tache } from '../../src/domaine/types';

// Mercredi 2 décembre 2026.
const AUJ = '2026-12-02';
const MEMBRES = [
  { id: 'g', nom: 'Guillaume' },
  { id: 'h', nom: 'Hélène' },
];

const tache = (t: Partial<Tache> = {}): Tache => ({
  id: t.titre ?? 't',
  titre: 'Tâche',
  assignation: 'g',
  creeeLe: AUJ,
  historique: [],
  ...t,
});

describe('dates de report et échéances lisibles', () => {
  it('reporte à demain, ce week-end, lundi prochain', () => {
    expect(dateDeReport('demain', AUJ)).toBe('2026-12-03');
    expect(dateDeReport('week-end', AUJ)).toBe('2026-12-05');
    expect(dateDeReport('lundi', AUJ)).toBe('2026-12-07');
    expect(prochainJour('2026-12-07', 1)).toBe('2026-12-14');
  });

  it('le week-end : dimanche si on est samedi, samedi suivant si on est dimanche', () => {
    expect(ceWeekEnd('2026-12-05')).toBe('2026-12-06');
    expect(ceWeekEnd('2026-12-06')).toBe('2026-12-12');
  });

  it('relatif jusqu’à deux semaines, puis la date', () => {
    expect(quand('2026-12-02', AUJ)).toBe('Aujourd’hui');
    expect(quand('2026-12-14', AUJ)).toBe('Dans 12 j');
    expect(quand('2026-12-16', AUJ)).toBe('Dans 14 j');
    expect(quand('2026-12-17', AUJ)).toBe('17 déc.');
    expect(quand('2027-12-02', AUJ)).toBe('2 déc. 2027');
    expect(quand('2026-11-29', AUJ)).toBe('En retard de 3 j');
    expect(formatJour('2026-12-04', AUJ)).toBe('vendredi 4 déc.');
  });
});

describe('groupes et pastille', () => {
  it('sépare la semaine, le mois et plus tard', () => {
    expect(groupeDe(tache({ echeance: '2026-12-09' }), AUJ)).toBe('semaine');
    expect(groupeDe(tache({ echeance: '2026-12-10' }), AUJ)).toBe('mois');
    expect(groupeDe(tache({ echeance: '2027-01-02' }), AUJ)).toBe('mois');
    expect(groupeDe(tache({ echeance: '2027-01-03' }), AUJ)).toBe('plusTard');
    expect(regrouper([tache({ echeance: '2026-12-20' })], AUJ).mois).toHaveLength(1);
  });

  it('compte les tâches en retard ou du jour pour ce membre', () => {
    const taches = [
      tache({ titre: 'a', echeance: '2026-12-01' }),
      tache({ titre: 'b', echeance: AUJ, assignation: 'nous' }),
      tache({ titre: 'c', echeance: AUJ, assignation: 'h' }),
      tache({ titre: 'd', echeance: AUJ, assignation: 'libre' }),
      tache({ titre: 'e', echeance: '2026-12-03' }),
      tache({ titre: 'f', echeance: AUJ, faite: { le: AUJ } }),
    ];
    expect(nombrePastille(taches, AUJ, 'g')).toBe(3);
    expect(nombrePastille(taches, AUJ, 'h')).toBe(3);
    expect(nombrePastille(taches, AUJ, undefined)).toBe(4);
  });
});

describe('étapes', () => {
  const etapes = [
    { id: '1', titre: 'Acheter le filtre', fait: true },
    { id: '2', titre: 'Changer le filtre', fait: false },
  ];

  it('donne l’avancement', () => {
    expect(avancementEtapes(tache({ sousTaches: etapes }))).toEqual({ faites: 1, total: 2 });
    expect(avancementEtapes(tache())).toBeUndefined();
  });

  it('une tâche récurrente terminée repart avec ses étapes décochées', () => {
    const t = tache({
      echeance: AUJ,
      recurrence: { type: 'calendaire', unite: 'mois', intervalle: 3 },
      sousTaches: etapes,
    });
    const suite = terminerTache(t, AUJ, 'g');
    expect(suite.sousTaches?.every((e) => !e.fait)).toBe(true);
    expect(suite.echeance).toBe('2027-03-02');
  });
});

describe('saisie rapide', () => {
  const lire = (texte: string) => analyserTache(texte, AUJ, MEMBRES);

  it('comprend jour, heure et personne', () => {
    expect(lire('RDV garage vendredi à 14h @Hélène')).toEqual({
      titre: 'RDV garage',
      echeance: '2026-12-04',
      heure: '14:00',
      assignation: 'h',
    });
    expect(lire('Prendre rendez-vous au garage avant vendredi @hel').assignation).toBe('h');
    expect(lire('Prendre rendez-vous au garage avant vendredi').titre).toBe('Prendre rendez-vous au garage');
  });

  it('comprend les dates relatives', () => {
    expect(lire('Appeler la mairie demain').echeance).toBe('2026-12-03');
    expect(lire('Appeler la mairie après-demain').echeance).toBe('2026-12-04');
    expect(lire('Appeler la mairie aujourd’hui').echeance).toBe(AUJ);
    expect(lire('Ménage ce week-end @tous')).toEqual({
      titre: 'Ménage',
      echeance: '2026-12-05',
      assignation: 'nous',
    });
    expect(lire('Ranger le garage la semaine prochaine').echeance).toBe('2026-12-07');
    expect(lire('Tailler la haie dans 2 semaines').echeance).toBe('2026-12-16');
    expect(lire('Contrôle dans 3 mois').echeance).toBe('2027-03-02');
    expect(lire('Réunion mercredi').echeance).toBe('2026-12-09');
  });

  it('comprend les dates du mois', () => {
    expect(lire('Payer le loyer le 12').echeance).toBe('2026-12-12');
    expect(lire('Payer le loyer le 1er')).toEqual({ titre: 'Payer le loyer', echeance: '2027-01-01' });
    expect(lire('Payer le loyer le 12/01').echeance).toBe('2027-01-12');
    expect(lire('Fête le 3 janvier').echeance).toBe('2027-01-03');
    expect(lire('Fête le 24 déc.').echeance).toBe('2026-12-24');
  });

  it('heure seule, et rien d’inventé', () => {
    expect(lire('Lessive 14h30')).toEqual({ titre: 'Lessive', heure: '14:30' });
    expect(lire('Payer le 2e acompte')).toEqual({ titre: 'Payer le 2e acompte' });
    expect(lire('Inviter @Paul')).toEqual({ titre: 'Inviter @Paul' });
    expect(lire('Sortir les poubelles')).toEqual({ titre: 'Sortir les poubelles' });
    expect(saisieComprise(lire('Sortir les poubelles'))).toBe(false);
    expect(saisieComprise(lire('Sortir les poubelles demain'))).toBe(true);
  });
});

describe('préparatifs d’un voyage', () => {
  it('datés d’après le départ, jamais avant aujourd’hui', () => {
    const p = preparatifsVoyage('2027-01-10', AUJ, false);
    expect(p.map((t) => t.echeance)).toEqual(['2026-12-02', '2026-12-11', '2027-01-09', '2027-01-10']);
    expect(p.some((t) => t.titre.includes('animaux'))).toBe(false);
  });

  it('une valise par personne, avec l’élision', () => {
    expect(nomValise('Guillaume', false)).toBe('Valise de Guillaume');
    expect(nomValise('Hélène', false)).toBe('Valise d’Hélène');
    expect(nomValise('Anna', false)).toBe('Valise d’Anna');
    expect(nomValise('Camille', true)).toBe('Valise');
  });

  it('la garde des animaux s’il y en a, sans date si le départ est inconnu', () => {
    const p = preparatifsVoyage(undefined, AUJ, true);
    expect(p).toHaveLength(5);
    expect(p.every((t) => t.echeance === undefined)).toBe(true);
  });
});

describe('saisie rapide : récurrences (spec 012)', () => {
  // AUJ = mercredi 2 décembre 2026.
  const lire = (texte: string) => analyserTache(texte, AUJ, MEMBRES);

  it('tous les jours, un jour sur deux, en semaine', () => {
    expect(lire('Arroser les tomates tous les jours')).toEqual({
      titre: 'Arroser les tomates',
      recurrence: { type: 'calendaire', unite: 'jour', intervalle: 1 },
      echeance: AUJ,
    });
    expect(lire('Nourrir les poules un jour sur deux').recurrence).toEqual({
      type: 'calendaire',
      unite: 'jour',
      intervalle: 2,
    });
    expect(lire('Vider le lave-vaisselle tous les 2 jours').recurrence?.type).toBe('calendaire');
    const ouvres = lire('Déposer les enfants en semaine à 8h');
    expect(ouvres.recurrence).toEqual({
      type: 'calendaire',
      unite: 'semaine',
      intervalle: 1,
      jours: [1, 2, 3, 4, 5],
    });
    expect(ouvres.heure).toBe('08:00');
    expect(ouvres.titre).toBe('Déposer les enfants');
  });

  it('certains jours : premier jour coché comme échéance', () => {
    const r = lire('Sport le lundi et le jeudi');
    expect(r.titre).toBe('Sport');
    expect(r.recurrence).toEqual({ type: 'calendaire', unite: 'semaine', intervalle: 1, jours: [1, 4] });
    expect(r.echeance).toBe('2026-12-03');
    expect(lire('Poubelles tous les mardis').recurrence).toMatchObject({ jours: [2] });
    // Un jour seul reste une date.
    expect(lire('Garage lundi').recurrence).toBeUndefined();
  });

  it('X fois par semaine, le 15 du mois, chaque année', () => {
    const r = lire('Course à pied 3 fois par semaine @Hélène');
    expect(r).toMatchObject({
      titre: 'Course à pied',
      recurrence: { type: 'frequence', fois: 3, par: 'semaine' },
      echeance: '2026-12-06',
      assignation: 'h',
    });
    expect(lire('Payer le loyer tous les 5 du mois')).toMatchObject({
      titre: 'Payer le loyer',
      recurrence: { type: 'calendaire', unite: 'mois', intervalle: 1 },
      echeance: '2026-12-05',
    });
    expect(lire('Ramoner chaque année').recurrence).toMatchObject({ unite: 'an' });
    expect(saisieComprise(lire('Ranger tous les mois'))).toBe(true);
  });
});
