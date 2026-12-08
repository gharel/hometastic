import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import relais from '../../relais/worker.js';

/** Relais Cloudflare des alertes (spec 011, ADR 0006) : réseau simulé, clé RSA de test. */

const ORIGINE = 'https://gharel.github.io';
const JETON = 'jeton-firebase-du-telephone-0123456789';
const BASE =
  'https://firestore.googleapis.com/v1/projects/projet-test/databases/(default)/documents/foyers/f1/appareils';
let env: { FIREBASE_SERVICE_ACCOUNT: string };

beforeAll(async () => {
  const paire = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  );
  const der = Buffer.from(await crypto.subtle.exportKey('pkcs8', paire.privateKey)).toString('base64');
  env = {
    FIREBASE_SERVICE_ACCOUNT: JSON.stringify({
      project_id: 'projet-test',
      client_email: 'relais@projet-test.iam.gserviceaccount.com',
      private_key: `-----BEGIN PRIVATE KEY-----\n${der.replace(/.{64}/g, '$&\n')}\n-----END PRIVATE KEY-----\n`,
      token_uri: 'https://oauth2.googleapis.com/token',
    }),
  };
});

afterEach(() => vi.unstubAllGlobals());

const appareil = (id: string, jeton: string, membreId: string, alertes?: Record<string, boolean>) => ({
  name: `projects/projet-test/databases/(default)/documents/foyers/f1/appareils/${id}`,
  fields: {
    jeton: { stringValue: jeton },
    membreId: { stringValue: membreId },
    ...(alertes && {
      alertes: {
        mapValue: {
          fields: Object.fromEntries(Object.entries(alertes).map(([k, v]) => [k, { booleanValue: v }])),
        },
      },
    }),
  },
});

interface Appel {
  url: string;
  methode: string;
  corps: string | undefined;
  auth: string | undefined;
}

/** Simule Google : lecture des téléphones, accès OAuth, envoi Cloud Messaging. */
function reseau(docs: unknown[], options: { lecture?: number; perimes?: string[] } = {}) {
  const appels: Appel[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const auth = new Headers(init.headers).get('authorization') ?? undefined;
      appels.push({ url, methode: init.method ?? 'GET', corps: init.body?.toString(), auth });
      if (init.method === 'DELETE') return new Response('{}');
      if (url.startsWith(BASE))
        return options.lecture
          ? new Response('{}', { status: options.lecture })
          : Response.json({ documents: docs });
      if (url === 'https://oauth2.googleapis.com/token')
        return Response.json({ access_token: 'acces-fcm', expires_in: 3600 });
      if (url.includes('fcm.googleapis.com')) {
        const jeton = JSON.parse(String(init.body)).message.token as string;
        return options.perimes?.includes(jeton)
          ? Response.json({ error: { status: 'NOT_FOUND' } }, { status: 404 })
          : Response.json({ name: 'ok' });
      }
      return new Response('inattendu', { status: 500 });
    }),
  );
  return appels;
}

const alerte = (corps: Record<string, unknown>, origine: string | null = ORIGINE) =>
  relais.fetch(
    new Request('https://relais.exemple.workers.dev/alerte', {
      method: 'POST',
      headers: origine ? { origin: origine, 'content-type': 'text/plain' } : {},
      body: JSON.stringify(corps),
    }),
    env,
  );

const envoiDe = (appels: Appel[]) =>
  appels.filter((a) => a.url.includes('fcm.googleapis.com')).map((a) => JSON.parse(a.corps ?? '{}').message);

const debut = {
  jeton: JETON,
  foyerId: 'f1',
  type: 'courses-debut',
  par: 'helene',
  titre: 'Hélène fait les courses',
  corps: 'Liste « Courses »',
  lien: './#/courses/l1',
  tag: 'courses-l1',
};

describe('relais des alertes', () => {
  it('refuse une autre origine, un type inconnu, un appel sans jeton', async () => {
    const appels = reseau([]);
    expect((await alerte(debut, 'https://pirate.example')).status).toBe(403);
    expect((await alerte(debut, null)).status).toBe(403);
    expect((await alerte({ ...debut, type: 'spam' })).status).toBe(400);
    expect((await alerte({ ...debut, jeton: undefined })).status).toBe(400);
    expect((await alerte({ ...debut, foyerId: '../autre' })).status).toBe(400);
    expect(appels).toHaveLength(0);
  });

  it('refuse un téléphone qui n’est pas membre du foyer (règles Firestore)', async () => {
    reseau([], { lecture: 403 });
    const r = await alerte(debut);
    expect(r.status).toBe(403);
    expect(r.headers.get('access-control-allow-origin')).toBe(ORIGINE);
  });

  it('envoie aux autres membres selon leurs réglages, jamais à l’auteur', async () => {
    const appels = reseau([
      appareil('a1', 'jeton-helene', 'helene'),
      appareil('a2', 'jeton-guillaume', 'guillaume'),
      appareil('a3', 'jeton-guillaume-2', 'guillaume', { courses: false, ajouts: true }),
      appareil('a4', 'jeton-guillaume', 'guillaume'),
    ]);
    const r = await alerte(debut);
    expect(await r.json()).toEqual({ envoyees: 1, echecs: 0 });
    expect(appels.find((a) => a.url.startsWith(BASE))?.auth).toBe(`Bearer ${JETON}`);
    expect(appels.find((a) => a.url.includes('fcm'))?.auth).toBe('Bearer acces-fcm');
    expect(envoiDe(appels)).toEqual([
      {
        token: 'jeton-guillaume',
        data: {
          titre: 'Hélène fait les courses',
          corps: 'Liste « Courses »',
          lien: './#/courses/l1',
          tag: 'courses-l1',
        },
        webpush: { headers: { Urgency: 'high', TTL: '3600' } },
      },
    ]);
  });

  it('les ajouts ne partent que vers les téléphones qui les ont acceptés', async () => {
    const appels = reseau([
      appareil('a2', 'jeton-guillaume', 'guillaume'),
      appareil('a3', 'jeton-guillaume-2', 'guillaume', { courses: false, ajouts: true }),
    ]);
    const r = await alerte({
      ...debut,
      type: 'ajouts',
      titre: 'Hélène a ajouté 2 articles',
      tag: 'ajouts-l1',
    });
    expect(await r.json()).toEqual({ envoyees: 1, echecs: 0 });
    expect(envoiDe(appels).map((m) => m.token)).toEqual(['jeton-guillaume-2']);
  });

  it('oublie un téléphone dont le jeton est périmé, avec le jeton du membre', async () => {
    const appels = reseau([appareil('a2', 'jeton-guillaume', 'guillaume')], { perimes: ['jeton-guillaume'] });
    const r = await alerte(debut);
    expect(await r.json()).toEqual({ envoyees: 0, echecs: 1 });
    const suppression = appels.find((a) => a.methode === 'DELETE');
    expect(suppression?.url).toBe(`${BASE}/a2`);
    expect(suppression?.auth).toBe(`Bearer ${JETON}`);
  });

  it('borne les textes et n’accepte qu’un lien interne', async () => {
    const appels = reseau([appareil('a2', 'jeton-guillaume', 'guillaume')]);
    await alerte({
      ...debut,
      titre: 'x'.repeat(300),
      corps: 'y'.repeat(900),
      lien: 'https://ailleurs.example',
    });
    const data = envoiDe(appels)[0]?.data;
    expect(data.titre).toHaveLength(80);
    expect(data.corps).toHaveLength(200);
    expect(data.lien).toBe('./');
  });
});
