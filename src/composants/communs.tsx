import type { ComponentChildren } from 'preact';
import { signal } from '@preact/signals';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { basculerTache, reporterTache } from '../app/actions';
import { aujourdhui, devise, fermer, kmParFiche, membres, nomRattachement, ouvrir } from '../app/etat';
import { Icone, type NomIcone } from '../app/icones';
import { LIBELLES_REPORT, quand, type Report } from '../domaine/dates';
import { formatMontant } from '../domaine/montants';
import { decrireRecurrence } from '../domaine/recurrence';
import { avancementEtapes, kmRestants } from '../domaine/taches';
import type { Assignation, Tache } from '../domaine/types';

const INSECABLE = '\u00a0';
const milliers = (n: number) => n.toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ');

export function Avatar({ pour, classe = '' }: { pour: Assignation | undefined; classe?: string }) {
  if (pour === 'nous') {
    // Au-delà de deux, les initiales ne tiendraient plus : « Tous ».
    const ms = membres.value;
    const initiales = ms.length > 2 ? 'Tous' : ms.map((m) => m.nom.charAt(0).toUpperCase()).join('+') || '2';
    return (
      <span class={`avatar nous ${classe}`}>
        <span aria-hidden="true">{initiales}</span>
        <span class="vh">{ms.length > 2 ? 'Pour tout le monde' : 'Pour vous deux'}</span>
      </span>
    );
  }
  if (pour === 'libre')
    return (
      <span class={`avatar libre ${classe}`}>
        <span aria-hidden="true">?</span>
        <span class="vh">Au premier libre</span>
      </span>
    );
  const m = membres.value.find((x) => x.id === pour);
  if (!m) return null;
  return (
    <span class={`avatar ${m.couleur} ${classe}`}>
      <span aria-hidden="true">{m.nom.charAt(0).toUpperCase()}</span>
      <span class="vh">Pour {m.nom}</span>
    </span>
  );
}

/** Feuille modale (en bas sur téléphone, au centre sur ordinateur). Échap ou « Fermer » la referment. */
export function Feuille({ titre, children }: { titre: string; children: ComponentChildren }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} class="feuille" aria-labelledby="titre-feuille" onClose={fermer}>
      <div class="feuille-tete">
        <h2 id="titre-feuille">{titre}</h2>
        <button
          type="button"
          class="bouton bouton-icone"
          aria-label="Fermer"
          onClick={() => ref.current?.close()}
        >
          <Icone nom="croix" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function BlocTete({
  titre,
  id,
  children,
}: {
  titre: string;
  id: string;
  children?: ComponentChildren;
}) {
  return (
    <div class="bloc-tete">
      <h2 id={id}>{titre}</h2>
      {children}
    </div>
  );
}

export function Vide({ children }: { children: ComponentChildren }) {
  return <p class="vide">{children}</p>;
}

export function Retour({ href, libelle }: { href: string; libelle: string }) {
  return (
    <a class="retour" href={href}>
      <Icone nom="chevronGauche" />
      {libelle}
    </a>
  );
}

/**
 * Une tâche dans une liste : case à cocher, titre et détails (ouvre la tâche), avatar (spec 009).
 * Glisser vers la droite la termine, vers la gauche propose de la reporter.
 */
export function LigneTache({ tache, avecRattachement = true }: { tache: Tache; avecRattachement?: boolean }) {
  const auj = aujourdhui.value;
  const [reports, setReports] = useState(false);
  const { decalage, gestes } = useGlisser(
    tache.faite ? undefined : () => void basculerTache(tache, auj),
    tache.faite ? undefined : () => setReports(true),
  );
  const details: ComponentChildren[] = [];
  if (tache.echeance) {
    const texte = quand(tache.echeance, auj);
    details.push(
      <span class={tache.echeance < auj && !tache.faite ? 'retard' : undefined}>
        {texte}
        {tache.heure ? ` à ${tache.heure.replace(':', ' h ')}` : ''}
      </span>,
    );
  }
  const km = tache.ficheId ? kmRestants(tache, kmParFiche.value[tache.ficheId]) : undefined;
  if (km !== undefined)
    details.push(
      <span class={km <= 0 ? 'retard' : undefined}>
        {km <= 0 ? `Dépassé de ${milliers(-km)} km` : `Dans ${milliers(km)} km`}
      </span>,
    );
  else if (tache.echeanceKm !== undefined) details.push(<span>À {milliers(tache.echeanceKm)} km</span>);
  if (tache.recurrence)
    details.push(
      <span>
        <Icone nom="repeter" />
        {decrireRecurrence(tache.recurrence)}
      </span>,
    );
  if (tache.montant !== undefined) details.push(<span>{formatMontant(tache.montant, devise.value)}</span>);
  const rattache = avecRattachement ? nomRattachement(tache) : undefined;
  if (rattache) details.push(<span>{rattache}</span>);
  if (tache.sante)
    details.push(
      <span>
        <Icone nom="cadenas" />
        Santé chiffrée
      </span>,
    );
  const etapes = avancementEtapes(tache);
  if (etapes) details.push(<span>{`${etapes.faites} sur ${etapes.total} étapes`}</span>);
  if (tache.faite)
    details.push(<span>Fait le {tache.faite.le.split('-').reverse().slice(0, 2).join('/')}</span>);

  return (
    <li
      class={`tache${tache.faite ? ' faite' : ''}${decalage ? ' glisse' : ''}`}
      data-sens={decalage > 0 ? 'droite' : decalage < 0 ? 'gauche' : undefined}
      style={decalage ? { transform: `translateX(${decalage}px)` } : undefined}
      {...gestes}
    >
      <button
        class="case"
        type="button"
        aria-pressed={tache.faite ? 'true' : 'false'}
        aria-label={`${tache.faite ? 'Rouvrir' : 'Terminer'}${INSECABLE}: ${tache.titre}`}
        onClick={() => void basculerTache(tache, auj)}
      >
        <Icone nom="valider" />
      </button>
      <button class="tache-corps" type="button" onClick={() => ouvrir({ type: 'tache', tache })}>
        <span class="tache-titre">{tache.titre}</span>
        {details.length > 0 && <span class="tache-meta">{details}</span>}
      </button>
      <span class="tache-fin">
        <Avatar pour={tache.assignation} />
      </span>
      {reports && (
        <div class="reports" role="group" aria-label={`Reporter : ${tache.titre}`}>
          {(Object.keys(LIBELLES_REPORT) as Report[]).map((r) => (
            <button
              key={r}
              type="button"
              class="bouton bouton-petit"
              onClick={() => {
                setReports(false);
                void reporterTache(tache, r, auj);
              }}
            >
              {LIBELLES_REPORT[r]}
            </button>
          ))}
          <button
            type="button"
            class="bouton bouton-petit bouton-icone"
            aria-label="Fermer"
            onClick={() => setReports(false)}
          >
            <Icone nom="croix" />
          </button>
        </div>
      )}
    </li>
  );
}

/** Crayon visible au bout d’une ligne : « Modifier : <nom> » pour les lecteurs d’écran. */
export function BoutonModifier({ nom, onClick }: { nom: string; onClick: () => void }) {
  return (
    <button
      type="button"
      class="bouton-modifier"
      aria-label={`Modifier${INSECABLE}: ${nom}`}
      onClick={onClick}
    >
      <Icone nom="crayon" />
    </button>
  );
}

export function ListeTaches({
  taches,
  avecRattachement = true,
}: {
  taches: Tache[];
  avecRattachement?: boolean;
}) {
  return (
    <ul class="taches">
      {taches.map((t) => (
        <LigneTache key={t.id} tache={t} avecRattachement={avecRattachement} />
      ))}
    </ul>
  );
}

const SEUIL_GLISSER = 80;

/**
 * Glisser une ligne au doigt (ou à la souris) : vers la droite au-delà du seuil, `droite` ; vers la
 * gauche, `gauche`. Le défilement vertical reste au navigateur (`touch-action: pan-y`) ; le clic qui
 * suit un glissement est ignoré.
 */
function useGlisser(droite?: () => void, gauche?: () => void) {
  const [decalage, setDecalage] = useState(0);
  const depart = useRef<{ x: number; y: number; glisse: boolean } | undefined>(undefined);
  const ignorerClic = useRef(false);
  const actif = !!(droite || gauche);
  const fin = () => {
    const d = depart.current;
    depart.current = undefined;
    setDecalage(0);
    if (!d?.glisse) return;
    ignorerClic.current = true;
    setTimeout(() => (ignorerClic.current = false), 300);
  };
  return {
    decalage,
    gestes: actif
      ? {
          onPointerDown: (e: PointerEvent) => {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            depart.current = { x: e.clientX, y: e.clientY, glisse: false };
          },
          onPointerMove: (e: PointerEvent) => {
            const d = depart.current;
            if (!d) return;
            const dx = e.clientX - d.x;
            const dy = e.clientY - d.y;
            if (!d.glisse) {
              if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) depart.current = undefined;
              else if (Math.abs(dx) > 12) {
                d.glisse = true;
                try {
                  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                } catch {
                  // Pointeur déjà relâché : le glissement continue sans capture.
                }
              }
              return;
            }
            setDecalage(Math.max(gauche ? -120 : 0, Math.min(droite ? 120 : 0, dx)));
          },
          onPointerUp: (e: PointerEvent) => {
            const d = depart.current;
            const dx = d ? e.clientX - d.x : 0;
            if (d?.glisse && dx >= SEUIL_GLISSER) droite?.();
            else if (d?.glisse && dx <= -SEUIL_GLISSER) gauche?.();
            fin();
          },
          onPointerCancel: fin,
          onClickCapture: (e: Event) => {
            // Les boutons « Reporter » apparus après le glissement restent toujours actifs.
            if (!ignorerClic.current || (e.target as Element).closest('.reports')) return;
            ignorerClic.current = false;
            e.preventDefault();
            e.stopPropagation();
          },
        }
      : {},
  };
}

// ---------- Astuces affichées une fois, menu d’actions ----------
const CLE_ASTUCES = 'nid:astuces';

function lireAstuces(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(CLE_ASTUCES) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

const astucesVues = signal<string[]>(typeof localStorage === 'undefined' ? [] : lireAstuces());

/** Astuce affichée jusqu’à « Compris », retenue sur ce téléphone. */
export function Astuce({ cle, children }: { cle: string; children: ComponentChildren }) {
  if (astucesVues.value.includes(cle)) return null;
  return (
    <p class="aide astuce">
      <span>{children}</span>
      <button
        type="button"
        class="lien-bouton"
        onClick={() => {
          astucesVues.value = [...astucesVues.value, cle];
          try {
            localStorage.setItem(CLE_ASTUCES, JSON.stringify(astucesVues.value));
          } catch {
            // Stockage bloqué : l’astuce reviendra au prochain lancement.
          }
        }}
      >
        Compris
      </button>
    </p>
  );
}

export interface ElementMenu {
  libelle: string;
  icone: NomIcone;
  /** Lien (« #/catalogue/… ») ou geste. */
  href?: string;
  faire?: () => void;
}

/** Menu « Plus d’actions » (trois points) : Échap, un clic à côté ou un choix le referment. */
export function Menu({ libelle, elements }: { libelle: string; elements: readonly ElementMenu[] }) {
  const [ouvert, setOuvert] = useState(false);
  const id = useId();
  const racine = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ouvert) return;
    racine.current?.querySelector<HTMLElement>('.menu-liste a, .menu-liste button')?.focus();
    const dehors = (e: Event) => {
      if (!racine.current?.contains(e.target as Node)) setOuvert(false);
    };
    const touche = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOuvert(false);
      racine.current?.querySelector<HTMLElement>('.menu-bouton')?.focus();
    };
    document.addEventListener('pointerdown', dehors);
    document.addEventListener('keydown', touche);
    return () => {
      document.removeEventListener('pointerdown', dehors);
      document.removeEventListener('keydown', touche);
    };
  }, [ouvert]);
  return (
    <div class="menu" ref={racine}>
      <button
        type="button"
        class="bouton bouton-icone menu-bouton"
        aria-label={libelle}
        aria-expanded={ouvert ? 'true' : 'false'}
        aria-controls={id}
        onClick={() => setOuvert(!ouvert)}
      >
        <Icone nom="plusOptions" />
      </button>
      <ul class="menu-liste" id={id} hidden={!ouvert}>
        {elements.map((e) => (
          <li key={e.libelle}>
            {e.href ? (
              <a href={e.href} onClick={() => setOuvert(false)}>
                <Icone nom={e.icone} />
                {e.libelle}
              </a>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setOuvert(false);
                  e.faire?.();
                }}
              >
                <Icone nom={e.icone} />
                {e.libelle}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
