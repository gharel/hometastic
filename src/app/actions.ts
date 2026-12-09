import { analyserArticle, normaliser, produit, trouverProduit } from '../domaine/catalogue';
import { nouvelId } from '../domaine/id';
import { normaliserTitre } from '../domaine/durees';
import { habitudesCourantes } from '../domaine/habitudes';
import { membresDepuisPrenoms } from '../domaine/membres';
import {
  LIBELLES_TRI_ARTICLES,
  LIBELLES_TRI_TACHES,
  deplacer,
  positionArticle,
  positionTache,
  type TriArticles,
  type TriTaches,
} from '../domaine/tri';
import { bilanCourses, coursesEnCours, decrireBilan } from '../domaine/courses';
import { LIBELLES_REPORT, dateDeReport, type Report } from '../domaine/dates';
import { VALISE_DE_BASE, modelePour, nomValise, preparatifsVoyage, tachesDuModele } from '../domaine/modeles';
import { attribuerPassage, rouvrirTache, terminerTache } from '../domaine/recurrence';
import { dateAchatBillets, devinerCategorie } from '../domaine/sorties';
import type {
  Article,
  Depense,
  Entree,
  Fiche,
  Foyer,
  Habitude,
  IdMembre,
  Liste,
  Projet,
  Tache,
} from '../domaine/types';
import {
  annoncer,
  articles,
  choisirMembre,
  depenses,
  depot,
  entrees,
  fiches,
  foyer,
  habitudes,
  listes,
  membres,
  moi,
  ouvrir,
  taches,
} from './etat';
import { etatSynchro } from '../donnees/synchro/synchro';
import { alerteAjouts, alerteDebutCourses, alerteFinCourses } from '../domaine/alertes';
import { alertesPossibles, creerRegroupeur, envoyerAlerte } from '../donnees/synchro/alertes';

/** Ce téléphone est celui de ce membre ; son enregistrement pour les notifications suit (spec 011). */
export async function choisirMembreDuTelephone(id: string) {
  choisirMembre(id);
  try {
    const { changerMembreAppareil } = await import('../donnees/synchro/notifications');
    await changerMembreAppareil(id);
  } catch {
    // Hors ligne : Firestore enverra le changement au retour du réseau, ou au prochain réglage.
  }
}

/** Ajouts d’articles annoncés au foyer, regroupés : 2 minutes après le dernier, ou en arrière-plan (spec 011). */
const ajoutsAAnnoncer = creerRegroupeur<Liste>((liste, noms) => {
  const alerte = alerteAjouts(moi.value?.nom, liste, noms);
  if (alerte) void envoyerAlerte(alerte, moi.value?.id);
}, 120_000);
if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') ajoutsAAnnoncer.vider();
  });

const maintenant = () => new Date().toISOString();
/** « Tâche enregistrée sur ce téléphone », ou « Tâche enregistrée » quand le foyer est partagé. */
const enregistre = (quoi: string, feminin = false) =>
  `${quoi} enregistré${feminin ? 'e' : ''}${['indisponible', 'locale'].includes(etatSynchro.value) ? ' sur ce téléphone' : ''}`;

// ---------- Foyer ----------
/** Crée le foyer ; le premier prénom est celui de la personne qui tient ce téléphone (spec 007). */
export async function creerFoyer(nom: string, prenoms: readonly string[], devise: Foyer['devise']) {
  const membres = membresDepuisPrenoms(prenoms, nouvelId);
  const m1 = membres[0];
  if (!m1) return;
  choisirMembre(m1.id);
  const creeLe = maintenant();
  await depot().mettre('listes', { id: nouvelId(), nom: 'Supermarché', type: 'courses', ordre: 0, creeLe });
  await depot().mettre('listes', { id: nouvelId(), nom: 'À voir', type: 'sorties', ordre: 1, creeLe });
  await depot().mettre('fiches', { id: nouvelId(), type: 'maison', nom: 'Maison', infos: {}, creeLe });
  await depot().ecrireFoyer({ id: 'foyer', nom: nom.trim() || 'Notre foyer', membres, devise, creeLe });
}

/** Enregistre le foyer ; les tâches des personnes retirées passent « au premier libre ». */
export async function modifierFoyer(foyer: Foyer, retires: readonly IdMembre[] = []) {
  for (const t of taches.value)
    if (retires.includes(t.assignation)) await depot().mettre('taches', { ...t, assignation: 'libre' });
  await depot().ecrireFoyer(foyer);
  annoncer('Foyer mis à jour');
}

// ---------- Liste ----------
export async function enregistrerListe(liste: Liste) {
  await depot().mettre('listes', liste);
  annoncer(enregistre(`Liste « ${liste.nom} »`, true));
}

export async function supprimerListe(liste: Liste) {
  for (const a of articles.value.filter((a) => a.listeId === liste.id))
    await depot().supprimer('articles', a.id);
  await depot().supprimer('listes', liste.id);
  annoncer(`Liste « ${liste.nom} » supprimée`);
}

export const nouvelleListe = (defauts: Partial<Liste> = {}): Liste => ({
  id: nouvelId(),
  nom: '',
  type: 'courses',
  ordre: listes.value.length,
  creeLe: maintenant(),
  ...defauts,
});

/** Ajoute un article saisi (« 2 l lait »). Un article déjà acheté revient sur la liste au lieu d’être dupliqué. */
export async function ajouterArticle(
  listeId: string,
  saisie: string,
  produitId?: string,
): Promise<Article | undefined> {
  const { nom, precision } = analyserArticle(saisie);
  if (!nom) return undefined;
  const p = produitId ? produit(produitId) : trouverProduit(nom);
  const nomFinal = p?.nom ?? nom;
  const existant = articles.value.find(
    (a) =>
      a.listeId === listeId &&
      (p ? a.produitId === p.id : !a.produitId && normaliser(a.nom) === normaliser(nomFinal)),
  );
  if (existant && !existant.coche) {
    if (precision && precision !== existant.precision) {
      await depot().mettre('articles', { ...existant, precision });
      annoncer(`${nomFinal} : ${precision}`);
    } else annoncer(`${nomFinal} est déjà sur la liste`);
    return existant;
  }
  // Illustration et rayon choisis une fois pour ce nom : réappliqués à chaque ajout.
  const appris = foyer.value?.appris?.[normaliser(nomFinal)];
  const article: Article = {
    ...(existant ?? { id: nouvelId(), listeId }),
    nom: nomFinal,
    produitId: p?.id,
    icone: appris?.icone ?? existant?.icone,
    rayon: appris?.rayon ?? existant?.rayon,
    precision: precision ?? existant?.precision,
    ajoutePar: moi.value?.id,
    ajouteLe: maintenant(),
    coche: undefined,
  };
  await depot().mettre('articles', article);
  annoncer(`Sur la liste : ${nomFinal}`);
  const liste = listes.value.find((l) => l.id === listeId);
  if (liste?.type === 'courses' && alertesPossibles()) ajoutsAAnnoncer.ajouter(liste.id, liste, nomFinal);
  return article;
}

const COCHE: Record<Liste['type'], string> = { courses: 'Acheté', sorties: 'Vu', checklist: 'Coché' };

/** Coche un article ; « Annuler » le remet tel qu’il était (spec 008). */
export async function cocherArticle(article: Article, { annonce = true } = {}) {
  await depot().mettre('articles', {
    ...article,
    introuvable: undefined,
    coche: { par: moi.value?.id, le: maintenant() },
  });
  const type = listes.value.find((l) => l.id === article.listeId)?.type ?? 'courses';
  if (annonce)
    annoncer(`${COCHE[type]} : ${article.nom}`, {
      libelle: 'Annuler',
      faire: () => depot().mettre('articles', article),
    });
}

/** Mode magasin : « Pas trouvé » (ou l’inverse) ; l’article reste sur la liste. */
export async function marquerIntrouvable(article: Article, introuvable: boolean) {
  await depot().mettre('articles', { ...article, introuvable: introuvable ? maintenant() : undefined });
}

/** Remet des articles dans l’état d’avant (Annuler du mode magasin). */
export async function restaurerArticle(article: Article) {
  await depot().mettre('articles', article);
}

// ---------- Courses en magasin (spec 008) ----------
/** « Faire les courses » : mode magasin, visible des autres téléphones ; les « pas trouvé » d’avant s’effacent. */
export async function commencerCourses(liste: Liste) {
  // Quelqu’un d’autre est déjà en magasin : on garde son bandeau (pas de « pas trouvé » effacés).
  if (coursesEnCours(liste, Date.now()) && liste.enCourses?.par && liste.enCourses.par !== moi.value?.id)
    return;
  for (const a of articles.value.filter((a) => a.listeId === liste.id && a.introuvable))
    await depot().mettre('articles', { ...a, introuvable: undefined });
  const dejaEnCours = coursesEnCours(liste, Date.now()) && liste.enCourses?.par === moi.value?.id;
  await depot().mettre('listes', { ...liste, enCourses: { par: moi.value?.id, depuis: maintenant() } });
  if (!dejaEnCours && alertesPossibles())
    void envoyerAlerte(alerteDebutCourses(moi.value?.nom, liste), moi.value?.id);
}

/** « Courses terminées » : bilan gardé sur la liste et montré aux autres. */
export async function terminerCourses(liste: Liste) {
  const depuis = liste.enCourses?.depuis ?? maintenant();
  const bilan = bilanCourses(
    articles.value.filter((a) => a.listeId === liste.id),
    depuis,
    maintenant(),
    moi.value?.id,
  );
  // Durée réelle de la séance (spec 013), seulement si « Faire les courses » avait été lancé.
  const fin = maintenant();
  const minutes = liste.enCourses ? Math.round((Date.parse(fin) - Date.parse(depuis)) / 60_000) : 0;
  const seances =
    minutes >= 1
      ? [...(liste.seances ?? []), { par: moi.value?.id, le: fin, minutes: Math.min(120, minutes) }].slice(
          -60,
        )
      : liste.seances;
  await depot().mettre('listes', { ...liste, enCourses: undefined, dernieresCourses: bilan, seances });
  annoncer(`Courses terminées : ${decrireBilan(bilan)}`);
  if (alertesPossibles()) void envoyerAlerte(alerteFinCourses(moi.value?.nom, liste, bilan), moi.value?.id);
}

/** Quitter le mode magasin sans bilan (entré par erreur). */
export async function quitterCourses(liste: Liste) {
  await depot().mettre('listes', { ...liste, enCourses: undefined });
}

export async function decocherArticle(article: Article) {
  await depot().mettre('articles', {
    ...article,
    coche: undefined,
    ajoutePar: moi.value?.id,
    ajouteLe: maintenant(),
  });
}

export async function modifierArticle(article: Article) {
  await depot().mettre('articles', article);
}

/** Retient l’illustration et le rayon choisis pour ce nom d’article (partagé avec l’autre téléphone). */
export async function retenirHabillage(
  nom: string,
  habillage: { icone?: string | undefined; rayon?: string | undefined },
) {
  const f = foyer.value;
  if (!f) return;
  const cle = normaliser(nom);
  // Revenir à l’icône et au rayon d’origine efface ce qui avait été retenu.
  const autres = Object.entries(f.appris ?? {}).filter(([k]) => k !== cle);
  const garde =
    habillage.icone || habillage.rayon ? [[cle, { icone: habillage.icone, rayon: habillage.rayon }]] : [];
  await depot().ecrireFoyer({ ...f, appris: Object.fromEntries([...autres, ...garde]) });
}

export async function supprimerArticle(article: Article) {
  await depot().supprimer('articles', article.id);
  const tache = article.tacheId ? taches.value.find((t) => t.id === article.tacheId) : undefined;
  if (tache && !tache.faite) await depot().supprimer('taches', tache.id);
  annoncer(`${article.nom} retiré`, {
    libelle: 'Annuler',
    faire: async () => {
      await depot().mettre('articles', article);
      if (tache && !tache.faite) await depot().mettre('taches', tache);
    },
  });
}

// ---------- Liste « À voir » ----------
export async function ajouterSortie(listeId: string, texte: string) {
  const nom = texte.trim();
  if (!nom) return undefined;
  const sortie: Article = {
    id: nouvelId(),
    listeId,
    nom: nom.charAt(0).toUpperCase() + nom.slice(1),
    categorie: devinerCategorie(nom),
    billet: 'aucun',
    ajoutePar: moi.value?.id,
    ajouteLe: maintenant(),
  };
  await depot().mettre('articles', sortie);
  annoncer(`${sortie.nom} ajouté à voir`);
  return sortie;
}

/**
 * Enregistre une sortie. Billets « à acheter » : une tâche « Acheter les billets » est créée ou mise à jour
 * (échéance `achatAvant`) ; billets « achetés » : cette tâche est marquée faite.
 */
export async function enregistrerSortie(sortie: Article, achatAvant: string | undefined, aujourdhui: string) {
  let tacheId = sortie.tacheId;
  const tache = tacheId ? taches.value.find((t) => t.id === tacheId) : undefined;
  if (sortie.billet === 'a-acheter') {
    const base = tache ?? nouvelleTache({ assignation: moi.value?.id ?? 'nous' });
    tacheId = base.id;
    await depot().mettre('taches', {
      ...base,
      titre: `Acheter les billets : ${sortie.nom}`,
      echeance: achatAvant || dateAchatBillets(sortie.date, aujourdhui),
      faite: undefined,
    });
  } else if (tache && sortie.billet === 'achete' && !tache.faite) {
    await depot().mettre('taches', { ...tache, faite: { par: moi.value?.id, le: aujourdhui } });
  } else if (tache && sortie.billet === 'aucun' && !tache.faite) {
    await depot().supprimer('taches', tache.id);
    tacheId = undefined;
  }
  await depot().mettre('articles', { ...sortie, tacheId });
  annoncer(
    sortie.billet === 'a-acheter'
      ? `${sortie.nom} : rappel pour acheter les billets`
      : enregistre(`Sortie « ${sortie.nom} »`, true),
  );
}

/** Liste à cocher : tout remettre à zéro (valise d’un nouveau voyage). */
export async function toutDecocher(listeId: string) {
  for (const a of articles.value.filter((a) => a.listeId === listeId && a.coche))
    await depot().mettre('articles', { ...a, coche: undefined });
  annoncer('Tout est décoché');
}

// ---------- Tâche ----------
export const nouvelleTache = (defauts: Partial<Tache> = {}): Tache => ({
  id: nouvelId(),
  titre: '',
  assignation: moi.value?.id ?? 'nous',
  creeePar: moi.value?.id,
  creeeLe: maintenant(),
  historique: [],
  ...defauts,
});

export async function enregistrerTache(tache: Tache) {
  await depot().mettre('taches', tache);
  annoncer(enregistre('Tâche', true));
}

/** Termine (ou rouvre) une tâche ; « Annuler » remet la tâche, l’historique et la sortie liée comme avant. */
/** Coche ou décoche une tâche ; `qui` : ceux qui l’ont faite (le premier note le passage), sinon moi. */
export async function basculerTache(tache: Tache, aujourdhui: string, qui: readonly IdMembre[] = []) {
  if (tache.faite) {
    await depot().mettre('taches', rouvrirTache(tache));
    annoncer(`« ${tache.titre} » à refaire`);
    return;
  }
  let entreeId: string | undefined;
  const km = tache.ficheId ? fiches.value.find((f) => f.id === tache.ficheId)?.km?.valeur : undefined;
  const [par = moi.value?.id, ...avec] = qui;
  const suite = terminerTache(tache, aujourdhui, par, km, avec);
  await depot().mettre('taches', suite);
  // Un virement ou un paiement fait laisse une trace datée dans l’historique de la fiche.
  if (tache.ficheId && tache.montant !== undefined)
    await depot().mettre('entrees', {
      id: (entreeId = nouvelId()),
      ficheId: tache.ficheId,
      date: aujourdhui,
      titre: tache.titre,
      cout: tache.montant,
      sante: tache.sante,
      par,
    });
  // Billets achetés : la sortie liée passe à « acheté ».
  const sortie = articles.value.find((a) => a.tacheId === tache.id);
  if (sortie) await depot().mettre('articles', { ...sortie, billet: 'achete' });
  annoncer(
    tache.recurrence ? `« ${tache.titre} » fait, prochaine fois programmée` : `« ${tache.titre} » fait`,
    {
      libelle: 'Annuler',
      faire: async () => {
        await depot().mettre('taches', tache);
        if (entreeId) await depot().supprimer('entrees', entreeId);
        if (sortie) await depot().mettre('articles', sortie);
      },
    },
    // Faite à plusieurs (spec 014) : choisir qui a aidé, si personne n’a été indiqué.
    membres.value.length > 1 && !qui.length
      ? {
          libelle: 'À plusieurs ?',
          faire: () => {
            const t = taches.value.find((x) => x.id === tache.id);
            if (!t) return;
            ouvrir({ type: 'faitPar', tacheId: t.id, index: t.faite ? -1 : t.historique.length - 1 });
          },
        }
      : undefined,
  );
}

/** Réattribue un passage d’une tâche (spec 014). */
export async function attribuerTache(tache: Tache, index: number, qui: readonly IdMembre[]) {
  if (!qui.length) return;
  await depot().mettre('taches', attribuerPassage(tache, index, qui));
  const noms = qui.map((id) => membres.value.find((m) => m.id === id)?.nom ?? '').filter(Boolean);
  annoncer(`« ${tache.titre} » : fait par ${noms.join(' et ')}`);
}

/** Reporte une tâche (glisser vers la gauche) ; « Annuler » remet l’ancienne échéance. */
export async function reporterTache(tache: Tache, report: Report, aujourdhui: string) {
  await depot().mettre('taches', { ...tache, echeance: dateDeReport(report, aujourdhui) });
  annoncer(`« ${tache.titre} » reporté : ${LIBELLES_REPORT[report].toLowerCase()}`, {
    libelle: 'Annuler',
    faire: () => depot().mettre('taches', tache),
  });
}

export async function supprimerTache(tache: Tache) {
  await depot().supprimer('taches', tache.id);
  annoncer('Tâche supprimée');
}

// ---------- Fiche ----------
export const nouvelleFiche = (type: Fiche['type'] = 'maison'): Fiche => ({
  id: nouvelId(),
  type,
  nom: '',
  infos: {},
  creeLe: maintenant(),
});

/** Enregistre une fiche ; à la création, `avecModele` ajoute les échéances habituelles de son type. */
export async function enregistrerFiche(
  fiche: Fiche,
  avecModele = false,
  aujourdhui = maintenant().slice(0, 10),
) {
  await depot().mettre('fiches', fiche);
  const modele = avecModele ? modelePour(fiche.type, fiche.infos.genre) : undefined;
  if (modele) {
    const assignation = fiche.type === 'compte' ? 'nous' : (moi.value?.id ?? 'nous');
    for (const t of tachesDuModele(modele, aujourdhui, assignation, fiche.km?.valeur))
      await depot().mettre('taches', {
        ...nouvelleTache(),
        ...t,
        titre: fiche.type === 'animal' ? `${t.titre} (${fiche.nom})` : t.titre,
        ficheId: fiche.id,
      });
  }
  annoncer(
    modele
      ? `Fiche « ${fiche.nom} » créée avec ${
          modele.taches.length > 1
            ? `${modele.taches.length} échéances habituelles`
            : 'son échéance habituelle'
        }`
      : enregistre(`Fiche « ${fiche.nom} »`, true),
  );
}

/** Supprime une fiche et son historique ; ses tâches et listes restent, sans rattachement. */
export async function supprimerFiche(fiche: Fiche) {
  for (const e of entrees.value.filter((e) => e.ficheId === fiche.id))
    await depot().supprimer('entrees', e.id);
  for (const t of taches.value.filter((t) => t.ficheId === fiche.id))
    await depot().mettre('taches', { ...t, ficheId: undefined });
  for (const l of listes.value.filter((l) => l.ficheId === fiche.id))
    await depot().mettre('listes', { ...l, ficheId: undefined });
  await depot().supprimer('fiches', fiche.id);
  annoncer(`Fiche « ${fiche.nom} » supprimée`);
}

export async function releverKm(fiche: Fiche, valeur: number) {
  await depot().mettre('fiches', {
    ...fiche,
    km: { valeur, le: maintenant().slice(0, 10), par: moi.value?.id },
  });
  annoncer(enregistre('Kilométrage'));
}

export async function enregistrerEntree(entree: Entree) {
  await depot().mettre('entrees', entree);
  annoncer('Ajouté à l’historique');
}

export async function supprimerEntree(entree: Entree) {
  await depot().supprimer('entrees', entree.id);
  annoncer('Entrée supprimée');
}

// ---------- Projet ----------
export const nouveauProjet = (type: Projet['type'] = 'voyage'): Projet => ({
  id: nouvelId(),
  type,
  nom: '',
  archive: false,
  creeLe: maintenant(),
});

export async function enregistrerProjet(projet: Projet, avecPreparatifs = false, aujourdhui = '') {
  await depot().mettre('projets', projet);
  if (!avecPreparatifs) {
    annoncer(enregistre(`Projet « ${projet.nom} »`));
    return;
  }
  // Voyage : préparatifs avant le départ et une valise à cocher par personne (spec 009).
  const auj = aujourdhui || maintenant().slice(0, 10);
  const avecAnimaux = fiches.value.some((f) => f.type === 'animal');
  const preparatifs = preparatifsVoyage(projet.debut, auj, avecAnimaux);
  for (const t of preparatifs)
    await depot().mettre('taches', { ...nouvelleTache({ assignation: 'nous' }), ...t, projetId: projet.id });
  const membres = foyer.value?.membres ?? [];
  let ordre = listes.value.length;
  for (const m of membres) {
    const valise: Liste = {
      id: nouvelId(),
      nom: nomValise(m.nom, membres.length === 1),
      type: 'checklist',
      icone: 'valise',
      ordre: ordre++,
      creeLe: maintenant(),
      projetId: projet.id,
    };
    await depot().mettre('listes', valise);
    for (const nom of VALISE_DE_BASE)
      await depot().mettre('articles', {
        id: nouvelId(),
        listeId: valise.id,
        nom,
        ajoutePar: moi.value?.id,
        ajouteLe: maintenant(),
      });
  }
  const valises = membres.length > 1 ? `${membres.length} valises` : 'une valise';
  annoncer(`Projet « ${projet.nom} » créé avec ${preparatifs.length} préparatifs et ${valises}`);
}

/** Supprime un projet et ses dépenses ; ses tâches et listes restent, sans rattachement. */
export async function supprimerProjet(projet: Projet) {
  for (const d of depenses.value.filter((d) => d.projetId === projet.id))
    await depot().supprimer('depenses', d.id);
  for (const t of taches.value.filter((t) => t.projetId === projet.id))
    await depot().mettre('taches', { ...t, projetId: undefined });
  for (const l of listes.value.filter((l) => l.projetId === projet.id))
    await depot().mettre('listes', { ...l, projetId: undefined });
  await depot().supprimer('projets', projet.id);
  annoncer(`Projet « ${projet.nom} » supprimé`);
}

export async function enregistrerDepense(depense: Depense) {
  await depot().mettre('depenses', depense);
  annoncer(enregistre('Dépense', true));
}

export async function supprimerDepense(depense: Depense) {
  await depot().supprimer('depenses', depense.id);
  annoncer('Dépense supprimée');
}

// ---------- Tri et ordre libre (spec 010) ----------
/** Tri d’une liste, enregistré dans la liste : partagé avec les autres téléphones. */
export async function changerTriListe(liste: Liste, tri: TriArticles) {
  await depot().mettre('listes', { ...liste, tri });
  annoncer(`Tri : ${LIBELLES_TRI_ARTICLES[tri].toLowerCase()}`);
}

/** Tri des tâches, enregistré dans le foyer : partagé, pour À faire, les fiches et les projets. */
export async function changerTriTaches(tri: TriTaches) {
  const f = foyer.value;
  if (!f) return;
  await depot().ecrireFoyer({ ...f, triTaches: tri });
  annoncer(`Tri des tâches : ${LIBELLES_TRI_TACHES[tri].toLowerCase()}`);
}

/** Déplace un article dans l’ordre libre : une écriture, ou toute la liste si elle est renumérotée. */
export async function deplacerArticle(dansLOrdre: readonly Article[], id: string, vers: number) {
  const d = deplacer(
    dansLOrdre.map((a) => ({ id: a.id, position: positionArticle(a) })),
    id,
    vers,
  );
  for (const p of d.positions) {
    const a = dansLOrdre.find((x) => x.id === p.id);
    if (a) await depot().mettre('articles', { ...a, ordre: p.ordre });
  }
}

export async function deplacerTache(dansLOrdre: readonly Tache[], id: string, vers: number) {
  const d = deplacer(
    dansLOrdre.map((t) => ({ id: t.id, position: positionTache(t) })),
    id,
    vers,
  );
  for (const p of d.positions) {
    const t = dansLOrdre.find((x) => x.id === p.id);
    if (t) await depot().mettre('taches', { ...t, ordre: p.ordre });
  }
}

// ---------- Habitudes (spec 013) ----------
export async function enregistrerHabitude(habitude: Habitude) {
  await depot().mettre('habitudes', habitude);
}

export async function ajouterHabitude(titre: string, pour: Habitude['pour'] = 'tour', fois = 7) {
  const t = titre.trim();
  if (!t) return;
  await depot().mettre('habitudes', { id: nouvelId(), titre: t, pour, fois, creeeLe: maintenant() });
}

export async function retirerHabitude(habitude: Habitude) {
  await depot().supprimer('habitudes', habitude.id);
  annoncer(`${habitude.titre} retirée des habitudes`, {
    libelle: 'Annuler',
    faire: () => depot().mettre('habitudes', habitude),
  });
}

/** Remplit « Nos habitudes » avec les tâches courantes, sans doublon de nom. */
export async function proposerHabitudes() {
  const deja = new Set(habitudes.value.map((h) => normaliserTitre(h.titre)));
  const avecAnimal = fiches.value.some((f) => f.type === 'animal');
  const avecEnfant = fiches.value.some((f) => f.type === 'personne');
  const creeeLe = maintenant();
  for (const h of habitudesCourantes({ avecAnimal, avecEnfant }))
    if (!deja.has(normaliserTitre(h.titre)))
      await depot().mettre('habitudes', { id: nouvelId(), pour: 'tour', creeeLe, ...h });
}
