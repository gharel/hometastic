import { useState } from 'preact/hooks';
import { aujourdhui, autres, kmParFiche, membres, moi, ouvrir, taches } from '../app/etat';
import { Astuce, BlocTete, ListeTaches, Vide } from '../composants/communs';
import { libelleEnsemble } from '../domaine/membres';
import { ORDRE_GROUPES, TITRES_GROUPES, filtrer, regrouper, type Filtre } from '../domaine/taches';

export function AFaire() {
  const [filtre, setFiltre] = useState<Filtre>('tout');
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

  return (
    <section class="vue" aria-labelledby="titre-a-faire">
      <h1 id="titre-a-faire" tabIndex={-1}>
        À faire <span class="compte-titre">{aFaire}</span>
      </h1>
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
      {ORDRE_GROUPES.map((g) =>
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
