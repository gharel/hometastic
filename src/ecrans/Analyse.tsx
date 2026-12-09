import { useState } from 'preact/hooks';
import {
  ajouterHabitude,
  enregistrerHabitude,
  enregistrerTache,
  proposerHabitudes,
  retirerHabitude,
} from '../app/actions';
import { annoncer, articles, aujourdhui, fiches, habitudes, listes, membres, taches } from '../app/etat';
import { Icone, Illustration } from '../app/icones';
import { pluriel } from '../app/libelles';
import { BlocTete, Retour, Vide } from '../composants/communs';
import {
  activites,
  activitesHabitudes,
  bilanDuMois,
  detailDuMois,
  differences,
  equilibrer,
  historiqueMois,
  nomDuMois,
  type Piste,
} from '../domaine/analyse';
import { ajouterMois } from '../domaine/dates';
import { DOMAINES, PENIBILITES, estimer, formatDuree } from '../domaine/durees';
import { que } from '../domaine/francais';
import { decrireRecurrence } from '../domaine/recurrence';
import type { Habitude, IdMembre, Membre } from '../domaine/types';

const pourcent = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : 0);

/**
 * Barre partagée entre les membres. Les chiffres sont dans la légende et l’étiquette accessible
 * (jamais la couleur seule), pas dans la barre où ils se couperaient.
 */
function Partage({ valeurs }: { valeurs: Record<IdMembre, number> }) {
  const total = Object.values(valeurs).reduce((s, v) => s + v, 0);
  const ms = membres.value;
  const libelle = ms.map((m) => `${m.nom} ${pourcent(valeurs[m.id] ?? 0, total)}\u00a0%`).join(', ');
  return (
    <div class="partage" role="img" aria-label={total ? libelle : 'Rien ce mois-ci'}>
      {total === 0 ? (
        <span class="vide-barre" />
      ) : (
        ms.map((m) => {
          const p = pourcent(valeurs[m.id] ?? 0, total);
          return p > 0 ? (
            <span key={m.id} class={m.couleur} style={{ width: `${p}%` }} aria-hidden="true" />
          ) : null;
        })
      )}
    </div>
  );
}

function LignePiste({ piste, vers }: { piste: Piste; vers: Membre }) {
  const t = piste.tache;
  return (
    <li>
      <div class="ligne">
        <Icone nom="repeter" />
        <span>
          <strong>{t.titre}</strong>
          <span class="sous">
            {t.recurrence ? decrireRecurrence(t.recurrence) : ''} · environ{' '}
            {formatDuree(piste.minutesParMois)} par mois
          </span>
        </span>
        <button
          type="button"
          class="bouton bouton-petit"
          onClick={async () => {
            await enregistrerTache({ ...t, assignation: vers.id });
            annoncer(`« ${t.titre} » confiée à ${vers.nom}`);
          }}
        >
          Confier à {vers.nom}
        </button>
      </div>
    </li>
  );
}

function LigneHabitude({ habitude: h }: { habitude: Habitude }) {
  const ms = membres.value;
  const estimation = estimer(h.titre);
  const duree = h.duree ?? estimation.minutes;
  const penibilite = h.penibilite ?? estimation.penibilite;
  const id = `habitude-${h.id}`;
  return (
    <li class="habitude">
      <span class="habitude-titre">
        <strong id={id}>{h.titre}</strong>
        <span class="sous">
          {formatDuree(duree)} la fois
          {penibilite !== 'normale' ? ` · ${PENIBILITES[penibilite].nom.toLowerCase()}` : ''}
        </span>
      </span>
      <button
        type="button"
        class="bouton bouton-icone"
        aria-label={`Retirer l’habitude : ${h.titre}`}
        onClick={() => void retirerHabitude(h)}
      >
        <Icone nom="corbeille" />
      </button>
      <span class="habitude-reglages">
        <label class="vh" for={`${id}-pour`}>
          Qui, d’habitude : {h.titre}
        </label>
        <select
          id={`${id}-pour`}
          class="champ"
          value={h.pour}
          onChange={(e) => void enregistrerHabitude({ ...h, pour: e.currentTarget.value })}
        >
          {ms.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nom}
            </option>
          ))}
          {ms.length > 1 && <option value="tour">Tour à tour</option>}
        </select>
        <label class="vh" for={`${id}-fois`}>
          Combien de fois par semaine : {h.titre}
        </label>
        <select
          id={`${id}-fois`}
          class="champ"
          value={String(h.fois)}
          onChange={(e) => void enregistrerHabitude({ ...h, fois: Number(e.currentTarget.value) })}
        >
          {[1, 2, 3, 4, 5, 6, 7, 10, 14, 21].map((f) => (
            <option key={f} value={String(f)}>
              {f} / sem.
            </option>
          ))}
        </select>
      </span>
    </li>
  );
}

function NosHabitudes() {
  const [nouvelle, setNouvelle] = useState('');
  const liste = [...habitudes.value].sort((a, b) => a.titre.localeCompare(b.titre, 'fr'));
  const ajouter = (e: Event) => {
    e.preventDefault();
    void ajouterHabitude(nouvelle, membres.value.length > 1 ? 'tour' : (membres.value[0]?.id ?? 'tour'));
    setNouvelle('');
  };
  return (
    <section class="bloc" aria-labelledby="t-habitudes">
      <BlocTete titre="Nos habitudes" id="t-habitudes">
        <span class="mono">{pluriel(liste.length, 'habitude', 'habitudes')}</span>
      </BlocTete>
      <p class="aide">
        Les petites tâches qu’on ne coche pas (débarrasser, lave-vaisselle, lits) : qui s’en charge d’habitude
        et combien de fois par semaine. Elles comptent en estimation dans le temps de chacun.
      </p>
      {liste.length === 0 ? (
        <button type="button" class="bouton" onClick={() => void proposerHabitudes()}>
          <Icone nom="plus" />
          Proposer les habitudes courantes
        </button>
      ) : (
        <ul class="lignes habitudes">
          {liste.map((h) => (
            <LigneHabitude key={h.id} habitude={h} />
          ))}
        </ul>
      )}
      <form class="saisie-article" onSubmit={ajouter}>
        <label class="vh" for="habitude-nouvelle">
          Nouvelle habitude
        </label>
        <input
          id="habitude-nouvelle"
          class="champ"
          value={nouvelle}
          placeholder="Ajouter une habitude"
          onInput={(e) => setNouvelle(e.currentTarget.value)}
        />
        <button type="submit" class="bouton bouton-icone" aria-label="Ajouter l’habitude">
          <Icone nom="plus" />
        </button>
      </form>
    </section>
  );
}

export function Analyse({ mois }: { mois?: string | undefined }) {
  const moisActuel = aujourdhui.value.slice(0, 7);
  const moisVu = mois && mois <= moisActuel ? mois : moisActuel;
  const ms = membres.value;
  const courses = new Set(listes.value.filter((l) => l.type === 'courses').map((l) => l.id));
  const seances = listes.value.flatMap((l) => l.seances ?? []);
  const cochees = activites(taches.value, articles.value, courses, fiches.value, seances);
  const liste = [...cochees, ...activitesHabitudes(habitudes.value, ms, cochees, aujourdhui.value)];
  const bilan = bilanDuMois(moisVu, ms, liste, taches.value, articles.value);
  const historique = historiqueMois(moisVu, 6, ms, liste);
  const equilibre = equilibrer(bilan, taches.value);
  const detail = detailDuMois(moisVu, liste);
  const ecarts =
    equilibre.plusCharge && equilibre.moinsCharge
      ? differences(detail, equilibre.plusCharge, equilibre.moinsCharge)
      : [];
  const nom = (id: IdMembre | undefined) => ms.find((m) => m.id === id)?.nom ?? '';
  const moinsCharge = ms.find((m) => m.id === equilibre.moinsCharge);
  const precedent = ajouterMois(`${moisVu}-01`, -1).slice(0, 7);
  const suivant = ajouterMois(`${moisVu}-01`, 1).slice(0, 7);
  const charge = Object.fromEntries(bilan.membres.map((b) => [b.membreId, b.charge]));
  const pensee = Object.fromEntries(
    bilan.membres.map((b) => [b.membreId, b.tachesCreees + b.articlesAjoutes]),
  );
  const maxHisto = Math.max(1, ...historique.map((h) => Object.values(h.minutes).reduce((s, v) => s + v, 0)));

  return (
    <section class="vue" aria-labelledby="titre-analyse">
      <Retour href="#/nous" libelle="Nous" />
      <h1 id="titre-analyse" tabIndex={-1}>
        Analyse
      </h1>
      <div class="mois-nav">
        <a
          class="bouton bouton-icone"
          href={`#/analyse/${precedent}`}
          aria-label={`Mois précédent : ${nomDuMois(precedent)}`}
        >
          <Icone nom="chevronGauche" />
        </a>
        <strong aria-live="polite">{nomDuMois(moisVu).replace(/^./, (c) => c.toUpperCase())}</strong>
        {suivant <= moisActuel ? (
          <a
            class="bouton bouton-icone"
            href={`#/analyse/${suivant}`}
            aria-label={`Mois suivant : ${nomDuMois(suivant)}`}
          >
            <Icone nom="chevronDroite" />
          </a>
        ) : (
          <span class="bouton-icone-vide" />
        )}
      </div>

      <section class="bloc" aria-labelledby="t-temps">
        <BlocTete titre="Qui fait quoi" id="t-temps">
          <span class="mono">{formatDuree(bilan.totalMinutes)} en tout</span>
        </BlocTete>
        {bilan.totalMinutes === 0 ? (
          <Vide>
            Rien de coché ce mois-ci. Le temps se compte quand une tâche est faite, des courses cochées, ou
            d’après vos habitudes.
          </Vide>
        ) : (
          <div class="carte analyse-carte">
            <Partage valeurs={charge} />
            <ul class="legende-membres">
              {bilan.membres.map((b) => (
                <li key={b.membreId}>
                  <span
                    class={`pastille-membre ${ms.find((m) => m.id === b.membreId)?.couleur ?? ''}`}
                    aria-hidden="true"
                  />
                  <strong>{nom(b.membreId)}</strong> {formatDuree(b.minutes)}
                  {b.minutesHabitudes > 0 && `, dont ${formatDuree(b.minutesHabitudes)} d’habitudes`} · charge{' '}
                  {formatDuree(b.charge)} ·{' '}
                  {b.passages ? pluriel(b.passages, 'tâche cochée', 'tâches cochées') : 'aucune tâche cochée'}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {bilan.totalMinutes > 0 && (
        <section class="bloc" aria-labelledby="t-detail">
          <BlocTete titre="Le détail" id="t-detail">
            <span class="mono">Tâche par tâche</span>
          </BlocTete>
          {ms.map((m) => {
            const lignes = detail.get(m.id) ?? [];
            const b = bilan.membres.find((x) => x.membreId === m.id);
            return (
              <details key={m.id} class="carte detail-membre">
                <summary>
                  <span class={`pastille-membre ${m.couleur}`} aria-hidden="true" />
                  <strong>{m.nom}</strong>
                  <span class="sous">
                    {formatDuree(b?.minutes ?? 0)} · charge {formatDuree(b?.charge ?? 0)}
                  </span>
                  <Icone nom="chevronDroite" />
                </summary>
                {lignes.length === 0 ? (
                  <p class="aide">Rien ce mois-ci.</p>
                ) : (
                  <ul class="lignes">
                    {lignes.map((l) => (
                      <li key={`${l.habitude ? 'h' : 't'}${l.titre}`} class="ligne-detail">
                        <Illustration nom={DOMAINES[l.domaine].icone} />
                        <span>
                          <strong>{l.titre}</strong>
                          <span class="sous">
                            {l.habitude ? 'habitude, estimée' : pluriel(l.fois, 'fois', 'fois')}
                            {l.charge !== l.minutes ? ` · charge ${formatDuree(l.charge)}` : ''}
                          </span>
                        </span>
                        <span class="droite">{formatDuree(l.minutes)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </details>
            );
          })}
        </section>
      )}

      <section class="bloc" aria-labelledby="t-charge">
        <BlocTete titre="Charge mentale" id="t-charge">
          <span class="mono">Qui y pense</span>
        </BlocTete>
        <div class="carte analyse-carte">
          <Partage valeurs={pensee} />
          <ul class="legende-membres">
            {bilan.membres.map((b) => (
              <li key={b.membreId}>
                <span
                  class={`pastille-membre ${ms.find((m) => m.id === b.membreId)?.couleur ?? ''}`}
                  aria-hidden="true"
                />
                <strong>{nom(b.membreId)}</strong> {pluriel(b.tachesCreees, 'tâche prévue', 'tâches prévues')}{' '}
                · {pluriel(b.articlesAjoutes, 'article ajouté', 'articles ajoutés')}
              </li>
            ))}
          </ul>
          <p class="aide">
            Penser à prévoir, noter, organiser : les tâches créées et les articles ajoutés aux listes.
          </p>
        </div>
      </section>

      {ms.length > 1 && bilan.totalMinutes > 0 && (
        <section class="bloc" aria-labelledby="t-equilibre">
          <BlocTete titre="Équilibre" id="t-equilibre" />
          {equilibre.equilibre ? (
            <p class="chiffre">
              <Illustration nom="balance-scale" />
              <span>
                {equilibre.ecart > 0 &&
                bilan.membres.find((m) => m.membreId === equilibre.moinsCharge)?.charge === 0
                  ? 'Encore peu de temps compté ce mois-ci : trop tôt pour parler d’équilibre.'
                  : `Plutôt équilibré ce mois-ci. Merci à ${ms.length > 2 ? 'tous' : 'vous deux'}.`}
              </span>
            </p>
          ) : (
            <>
              <p class="chiffre">
                <Illustration nom="balance-scale" />
                <span>
                  {nom(equilibre.plusCharge)} a {formatDuree(equilibre.ecart)} de charge en plus{' '}
                  {que(nom(equilibre.moinsCharge))} ce mois-ci.
                  {equilibre.pistes.length > 0 && moinsCharge
                    ? ` Pour rééquilibrer, ${moinsCharge.nom} pourrait prendre :`
                    : ' Parlez-en au point de la semaine.'}
                </span>
              </p>
              {ecarts.length > 0 && (
                <div class="carte analyse-carte ecarts">
                  <p class="sous">Ce qui fait la différence (charge) :</p>
                  <ul class="lignes">
                    {ecarts.map((d) => (
                      <li key={d.titre} class="ligne-detail">
                        <span>
                          <strong>{d.titre}</strong>
                          <span class="sous">
                            {nom(equilibre.plusCharge)} {formatDuree(d.plus)} · {nom(equilibre.moinsCharge)}{' '}
                            {formatDuree(d.moins)}
                          </span>
                        </span>
                        <span class="droite">+{formatDuree(d.ecart)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {equilibre.pistes.length > 0 && moinsCharge && (
                <ul class="lignes" style={{ marginTop: '10px' }}>
                  {equilibre.pistes.map((p) => (
                    <LignePiste key={p.tache.id} piste={p} vers={moinsCharge} />
                  ))}
                </ul>
              )}
            </>
          )}
        </section>
      )}

      {bilan.parDomaine.length > 0 && (
        <section class="bloc" aria-labelledby="t-domaines">
          <BlocTete titre="Par domaine" id="t-domaines">
            <span class="mono">Temps passé</span>
          </BlocTete>
          <ul class="lignes">
            {bilan.parDomaine.map((d) => (
              <li key={d.domaine}>
                <div class="ligne ligne-domaine">
                  <Illustration nom={DOMAINES[d.domaine].icone} />
                  <span>
                    <strong>{DOMAINES[d.domaine].nom}</strong>
                    <span class="sous">
                      {ms
                        .filter((m) => d.minutes[m.id])
                        .map((m) => `${m.nom} ${formatDuree(d.minutes[m.id] ?? 0)}`)
                        .join(' · ')}
                    </span>
                    <Partage valeurs={d.minutes} />
                  </span>
                  <span class="droite">{formatDuree(d.total)}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section class="bloc" aria-labelledby="t-historique-analyse">
        <BlocTete titre="Six derniers mois" id="t-historique-analyse" />
        <ul class="lignes historique-mois">
          {historique.map((h) => {
            const total = Object.values(h.minutes).reduce((s, v) => s + v, 0);
            return (
              <li key={h.mois}>
                <a
                  class="ligne"
                  href={`#/analyse/${h.mois}`}
                  aria-current={h.mois === moisVu ? 'true' : undefined}
                >
                  <strong class="mois-court">{nomDuMois(h.mois, true)}</strong>
                  <span class="barre-histo" style={{ '--l': `${pourcent(total, maxHisto)}%` }}>
                    <Partage valeurs={h.minutes} />
                  </span>
                  <span class="droite">{total ? formatDuree(total) : '-'}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </section>

      <NosHabitudes />

      <section class="bloc" aria-labelledby="t-calcul">
        <BlocTete titre="Comment c’est calculé" id="t-calcul">
          <Illustration nom="stopwatch" />
        </BlocTete>
        <ul class="explications">
          <li>
            Chaque tâche cochée compte pour la personne qui l’a cochée, avec le temps passé à la faire : la
            durée saisie, sinon celle saisie la dernière fois pour ce nom, sinon une estimation (repas 30 min,
            lessive 25 min, ménage 15 min, poubelles 10 min…). Les étapes cochées par d’autres leur
            reviennent.
          </li>
          <li>
            La charge pèse la pénibilité : tâche légère × 0,75, pénible × 1,5 (toilettes, poubelles,
            litière…). L’équilibre se juge sur la charge.
          </li>
          <li>
            Les courses comptent pour qui les fait : le temps réel entre « Faire les courses » et « Terminer
            », sinon 45 min.
          </li>
          <li>
            Les habitudes s’ajoutent en estimation, semaine par semaine ; une semaine où la même tâche est
            cochée, elle n’est pas comptée deux fois.
          </li>
          <li>La charge mentale compte les tâches créées et les articles ajoutés.</li>
          <li>
            Tout est calculé sur ce téléphone, sans classement : un repère pour en parler, pas un tribunal.
          </li>
        </ul>
      </section>
    </section>
  );
}
