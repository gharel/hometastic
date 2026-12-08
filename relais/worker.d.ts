/** Types du relais (worker.js reste en JavaScript pour être collé tel quel dans Cloudflare). */
declare const relais: {
  fetch(requete: Request, env: { FIREBASE_SERVICE_ACCOUNT?: string }): Promise<Response>;
};
export default relais;
