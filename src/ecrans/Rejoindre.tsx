import { useState } from 'preact/hooks';
import { EnteteSimple } from '../app/EnteteSimple';
import { choisirMembreDuTelephone } from '../app/actions';
import { depot, foyer } from '../app/etat';
import { installation } from '../app/installation';
import { Icone } from '../app/icones';
import type { Membre } from '../domaine/types';
import { configFirebase, foyerRelie } from '../donnees/synchro/config';
import { decoderInvitation, encoderInvitation } from '../donnees/synchro/invitation';

/** Après avoir rejoint : on recharge pour lire le foyer partagé plutôt que les données locales. */
function recharger() {
  history.replaceState(null, '', '#/aujourdhui');
  location.reload();
}

function messageErreur(e: unknown): string {
  const code = (e as { code?: string } | null)?.code;
  if (code === 'permission-denied' || code === 'not-found')
    return 'Invitation refusée : ce lien n’est plus valable. Demandez-en un nouveau.';
  if (code === 'unavailable') return 'Pas de réseau : réessayez une fois connecté.';
  return e instanceof Error ? e.message : 'Impossible de rejoindre le foyer.';
}

/** Écran ouvert par le lien d’invitation (#/rejoindre/<code>), avec ou sans foyer sur ce téléphone. */
export function Rejoindre({ code }: { code: string }) {
  const [etat, setEtat] = useState<'attente' | 'en-cours' | 'choix'>('attente');
  const [erreur, setErreur] = useState<string | undefined>();
  const [qui, setQui] = useState<Membre[]>([]);
  const [copie, setCopie] = useState<string | undefined>();
  const invitation = decoderInvitation(code);
  // Lu une seule fois : pendant « Rejoindre », le téléphone devient relié et le choix du prénom
  // doit rester affiché (sinon l’écran passait à « déjà relié » sans recharger le foyer partagé).
  const [dejaRelie] = useState(() => !!invitation && foyerRelie() === invitation.foyerId);
  // iPhone dans Safari ou Brave : l’app de l’écran d’accueil a son propre stockage (décision 72).
  const navigateurIos = installation.value === 'ios';

  let contenu;
  if (!configFirebase) {
    contenu = (
      <p class="vide">
        La synchronisation n’est pas encore branchée sur cette version de Hometastic. Réessayez une fois
        qu’elle le sera.
      </p>
    );
  } else if (!invitation) {
    contenu = <p class="vide">Ce lien d’invitation est incomplet ou abîmé. Demandez un nouveau lien.</p>;
  } else if (etat === 'choix') {
    contenu = (
      <>
        <p class="chapeau">C’est fait. Qui utilise ce téléphone ?</p>
        <div class="pilules" role="group" aria-label="Membre qui utilise ce téléphone">
          {qui.map((m) => (
            <button
              key={m.id}
              type="button"
              class="pilule"
              onClick={async () => {
                await choisirMembreDuTelephone(m.id);
                recharger();
              }}
            >
              <span class={`avatar ${m.couleur}`} aria-hidden="true">
                {m.nom.charAt(0).toUpperCase()}
              </span>
              {m.nom}
            </button>
          ))}
        </div>
      </>
    );
  } else if (dejaRelie) {
    contenu = (
      <>
        <p class="vide">Ce téléphone est déjà relié à ce foyer.</p>
        <div class="actions">
          <button type="button" class="bouton bouton-plein" onClick={recharger}>
            Ouvrir le foyer partagé
          </button>
        </div>
      </>
    );
  } else {
    const codeSeul = encoderInvitation(invitation);
    contenu = (
      <>
        {navigateurIos && (
          <div class="carte etapes-invitation">
            <p class="chapeau">
              <strong>Sur iPhone, rejoignez depuis l’app installée</strong> : elle ne voit pas ce qui est fait
              dans le navigateur.
            </p>
            <ol>
              <li>Copiez le code d’invitation ci-dessous.</li>
              <li>Partager, puis « Sur l’écran d’accueil », puis Ajouter (si ce n’est pas déjà fait).</li>
              <li>
                Ouvrez Hometastic depuis l’icône : « J’ai reçu une invitation », collez le code (ou Nous, « Ou
                collez le lien reçu »).
              </li>
            </ol>
            <div class="actions">
              <button
                type="button"
                class="bouton bouton-plein"
                onClick={() => {
                  void navigator.clipboard
                    ?.writeText(codeSeul)
                    .then(() => setCopie('Code copié. Ouvrez maintenant Hometastic depuis son icône.'))
                    .catch(() => setCopie('Copie impossible : touchez le code pour le sélectionner.'));
                }}
              >
                <Icone nom="partager" />
                Copier le code
              </button>
            </div>
            <label class="vh" for="code-invitation">
              Code d’invitation
            </label>
            <input
              id="code-invitation"
              class="champ"
              readOnly
              value={codeSeul}
              onFocus={(e) => e.currentTarget.select()}
            />
            {copie && (
              <p class="aide" role="status">
                {copie}
              </p>
            )}
          </div>
        )}
        <p class="chapeau">
          Ce téléphone va partager les courses, les tâches et tout le foyer avec celui qui vous a envoyé le
          lien, en temps réel.
        </p>
        {foyer.value ? (
          <p class="chiffre">
            <Icone nom="cadenas" />
            <span>
              Le foyer déjà présent sur ce téléphone ({foyer.value.nom}) ne sera plus affiché. Exportez-le
              d’abord depuis Nous si vous voulez le garder.
            </span>
          </p>
        ) : null}
        <div class="actions">
          <button
            type="button"
            class={`bouton${navigateurIos ? '' : ' bouton-plein'}`}
            disabled={etat === 'en-cours'}
            onClick={async () => {
              setEtat('en-cours');
              setErreur(undefined);
              try {
                const { rejoindre } = await import('../donnees/synchro/synchro');
                const m = await rejoindre(code, depot());
                if (m.length) {
                  setQui(m);
                  setEtat('choix');
                } else recharger();
              } catch (e) {
                setErreur(messageErreur(e));
                setEtat('attente');
              }
            }}
          >
            <Icone nom="nous" />
            {etat === 'en-cours'
              ? 'Connexion…'
              : navigateurIos
                ? 'Rejoindre dans ce navigateur'
                : 'Rejoindre le foyer'}
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <EnteteSimple marque />
      <main class="accueil" id="contenu">
        <section class="vue" aria-labelledby="titre-rejoindre">
          <h1 id="titre-rejoindre" tabIndex={-1}>
            Rejoindre le foyer
          </h1>
          {contenu}
          {erreur ? (
            <p class="aide" role="alert">
              {erreur}
            </p>
          ) : null}
          <p class="aide">
            <a
              href="#/aujourdhui"
              onClick={(e) => {
                // Relié pendant ce passage : recharger pour lire le foyer partagé.
                if (!foyerRelie()) return;
                e.preventDefault();
                recharger();
              }}
            >
              Retour à Hometastic
            </a>
          </p>
        </section>
      </main>
    </>
  );
}
