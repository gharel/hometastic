/**
 * Relais des alertes de Hometastic (spec 011, ADR 0006), à déployer sur Cloudflare Workers (docs/RELAIS.md).
 *
 * L’app envoie POST /alerte (texte JSON, sans en-tête particulier : pas de requête préalable CORS) :
 * { jeton, foyerId, type, par, titre, corps, lien, tag }. `jeton` est le jeton de connexion Firebase
 * du téléphone : le relais lit les téléphones du foyer avec lui, donc sous les règles Firestore, et
 * un téléphone qui n’est pas membre du foyer est refusé. Le compte de service (secret
 * FIREBASE_SERVICE_ACCOUNT du Worker) ne sert qu’à envoyer par Firebase Cloud Messaging.
 *
 * Aucun journal ne contient de nom, d’article ni d’identifiant. Un seul fichier, aucune dépendance.
 */

const TYPES = { 'courses-debut': 'courses', 'courses-fin': 'courses', ajouts: 'ajouts' };
const PAR_DEFAUT = { courses: true, ajouts: false };
const ORIGINE_PUBLIQUE = 'https://gharel.github.io';
const TAILLE_MAX = 4096;

const origineAcceptee = (o) =>
  o === ORIGINE_PUBLIQUE || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o ?? '');

function reponse(statut, corps, origine) {
  const entetes = { 'content-type': 'application/json; charset=utf-8', vary: 'Origin' };
  if (origineAcceptee(origine)) entetes['access-control-allow-origin'] = origine;
  return new Response(JSON.stringify(corps), { status: statut, headers: entetes });
}

const texte = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const identifiant = (v) => typeof v === 'string' && /^[\w-]{1,128}$/.test(v);

/** Vérifie et nettoie la demande ; rend une erreur en français sinon. */
function lireDemande(d) {
  if (!d || typeof d !== 'object') return { erreur: 'demande illisible' };
  if (typeof d.jeton !== 'string' || d.jeton.length < 20 || d.jeton.length > 4000)
    return { erreur: 'connexion manquante' };
  if (!identifiant(d.foyerId)) return { erreur: 'foyer inconnu' };
  if (!(d.type in TYPES)) return { erreur: 'type d’alerte inconnu' };
  const titre = texte(d.titre, 80);
  if (!titre) return { erreur: 'titre manquant' };
  const lien = typeof d.lien === 'string' && /^\.\/#\/[\w/-]{0,120}$/.test(d.lien) ? d.lien : './';
  return {
    demande: {
      jeton: d.jeton,
      foyerId: d.foyerId,
      type: d.type,
      par: identifiant(d.par) ? d.par : undefined,
      titre,
      corps: texte(d.corps, 200),
      lien,
      tag: identifiant(d.tag) ? d.tag : d.type,
    },
  };
}

// ---------- Compte de service : accès Cloud Messaging (JWT RS256 signé avec Web Crypto) ----------

const b64url = (octets) =>
  btoa(String.fromCharCode(...new Uint8Array(octets)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
const b64urlTexte = (s) => b64url(new TextEncoder().encode(s));

let acces; // { jeton, expire, cle } gardé entre deux appels tant que le Worker reste chaud

async function accesMessagerie(compte) {
  const maintenant = Math.floor(Date.now() / 1000);
  if (acces && acces.cle === compte.private_key && acces.expire > maintenant + 60) return acces.jeton;
  const pem = compte.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const cle = await crypto.subtle.importKey(
    'pkcs8',
    der,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const aud = compte.token_uri || 'https://oauth2.googleapis.com/token';
  const contenu = `${b64urlTexte(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64urlTexte(
    JSON.stringify({
      iss: compte.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud,
      iat: maintenant,
      exp: maintenant + 3600,
    }),
  )}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', cle, new TextEncoder().encode(contenu));
  const r = await fetch(aud, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${contenu}.${b64url(signature)}`,
    }),
  });
  if (!r.ok) throw new Error(`accès Cloud Messaging refusé (${r.status})`);
  const { access_token, expires_in } = await r.json();
  acces = { jeton: access_token, expire: maintenant + (expires_in ?? 3600), cle: compte.private_key };
  return access_token;
}

// ---------- Téléphones du foyer, lus avec le jeton du membre (règles Firestore) ----------

const champ = (f) => f?.stringValue ?? f?.booleanValue ?? (f && 'nullValue' in f ? null : undefined);

function lireAppareil(doc) {
  const f = doc.fields ?? {};
  const reglages = f.alertes?.mapValue?.fields ?? {};
  return {
    nom: doc.name,
    jeton: champ(f.jeton),
    membreId: champ(f.membreId),
    alertes: {
      courses: champ(reglages.courses) ?? PAR_DEFAUT.courses,
      ajouts: champ(reglages.ajouts) ?? PAR_DEFAUT.ajouts,
    },
  };
}

async function appareils(projet, foyerId, jeton) {
  const base = `https://firestore.googleapis.com/v1/projects/${projet}/databases/(default)/documents/foyers/${foyerId}/appareils`;
  const tous = [];
  let page = '';
  do {
    const r = await fetch(`${base}?pageSize=100${page ? `&pageToken=${encodeURIComponent(page)}` : ''}`, {
      headers: { authorization: `Bearer ${jeton}` },
    });
    if (r.status === 401 || r.status === 403) return undefined;
    if (!r.ok) throw new Error(`lecture des téléphones impossible (${r.status})`);
    const j = await r.json();
    tous.push(...(j.documents ?? []).map(lireAppareil));
    page = j.nextPageToken ?? '';
  } while (page);
  return tous;
}

// ---------- Envoi ----------

async function envoyer(env, d) {
  let compte;
  try {
    compte = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT ?? '');
  } catch {
    return [500, { erreur: 'relais mal configuré' }];
  }
  const projet = compte.project_id;
  const liste = await appareils(projet, d.foyerId, d.jeton);
  if (!liste) return [403, { erreur: 'ce téléphone n’est pas membre de ce foyer' }];
  const genre = TYPES[d.type];
  const vus = new Set();
  const cibles = liste.filter((a) => {
    if (!a.jeton || vus.has(a.jeton)) return false;
    if (d.par && a.membreId === d.par) return false;
    if (!a.alertes[genre]) return false;
    vus.add(a.jeton);
    return true;
  });
  if (!cibles.length) return [200, { envoyees: 0, echecs: 0 }];

  const acces = await accesMessagerie(compte);
  let envoyees = 0;
  let echecs = 0;
  await Promise.all(
    cibles.map(async (a) => {
      const r = await fetch(`https://fcm.googleapis.com/v1/projects/${projet}/messages:send`, {
        method: 'POST',
        headers: { authorization: `Bearer ${acces}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          message: {
            token: a.jeton,
            data: { titre: d.titre, corps: d.corps, lien: d.lien, tag: d.tag },
            webpush: { headers: { Urgency: 'high', TTL: '3600' } },
          },
        }),
      });
      if (r.ok) envoyees++;
      else {
        echecs++;
        // Téléphone désinstallé ou jeton renouvelé : on l’oublie, comme pour les rappels.
        if (r.status === 404)
          await fetch(`https://firestore.googleapis.com/v1/${a.nom}`, {
            method: 'DELETE',
            headers: { authorization: `Bearer ${d.jeton}` },
          });
      }
    }),
  );
  return [200, { envoyees, echecs }];
}

export default {
  async fetch(requete, env) {
    const origine = requete.headers.get('origin');
    const url = new URL(requete.url);
    if (requete.method === 'OPTIONS') {
      if (!origineAcceptee(origine)) return new Response(null, { status: 403 });
      return new Response(null, {
        status: 204,
        headers: {
          'access-control-allow-origin': origine,
          'access-control-allow-methods': 'POST',
          'access-control-allow-headers': 'content-type',
          'access-control-max-age': '86400',
          vary: 'Origin',
        },
      });
    }
    if (url.pathname === '/' && requete.method === 'GET')
      return reponse(200, { relais: 'Hometastic', pret: !!env.FIREBASE_SERVICE_ACCOUNT }, origine);
    if (url.pathname !== '/alerte' || requete.method !== 'POST')
      return reponse(404, { erreur: 'introuvable' }, origine);
    if (!origineAcceptee(origine)) return reponse(403, { erreur: 'origine refusée' }, origine);

    const brut = await requete.text();
    if (brut.length > TAILLE_MAX) return reponse(413, { erreur: 'demande trop longue' }, origine);
    let donnees;
    try {
      donnees = JSON.parse(brut);
    } catch {
      return reponse(400, { erreur: 'demande illisible' }, origine);
    }
    const { demande, erreur } = lireDemande(donnees);
    if (!demande) return reponse(400, { erreur }, origine);
    try {
      const [statut, corps] = await envoyer(env, demande);
      console.log(
        `Alerte ${demande.type} : ${corps.envoyees ?? 0} remise(s), ${corps.echecs ?? 0} échec(s).`,
      );
      return reponse(statut, corps, origine);
    } catch (e) {
      console.log(`Alerte ${demande.type} : erreur (${e instanceof Error ? e.message : 'inconnue'}).`);
      return reponse(502, { erreur: 'envoi impossible pour le moment' }, origine);
    }
  },
};
