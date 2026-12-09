import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import {
  creerFoyer,
  enregistrerDepense,
  enregistrerEntree,
  enregistrerFiche,
  enregistrerListe,
  enregistrerProjet,
  enregistrerSortie,
  enregistrerTache,
  modifierArticle,
  modifierFoyer,
  retenirHabillage,
  nouveauProjet,
  nouvelleFiche,
  nouvelleListe,
  nouvelleTache,
  releverKm,
  supprimerArticle,
  supprimerDepense,
  supprimerEntree,
  supprimerFiche,
  supprimerListe,
  supprimerProjet,
  supprimerTache,
  attribuerTache,
  basculerTache,
  changerTriListe,
  changerTriTaches,
} from '../app/actions';
import {
  aujourdhui,
  autres,
  devise,
  feuille,
  fermer,
  fiches,
  foyer,
  listes,
  membres,
  moi,
  ouvrir,
  projets,
  taches,
  triTaches,
  type Feuille as TypeFeuille,
} from '../app/etat';
import { Icone, IconeArticle, Illustration } from '../app/icones';
import { CHAMPS_FICHE, ICONES_LISTE, TYPES_FICHE, TYPES_PROJET, iconeListe } from '../app/libelles';
import { nouvelId } from '../domaine/id';
import { MEMBRES_MAX, couleurLibre, libelleEnsemble, listeNoms } from '../domaine/membres';
import {
  DOMAINES,
  PENIBILITES,
  dureesApprises,
  estimer,
  estimerDuree,
  formatDuree,
  normaliserTitre,
  type Penibilite,
} from '../domaine/durees';
import { modelePour } from '../domaine/modeles';
import { formatMontant, lireMontant } from '../domaine/montants';
import { CATEGORIES_SORTIE, dateAchatBillets } from '../domaine/sorties';
import { LIBELLES_REPORT, dateDeReport, formatJour, type Report } from '../domaine/dates';
import { decrireRecurrence, faitPar } from '../domaine/recurrence';
import { ChoixRepetition } from './repetition';
import { analyserTache, saisieComprise } from '../domaine/saisie-tache';
import { LIBELLES_TRI_ARTICLES, LIBELLES_TRI_TACHES, type TriArticles, type TriTaches } from '../domaine/tri';
import { RAYONS, iconeDe, normaliser, produit, rayonDe, trouverProduit } from '../domaine/catalogue';
import { ChoixIcones } from './icones-choix';
import type {
  Article,
  Assignation,
  CategorieSortie,
  EtatBillet,
  Depense,
  Entree,
  Etape,
  Fiche,
  IdMembre,
  Liste,
  Membre,
  Projet,
  Recurrence,
  Sante,
  Tache,
  TypeFiche,
  TypeListe,
  TypeProjet,
} from '../domaine/types';
import { Feuille } from './communs';

const lireEntier = (texte: string): number | undefined => {
  const n = Number(texte.replace(/[\s\u202f\u00a0]/g, ''));
  return texte.trim() && Number.isFinite(n) && n >= 0 ? Math.round(n) : undefined;
};

function Champ({ id, libelle, children }: { id: string; libelle: string; children: ComponentChildren }) {
  return (
    <div class="champ-groupe">
      <label for={id}>{libelle}</label>
      {children}
    </div>
  );
}

function Choix<T extends string>({
  nom,
  legende,
  valeur,
  options,
  changer,
}: {
  nom: string;
  legende: string;
  valeur: T;
  options: readonly (readonly [T, ComponentChildren])[];
  changer: (v: T) => void;
}) {
  return (
    <fieldset class="choix">
      <legend class="legende">{legende}</legend>
      <div class="choix-options">
        {options.map(([v, libelle]) => (
          <label key={v}>
            <input type="radio" name={nom} value={v} checked={valeur === v} onChange={() => changer(v)} />
            {libelle}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Bas de feuille toujours visible : Enregistrer en pleine largeur, Supprimer en retrait (spec 014). */
function Boutons({ supprimer }: { supprimer?: (() => void) | undefined }) {
  return (
    <div class="boutons-feuille">
      <button type="submit" class="bouton bouton-plein">
        Enregistrer
      </button>
      {supprimer && (
        <button type="button" class="bouton bouton-fantome bouton-supprimer" onClick={supprimer}>
          <Icone nom="corbeille" />
          Supprimer
        </button>
      )}
    </div>
  );
}

const confirmer = (question: string) => window.confirm(question);

// ---------- Tâche ----------

const HEURES_RAPIDES = ['08:00', '13:00', '17:00'];
const deux = (n: number) => String(n).padStart(2, '0');

/** Heure d’une tâche : 8 h, 13 h, 17 h d’un geste, sinon heure et minutes de 5 en 5 (roues de l’iPhone). */
function ChoixHeure({ valeur, changer }: { valeur: string; changer: (v: string) => void }) {
  const [h, m] = valeur ? valeur.split(':') : ['', ''];
  const minutes = Array.from({ length: 12 }, (_, i) => deux(i * 5));
  if (m && !minutes.includes(m)) minutes.push(m);
  minutes.sort();
  return (
    <div class="champ-groupe">
      <span class="etiquette" id="tache-heure-libelle">
        Heure
      </span>
      <div class="heure-selects" role="group" aria-labelledby="tache-heure-libelle">
        <select
          id="tache-heure"
          class="champ"
          aria-label="Heure"
          value={h}
          onChange={(e) => {
            const v = e.currentTarget.value;
            changer(v ? `${v}:${m || '00'}` : '');
          }}
        >
          <option value="">Sans heure</option>
          {Array.from({ length: 24 }, (_, i) => (
            <option key={i} value={deux(i)}>
              {i} h
            </option>
          ))}
        </select>
        <select
          id="tache-minutes"
          class="champ"
          aria-label="Minutes"
          value={m || '00'}
          disabled={!h}
          onChange={(e) => changer(`${h}:${e.currentTarget.value}`)}
        >
          {minutes.map((x) => (
            <option key={x} value={x}>
              {x}
            </option>
          ))}
        </select>
      </div>
      <div class="raccourcis-date" role="group" aria-label="Heures courantes">
        {HEURES_RAPIDES.map((v) => (
          <button
            key={v}
            type="button"
            class="pilule"
            aria-pressed={valeur === v ? 'true' : 'false'}
            onClick={() => changer(valeur === v ? '' : v)}
          >
            {Number(v.slice(0, 2))} h
          </button>
        ))}
      </div>
    </div>
  );
}

function FormTache({ tache, defauts }: { tache?: Tache | undefined; defauts?: Partial<Tache> | undefined }) {
  const base = tache ?? nouvelleTache(defauts);
  const [titre, setTitre] = useState(base.titre);
  const [note, setNote] = useState(base.note ?? '');
  const [echeance, setEcheance] = useState(base.echeance ?? '');
  const [heure, setHeure] = useState(base.heure ?? '');
  const [assignation, setAssignation] = useState<Assignation>(base.assignation);
  const [assignationChoisie, setAssignationChoisie] = useState(false);
  const [recurrenceChoisie, setRecurrenceChoisie] = useState<Recurrence | undefined>(base.recurrence);
  // Tant qu’on n’a pas touché « Répéter », la saisie rapide (« tous les lundis ») peut le remplir.
  const [repetitionTouchee, setRepetitionTouchee] = useState(!!tache);
  const [echeanceKm, setEcheanceKm] = useState(base.echeanceKm === undefined ? '' : String(base.echeanceKm));
  const [rattache, setRattache] = useState(
    base.ficheId ? `f:${base.ficheId}` : base.projetId ? `p:${base.projetId}` : '',
  );
  const [sante, setSante] = useState(!!base.sante);
  const [montant, setMontant] = useState(base.montant === undefined ? '' : String(base.montant));
  const [duree, setDuree] = useState(base.duree === undefined ? '' : String(base.duree));
  const [penibilite, setPenibilite] = useState<Penibilite | ''>(base.penibilite ?? '');
  const [etapes, setEtapes] = useState<Etape[]>(base.sousTaches ?? []);
  const [nouvelleEtape, setNouvelleEtape] = useState('');
  // Saisie rapide (spec 009) : seulement pour une nouvelle tâche ; « Ignorer » garde le texte tel quel.
  const [ignorer, setIgnorer] = useState(false);
  const auj = aujourdhui.value;
  const analyse = !tache && !ignorer ? analyserTache(titre, auj, membres.value) : undefined;
  const comprise = analyse && saisieComprise(analyse) ? analyse : undefined;
  const titreEstime = comprise?.titre || titre;
  const estimation = estimer(titreEstime);
  // Durée apprise : celle saisie la dernière fois pour une tâche du même nom (spec 013).
  const minutesEstimees = estimerDuree(titreEstime, dureesApprises(taches.value));
  // « Plus d’options » ouvert d’office quand l’un de ses champs est déjà rempli.
  const avecOptions = !!(
    base.ficheId ||
    base.projetId ||
    base.echeanceKm !== undefined ||
    base.sousTaches?.length ||
    base.duree !== undefined ||
    base.montant !== undefined ||
    base.note ||
    base.sante
  );

  const repetition = repetitionTouchee ? recurrenceChoisie : (comprise?.recurrence ?? recurrenceChoisie);
  const ficheChoisie = rattache.startsWith('f:')
    ? fiches.value.find((f) => `f:${f.id}` === rattache)
    : undefined;
  const vehicule = ficheChoisie?.type === 'vehicule';
  const options: (readonly [Assignation, string])[] = [];
  if (moi.value) options.push([moi.value.id, moi.value.nom]);
  for (const m of autres.value) options.push([m.id, m.nom]);
  options.push(['nous', libelleEnsemble(membres.value.length)], ['libre', 'Au premier libre']);
  const raccourcis: readonly (readonly [string, string])[] = [
    ['Aujourd’hui', auj],
    ...(Object.keys(LIBELLES_REPORT) as Report[]).map(
      (r) => [LIBELLES_REPORT[r], dateDeReport(r, auj)] as const,
    ),
  ];
  const nomPour = (a: Assignation) =>
    a === 'nous'
      ? libelleEnsemble(membres.value.length).toLowerCase()
      : a === 'libre'
        ? 'le premier libre'
        : membres.value.find((m) => m.id === a)?.nom;

  const ajouterEtape = () => {
    const t = nouvelleEtape.trim();
    if (!t) return;
    setEtapes([...etapes, { id: nouvelId(), titre: t, fait: false }]);
    setNouvelleEtape('');
  };

  // Fait par (spec 014) : moi d’office, plusieurs possibles.
  const [qui, setQui] = useState<IdMembre[]>(moi.value ? [moi.value.id] : []);

  /** La tâche telle que saisie, ou rien sans titre. */
  const construire = (): Tache | undefined => {
    const titreFinal = (comprise?.titre || titre).trim();
    if (!titreFinal) return undefined;
    let recurrence = repetition;
    if (recurrence?.type === 'kilometrage' && !vehicule) recurrence = undefined;
    let date = echeance || comprise?.echeance || undefined;
    if (!date && recurrence && recurrence.type !== 'kilometrage') date = auj;
    const heureFinale = heure || comprise?.heure || '';
    // Une heure sans date : c’est pour aujourd’hui.
    if (!date && heureFinale) date = auj;
    let kmEcheance = vehicule ? lireEntier(echeanceKm) : undefined;
    if (kmEcheance === undefined && recurrence?.type === 'kilometrage' && ficheChoisie?.km)
      kmEcheance = ficheChoisie.km.valeur + recurrence.km;
    const etapesFinales = [
      ...etapes,
      ...(nouvelleEtape.trim() ? [{ id: nouvelId(), titre: nouvelleEtape.trim(), fait: false }] : []),
    ];
    // Lessive à plusieurs : lancer et étendre, chacun sa part (spec 013).
    const nom = normaliserTitre(titreFinal);
    if (
      !tache &&
      !etapesFinales.length &&
      membres.value.length > 1 &&
      /lessive/.test(nom) &&
      !/lancer|etendre/.test(nom)
    )
      etapesFinales.push(
        { id: nouvelId(), titre: 'Lancer la machine', fait: false },
        { id: nouvelId(), titre: 'Étendre le linge', fait: false },
      );
    return {
      ...base,
      titre: titreFinal,
      note: note.trim() || undefined,
      echeance: date,
      heure: date && heureFinale ? heureFinale : undefined,
      echeanceKm: kmEcheance,
      assignation: !assignationChoisie && comprise?.assignation ? comprise.assignation : assignation,
      recurrence,
      ficheId: rattache.startsWith('f:') ? rattache.slice(2) : undefined,
      projetId: rattache.startsWith('p:') ? rattache.slice(2) : undefined,
      sante: sante || undefined,
      montant: lireMontant(montant),
      duree: lireEntier(duree) || undefined,
      penibilite: penibilite || undefined,
      sousTaches: etapesFinales.length ? etapesFinales : undefined,
    };
  };

  const enregistrer = (e: Event) => {
    e.preventDefault();
    const t = construire();
    if (!t) return;
    void enregistrerTache(t);
    fermer();
  };

  /** Terminer depuis la fiche : les changements saisis sont gardés. */
  const terminer = () => {
    const t = construire();
    if (!t) return;
    void enregistrerTache(t).then(() => basculerTache(t, auj, qui));
    fermer();
  };
  const nomDe = (id: IdMembre | undefined) => membres.value.find((m) => m.id === id)?.nom ?? '';
  const passages = tache
    ? [
        ...tache.historique.map((p, index) => ({ p, index })),
        ...(tache.faite ? [{ p: tache.faite, index: -1 }] : []),
      ]
        .reverse()
        .slice(0, 10)
    : [];
  const apprises = dureesApprises(taches.value);

  const blocEtapes = (
    <fieldset class="etapes etapes-fiche">
      <legend class="bloc-titre">
        Étapes
        {etapes.length > 0 && (
          <span class="etapes-compte">
            {etapes.filter((x) => x.fait).length} sur {etapes.length}
          </span>
        )}
      </legend>
      {etapes.length > 0 && (
        <ul>
          {etapes.map((et) => (
            <li key={et.id}>
              <label class="case-a-cocher">
                <input
                  type="checkbox"
                  checked={et.fait}
                  onChange={(e) =>
                    setEtapes(
                      etapes.map((x) =>
                        x.id === et.id
                          ? {
                              ...x,
                              fait: e.currentTarget.checked,
                              // Qui l’a cochée : sa part dans l’analyse (spec 013).
                              par: e.currentTarget.checked ? moi.value?.id : undefined,
                            }
                          : x,
                      ),
                    )
                  }
                />
                <span>
                  <span class="etape-titre">{et.titre}</span>
                  {et.fait && et.par && membres.value.length > 1 && <small>Fait par {nomDe(et.par)}</small>}
                </span>
              </label>
              <button
                type="button"
                class="bouton bouton-icone bouton-fantome"
                aria-label={`Retirer l’étape : ${et.titre}`}
                onClick={() => setEtapes(etapes.filter((x) => x.id !== et.id))}
              >
                <Icone nom="croix" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div class="saisie-article etape-nouvelle">
        <label class="vh" for="tache-etape">
          Nouvelle étape
        </label>
        <input
          id="tache-etape"
          class="champ"
          value={nouvelleEtape}
          placeholder="Ajouter une étape"
          onInput={(e) => setNouvelleEtape(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            ajouterEtape();
          }}
        />
        <button
          type="button"
          class="bouton bouton-icone bouton-contour"
          aria-label="Ajouter l’étape"
          disabled={!nouvelleEtape.trim()}
          onClick={ajouterEtape}
        >
          <Icone nom="plus" />
        </button>
      </div>
    </fieldset>
  );

  return (
    <Feuille titre={tache ? 'Modifier la tâche' : 'Nouvelle tâche'}>
      <form class="formulaire fiche-tache" onSubmit={enregistrer}>
        <Champ id="tache-titre" libelle="Quoi">
          <input
            id="tache-titre"
            class="champ champ-titre"
            required
            value={titre}
            placeholder={tache ? 'Prendre rendez-vous au garage' : 'RDV garage vendredi à 14h @Hélène'}
            aria-describedby={comprise ? 'tache-compris' : undefined}
            onInput={(e) => setTitre(e.currentTarget.value)}
          />
        </Champ>
        {comprise && (
          <p class="compris" id="tache-compris">
            <span>
              Compris :{' '}
              {[
                comprise.echeance && formatJour(comprise.echeance, auj),
                comprise.heure && comprise.heure.replace(':', 'h'),
                comprise.assignation && `pour ${nomPour(comprise.assignation) ?? ''}`,
                comprise.recurrence &&
                  decrireRecurrence(comprise.recurrence, comprise.echeance).toLowerCase(),
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
            <button type="button" class="lien-bouton" onClick={() => setIgnorer(true)}>
              Ignorer
            </button>
          </p>
        )}
        {tache && (
          <section class="bloc-faite" aria-labelledby="tache-faite-titre">
            <h3 id="tache-faite-titre" class="bloc-titre">
              {tache.faite ? 'Faite' : 'C’est fait ?'}
            </h3>
            {tache.faite ? (
              <div class="bloc-faite-ligne">
                <p>
                  {formatJour(tache.faite.le, auj)}
                  {faitPar(tache.faite).length > 0 && `, par ${faitPar(tache.faite).map(nomDe).join(' et ')}`}
                </p>
                <button
                  type="button"
                  class="bouton bouton-contour"
                  onClick={() => {
                    void basculerTache(tache, auj);
                    fermer();
                  }}
                >
                  À refaire
                </button>
              </div>
            ) : (
              <>
                {membres.value.length > 1 && <ChoixPersonnes qui={qui} changer={setQui} />}
                <button
                  type="button"
                  class="bouton bouton-plein bouton-terminer"
                  disabled={!qui.length && membres.value.length > 1}
                  onClick={terminer}
                >
                  <Icone nom="valider" />
                  Terminer
                </button>
              </>
            )}
          </section>
        )}
        <section class="bloc-fiche" aria-labelledby="tache-quand-titre">
          <h3 id="tache-quand-titre" class="bloc-titre">
            Quand
          </h3>
          <div class="raccourcis-date" role="group" aria-label="Raccourcis de date">
            {raccourcis.map(([libelle, date]) => (
              <button
                key={libelle}
                type="button"
                class="pilule"
                aria-pressed={echeance === date ? 'true' : 'false'}
                onClick={() => setEcheance(echeance === date ? '' : date)}
              >
                {libelle}
              </button>
            ))}
          </div>
          <Champ id="tache-date" libelle="Autre date">
            <input
              id="tache-date"
              class="champ"
              type="date"
              value={echeance}
              onInput={(e) => setEcheance(e.currentTarget.value)}
            />
          </Champ>
          <ChoixHeure valeur={heure} changer={setHeure} />
          <ChoixRepetition
            valeur={repetition}
            changer={(v) => {
              setRecurrenceChoisie(v);
              setRepetitionTouchee(true);
            }}
            echeance={echeance || comprise?.echeance || auj}
            vehicule={vehicule}
          />
        </section>
        <section class="bloc-fiche">
          <Choix
            nom="tache-pour"
            legende="Pour"
            valeur={assignation}
            options={options}
            changer={(v) => {
              setAssignation(v);
              setAssignationChoisie(true);
            }}
          />
        </section>
        {etapes.length > 0 && <section class="bloc-fiche">{blocEtapes}</section>}
        <details class="plus-options bloc-fiche" open={avecOptions && !etapes.length}>
          <summary>
            Détails
            <span class="resume-details">
              {formatDuree(lireEntier(duree) || minutesEstimees)} ·{' '}
              {PENIBILITES[penibilite || estimation.penibilite].nom.toLowerCase()}
            </span>
            <Icone nom="chevronDroite" />
          </summary>
          <div class="options-corps">
            {etapes.length === 0 && blocEtapes}
            <div class="deux-champs">
              <Champ id="tache-duree" libelle="Durée (min)">
                <input
                  id="tache-duree"
                  class="champ"
                  inputMode="numeric"
                  value={duree}
                  placeholder={`${minutesEstimees}`}
                  aria-describedby="tache-duree-aide"
                  onInput={(e) => setDuree(e.currentTarget.value)}
                />
              </Champ>
              <Champ id="tache-penibilite" libelle="Pénibilité">
                <select
                  id="tache-penibilite"
                  class="champ"
                  value={penibilite}
                  onChange={(e) => setPenibilite(e.currentTarget.value as Penibilite | '')}
                >
                  <option value="">Devinée : {PENIBILITES[estimation.penibilite].nom.toLowerCase()}</option>
                  {(Object.keys(PENIBILITES) as Penibilite[]).map((p) => (
                    <option key={p} value={p}>
                      {PENIBILITES[p].nom}
                    </option>
                  ))}
                </select>
              </Champ>
            </div>
            <p class="aide" id="tache-duree-aide">
              Estimée à {formatDuree(minutesEstimees)} ({DOMAINES[estimation.domaine].nom.toLowerCase()}) ; la
              pénibilité compte dans l’équilibre du foyer.
            </p>
            <Champ id="tache-lien" libelle="Rattachée à">
              <select
                id="tache-lien"
                class="champ"
                value={rattache}
                onChange={(e) => setRattache(e.currentTarget.value)}
              >
                <option value="">Rien (tâche du foyer)</option>
                {fiches.value.length > 0 && (
                  <optgroup label="Fiches">
                    {fiches.value.map((f) => (
                      <option key={f.id} value={`f:${f.id}`}>
                        {f.nom}
                      </option>
                    ))}
                  </optgroup>
                )}
                {projets.value.filter((p) => !p.archive).length > 0 && (
                  <optgroup label="Projets">
                    {projets.value
                      .filter((p) => !p.archive)
                      .map((p) => (
                        <option key={p.id} value={`p:${p.id}`}>
                          {p.nom}
                        </option>
                      ))}
                  </optgroup>
                )}
              </select>
            </Champ>
            {vehicule && (
              <Champ id="tache-echeance-km" libelle="À faire à (km), facultatif">
                <input
                  id="tache-echeance-km"
                  class="champ"
                  inputMode="numeric"
                  value={echeanceKm}
                  placeholder={ficheChoisie?.km ? `Compteur actuel : ${ficheChoisie.km.valeur} km` : ''}
                  onInput={(e) => setEcheanceKm(e.currentTarget.value)}
                />
              </Champ>
            )}
            <Champ
              id="tache-montant"
              libelle={`Montant (${devise.value === 'XPF' ? 'F' : '€'}), facultatif${ficheChoisie ? ' : noté dans l’historique à chaque fois' : ''}`}
            >
              <input
                id="tache-montant"
                class="champ"
                inputMode="decimal"
                value={montant}
                placeholder={ficheChoisie?.type === 'compte' ? 'Montant du virement' : ''}
                onInput={(e) => setMontant(e.currentTarget.value)}
              />
            </Champ>
            <Champ id="tache-note" libelle="Note">
              <textarea
                id="tache-note"
                class="champ"
                value={note}
                onInput={(e) => setNote(e.currentTarget.value)}
              />
            </Champ>
            <label class="case-a-cocher">
              <input type="checkbox" checked={sante} onChange={(e) => setSante(e.currentTarget.checked)} />
              <span>
                Santé : titre, étapes et note chiffrés sur le téléphone
                <small>La notification dira seulement « Rappel santé ».</small>
              </span>
            </label>
          </div>
        </details>
        {tache && passages.length > 0 && (
          <section class="bloc-fiche passages" aria-labelledby="tache-passages-titre">
            <h3 id="tache-passages-titre" class="bloc-titre">
              Dernières fois
            </h3>
            <ul>
              {passages.map(({ p, index }) => {
                const quand = formatJour(p.le, auj);
                return (
                  <li key={`${index}-${p.le}`}>
                    <span class="passage-quand">{quand}</span>
                    <span class="passage-qui">{faitPar(p).map(nomDe).join(' et ') || 'Quelqu’un'}</span>
                    <span class="passage-duree">
                      {formatDuree(p.duree ?? estimerDuree(tache.titre, apprises))}
                    </span>
                    {membres.value.length > 1 && (
                      <button
                        type="button"
                        class="bouton bouton-icone"
                        aria-label={`Qui l’a fait, ${quand}`}
                        onClick={() => ouvrir({ type: 'faitPar', tacheId: tache.id, index })}
                      >
                        <Icone nom="crayon" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        <Boutons
          supprimer={
            tache
              ? () => {
                  if (confirmer(`Supprimer « ${tache.titre} » ?`)) {
                    void supprimerTache(tache);
                    fermer();
                  }
                }
              : undefined
          }
        />
      </form>
    </Feuille>
  );
}

/** Pastilles « Fait par » : plusieurs personnes possibles (spec 014). */
function ChoixPersonnes({ qui, changer }: { qui: IdMembre[]; changer: (v: IdMembre[]) => void }) {
  return (
    <div class="champ-groupe">
      <span class="etiquette" id="fait-par-libelle">
        Fait par
      </span>
      <div class="raccourcis-date fait-par" role="group" aria-labelledby="fait-par-libelle">
        {membres.value.map((m) => {
          const oui = qui.includes(m.id);
          return (
            <button
              key={m.id}
              type="button"
              class="pilule"
              aria-pressed={oui ? 'true' : 'false'}
              onClick={() => changer(oui ? qui.filter((x) => x !== m.id) : [...qui, m.id])}
            >
              {oui && <Icone nom="valider" />}
              {m.nom}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Qui a fait un passage déjà noté (spec 014) : le temps est partagé à parts égales. */
function FormFaitPar({ tacheId, index }: { tacheId: string; index: number }) {
  const tache = taches.value.find((t) => t.id === tacheId);
  const passage = tache ? (index < 0 ? tache.faite : tache.historique[index]) : undefined;
  const [qui, setQui] = useState<IdMembre[]>(passage ? faitPar(passage) : []);
  if (!tache || !passage) return null;
  return (
    <Feuille titre="Qui l’a fait ?">
      <form
        class="formulaire"
        onSubmit={(e) => {
          e.preventDefault();
          if (!qui.length) return;
          void attribuerTache(tache, index, qui);
          fermer();
        }}
      >
        <p class="aide">
          « {tache.titre} », {formatJour(passage.le, aujourdhui.value)}
          <br />À plusieurs, le temps est partagé à parts égales dans l’analyse.
        </p>
        <ChoixPersonnes qui={qui} changer={setQui} />
        <Boutons />
      </form>
    </Feuille>
  );
}

// ---------- Liste et article ----------
function FormListe({ liste, defauts }: { liste?: Liste | undefined; defauts?: Partial<Liste> | undefined }) {
  const base = liste ?? nouvelleListe(defauts);
  const [nom, setNom] = useState(base.nom);
  const [type, setType] = useState<TypeListe>(base.type);
  const [rattache, setRattache] = useState(
    base.ficheId ? `f:${base.ficheId}` : base.projetId ? `p:${base.projetId}` : '',
  );
  const [icone, setIcone] = useState(base.icone);
  const [choixOuvert, setChoixOuvert] = useState(false);
  const enregistrer = (e: Event) => {
    e.preventDefault();
    if (!nom.trim()) return;
    void enregistrerListe({
      ...base,
      nom: nom.trim(),
      type,
      icone,
      ficheId: rattache.startsWith('f:') ? rattache.slice(2) : undefined,
      projetId: rattache.startsWith('p:') ? rattache.slice(2) : undefined,
    });
    fermer();
    if (!liste && !base.ficheId && !base.projetId) location.hash = `#/courses/${base.id}`;
  };
  return (
    <Feuille titre={liste ? 'Modifier la liste' : 'Nouvelle liste'}>
      <form class="formulaire" onSubmit={enregistrer}>
        <Champ id="liste-nom" libelle="Nom">
          <input
            id="liste-nom"
            class="champ"
            required
            value={nom}
            placeholder="Valise, bricolage…"
            onInput={(e) => setNom(e.currentTarget.value)}
          />
        </Champ>
        <Choix
          nom="liste-type"
          legende="Type"
          valeur={type}
          options={[
            ['courses', 'Courses (tuiles, rayons)'],
            ['checklist', 'À cocher (valise, préparatifs)'],
            ['sorties', 'À voir (films, spectacles, soirées)'],
          ]}
          changer={setType}
        />
        <div class="champ-groupe">
          <span class="etiquette" id="liste-icone">
            Icône
          </span>
          <div class="icone-actuelle" aria-labelledby="liste-icone">
            <span class="picto-liste">
              <Icone nom={iconeListe({ type, icone })} />
            </span>
            <button
              type="button"
              class="bouton"
              aria-expanded={choixOuvert ? 'true' : 'false'}
              onClick={() => setChoixOuvert(!choixOuvert)}
            >
              {choixOuvert ? 'Fermer le choix' : 'Changer l’icône'}
            </button>
            {icone && (
              <button type="button" class="lien-bouton" onClick={() => setIcone(undefined)}>
                Icône d’origine
              </button>
            )}
          </div>
          {choixOuvert && (
            <ul class="grille-pictos" aria-label="Icônes pour la liste">
              {ICONES_LISTE.map((p) => (
                <li key={p.icone}>
                  <button
                    type="button"
                    class="picto-choix"
                    aria-label={p.nom}
                    title={p.nom}
                    aria-pressed={p.icone === iconeListe({ type, icone }) ? 'true' : 'false'}
                    onClick={() => {
                      setIcone(p.icone);
                      setChoixOuvert(false);
                    }}
                  >
                    <Icone nom={p.icone} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Champ id="liste-lien" libelle="Rattachée à">
          <select
            id="liste-lien"
            class="champ"
            value={rattache}
            onChange={(e) => setRattache(e.currentTarget.value)}
          >
            <option value="">Rien</option>
            {fiches.value.map((f) => (
              <option key={f.id} value={`f:${f.id}`}>
                Fiche : {f.nom}
              </option>
            ))}
            {projets.value
              .filter((p) => !p.archive)
              .map((p) => (
                <option key={p.id} value={`p:${p.id}`}>
                  Projet : {p.nom}
                </option>
              ))}
          </select>
        </Champ>
        <Boutons
          supprimer={
            liste
              ? () => {
                  if (confirmer(`Supprimer la liste « ${liste.nom} » et ses articles ?`)) {
                    void supprimerListe(liste);
                    fermer();
                    location.hash = '#/courses';
                  }
                }
              : undefined
          }
        />
      </form>
    </Feuille>
  );
}

function FormArticle({ article }: { article: Article }) {
  const liste = listes.value.find((l) => l.id === article.listeId);
  const memeType = listes.value.filter((l) => l.type === liste?.type);
  const [nom, setNom] = useState(article.nom);
  const [precision, setPrecision] = useState(article.precision ?? '');
  const [urgent, setUrgent] = useState(!!article.urgent);
  const [listeId, setListeId] = useState(article.listeId);
  const [icone, setIcone] = useState(article.icone);
  const [rayon, setRayon] = useState(article.rayon);
  const [habillageTouche, setHabillageTouche] = useState(false);
  const [choixOuvert, setChoixOuvert] = useState(false);
  const courses = liste?.type === 'courses';
  // Nouveau nom : l’icône et le rayon suivent le produit du catalogue correspondant (ou ce qui a été retenu).
  const nomChange = nom.trim() !== article.nom;
  const produitId = nomChange ? (courses ? trouverProduit(nom)?.id : undefined) : article.produitId;
  const appris = foyer.value?.appris?.[normaliser(nom)];
  const iconeFinale = habillageTouche || !nomChange ? icone : appris?.icone;
  const rayonFinal = habillageTouche || !nomChange ? rayon : appris?.rayon;
  const apercu = { produitId, icone: iconeFinale, rayon: rayonFinal, nom: nom || article.nom };
  const rayonParDefaut = rayonDe({ produitId });
  const enregistrer = (e: Event) => {
    e.preventDefault();
    if (!nom.trim()) return;
    const nomFinal = (nomChange ? produit(produitId)?.nom : undefined) ?? nom.trim();
    void modifierArticle({
      ...article,
      nom: nomFinal,
      produitId,
      icone: iconeFinale,
      rayon: rayonFinal,
      precision: precision.trim() || undefined,
      urgent: urgent || undefined,
      listeId,
    });
    // Retenu pour les prochains ajouts du même article, sur les deux téléphones.
    if (habillageTouche) void retenirHabillage(nomFinal, { icone: iconeFinale, rayon: rayonFinal });
    fermer();
  };
  return (
    <Feuille titre="Modifier l’article">
      <form class="formulaire" onSubmit={enregistrer}>
        <Champ id="article-nom" libelle="Nom">
          <input
            id="article-nom"
            class="champ"
            required
            value={nom}
            onInput={(e) => setNom(e.currentTarget.value)}
          />
        </Champ>
        {memeType.length > 1 && (
          <Champ id="article-liste" libelle="Liste">
            <select
              id="article-liste"
              class="champ"
              value={listeId}
              onChange={(e) => setListeId(e.currentTarget.value)}
            >
              {memeType.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nom}
                </option>
              ))}
            </select>
          </Champ>
        )}
        <Champ id="article-precision" libelle="Quantité ou précision">
          <input
            id="article-precision"
            class="champ"
            value={precision}
            placeholder="2 l, x6, demi-écrémé…"
            onInput={(e) => setPrecision(e.currentTarget.value)}
          />
        </Champ>
        <label class="case-a-cocher">
          <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.currentTarget.checked)} />
          <span>Urgent</span>
        </label>
        {courses && (
          <>
            <div class="champ-groupe">
              <span class="etiquette" id="article-icone">
                Icône
              </span>
              <div class="icone-actuelle" aria-labelledby="article-icone">
                <IconeArticle article={apercu} />
                <button
                  type="button"
                  class="bouton"
                  aria-expanded={choixOuvert ? 'true' : 'false'}
                  onClick={() => setChoixOuvert(!choixOuvert)}
                >
                  {choixOuvert ? 'Fermer le choix' : 'Changer l’icône'}
                </button>
                {iconeFinale && (
                  <button
                    type="button"
                    class="lien-bouton"
                    onClick={() => {
                      setIcone(undefined);
                      setHabillageTouche(true);
                    }}
                  >
                    Icône d’origine
                  </button>
                )}
              </div>
              {choixOuvert && (
                <ChoixIcones
                  choisie={iconeDe(apercu)}
                  choisir={(i) => {
                    setIcone(i);
                    setRayon(rayonFinal);
                    setHabillageTouche(true);
                    setChoixOuvert(false);
                  }}
                />
              )}
            </div>
            <Champ id="article-rayon" libelle="Rayon">
              <select
                id="article-rayon"
                class="champ"
                value={rayonFinal ?? rayonParDefaut}
                onChange={(e) => {
                  const v = e.currentTarget.value;
                  setRayon(v === rayonParDefaut ? undefined : v);
                  setIcone(iconeFinale);
                  setHabillageTouche(true);
                }}
              >
                {RAYONS.map(([cle, titre]) => (
                  <option key={cle} value={cle}>
                    {titre}
                  </option>
                ))}
              </select>
            </Champ>
            {habillageTouche && (
              <p class="aide">
                Hometastic s’en souviendra la prochaine fois que vous ajouterez « {nom.trim()} ».
              </p>
            )}
          </>
        )}
        <Boutons
          supprimer={() => {
            void supprimerArticle(article);
            fermer();
          }}
        />
      </form>
    </Feuille>
  );
}

// ---------- Fiche ----------
function FormFiche({ fiche }: { fiche?: Fiche | undefined }) {
  const [type, setType] = useState<TypeFiche>(fiche?.type ?? 'vehicule');
  const [nom, setNom] = useState(fiche?.nom ?? '');
  const [infos, setInfos] = useState<Record<string, string>>(fiche?.infos ?? {});
  const [km, setKm] = useState('');
  const [avecModele, setAvecModele] = useState(true);
  const genre = infos.genre === 'moto' ? 'moto' : 'voiture';
  const modele = fiche ? undefined : modelePour(type, genre);
  const enregistrer = (e: Event) => {
    e.preventDefault();
    if (!nom.trim()) return;
    const base = fiche ?? nouvelleFiche(type);
    const propres = Object.fromEntries(
      Object.entries(type === 'vehicule' ? { ...infos, genre } : infos).filter(([, v]) => v.trim()),
    );
    const kmInitial = lireEntier(km);
    const resultat: Fiche = {
      ...base,
      type,
      nom: nom.trim(),
      infos: propres,
      km:
        !fiche && kmInitial !== undefined
          ? { valeur: kmInitial, le: aujourdhui.value, par: moi.value?.id }
          : base.km,
      sante:
        type === 'personne'
          ? (base.sante ?? { allergies: '', traitements: '', vaccins: '', notes: '' })
          : undefined,
    };
    void enregistrerFiche(resultat, !!modele && avecModele, aujourdhui.value);
    fermer();
    if (!fiche) location.hash = `#/fiche/${resultat.id}`;
  };
  const exemples: Record<TypeFiche, string> = {
    maison: 'Maison',
    vehicule: genre === 'moto' ? 'Moto de Guillaume' : 'Voiture d’Hélène',
    personne: 'Léo',
    animal: 'Martine, Rookie…',
    compte: 'Compte commun',
    papiers: 'Papiers du foyer',
    autre: 'Piscine',
  };
  return (
    <Feuille titre={fiche ? 'Modifier la fiche' : 'Nouvelle fiche'}>
      <form class="formulaire" onSubmit={enregistrer}>
        {!fiche && (
          <Choix
            nom="fiche-type"
            legende="Ce que vous suivez"
            valeur={type}
            options={(Object.keys(TYPES_FICHE) as TypeFiche[]).map((t) => [
              t,
              <>
                <Illustration nom={TYPES_FICHE[t].icone} />
                {TYPES_FICHE[t].nom}
              </>,
            ])}
            changer={setType}
          />
        )}
        {type === 'vehicule' && (
          <Choix
            nom="fiche-genre"
            legende="Véhicule"
            valeur={genre}
            options={[
              [
                'voiture',
                <>
                  <Illustration nom="automobile" />
                  Voiture
                </>,
              ],
              [
                'moto',
                <>
                  <Illustration nom="motorcycle" />
                  Moto
                </>,
              ],
            ]}
            changer={(g) => setInfos({ ...infos, genre: g })}
          />
        )}
        <Champ id="fiche-nom" libelle="Nom">
          <input
            id="fiche-nom"
            class="champ"
            required
            value={nom}
            placeholder={exemples[type]}
            onInput={(e) => setNom(e.currentTarget.value)}
          />
        </Champ>
        {CHAMPS_FICHE[type].map((c) => (
          <Champ key={c.cle} id={`fiche-${c.cle}`} libelle={c.libelle}>
            {c.type === 'textarea' ? (
              <textarea
                id={`fiche-${c.cle}`}
                class="champ"
                value={infos[c.cle] ?? ''}
                onInput={(e) => setInfos({ ...infos, [c.cle]: e.currentTarget.value })}
              />
            ) : c.type === 'date' ? (
              <input
                id={`fiche-${c.cle}`}
                class="champ"
                type="date"
                value={infos[c.cle] ?? ''}
                onInput={(e) => setInfos({ ...infos, [c.cle]: e.currentTarget.value })}
              />
            ) : (
              <input
                id={`fiche-${c.cle}`}
                class="champ"
                inputMode={c.numerique ? 'numeric' : undefined}
                value={infos[c.cle] ?? ''}
                onInput={(e) => setInfos({ ...infos, [c.cle]: e.currentTarget.value })}
              />
            )}
          </Champ>
        ))}
        {!fiche && type === 'vehicule' && (
          <Champ id="fiche-km" libelle="Kilométrage actuel">
            <input
              id="fiche-km"
              class="champ"
              inputMode="numeric"
              value={km}
              onInput={(e) => setKm(e.currentTarget.value)}
            />
          </Champ>
        )}
        {modele && (
          <label class="case-a-cocher">
            <input
              type="checkbox"
              checked={avecModele}
              onChange={(e) => setAvecModele(e.currentTarget.checked)}
            />
            <span>
              Créer les échéances habituelles (modèle « {modele.nom} »)
              <small>{modele.description}. Modifiables ensuite.</small>
            </span>
          </label>
        )}
        <Boutons
          supprimer={
            fiche
              ? () => {
                  if (
                    confirmer(
                      `Supprimer la fiche « ${fiche.nom} » et son historique ? Ses tâches et listes seront gardées.`,
                    )
                  ) {
                    void supprimerFiche(fiche);
                    fermer();
                    location.hash = '#/foyer';
                  }
                }
              : undefined
          }
        />
      </form>
    </Feuille>
  );
}

function FormSante({ fiche }: { fiche: Fiche }) {
  const [sante, setSante] = useState<Sante>(
    fiche.sante ?? { allergies: '', traitements: '', vaccins: '', notes: '' },
  );
  const champs: readonly (readonly [keyof Sante, string])[] = [
    ['allergies', 'Allergies'],
    ['traitements', 'Traitements en cours'],
    ['vaccins', 'Vaccins (faits et à venir)'],
    ['notes', 'Notes de santé'],
  ];
  return (
    <Feuille titre={`Santé de ${fiche.nom}`}>
      <form
        class="formulaire"
        onSubmit={(e) => {
          e.preventDefault();
          void enregistrerFiche({ ...fiche, sante });
          fermer();
        }}
      >
        <p class="chiffre">
          <Icone nom="cadenas" />
          <span>
            Chiffré sur ce téléphone avant d’être enregistré. Informations saisies par vous : Hometastic n’est
            pas un avis médical.
          </span>
        </p>
        {champs.map(([cle, libelle]) => (
          <Champ key={cle} id={`sante-${cle}`} libelle={libelle}>
            <textarea
              id={`sante-${cle}`}
              class="champ"
              value={sante[cle]}
              onInput={(e) => setSante({ ...sante, [cle]: e.currentTarget.value })}
            />
          </Champ>
        ))}
        <Boutons />
      </form>
    </Feuille>
  );
}

function FormKm({ fiche }: { fiche: Fiche }) {
  const [valeur, setValeur] = useState(fiche.km ? String(fiche.km.valeur) : '');
  return (
    <Feuille titre="Kilométrage">
      <form
        class="formulaire"
        onSubmit={(e) => {
          e.preventDefault();
          const km = lireEntier(valeur);
          if (km === undefined) return;
          void releverKm(fiche, km);
          fermer();
        }}
      >
        <Champ id="km-valeur" libelle="Compteur (km)">
          <input
            id="km-valeur"
            class="champ"
            inputMode="numeric"
            required
            value={valeur}
            onInput={(e) => setValeur(e.currentTarget.value)}
          />
        </Champ>
        <Boutons />
      </form>
    </Feuille>
  );
}

function FormEntree({ ficheId, entree }: { ficheId: string; entree?: Entree | undefined }) {
  const fiche = fiches.value.find((f) => f.id === ficheId);
  const [date, setDate] = useState(entree?.date ?? aujourdhui.value);
  const [titre, setTitre] = useState(entree?.titre ?? '');
  const [cout, setCout] = useState(entree?.cout === undefined ? '' : String(entree.cout));
  const [km, setKm] = useState(
    entree?.km === undefined ? (fiche?.km ? String(fiche.km.valeur) : '') : String(entree.km),
  );
  const [prestataire, setPrestataire] = useState(entree?.prestataire ?? '');
  const [note, setNote] = useState(entree?.note ?? '');
  const [sante, setSante] = useState(entree?.sante ?? false);
  const enregistrer = (e: Event) => {
    e.preventDefault();
    if (!titre.trim() || !date) return;
    void enregistrerEntree({
      id: entree?.id ?? nouvelId(),
      ficheId,
      date,
      titre: titre.trim(),
      cout: lireMontant(cout),
      km: fiche?.type === 'vehicule' ? lireEntier(km) : undefined,
      prestataire: prestataire.trim() || undefined,
      note: note.trim() || undefined,
      sante: sante || undefined,
      par: entree?.par ?? moi.value?.id,
    });
    fermer();
  };
  return (
    <Feuille titre={entree ? 'Modifier l’entrée' : 'Ajouter à l’historique'}>
      <form class="formulaire" onSubmit={enregistrer}>
        <Champ id="entree-titre" libelle="Quoi">
          <input
            id="entree-titre"
            class="champ"
            required
            value={titre}
            placeholder="Vidange, fuite réparée, vaccin…"
            onInput={(e) => setTitre(e.currentTarget.value)}
          />
        </Champ>
        <div class="ligne-champs">
          <Champ id="entree-date" libelle="Date">
            <input
              id="entree-date"
              class="champ"
              type="date"
              required
              value={date}
              onInput={(e) => setDate(e.currentTarget.value)}
            />
          </Champ>
          <Champ id="entree-cout" libelle={`Coût (${devise.value === 'XPF' ? 'F' : '€'})`}>
            <input
              id="entree-cout"
              class="champ"
              inputMode="decimal"
              value={cout}
              onInput={(e) => setCout(e.currentTarget.value)}
            />
          </Champ>
        </div>
        {fiche?.type === 'vehicule' && (
          <Champ id="entree-km" libelle="Kilométrage">
            <input
              id="entree-km"
              class="champ"
              inputMode="numeric"
              value={km}
              onInput={(e) => setKm(e.currentTarget.value)}
            />
          </Champ>
        )}
        <Champ id="entree-prestataire" libelle="Qui est intervenu">
          <input
            id="entree-prestataire"
            class="champ"
            value={prestataire}
            placeholder="Garage du centre, plombier…"
            onInput={(e) => setPrestataire(e.currentTarget.value)}
          />
        </Champ>
        <Champ id="entree-note" libelle="Note">
          <textarea
            id="entree-note"
            class="champ"
            value={note}
            onInput={(e) => setNote(e.currentTarget.value)}
          />
        </Champ>
        {fiche?.type === 'personne' && (
          <label class="case-a-cocher">
            <input type="checkbox" checked={sante} onChange={(e) => setSante(e.currentTarget.checked)} />
            <span>Santé : chiffré sur le téléphone</span>
          </label>
        )}
        <Boutons
          supprimer={
            entree
              ? () => {
                  void supprimerEntree(entree);
                  fermer();
                }
              : undefined
          }
        />
      </form>
    </Feuille>
  );
}

// ---------- Projet ----------
function FormProjet({ projet }: { projet?: Projet | undefined }) {
  const [type, setType] = useState<TypeProjet>(projet?.type ?? 'voyage');
  const [nom, setNom] = useState(projet?.nom ?? '');
  const [lieu, setLieu] = useState(projet?.lieu ?? '');
  const [debut, setDebut] = useState(projet?.debut ?? '');
  const [fin, setFin] = useState(projet?.fin ?? '');
  const [budget, setBudget] = useState(projet?.budget === undefined ? '' : String(projet.budget));
  const [note, setNote] = useState(projet?.note ?? '');
  const [archive, setArchive] = useState(projet?.archive ?? false);
  const [preparatifs, setPreparatifs] = useState(true);
  const enregistrer = (e: Event) => {
    e.preventDefault();
    if (!nom.trim()) return;
    const base = projet ?? nouveauProjet(type);
    void enregistrerProjet(
      {
        ...base,
        type,
        nom: nom.trim(),
        lieu: lieu.trim() || undefined,
        debut: debut || undefined,
        fin: fin && (!debut || fin >= debut) ? fin : undefined,
        budget: lireMontant(budget),
        note: note.trim() || undefined,
        archive,
      },
      !projet && type === 'voyage' && preparatifs,
      aujourdhui.value,
    );
    fermer();
    if (!projet) location.hash = `#/projet/${base.id}`;
  };
  return (
    <Feuille titre={projet ? 'Modifier le projet' : 'Nouveau projet'}>
      <form class="formulaire" onSubmit={enregistrer}>
        {!projet && (
          <Choix
            nom="projet-type"
            legende="Type"
            valeur={type}
            options={(Object.keys(TYPES_PROJET) as TypeProjet[]).map((t) => [
              t,
              <>
                <Illustration nom={TYPES_PROJET[t].icone} />
                {TYPES_PROJET[t].nom}
              </>,
            ])}
            changer={setType}
          />
        )}
        <Champ id="projet-nom" libelle="Nom">
          <input
            id="projet-nom"
            class="champ"
            required
            value={nom}
            placeholder="Vacances aux îles, terrasse…"
            onInput={(e) => setNom(e.currentTarget.value)}
          />
        </Champ>
        {type === 'voyage' && (
          <Champ id="projet-lieu" libelle="Destination">
            <input
              id="projet-lieu"
              class="champ"
              value={lieu}
              onInput={(e) => setLieu(e.currentTarget.value)}
            />
          </Champ>
        )}
        <div class="ligne-champs">
          <Champ id="projet-debut" libelle="Début">
            <input
              id="projet-debut"
              class="champ"
              type="date"
              value={debut}
              onInput={(e) => setDebut(e.currentTarget.value)}
            />
          </Champ>
          <Champ id="projet-fin" libelle="Fin">
            <input
              id="projet-fin"
              class="champ"
              type="date"
              value={fin}
              min={debut || undefined}
              onInput={(e) => setFin(e.currentTarget.value)}
            />
          </Champ>
        </div>
        <Champ id="projet-budget" libelle={`Budget prévu (${devise.value === 'XPF' ? 'F' : '€'})`}>
          <input
            id="projet-budget"
            class="champ"
            inputMode="decimal"
            value={budget}
            onInput={(e) => setBudget(e.currentTarget.value)}
          />
        </Champ>
        <Champ id="projet-note" libelle="Note">
          <textarea
            id="projet-note"
            class="champ"
            value={note}
            onInput={(e) => setNote(e.currentTarget.value)}
          />
        </Champ>
        {!projet && type === 'voyage' && (
          <label class="case-a-cocher">
            <input
              type="checkbox"
              checked={preparatifs}
              onChange={(e) => setPreparatifs(e.currentTarget.checked)}
            />
            <span>
              Préparatifs habituels
              <small>
                Papiers, assurance, valises, frigo (et garde des animaux), datés d’après le départ ; une
                valise à cocher par personne.
              </small>
            </span>
          </label>
        )}
        {projet && (
          <label class="case-a-cocher">
            <input type="checkbox" checked={archive} onChange={(e) => setArchive(e.currentTarget.checked)} />
            <span>Projet terminé (archivé, toujours consultable)</span>
          </label>
        )}
        <Boutons
          supprimer={
            projet
              ? () => {
                  if (
                    confirmer(
                      `Supprimer le projet « ${projet.nom} » et ses dépenses ? Ses tâches et listes seront gardées.`,
                    )
                  ) {
                    void supprimerProjet(projet);
                    fermer();
                    location.hash = '#/foyer';
                  }
                }
              : undefined
          }
        />
      </form>
    </Feuille>
  );
}

function FormDepense({ projetId, depense }: { projetId: string; depense?: Depense | undefined }) {
  const [libelle, setLibelle] = useState(depense?.libelle ?? '');
  const [montant, setMontant] = useState(depense ? String(depense.montant) : '');
  const [date, setDate] = useState(depense?.date ?? aujourdhui.value);
  const enregistrer = (e: Event) => {
    e.preventDefault();
    const m = lireMontant(montant);
    if (!libelle.trim() || m === undefined) return;
    void enregistrerDepense({
      id: depense?.id ?? nouvelId(),
      projetId,
      libelle: libelle.trim(),
      montant: m,
      date: date || aujourdhui.value,
      par: depense?.par ?? moi.value?.id,
    });
    fermer();
  };
  return (
    <Feuille titre={depense ? 'Modifier la dépense' : 'Nouvelle dépense'}>
      <form class="formulaire" onSubmit={enregistrer}>
        <Champ id="depense-libelle" libelle="Quoi">
          <input
            id="depense-libelle"
            class="champ"
            required
            value={libelle}
            placeholder="Billets d’avion"
            onInput={(e) => setLibelle(e.currentTarget.value)}
          />
        </Champ>
        <div class="ligne-champs">
          <Champ id="depense-montant" libelle={`Montant (${devise.value === 'XPF' ? 'F' : '€'})`}>
            <input
              id="depense-montant"
              class="champ"
              inputMode="decimal"
              required
              value={montant}
              onInput={(e) => setMontant(e.currentTarget.value)}
            />
          </Champ>
          <Champ id="depense-date" libelle="Date">
            <input
              id="depense-date"
              class="champ"
              type="date"
              value={date}
              onInput={(e) => setDate(e.currentTarget.value)}
            />
          </Champ>
        </div>
        {lireMontant(montant) !== undefined && (
          <p class="aide">{formatMontant(lireMontant(montant) ?? 0, devise.value)}</p>
        )}
        <Boutons
          supprimer={
            depense
              ? () => {
                  void supprimerDepense(depense);
                  fermer();
                }
              : undefined
          }
        />
      </form>
    </Feuille>
  );
}

// ---------- Foyer et menu ----------
/**
 * Quand une ligne de personne s’ajoute, son champ reçoit le curseur (l’attribut `autofocus` n’agit
 * pas sur un champ ajouté après le chargement). Rien à l’ouverture, rien quand une ligne s’en va.
 */
function useCurseurSurAjout(nombre: number, idDernier: () => string) {
  const avant = useRef(nombre);
  useEffect(() => {
    if (nombre > avant.current) document.getElementById(idDernier())?.focus();
    avant.current = nombre;
  }, [nombre]);
}

function FormFoyer() {
  const f = foyer.value;
  const [nom, setNom] = useState(f?.nom ?? '');
  const [liste, setListe] = useState<Membre[]>(f?.membres ?? []);
  useCurseurSurAjout(liste.length, () => `foyer-membre-${liste.at(-1)?.id ?? ''}`);
  const [dev, setDev] = useState(f?.devise ?? 'XPF');
  if (!f) return null;
  const moiId = moi.value?.id;
  const changerNom = (id: string, n: string) =>
    setListe(liste.map((m) => (m.id === id ? { ...m, nom: n } : m)));
  return (
    <Feuille titre="Le foyer">
      <form
        class="formulaire"
        onSubmit={(e) => {
          e.preventDefault();
          // Un prénom effacé garde l’ancien ; une personne ajoutée sans prénom est ignorée.
          const membres = liste.flatMap((m) => {
            const n = m.nom.trim();
            const avant = f.membres.find((x) => x.id === m.id);
            return n ? [{ ...m, nom: n }] : avant ? [avant] : [];
          });
          const retires = f.membres.filter((m) => !liste.some((x) => x.id === m.id));
          if (
            retires.length &&
            !window.confirm(
              `Retirer ${listeNoms(retires.map((m) => m.nom))} du foyer ? Ses tâches passeront « au premier libre ».`,
            )
          )
            return;
          void modifierFoyer(
            { ...f, nom: nom.trim() || f.nom, membres, devise: dev },
            retires.map((m) => m.id),
          );
          fermer();
        }}
      >
        <Champ id="foyer-nom" libelle="Nom du foyer">
          <input id="foyer-nom" class="champ" value={nom} onInput={(e) => setNom(e.currentTarget.value)} />
        </Champ>
        <fieldset class="personnes">
          <legend class="legende">Les personnes du foyer</legend>
          {liste.map((m, i) => (
            <div key={m.id} class="ligne-personne">
              <span class={`avatar ${m.couleur}`} aria-hidden="true">
                {m.nom.trim().charAt(0).toUpperCase() || i + 1}
              </span>
              <label class="vh" for={`foyer-membre-${m.id}`}>
                {`Prénom de la personne ${i + 1}`}
              </label>
              <input
                id={`foyer-membre-${m.id}`}
                class="champ"
                value={m.nom}
                onInput={(e) => changerNom(m.id, e.currentTarget.value)}
              />
              {m.id !== moiId && (
                <button
                  type="button"
                  class="bouton bouton-icone"
                  aria-label={`Retirer ${m.nom.trim() || `la personne ${i + 1}`}`}
                  onClick={() => setListe(liste.filter((x) => x.id !== m.id))}
                >
                  <Icone nom="croix" />
                </button>
              )}
            </div>
          ))}
          {liste.length < MEMBRES_MAX && (
            <button
              type="button"
              class="lien-bouton"
              onClick={() => setListe([...liste, { id: nouvelId(), nom: '', couleur: couleurLibre(liste) }])}
            >
              <Icone nom="plus" />
              Ajouter une personne
            </button>
          )}
          <p class="aide">
            Ado, colocataire… : six personnes au plus. Les jeunes enfants ont plutôt leur fiche dans Foyer.
          </p>
        </fieldset>
        <Choix
          nom="foyer-devise"
          legende="Devise"
          valeur={dev}
          options={[
            ['XPF', 'Franc pacifique (F)'],
            ['EUR', 'Euro (€)'],
          ]}
          changer={setDev}
        />
        <Boutons />
      </form>
    </Feuille>
  );
}

// ---------- Sortie « À voir » (brique Liste, billets en Tâche) ----------
function FormSortie({ listeId, sortie }: { listeId: string; sortie?: Article | undefined }) {
  const [nom, setNom] = useState(sortie?.nom ?? '');
  const [categorie, setCategorie] = useState<CategorieSortie>(sortie?.categorie ?? 'film');
  const [date, setDate] = useState(sortie?.date ?? '');
  const [lieu, setLieu] = useState(sortie?.lieu ?? '');
  const [billet, setBillet] = useState<EtatBillet>(sortie?.billet ?? 'aucun');
  const tache = sortie?.tacheId ? taches.value.find((t) => t.id === sortie.tacheId) : undefined;
  const [achatAvant, setAchatAvant] = useState(tache?.echeance ?? '');
  const [vu, setVu] = useState(!!sortie?.coche);
  const proposee = dateAchatBillets(date || undefined, aujourdhui.value);
  const enregistrer = (e: Event) => {
    e.preventDefault();
    if (!nom.trim()) return;
    const base: Article = sortie ?? {
      id: nouvelId(),
      listeId,
      nom: '',
      ajoutePar: moi.value?.id,
      ajouteLe: new Date().toISOString(),
    };
    void enregistrerSortie(
      {
        ...base,
        nom: nom.trim(),
        categorie,
        date: date || undefined,
        lieu: lieu.trim() || undefined,
        billet,
        coche: vu ? (base.coche ?? { par: moi.value?.id, le: aujourdhui.value }) : undefined,
      },
      achatAvant || undefined,
      aujourdhui.value,
    );
    fermer();
  };
  return (
    <Feuille titre={sortie ? 'Modifier la sortie' : 'À voir'}>
      <form class="formulaire" onSubmit={enregistrer}>
        <Champ id="sortie-nom" libelle="Quoi">
          <input
            id="sortie-nom"
            class="champ"
            required
            value={nom}
            placeholder="Film, pièce, concert, soirée…"
            onInput={(e) => setNom(e.currentTarget.value)}
          />
        </Champ>
        <Choix
          nom="sortie-categorie"
          legende="Genre"
          valeur={categorie}
          options={(Object.keys(CATEGORIES_SORTIE) as CategorieSortie[]).map((c) => [
            c,
            <>
              <Illustration nom={CATEGORIES_SORTIE[c].icone} />
              {CATEGORIES_SORTIE[c].nom}
            </>,
          ])}
          changer={setCategorie}
        />
        <div class="ligne-champs">
          <Champ id="sortie-date" libelle="Date (facultatif)">
            <input
              id="sortie-date"
              class="champ"
              type="date"
              value={date}
              onInput={(e) => setDate(e.currentTarget.value)}
            />
          </Champ>
          <Champ id="sortie-lieu" libelle="Où">
            <input
              id="sortie-lieu"
              class="champ"
              value={lieu}
              placeholder="Cinéma…"
              onInput={(e) => setLieu(e.currentTarget.value)}
            />
          </Champ>
        </div>
        <Choix
          nom="sortie-billet"
          legende="Billets"
          valeur={billet}
          options={[
            ['aucun', 'Pas besoin'],
            ['a-acheter', 'À acheter'],
            ['achete', 'Achetés'],
          ]}
          changer={setBillet}
        />
        {billet === 'a-acheter' && (
          <Champ id="sortie-achat" libelle="Rappel : acheter les billets avant le">
            <input
              id="sortie-achat"
              class="champ"
              type="date"
              value={achatAvant || proposee}
              onInput={(e) => setAchatAvant(e.currentTarget.value)}
            />
          </Champ>
        )}
        {sortie && (
          <label class="case-a-cocher">
            <input type="checkbox" checked={vu} onChange={(e) => setVu(e.currentTarget.checked)} />
            <span>Déjà vu</span>
          </label>
        )}
        <Boutons
          supprimer={
            sortie
              ? () => {
                  void supprimerArticle(sortie);
                  fermer();
                }
              : undefined
          }
        />
      </form>
    </Feuille>
  );
}

function MenuAjout() {
  const listeSorties = listes.value.find((l) => l.type === 'sorties');
  const compte = fiches.value.find((f) => f.type === 'compte');
  const choix: readonly (readonly [string, string, string, TypeFeuille | 'article'])[] = [
    ['shopping-cart', 'Article', 'Sur la liste de courses', 'article'],
    ['check-mark-button', 'Tâche', 'Avec date, rappel, répétition', { type: 'tache' }],
    ['card-index-dividers', 'Fiche', 'Maison, voiture, enfant, animal, compte', { type: 'fiche' }],
    ['desert-island', 'Projet', 'Voyage, travaux, événement', { type: 'projet' }],
    [
      'clapper-board',
      'À voir',
      'Film, spectacle, soirée, billets',
      listeSorties
        ? { type: 'sortie', listeId: listeSorties.id }
        : { type: 'liste', defauts: { nom: 'À voir', type: 'sorties' } },
    ],
    [
      'money-bag',
      'Virement',
      'Rappel récurrent avec montant',
      {
        type: 'tache',
        defauts: {
          titre: compte ? `Virement vers ${compte.nom.toLowerCase()}` : 'Virement',
          assignation: 'nous',
          recurrence: { type: 'calendaire', unite: 'mois', intervalle: 1 },
          ficheId: compte?.id,
        },
      },
    ],
  ];
  return (
    <Feuille titre="Ajouter">
      <div class="menu-ajout">
        {choix.map(([icone, titre, sous, action]) => (
          <button
            key={titre}
            type="button"
            onClick={() => {
              if (action === 'article') {
                fermer();
                location.hash = '#/courses';
                requestAnimationFrame(() => document.getElementById('saisie-article')?.focus());
              } else ouvrir(action);
            }}
          >
            <Illustration nom={icone} />
            <strong>{titre}</strong>
            <span>{sous}</span>
          </button>
        ))}
      </div>
    </Feuille>
  );
}

/** Trier une liste (enregistré dans la liste) ou les tâches (dans le foyer) : partagé (spec 010). */
function FormTri({ liste }: { liste?: Liste | undefined }) {
  const triListe = liste ? (liste.tri ?? (liste.type === 'courses' ? 'rayon' : 'ajout')) : undefined;
  const [articles, setArticles] = useState<TriArticles>(triListe ?? 'rayon');
  const [taches, setTaches] = useState<TriTaches>(triTaches.value);
  const optionsArticles = (Object.keys(LIBELLES_TRI_ARTICLES) as TriArticles[])
    .filter((t) => liste?.type === 'courses' || t !== 'rayon')
    .map((t) => [t, LIBELLES_TRI_ARTICLES[t]] as const);
  const optionsTaches = (Object.keys(LIBELLES_TRI_TACHES) as TriTaches[]).map(
    (t) => [t, LIBELLES_TRI_TACHES[t]] as const,
  );
  return (
    <Feuille titre={liste ? `Trier « ${liste.nom} »` : 'Trier les tâches'}>
      <form
        class="formulaire"
        onSubmit={(e) => {
          e.preventDefault();
          void (liste ? changerTriListe(liste, articles) : changerTriTaches(taches));
          fermer();
        }}
      >
        {liste ? (
          <Choix
            nom="tri"
            legende="Ordre"
            valeur={articles}
            options={optionsArticles}
            changer={setArticles}
          />
        ) : (
          <Choix nom="tri" legende="Ordre" valeur={taches} options={optionsTaches} changer={setTaches} />
        )}
        <p class="aide">
          Partagé avec tout le foyer.
          {liste
            ? ' « Libre » : réorganisez ensuite avec « Réorganiser » dans le menu.'
            : ' Vaut aussi pour les tâches des fiches et des projets.'}
        </p>
        <Boutons />
      </form>
    </Feuille>
  );
}

/** La feuille ouverte, s’il y en a une. */
export function Feuilles() {
  const f = feuille.value;
  if (!f) return null;
  switch (f.type) {
    case 'ajout':
      return <MenuAjout />;
    case 'tache':
      return <FormTache tache={f.tache} defauts={f.defauts} />;
    case 'faitPar':
      return <FormFaitPar key={`${f.tacheId}-${f.index}`} tacheId={f.tacheId} index={f.index} />;
    case 'liste':
      return <FormListe liste={f.liste} defauts={f.defauts} />;
    case 'article':
      return <FormArticle article={f.article} />;
    case 'sortie':
      return <FormSortie listeId={f.listeId} sortie={f.sortie} />;
    case 'fiche':
      return <FormFiche fiche={f.fiche} />;
    case 'sante':
      return <FormSante fiche={f.fiche} />;
    case 'km':
      return <FormKm fiche={f.fiche} />;
    case 'entree':
      return <FormEntree ficheId={f.ficheId} entree={f.entree} />;
    case 'projet':
      return <FormProjet projet={f.projet} />;
    case 'depense':
      return <FormDepense projetId={f.projetId} depense={f.depense} />;
    case 'foyer':
      return <FormFoyer />;
    case 'tri':
      return <FormTri liste={f.liste} />;
  }
}

/**
 * Premier lancement : votre prénom, puis « Ajouter une personne » autant de fois que le foyer
 * compte de membres (conjoint, ado, colocataires…), six au plus (spec 007).
 */
export function FormAccueil() {
  const [moiNom, setMoiNom] = useState('');
  const [autresNoms, setAutresNoms] = useState<string[]>([]);
  useCurseurSurAjout(autresNoms.length, () => `accueil-autre-${autresNoms.length - 1}`);
  const [nom, setNom] = useState('');
  const [dev, setDev] = useState<'XPF' | 'EUR'>('XPF');
  return (
    <form
      class="formulaire"
      onSubmit={(e) => {
        e.preventDefault();
        if (moiNom.trim()) void creerFoyer(nom, [moiNom, ...autresNoms], dev);
      }}
    >
      <Champ id="accueil-moi" libelle="Votre prénom">
        <input
          id="accueil-moi"
          class="champ"
          required
          autoComplete="given-name"
          value={moiNom}
          onInput={(e) => setMoiNom(e.currentTarget.value)}
        />
      </Champ>
      {autresNoms.map((v, i) => (
        <div key={i} class="ligne-personne">
          <Champ id={`accueil-autre-${i}`} libelle={`Prénom de la personne ${i + 2}`}>
            <input
              id={`accueil-autre-${i}`}
              class="champ"
              value={v}
              onInput={(e) => setAutresNoms(autresNoms.map((x, j) => (j === i ? e.currentTarget.value : x)))}
            />
          </Champ>
          <button
            type="button"
            class="bouton bouton-icone"
            aria-label={`Retirer ${v.trim() || `la personne ${i + 2}`}`}
            onClick={() => setAutresNoms(autresNoms.filter((_, j) => j !== i))}
          >
            <Icone nom="croix" />
          </button>
        </div>
      ))}
      {autresNoms.length < MEMBRES_MAX - 1 && (
        <button type="button" class="lien-bouton" onClick={() => setAutresNoms([...autresNoms, ''])}>
          <Icone nom="plus" />
          Ajouter une personne
        </button>
      )}
      <Champ id="accueil-foyer" libelle="Nom du foyer (facultatif)">
        <input
          id="accueil-foyer"
          class="champ"
          placeholder="Notre foyer"
          value={nom}
          onInput={(e) => setNom(e.currentTarget.value)}
        />
      </Champ>
      <Choix
        nom="accueil-devise"
        legende="Devise"
        valeur={dev}
        options={[
          ['XPF', 'Franc pacifique (F)'],
          ['EUR', 'Euro (€)'],
        ]}
        changer={setDev}
      />
      <button type="submit" class="bouton bouton-plein">
        Créer le foyer
      </button>
    </form>
  );
}
