/**
 * Diagnostic des notifications (spec 011), lancé à la main par .github/workflows/diagnostic.yml.
 * Journaux publics : seulement des nombres, des oui/non et des dates ; les membres deviennent A, B, C…
 * jamais un nom, un titre, un jeton ni un identifiant.
 */
import { cert, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT ?? '{}')) });
const db = getFirestore();
const oui = (v) => (v === undefined ? 'absent' : v ? 'oui' : 'non');
const depuis = new Date(Date.now() - 12 * 3600_000).toISOString();

let n = 0;
for (const foyer of (await db.collection('foyers').get()).docs) {
  n++;
  const appareils = (await foyer.ref.collection('appareils').get()).docs;
  if (!appareils.length) continue;
  const lettres = new Map();
  const lettre = (id) => {
    if (!id) return 'aucun';
    if (!lettres.has(id)) lettres.set(id, String.fromCharCode(65 + lettres.size));
    return lettres.get(id);
  };
  const recents = (await foyer.ref.collection('articles').where('ajouteLe', '>=', depuis).get()).docs;
  console.log(
    `Foyer ${n} : ${foyer.get('uids')?.length ?? 0} compte(s), ${appareils.length} téléphone(s), ${recents.length} article(s) ajouté(s) en 12 h`,
  );
  for (const a of appareils) {
    const al = a.get('alertes');
    console.log(
      `  téléphone : membre ${lettre(a.get('membreId'))}, jeton ${oui(!!a.get('jeton'))}, réglages ${al ? `rappels ${oui(al.rappels)}, courses ${oui(al.courses)}, ajouts ${oui(al.ajouts)}` : 'absents'}, mis à jour ${String(a.get('majLe') ?? '?').slice(0, 16)}`,
    );
  }
  for (const r of recents)
    console.log(`  ajout : par ${lettre(r.get('ajoutePar'))} à ${String(r.get('ajouteLe')).slice(0, 16)}`);
}
