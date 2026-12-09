import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import {
  ajouterArticle,
  ajouterSortie,
  cocherArticle,
  commencerCourses,
  decocherArticle,
  marquerIntrouvable,
  quitterCourses,
  restaurerArticle,
  supprimerArticle,
  terminerCourses,
  deplacerArticle,
  toutDecocher,
} from '../app/actions';
import { articles, aujourdhui, fiches, listes, membres, moi, ouvrir, projets } from '../app/etat';
import { Icone, IconeArticle, Illustration } from '../app/icones';
import { iconeListe } from '../app/libelles';
import { estNouvelle, marquerVue } from '../app/nouveautes';
import {
  Astuce,
  BlocTete,
  BoutonModifier,
  CommandesReorg,
  IndiceGlisser,
  Menu,
  Vide,
  useGlisser,
  useReorganisation,
  type ElementMenu,
} from '../composants/communs';
import { trierArticles, type TriArticles } from '../domaine/tri';
import { RAYONS, analyserArticle, chercherProduits, rayonDe } from '../domaine/catalogue';
import { ajoutRecentDAutrui, bilanRecent, coursesEnCours, decrireBilan, nomRayon } from '../domaine/courses';
import { formatCourt, relatif } from '../domaine/dates';
import { CATEGORIES_SORTIE, rangerSorties } from '../domaine/sorties';
import type { Article, Liste } from '../domaine/types';

/**
 * Appui long (ou clic droit) sur une tuile : ouvre la modification au lieu de cocher.
 * La feuille s’ouvre au relâcher, pas pendant l’appui : sur iPhone, le doigt encore posé
 * toucherait sinon la feuille qui vient de s’ouvrir.
 */
function useAppuiLong(action: () => void) {
  const minuterie = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const arme = useRef(false);
  const declenche = useRef(false);
  const relacher = (e: Event) => {
    clearTimeout(minuterie.current);
    (e.currentTarget as HTMLElement).classList.remove('appui-long');
  };
  return {
    declenche,
    gestes: {
      onPointerDown: (e: Event) => {
        declenche.current = false;
        arme.current = false;
        clearTimeout(minuterie.current);
        const tuile = e.currentTarget as HTMLElement;
        minuterie.current = setTimeout(() => {
          arme.current = true;
          tuile.classList.add('appui-long');
        }, 450);
      },
      onPointerUp: (e: Event) => {
        relacher(e);
        if (!arme.current) return;
        arme.current = false;
        declenche.current = true;
        action();
      },
      onPointerLeave: (e: Event) => {
        relacher(e);
        arme.current = false;
      },
      onPointerCancel: (e: Event) => {
        relacher(e);
        arme.current = false;
      },
      onContextMenu: (e: Event) => {
        e.preventDefault();
        relacher(e);
        arme.current = false;
        declenche.current = true;
        action();
      },
    },
  };
}

function Tuile({
  article,
  surListe,
  edition,
  magasin = false,
  retenir,
}: {
  article: Article;
  surListe: boolean;
  edition: boolean;
  magasin?: boolean;
  /** Mode magasin : garde l’état d’avant le geste pour « Annuler ». */
  retenir?: (avant: Article) => void;
}) {
  // Nom accessible = texte visible (WCAG 2.5.3), complété par le rayon et l’action en texte masqué.
  const action = edition ? 'modifier' : surListe ? 'cocher' : 'remettre sur la liste';
  const { declenche, gestes } = useAppuiLong(() => ouvrir({ type: 'article', article }));
  const par =
    surListe && ajoutRecentDAutrui(article, moi.value?.id, Date.now())
      ? membres.value.find((m) => m.id === article.ajoutePar)
      : undefined;
  const introuvable = surListe && !!article.introuvable;
  // L’anneau s’éteint 20 secondes après la première vue, ou au changement de page ; l’avatar reste.
  const anneau = !!par && estNouvelle(article.id);
  useEffect(() => {
    if (par) marquerVue(article.id);
  }, [par, article.id]);
  return (
    <li class={magasin ? 'tuile-magasin' : undefined}>
      <button
        type="button"
        class={`tuile ${surListe ? 'sur-liste' : 'recente'}${anneau ? ' nouvelle' : ''}${introuvable ? ' introuvable' : ''}`}
        data-article={article.nom}
        {...gestes}
        onClick={() => {
          if (declenche.current) {
            declenche.current = false;
            return;
          }
          if (edition) ouvrir({ type: 'article', article });
          else if (surListe) {
            retenir?.(article);
            void cocherArticle(article, { annonce: !magasin });
          } else void decocherArticle(article);
        }}
      >
        <IconeArticle article={article} />
        {edition && (
          <span class="tuile-crayon" aria-hidden="true">
            <Icone nom="crayon" />
          </span>
        )}
        <span class="tuile-nom">{article.nom}</span>
        {article.precision && <span class="tuile-precision">{article.precision}</span>}
        {introuvable ? (
          <span class="drapeau">Pas trouvé</span>
        ) : (
          article.urgent && surListe && <span class="drapeau">Urgent</span>
        )}
        {par && (
          <span class={`avatar par ${par.couleur}`} aria-hidden="true">
            {par.nom.charAt(0).toUpperCase()}
          </span>
        )}
        <span class="vh">
          {surListe ? `, ${nomRayon(article)}` : ''}
          {par ? `, ajouté par ${par.nom}` : ''}, {action}
        </span>
      </button>
      {magasin && (
        <button
          type="button"
          class="pas-trouve"
          aria-pressed={introuvable ? 'true' : 'false'}
          aria-label={`Pas trouvé : ${article.nom}`}
          onClick={() => {
            retenir?.(article);
            void marquerIntrouvable(article, !introuvable);
          }}
        >
          Pas trouvé
        </button>
      )}
    </li>
  );
}

/** Garde l’écran allumé tant que le mode magasin est ouvert (quand le téléphone le permet). */
function useEcranAllume() {
  useEffect(() => {
    type Verrou = { release: () => Promise<void> };
    const verrouillage = (
      navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<Verrou> } }
    ).wakeLock;
    if (!verrouillage) return;
    let verrou: Verrou | undefined;
    let fini = false;
    const demander = () => {
      if (fini || document.visibilityState !== 'visible') return;
      verrouillage
        .request('screen')
        .then((v) => (fini ? void v.release() : (verrou = v)))
        .catch(() => undefined);
    };
    demander();
    document.addEventListener('visibilitychange', demander);
    return () => {
      fini = true;
      document.removeEventListener('visibilitychange', demander);
      void verrou?.release().catch(() => undefined);
    };
  }, []);
}

/**
 * Mode magasin (spec 008) : grandes tuiles par rayon, achetés masqués, progression, « Annuler »
 * le dernier geste, « Pas trouvé », « Courses terminées ».
 */
function ModeMagasin({ liste, contenu }: { liste: Liste; contenu: Article[] }) {
  const [gestes, setGestes] = useState<Article[]>([]);
  useEcranAllume();
  const depuis = liste.enCourses?.depuis ?? '';
  const restants = contenu.filter((a) => !a.coche);
  const achetes = contenu.filter((a) => a.coche && a.coche.le >= depuis).length;
  const total = achetes + restants.length;
  const retenir = (a: Article) => setGestes((g) => [...g.slice(-19), a]);
  return (
    <>
      <div class="magasin" role="region" aria-label="Mode magasin">
        <div class="magasin-ligne">
          <span class="mono">{liste.nom} · en magasin</span>
          <span class="mono">
            {achetes} sur {total}
          </span>
        </div>
        <div class="progression" aria-hidden="true">
          <span style={{ width: `${total ? Math.round((achetes / total) * 100) : 0}%` }} />
        </div>
        <div class="magasin-ligne">
          <button
            type="button"
            class="bouton bouton-petit"
            disabled={!gestes.length}
            onClick={() => {
              const avant = gestes.at(-1);
              if (!avant) return;
              setGestes((g) => g.slice(0, -1));
              void restaurerArticle(avant);
            }}
          >
            Annuler
          </button>
          <button
            type="button"
            class="bouton bouton-petit bouton-acide"
            onClick={() => void terminerCourses(liste)}
          >
            Courses terminées
          </button>
        </div>
      </div>
      <section class="bloc" aria-labelledby="t-magasin">
        <h2 id="t-magasin" class="vh">
          À acheter, par rayon
        </h2>
        {restants.length === 0 ? (
          <Vide>Tout est acheté. Touchez « Courses terminées ».</Vide>
        ) : (
          RAYONS.map(([cle, titre]) => {
            const duRayon = restants
              .filter((a) => rayonDe(a) === cle)
              .sort(
                (a, b) =>
                  Number(!!a.introuvable) - Number(!!b.introuvable) || a.nom.localeCompare(b.nom, 'fr'),
              );
            if (!duRayon.length) return null;
            return (
              <section class="rayon" key={cle} aria-labelledby={`r-${cle}`}>
                <h3 id={`r-${cle}`}>
                  {titre} <span>{duRayon.length}</span>
                </h3>
                <ul class="tuiles" key={cleGrille(duRayon)}>
                  {duRayon.map((a) => (
                    <Tuile key={a.id} article={a} surListe edition={false} magasin retenir={retenir} />
                  ))}
                </ul>
              </section>
            );
          })
        )}
      </section>
      <p class="centre">
        <button type="button" class="lien-bouton" onClick={() => void quitterCourses(liste)}>
          Quitter le mode magasin sans terminer
        </button>
      </p>
    </>
  );
}

function SaisieArticle({ liste }: { liste: Liste }) {
  const [texte, setTexte] = useState('');
  const { nom } = analyserArticle(texte);
  const propositions = texte.trim().length >= 2 ? chercherProduits(nom, 6) : [];
  const ajouter = async (produitId?: string, nomProduit?: string) => {
    const envoye = texte;
    if (!envoye.trim() && !nomProduit) return;
    const { precision } = analyserArticle(envoye);
    const saisie = nomProduit ? `${precision ? `${precision.replace(/^x/, '')} ` : ''}${nomProduit}` : envoye;
    // Champ vidé tout de suite : l’article suivant peut être tapé sans attendre l’enregistrement
    // (vidé après coup, il effaçait ce qui avait été tapé entre-temps).
    setTexte('');
    const ajoute =
      liste.type === 'sorties'
        ? await ajouterSortie(liste.id, envoye)
        : await ajouterArticle(liste.id, saisie, produitId);
    if (!ajoute) setTexte((t) => t || envoye);
  };
  return (
    <div class="saisie-zone">
      <form
        class="saisie-article"
        onSubmit={(e) => {
          e.preventDefault();
          void ajouter();
        }}
      >
        <label class="vh" for="saisie-article">
          Ajouter un article
        </label>
        <input
          id="saisie-article"
          class="champ"
          autoComplete="off"
          enterKeyHint="done"
          placeholder={
            liste.type === 'courses'
              ? 'Ajouter (ex. 2 l lait)'
              : liste.type === 'sorties'
                ? 'Film, pièce, concert…'
                : 'Ajouter un élément'
          }
          value={texte}
          onInput={(e) => setTexte(e.currentTarget.value)}
        />
        <button type="submit" class="bouton bouton-plein bouton-icone-plein" aria-label="Ajouter">
          <Icone nom="plus" />
        </button>
      </form>
      {liste.type === 'courses' && propositions.length > 0 && (
        <ul class="propositions" aria-label="Suggestions du catalogue">
          {propositions.map((p) => (
            <li key={p.id}>
              <button type="button" class="proposition" onClick={() => void ajouter(p.id, p.nom)}>
                <IconeArticle article={{ produitId: p.id, nom: p.nom }} />
                {p.nom}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** « Hélène fait les courses », puis « Courses faites par Hélène : … » (pour les autres téléphones). */
/**
 * Clé d’une grille de tuiles : elle change quand un article entre, sort ou change de place, et la
 * grille est alors recréée. Safari sur iPhone gardait sinon l’ancienne hauteur d’une rangée qui
 * rapetisse (tuiles qui débordent sur la rangée suivante quand un article arrive).
 */
const cleGrille = (articles: readonly { id: string }[]) => articles.map((a) => a.id).join(',');

export function BandeauCourses({ liste }: { liste: Liste }) {
  const maintenant = Date.now();
  const nom = (id: string | undefined) =>
    id && id !== moi.value?.id ? membres.value.find((m) => m.id === id)?.nom : undefined;
  const enCours = coursesEnCours(liste, maintenant) ? nom(liste.enCourses?.par) : undefined;
  if (enCours)
    return (
      <p class="bandeau" role="status">
        <Icone nom="panier" />
        <span>
          <strong>{enCours} fait les courses</strong> ({liste.nom}) : ajoutez vite ce qui manque.
        </span>
      </p>
    );
  const bilan = bilanRecent(liste, maintenant);
  const par = nom(bilan?.par);
  if (!bilan || !par) return null;
  return (
    <p class="bandeau">
      <Icone nom="valider" />
      <span>
        <strong>Courses faites par {par}</strong> : {decrireBilan(bilan)}.
      </span>
    </p>
  );
}

/** Tri d’une liste : celui enregistré, sinon par rayon (courses) ou par date d’ajout (à cocher). */
export const triDe = (liste: Liste): TriArticles =>
  liste.tri ?? (liste.type === 'courses' ? 'rayon' : 'ajout');

/** Réorganiser à la main (ordre libre) : poignée et flèches sur chaque élément. */
function Reorganisation({ elements, tuiles }: { elements: Article[]; tuiles: boolean }) {
  const { ordre, enCours, poignee } = useReorganisation(
    elements.map((a) => a.id),
    (id, vers) => void deplacerArticle(elements, id, vers),
  );
  const parId = new Map(elements.map((a) => [a.id, a]));
  return (
    <ul class={tuiles ? 'tuiles reorganiser' : 'taches reorganiser'}>
      {ordre.map((id, i) => {
        const a = parId.get(id);
        if (!a) return null;
        return (
          <li key={id} data-reorg={id} class={`${tuiles ? '' : 'tache '}${enCours === id ? 'deplace' : ''}`}>
            {tuiles ? (
              <span class="tuile sur-liste">
                <IconeArticle article={a} />
                <span class="tuile-nom">{a.nom}</span>
                {a.precision && <span class="tuile-precision">{a.precision}</span>}
              </span>
            ) : (
              <span class="tache-corps">
                <span class="tache-titre">{a.nom}</span>
                {a.precision && <span class="tache-meta">{a.precision}</span>}
              </span>
            )}
            <CommandesReorg
              nom={a.nom}
              index={i}
              total={ordre.length}
              vertical={!tuiles}
              poignee={poignee(id)}
              deplacer={(vers) => void deplacerArticle(elements, id, vers)}
            />
          </li>
        );
      })}
    </ul>
  );
}

function BoutonTerminer({ faire }: { faire: () => void }) {
  return (
    <button type="button" class="lien-bouton" onClick={faire}>
      <Icone nom="valider" />
      Terminer
    </button>
  );
}

const AIDE_REORG =
  'Faites glisser un élément par sa poignée, ou utilisez les flèches. L’ordre est partagé avec le foyer.';

function VueCourses({
  liste,
  contenu,
  edition,
  setEdition,
  reorg,
  setReorg,
}: {
  liste: Liste;
  contenu: Article[];
  edition: boolean;
  setEdition: (v: boolean) => void;
  reorg: boolean;
  setReorg: (v: boolean) => void;
}) {
  const aAcheter = trierArticles(
    contenu.filter((a) => !a.coche),
    triDe(liste),
  );
  const recents = contenu
    .filter((a) => a.coche)
    .sort((a, b) => (b.coche?.le ?? '').localeCompare(a.coche?.le ?? ''))
    .slice(0, 30);
  return (
    <>
      <BandeauCourses liste={liste} />
      <SaisieArticle liste={liste} />
      <section class="bloc" aria-labelledby="t-acheter">
        <BlocTete titre="À acheter" id="t-acheter">
          {reorg ? (
            <BoutonTerminer faire={() => setReorg(false)} />
          ) : edition ? (
            <BoutonTerminer faire={() => setEdition(false)} />
          ) : (
            aAcheter.length > 0 && (
              <button type="button" class="bouton bouton-petit" onClick={() => void commencerCourses(liste)}>
                <Icone nom="panier" />
                Faire les courses
              </button>
            )
          )}
        </BlocTete>
        {reorg ? (
          <p class="aide astuce">{AIDE_REORG}</p>
        ) : edition ? (
          <p class="aide astuce">
            Touchez un article pour changer son nom, sa quantité, son icône ou son rayon, ou pour le
            supprimer.
          </p>
        ) : (
          aAcheter.length > 0 && (
            <Astuce cle="courses-cocher">
              Touchez un article pour le cocher. Pour le changer : appui long sur l’article, ou « Modifier les
              articles » dans le menu.
            </Astuce>
          )
        )}
        {aAcheter.length === 0 ? (
          <Vide>Rien à acheter. Ajoutez un article ou touchez un récent.</Vide>
        ) : reorg ? (
          <Reorganisation elements={aAcheter} tuiles />
        ) : (
          <ul class={`tuiles${edition ? ' edition' : ''}`} key={cleGrille(aAcheter)}>
            {aAcheter.map((a) => (
              <Tuile key={a.id} article={a} surListe edition={edition} />
            ))}
          </ul>
        )}
      </section>
      {recents.length > 0 && !reorg && (
        <section class="bloc" aria-labelledby="t-recents">
          <BlocTete titre="Récents" id="t-recents">
            <span class="mono">Touchez pour remettre</span>
          </BlocTete>
          <ul class={`tuiles${edition ? ' edition' : ''}`} key={cleGrille(recents)}>
            {recents.map((a) => (
              <Tuile key={a.id} article={a} surListe={false} edition={edition} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function VueChecklist({
  liste,
  contenu,
  reorg,
  setReorg,
}: {
  liste: Liste;
  contenu: Article[];
  reorg: boolean;
  setReorg: (v: boolean) => void;
}) {
  // Les éléments cochés restent en bas ; chaque moitié suit le tri de la liste.
  const aFaire = trierArticles(
    contenu.filter((a) => !a.coche),
    triDe(liste),
  );
  const tries = [
    ...aFaire,
    ...trierArticles(
      contenu.filter((a) => a.coche),
      triDe(liste),
    ),
  ];
  const faits = contenu.filter((a) => a.coche).length;
  return (
    <>
      <SaisieArticle liste={liste} />
      <section class="bloc" aria-labelledby="t-elements">
        <BlocTete titre={`${faits} sur ${contenu.length}`} id="t-elements">
          {reorg ? (
            <BoutonTerminer faire={() => setReorg(false)} />
          ) : (
            faits > 0 && (
              <button type="button" class="lien-bouton" onClick={() => void toutDecocher(liste.id)}>
                Tout décocher
              </button>
            )
          )}
        </BlocTete>
        {reorg && <p class="aide astuce">{AIDE_REORG}</p>}
        {tries.length === 0 ? (
          <Vide>Liste vide. Ajoutez les éléments à préparer.</Vide>
        ) : reorg ? (
          <Reorganisation elements={aFaire} tuiles={false} />
        ) : (
          <ul class="taches">
            {tries.map((a) => (
              <LigneACocher key={a.id} article={a} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

/** Élément d’une liste à cocher : glisser à droite pour cocher, à gauche pour retirer (spec 012). */
function LigneACocher({ article: a }: { article: Article }) {
  const basculer = () => void (a.coche ? decocherArticle(a) : cocherArticle(a));
  const { decalage, gestes } = useGlisser(basculer, () => void supprimerArticle(a));
  return (
    <li
      class={`tache${a.coche ? ' faite' : ''}${decalage ? ' glisse' : ''}`}
      data-sens={decalage > 0 ? 'droite' : decalage < 0 ? 'gauche' : undefined}
      style={decalage ? { transform: `translateX(${decalage}px)` } : undefined}
      {...gestes}
    >
      <IndiceGlisser
        decalage={decalage}
        droite={{ icone: a.coche ? 'repeter' : 'valider', libelle: a.coche ? 'Décocher' : 'Cocher' }}
        gauche={{ icone: 'corbeille', libelle: 'Retirer' }}
      />
      <button
        type="button"
        class="case"
        aria-pressed={a.coche ? 'true' : 'false'}
        aria-label={`${a.coche ? 'Décocher' : 'Cocher'}\u00a0: ${a.nom}`}
        onClick={basculer}
      >
        <Icone nom="valider" />
      </button>
      <button type="button" class="tache-corps" onClick={() => ouvrir({ type: 'article', article: a })}>
        <span class="tache-titre">{a.nom}</span>
        {a.precision && <span class="tache-meta">{a.precision}</span>}
      </button>
      <BoutonModifier nom={a.nom} onClick={() => ouvrir({ type: 'article', article: a })} />
    </li>
  );
}

function LigneSortie({ sortie }: { sortie: Article }) {
  const auj = aujourdhui.value;
  const categorie = CATEGORIES_SORTIE[sortie.categorie ?? 'autre'];
  const details: ComponentChildren[] = [<span>{categorie.nom}</span>];
  if (sortie.date)
    details.push(
      <span>
        {formatCourt(sortie.date, auj)} ({relatif(sortie.date, auj).toLowerCase()})
      </span>,
    );
  if (sortie.lieu) details.push(<span>{sortie.lieu}</span>);
  if (sortie.billet === 'a-acheter' && !sortie.coche)
    details.push(<span class="etiquette-miel">Billets à acheter</span>);
  if (sortie.billet === 'achete') details.push(<span>Billets achetés</span>);
  return (
    <li class={`tache${sortie.coche ? ' faite' : ''}`}>
      <button
        type="button"
        class="case"
        aria-pressed={sortie.coche ? 'true' : 'false'}
        aria-label={`${sortie.coche ? 'Remettre à voir' : 'Marquer vu'}\u00a0: ${sortie.nom}`}
        onClick={() => void (sortie.coche ? decocherArticle(sortie) : cocherArticle(sortie))}
      >
        <Icone nom="valider" />
      </button>
      <button
        type="button"
        class="tache-corps"
        onClick={() => ouvrir({ type: 'sortie', listeId: sortie.listeId, sortie })}
      >
        <span class="tache-titre">{sortie.nom}</span>
        <span class="tache-meta">{details}</span>
      </button>
      <span class="tache-fin">
        <Illustration nom={categorie.icone} />
        <BoutonModifier
          nom={sortie.nom}
          onClick={() => ouvrir({ type: 'sortie', listeId: sortie.listeId, sortie })}
        />
      </span>
    </li>
  );
}

function VueSorties({ liste, contenu }: { liste: Liste; contenu: Article[] }) {
  const { prevues, unJour, vues } = rangerSorties(contenu);
  const groupes: readonly (readonly [string, string, Article[]])[] = [
    ['prevues', 'Prévu', prevues],
    ['un-jour', 'À voir un jour', unJour],
  ];
  return (
    <>
      <SaisieArticle liste={liste} />
      {prevues.length + unJour.length === 0 && (
        <div class="bloc">
          <Vide>Rien à voir pour l’instant. Ajoutez un film, une pièce, un concert, une soirée…</Vide>
        </div>
      )}
      {groupes.map(([cle, titre, sorties]) =>
        sorties.length ? (
          <section key={cle} class="bloc" aria-labelledby={`s-${cle}`}>
            <BlocTete titre={titre} id={`s-${cle}`}>
              <span class="mono">{sorties.length}</span>
            </BlocTete>
            <ul class="taches">
              {sorties.map((s) => (
                <LigneSortie key={s.id} sortie={s} />
              ))}
            </ul>
          </section>
        ) : null,
      )}
      {vues.length > 0 && (
        <details class="bloc repli">
          <summary>Déjà vu ({vues.length})</summary>
          <ul class="taches">
            {vues.map((s) => (
              <LigneSortie key={s.id} sortie={s} />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

const ORDRE_TYPES: Record<Liste['type'], number> = { courses: 0, sorties: 1, checklist: 2 };

export function Courses({ id }: { id?: string | undefined }) {
  const toutes = [...listes.value].sort((a, b) => ORDRE_TYPES[a.type] - ORDRE_TYPES[b.type]);
  const liste = toutes.find((l) => l.id === id) ?? toutes.find((l) => l.type === 'courses') ?? toutes[0];
  const contenu = liste ? articles.value.filter((a) => a.listeId === liste.id) : [];
  const restants = contenu.filter((a) => !a.coche).length;
  const rattache = liste?.ficheId
    ? fiches.value.find((f) => f.id === liste.ficheId)
    : liste?.projetId
      ? projets.value.find((p) => p.id === liste.projetId)
      : undefined;
  const [edition, setEdition] = useState(false);
  const [reorg, setReorg] = useState(false);
  useEffect(() => {
    setEdition(false);
    setReorg(false);
  }, [liste?.id]);
  // Mode magasin : ouvert par « Faire les courses » sur ce téléphone, gardé tant que les courses durent.
  const magasin =
    liste?.type === 'courses' &&
    coursesEnCours(liste, Date.now()) &&
    !!liste.enCourses?.par &&
    liste.enCourses.par === moi.value?.id;
  const actions: ElementMenu[] = [];
  if (liste) {
    actions.push({
      libelle: 'Modifier la liste',
      icone: 'reglages',
      faire: () => ouvrir({ type: 'liste', liste }),
    });
    if (liste.type !== 'sorties') {
      actions.push({ libelle: 'Trier', icone: 'repeter', faire: () => ouvrir({ type: 'tri', liste }) });
      if (triDe(liste) === 'libre')
        actions.push({
          libelle: 'Réorganiser',
          icone: 'grille',
          faire: () => {
            setEdition(false);
            setReorg(true);
          },
        });
    }
    if (liste.type === 'courses')
      actions.push(
        {
          libelle: 'Modifier les articles',
          icone: 'crayon',
          faire: () => {
            setReorg(false);
            setEdition(true);
          },
        },
        { libelle: 'Toutes les icônes du catalogue', icone: 'grille', href: `#/catalogue/${liste.id}` },
      );
  }
  actions.push({ libelle: 'Nouvelle liste', icone: 'plus', faire: () => ouvrir({ type: 'liste' }) });
  return (
    <section class={`vue${magasin ? ' mode-magasin' : ''}`} aria-labelledby="titre-courses">
      <div class="titre-ligne">
        <h1 id="titre-courses" tabIndex={-1}>
          {liste && liste.type !== 'courses' ? liste.nom : 'Courses'}
          {liste && <span class="compte-titre">{restants}</span>}
        </h1>
        {!magasin && <Menu libelle="Actions de la liste" elements={actions} />}
      </div>
      <div class="pilules" role="group" aria-label="Listes" data-hors-magasin>
        {toutes.map((l) => {
          const n = articles.value.filter((a) => a.listeId === l.id && !a.coche).length;
          return (
            <a
              key={l.id}
              class="pilule"
              href={`#/courses/${l.id}`}
              aria-current={l.id === liste?.id ? 'page' : undefined}
            >
              <Icone nom={iconeListe(l)} />
              {l.nom} {n}
            </a>
          );
        })}
      </div>
      {liste ? (
        <>
          {rattache && (
            <p class="doux lien-rattache" data-hors-magasin>
              Pour{' '}
              <a href={liste.ficheId ? `#/fiche/${liste.ficheId}` : `#/projet/${liste.projetId}`}>
                {rattache.nom}
              </a>
            </p>
          )}
          {magasin ? (
            <ModeMagasin key={liste.id} liste={liste} contenu={contenu} />
          ) : liste.type === 'courses' ? (
            <VueCourses
              key={liste.id}
              liste={liste}
              contenu={contenu}
              edition={edition}
              setEdition={setEdition}
              reorg={reorg}
              setReorg={setReorg}
            />
          ) : liste.type === 'sorties' ? (
            <VueSorties key={liste.id} liste={liste} contenu={contenu} />
          ) : (
            <VueChecklist key={liste.id} liste={liste} contenu={contenu} reorg={reorg} setReorg={setReorg} />
          )}
        </>
      ) : (
        <Vide>
          Aucune liste.{' '}
          <button type="button" class="lien-bouton" onClick={() => ouvrir({ type: 'liste' })}>
            Nouvelle liste
          </button>
        </Vide>
      )}
    </section>
  );
}
