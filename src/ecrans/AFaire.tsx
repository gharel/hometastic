import { useState } from 'preact/hooks';
import { deplacerTache } from '../app/actions';
import { aujourdhui, autres, kmParFiche, membres, moi, ouvrir, taches, triTaches } from '../app/etat';
import { Icone } from '../app/icones';
import {
  Astuce,
  Avatar,
  BlocTete,
  CommandesReorg,
  ListeTaches,
  Menu,
  Vide,
  useReorganisation,
  type ElementMenu,
} from '../composants/communs';
import { quand } from '../domaine/dates';
import { trierTaches } from '../domaine/tri';
import type { Tache } from '../domaine/types';
import { libelleEnsemble } from '../domaine/membres';
import { ORDRE_GROUPES, TITRES_GROUPES, filtrer, regrouper, type Filtre } from '../domaine/taches';

/** Tâches dans l’ordre libre, à réorganiser par poignée ou flèches (spec 010). */
function ReorganiserTaches({ liste }: { liste: Tache[] }) {
  const { ordre, enCours, poignee } = useReorganisation(
    liste.map((t) => t.id),
    (id, vers) => void deplacerTache(liste, id, vers),
  );
  const parId = new Map(liste.map((t) => [t.id, t]));
  return (
    <ul class="taches reorganiser">
      {ordre.map((id, i) => {
        const t = parId.get(id);
        if (!t) return null;
        return (
          <li key={id} data-reorg={id} class={`tache${enCours === id ? ' deplace' : ''}`}>
            <span class="tache-corps">
              <span class="tache-titre">{t.titre}</span>
              {t.echeance && <span class="tache-meta">{quand(t.echeance, aujourdhui.value)}</span>}
            </span>
            <Avatar pour={t.assignation} />
            <CommandesReorg
              nom={t.titre}
              index={i}
              total={ordre.length}
              poignee={poignee(id)}
              deplacer={(vers) => void deplacerTache(liste, id, vers)}
            />
          </li>
        );
      })}
    </ul>
  );
}

export function AFaire() {
  const [filtre, setFiltre] = useState<Filtre>('tout');
  const [reorg, setReorg] = useState(false);
  const tri = triTaches.value;
  const libre = tri === 'libre';
  const visibles = filtrer(taches.value, filtre);
  const groupes = regrouper(visibles, aujourdhui.value, kmParFiche.value);
  const aFaire = ORDRE_GROUPES.reduce((n, g) => n + groupes[g].length, 0);
  const faites = visibles
    .filter((t) => t.faite)
    .sort((a, b) => (b.faite?.le ?? '').localeCompare(a.faite?.le ?? ''))
    .slice(0, 20);
  // Une ligne de filtres (spec 009) : Tout, Moi, puis les autres choix dans une liste.
  const moiId = moi.value?.id;
  const autresFiltres: (readonly [Filtre, string])[] = [
    ...autres.value.map((m) => [m.id, m.nom] as const),
    ['nous', libelleEnsemble(membres.value.length)],
    ['libre', 'Au premier libre'],
  ];
  const autreChoisi = filtre !== 'tout' && filtre !== moiId;
  // Hors tri par échéance : une seule liste, sans groupes (spec 010).
  const enListe =
    tri === 'echeance'
      ? []
      : trierTaches(
          visibles.filter((t) => !t.faite),
          tri,
        );
  const actions: ElementMenu[] = [
    { libelle: 'Trier', icone: 'repeter', faire: () => ouvrir({ type: 'tri' }) },
  ];
  if (libre) actions.push({ libelle: 'Réorganiser', icone: 'grille', faire: () => setReorg(true) });

  return (
    <section class="vue" aria-labelledby="titre-a-faire">
      <div class="titre-ligne">
        <h1 id="titre-a-faire" tabIndex={-1}>
          À faire <span class="compte-titre">{aFaire}</span>
        </h1>
        <Menu libelle="Actions des tâches" elements={actions} />
      </div>
      <div class="pilules filtres" role="group" aria-label="Filtrer les tâches">
        <button
          type="button"
          class="pilule"
          aria-pressed={filtre === 'tout' ? 'true' : 'false'}
          onClick={() => setFiltre('tout')}
        >
          Tout
        </button>
        {moiId && (
          <button
            type="button"
            class="pilule"
            aria-pressed={filtre === moiId ? 'true' : 'false'}
            onClick={() => setFiltre(moiId)}
          >
            Moi
          </button>
        )}
        <label class="vh" for="autre-filtre">
          Autre filtre
        </label>
        <select
          id="autre-filtre"
          class={`champ select-pilule${autreChoisi ? ' choisi' : ''}`}
          value={autreChoisi ? filtre : ''}
          onChange={(e) => setFiltre((e.currentTarget.value || 'tout') as Filtre)}
        >
          <option value="">Autre filtre…</option>
          {autresFiltres.map(([v, libelle]) => (
            <option key={v} value={v}>
              {libelle}
            </option>
          ))}
        </select>
      </div>
      {aFaire > 0 && (
        <Astuce cle="taches-glisser">
          Touchez une tâche pour la modifier. Glissez-la vers la droite pour la terminer, vers la gauche pour
          la reporter.
        </Astuce>
      )}
      {aFaire === 0 && (
        <div class="bloc">
          <Vide>
            Rien à faire{filtre === 'tout' ? '' : ' pour ce filtre'}.{' '}
            <button type="button" class="lien-bouton" onClick={() => ouvrir({ type: 'tache' })}>
              Ajouter une tâche
            </button>
          </Vide>
        </div>
      )}
      {tri !== 'echeance' && enListe.length > 0 && (
        <section class="bloc" aria-labelledby="g-toutes">
          <BlocTete titre="Tâches" id="g-toutes">
            {libre && reorg ? (
              <button type="button" class="lien-bouton" onClick={() => setReorg(false)}>
                <Icone nom="valider" />
                Terminer
              </button>
            ) : (
              <span class="mono">{enListe.length}</span>
            )}
          </BlocTete>
          {libre && reorg ? (
            <>
              <p class="aide astuce">
                Faites glisser une tâche par sa poignée, ou utilisez les flèches. L’ordre est partagé avec le
                foyer.
              </p>
              <ReorganiserTaches liste={enListe} />
            </>
          ) : (
            <ListeTaches taches={enListe} />
          )}
        </section>
      )}
      {tri === 'echeance' &&
        ORDRE_GROUPES.map((g) =>
          groupes[g].length ? (
            <section key={g} class="bloc" aria-labelledby={`g-${g}`}>
              <BlocTete titre={TITRES_GROUPES[g]} id={`g-${g}`}>
                <span class="mono">{groupes[g].length}</span>
              </BlocTete>
              <ListeTaches taches={groupes[g]} />
            </section>
          ) : null,
        )}
      {faites.length > 0 && (
        <details class="bloc repli">
          <summary>Faites récemment ({faites.length})</summary>
          <ListeTaches taches={faites} />
        </details>
      )}
    </section>
  );
}
