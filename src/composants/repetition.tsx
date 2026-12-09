/**
 * Champ « Répéter » d’une tâche (spec 012) : choix courants d’un geste (tous les jours, un jour sur
 * deux, jours ouvrés, certains jours, toutes les 2 semaines, le 2e mardi, X fois quand on veut…),
 * puis réglages fins selon le choix. Composant contrôlé : la règle complète remonte à chaque changement.
 */
import { useState } from 'preact/hooks';
import { jourSemaine } from '../domaine/dates';
import { decrireRecurrence, ordreSemaine, rangDuJour } from '../domaine/recurrence';
import type { Recurrence, UniteCalendaire } from '../domaine/types';

type Choix =
  | 'aucune'
  | 'jour'
  | 'deux-jours'
  | 'ouvres'
  | 'jours'
  | 'semaine'
  | 'deux-semaines'
  | 'mois'
  | 'mois-rang'
  | 'an'
  | 'frequence'
  | 'perso'
  | 'apres'
  | 'km';

const NOMS_JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const RANGS = ['', '1er', '2e', '3e', '4e', 'dernier'];
const SEMAINE = [1, 2, 3, 4, 5, 6, 0];
const egaux = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && ordreSemaine(a).every((j, i) => j === ordreSemaine(b)[i]);

function versChoix(r: Recurrence | undefined): Choix {
  if (!r) return 'aucune';
  if (r.type === 'apres') return 'apres';
  if (r.type === 'kilometrage') return 'km';
  if (r.type === 'frequence') return 'frequence';
  const n = r.intervalle;
  if (r.unite === 'semaine' && r.jours?.length)
    return n === 1 && egaux(r.jours, [1, 2, 3, 4, 5]) ? 'ouvres' : n === 1 ? 'jours' : 'perso';
  if (r.unite === 'mois' && r.rang) return n === 1 ? 'mois-rang' : 'perso';
  if (r.unite === 'jour') return n === 1 ? 'jour' : n === 2 ? 'deux-jours' : 'perso';
  if (r.unite === 'semaine') return n === 1 ? 'semaine' : n === 2 ? 'deux-semaines' : 'perso';
  return n === 1 ? r.unite : 'perso';
}

const lire = (v: string, defaut: number) => Math.max(1, Math.floor(Number(v.replace(/\s/g, ''))) || defaut);
/** Nombre facultatif : vide ou zéro = pas de limite. */
const lireFacultatif = (v: string) => Math.floor(Number(v.replace(/\s/g, ''))) || undefined;

export function ChoixRepetition({
  valeur,
  changer,
  echeance,
  vehicule,
}: {
  valeur: Recurrence | undefined;
  changer: (r: Recurrence | undefined) => void;
  /** Date de la tâche (ou aujourd’hui) : « le 9 », « le 2e mardi ». */
  echeance: string;
  vehicule: boolean;
}) {
  const choix = versChoix(valeur);
  const jourDuMois = Number(echeance.slice(8, 10));
  const rang = rangDuJour(echeance);
  const nomJour = NOMS_JOURS[jourSemaine(echeance)] ?? '';
  // Champs libres gardés en texte pendant la saisie.
  const [apres, setApres] = useState(String(valeur?.type === 'apres' ? valeur.jours : 30));
  const [km, setKm] = useState(String(valeur?.type === 'kilometrage' ? valeur.km : 15000));
  const [ouMois, setOuMois] = useState(String(valeur?.type === 'kilometrage' ? (valeur.ouMois ?? '') : 12));
  const [n, setN] = useState(String(valeur?.type === 'calendaire' ? valeur.intervalle : 3));

  const choisir = (c: Choix) => {
    const cal = (unite: UniteCalendaire, intervalle = 1): Recurrence => ({
      type: 'calendaire',
      unite,
      intervalle,
    });
    const regles: Record<Choix, Recurrence | undefined> = {
      aucune: undefined,
      jour: cal('jour'),
      'deux-jours': cal('jour', 2),
      ouvres: { type: 'calendaire', unite: 'semaine', intervalle: 1, jours: [1, 2, 3, 4, 5] },
      jours: {
        type: 'calendaire',
        unite: 'semaine',
        intervalle: 1,
        jours: valeur?.type === 'calendaire' && valeur.jours?.length ? valeur.jours : [jourSemaine(echeance)],
      },
      semaine: cal('semaine'),
      'deux-semaines': cal('semaine', 2),
      mois: cal('mois'),
      'mois-rang': { type: 'calendaire', unite: 'mois', intervalle: 1, rang },
      an: cal('an'),
      frequence: { type: 'frequence', fois: valeur?.type === 'frequence' ? valeur.fois : 3, par: 'semaine' },
      perso: cal('jour', lire(n, 3)),
      apres: { type: 'apres', jours: lire(apres, 30) },
      km: { type: 'kilometrage', km: lire(km, 15000), ouMois: lireFacultatif(ouMois) },
    };
    changer(regles[c]);
  };

  const basculerJour = (j: number) => {
    if (valeur?.type !== 'calendaire') return;
    const jours = valeur.jours ?? [];
    const suivants = jours.includes(j) ? jours.filter((x) => x !== j) : [...jours, j];
    // Au moins un jour reste coché.
    if (suivants.length) changer({ ...valeur, jours: ordreSemaine(suivants) });
  };

  return (
    <div class="repetition">
      <div class="champ-groupe">
        <label for="tache-repeter">Répéter</label>
        <select
          id="tache-repeter"
          class="champ"
          value={choix}
          onChange={(e) => choisir(e.currentTarget.value as Choix)}
        >
          <option value="aucune">Jamais</option>
          <option value="jour">Tous les jours</option>
          <option value="deux-jours">Un jour sur deux</option>
          <option value="ouvres">Jours ouvrés (lundi au vendredi)</option>
          <option value="jours">Certains jours de la semaine</option>
          <option value="semaine">Toutes les semaines</option>
          <option value="deux-semaines">Toutes les 2 semaines</option>
          <option value="mois">Tous les mois, le {jourDuMois === 1 ? '1er' : jourDuMois}</option>
          <option value="mois-rang">
            Tous les mois, le {RANGS[rang]} {nomJour}
          </option>
          <option value="an">Tous les ans</option>
          <option value="frequence">Plusieurs fois, quand on veut</option>
          <option value="perso">Personnalisé</option>
          <option value="apres">Un certain temps après la dernière fois</option>
          {(vehicule || choix === 'km') && <option value="km">Au kilométrage</option>}
        </select>
      </div>

      {valeur?.type === 'calendaire' && choix === 'jours' && (
        <div class="jours-semaine" role="group" aria-label="Jours de la semaine">
          {SEMAINE.map((j) => (
            <button
              key={j}
              type="button"
              class="pilule"
              aria-pressed={valeur.jours?.includes(j) ? 'true' : 'false'}
              onClick={() => basculerJour(j)}
            >
              <span aria-hidden="true">{(NOMS_JOURS[j] ?? '').slice(0, 3)}</span>
              <span class="vh">{NOMS_JOURS[j]}</span>
            </button>
          ))}
        </div>
      )}

      {valeur?.type === 'frequence' && (
        <div class="ligne-choix">
          <label class="vh" for="tache-fois">
            Nombre de fois
          </label>
          <select
            id="tache-fois"
            class="champ"
            value={String(valeur.fois)}
            onChange={(e) => changer({ ...valeur, fois: Number(e.currentTarget.value) })}
          >
            {Array.from({ length: valeur.par === 'semaine' ? 7 : 20 }, (_, i) => i + 1).map((f) => (
              <option key={f} value={String(f)}>
                {f} fois
              </option>
            ))}
          </select>
          <label class="vh" for="tache-par">
            Par
          </label>
          <select
            id="tache-par"
            class="champ"
            value={valeur.par}
            onChange={(e) => {
              const par = e.currentTarget.value as 'semaine' | 'mois';
              changer({ ...valeur, par, fois: par === 'semaine' ? Math.min(valeur.fois, 7) : valeur.fois });
            }}
          >
            <option value="semaine">par semaine</option>
            <option value="mois">par mois</option>
          </select>
        </div>
      )}

      {valeur?.type === 'calendaire' && choix === 'perso' && (
        <div class="ligne-choix">
          <span aria-hidden="true">Tous les</span>
          <label class="vh" for="tache-intervalle">
            Tous les combien
          </label>
          <input
            id="tache-intervalle"
            class="champ"
            inputMode="numeric"
            value={n}
            onInput={(e) => {
              setN(e.currentTarget.value);
              changer({ ...valeur, intervalle: lire(e.currentTarget.value, 1) });
            }}
          />
          <label class="vh" for="tache-unite">
            Unité
          </label>
          <select
            id="tache-unite"
            class="champ"
            value={valeur.unite}
            onChange={(e) =>
              changer({
                type: 'calendaire',
                unite: e.currentTarget.value as UniteCalendaire,
                intervalle: valeur.intervalle,
              })
            }
          >
            <option value="jour">jours</option>
            <option value="semaine">semaines</option>
            <option value="mois">mois</option>
            <option value="an">ans</option>
          </select>
        </div>
      )}

      {valeur?.type === 'apres' && (
        <div class="champ-groupe">
          <label for="tache-jours">Nombre de jours après la dernière fois</label>
          <input
            id="tache-jours"
            class="champ"
            inputMode="numeric"
            value={apres}
            onInput={(e) => {
              setApres(e.currentTarget.value);
              changer({ type: 'apres', jours: lire(e.currentTarget.value, 30) });
            }}
          />
        </div>
      )}

      {valeur?.type === 'kilometrage' && (
        <div class="ligne-champs">
          <div class="champ-groupe">
            <label for="tache-km">Tous les (km)</label>
            <input
              id="tache-km"
              class="champ"
              inputMode="numeric"
              value={km}
              onInput={(e) => {
                setKm(e.currentTarget.value);
                changer({ ...valeur, km: lire(e.currentTarget.value, 15000) });
              }}
            />
          </div>
          <div class="champ-groupe">
            <label for="tache-mois">Ou tous les (mois)</label>
            <input
              id="tache-mois"
              class="champ"
              inputMode="numeric"
              value={ouMois}
              onInput={(e) => {
                setOuMois(e.currentTarget.value);
                changer({ ...valeur, ouMois: lireFacultatif(e.currentTarget.value) });
              }}
            />
          </div>
        </div>
      )}

      {valeur && choix !== 'aucune' && (
        <p class="aide" aria-live="polite">
          {decrireRecurrence(valeur, echeance)}
          {valeur.type === 'frequence' ? ' : la tâche reste à faire jusqu’à ce que ce soit fait.' : ''}
        </p>
      )}
    </div>
  );
}
