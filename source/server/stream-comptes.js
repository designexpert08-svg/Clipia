/**
 * CLIPIA STREAM — comptes des spectateurs : inscription avec identifiant + e-mail + mot de passe,
 * connexion par identifiant (ou e-mail) + mot de passe, et connexion Google (« Se connecter avec Google »).
 *
 * Les données restent sur le serveur Clipia (dossier data/stream). Les mots de passe ne sont jamais gardés :
 * seule leur empreinte scrypt (sel aléatoire) l'est. Les jetons de session ne sont gardés que sous forme
 * d'empreinte SHA-256. La connexion Google est vérifiée côté serveur : le jeton d'identité (JWT) envoyé par
 * le bouton Google est contrôlé auprès de Google (audience = identifiant client configuré, e-mail vérifié).
 *
 * Authentification : en-tête « x-clipia-stream: <jeton> ». Routes publiques sous /api/stream/ :
 *   GET    /config                          { google: <identifiant client Google ou ''> }
 *   POST   /inscription { identifiant, email, motDePasse, nom }
 *   POST   /connexion   { identifiant, motDePasse }        (identifiant OU adresse e-mail)
 *   POST   /google      { credential }                     (jeton d'identité Google)
 *   GET    /moi         POST /deconnexion
 *   GET    /favoris     PUT /favoris { favoris: [] }       (synchronisés entre tous les appareils)
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DUREE_SESSION = 90 * 864e5;   // 90 jours
const MAX_FAVORIS = 300;

const emailValide = (a) => /^[^@\s<>"]+@[^@\s<>"]+\.[a-z]{2,}$/i.test(a || '');
const normEmail = (a) => String(a || '').trim().toLowerCase();
const normId = (a) => String(a || '').trim().toLowerCase();
export const identifiantValide = (a) => /^[a-z0-9][a-z0-9._-]{2,29}$/.test(normId(a));
export const motDePasseOk = (m) => typeof m === 'string' && m.length >= 8 && m.length <= 200 && /[a-zA-ZÀ-ÿ]/.test(m) && /\d/.test(m);
const sha = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
const hacher = (mdp, sel) => crypto.scryptSync(String(mdp), sel, 64).toString('hex');
const egal = (a, b) => { const x = Buffer.from(String(a || ''), 'hex'), y = Buffer.from(String(b || ''), 'hex'); return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y); };
const nouvelId = () => 's' + Date.now().toString(36) + crypto.randomBytes(5).toString('hex');
const erreur = (m, status = 400) => Object.assign(new Error(m), { status });

/** Vérifie un jeton d'identité Google auprès de Google. Renvoie { sub, email, nom, photo }. */
export async function verifierJetonGoogle(credential, clientId, fetchFn = globalThis.fetch) {
  if (!clientId) throw erreur('La connexion Google n\'est pas encore configurée sur le serveur (STREAM_GOOGLE_CLIENT_ID).', 503);
  if (typeof credential !== 'string' || credential.length < 20 || credential.length > 5000) throw erreur('Jeton Google manquant.');
  let r;
  try { r = await fetchFn('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential)); }
  catch { throw erreur('Google est injoignable, réessaie dans un instant.', 502); }
  if (!r.ok) throw erreur('Connexion Google refusée : jeton invalide ou expiré.', 401);
  const t = await r.json();
  if (t.aud !== clientId) throw erreur('Connexion Google refusée : ce jeton n\'a pas été émis pour Clipia Stream.', 401);
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(t.iss)) throw erreur('Connexion Google refusée : émetteur inconnu.', 401);
  if (Number(t.exp) * 1000 < Date.now()) throw erreur('Connexion Google expirée, réessaie.', 401);
  if (!(t.email_verified === true || t.email_verified === 'true')) throw erreur('Ton adresse Google n\'est pas vérifiée.', 401);
  return { sub: String(t.sub), email: normEmail(t.email), nom: String(t.name || t.given_name || '').slice(0, 40), photo: /^https:\/\//.test(t.picture || '') ? t.picture : '' };
}

export function creerStreamComptes({ dossier, googleClientId = () => '', fetchFn }) {
  const DIR = path.join(dossier, 'stream'), BASE = path.join(DIR, 'comptes.json');
  fs.mkdirSync(DIR, { recursive: true });
  let D = { comptes: [], sessions: [] };
  try { D = Object.assign(D, JSON.parse(fs.readFileSync(BASE, 'utf8'))); } catch {}
  const ecrire = () => { const t = BASE + '.tmp'; fs.writeFileSync(t, JSON.stringify(D)); fs.renameSync(t, BASE); };
  const echecs = new Map();   // identifiant -> { n, jusqua }

  const publicDe = (c) => ({ id: c.id, identifiant: c.identifiant, email: c.email, nom: c.nom, photo: c.photo || '', google: !!c.google, motDePasse: !!c.hash, cree: c.cree });
  const parIdentifiant = (i) => D.comptes.find((c) => c.identifiant === normId(i));
  const parEmail = (e) => D.comptes.find((c) => c.email === normEmail(e));
  const trouver = (i) => (String(i || '').includes('@') ? parEmail(i) : parIdentifiant(i));

  function ouvrirSession(c) {
    const jeton = crypto.randomBytes(32).toString('hex');
    D.sessions = D.sessions.filter((s) => s.exp > Date.now());
    D.sessions.push({ h: sha(jeton), compte: c.id, exp: Date.now() + DUREE_SESSION });
    c.vu = Date.now(); ecrire();
    return { session: jeton, moi: publicDe(c) };
  }
  function compteDe(req) {
    const j = String(req.headers['x-clipia-stream'] || ''); if (!j) return null;
    const s = D.sessions.find((x) => x.h === sha(j) && x.exp > Date.now()); if (!s) return null;
    return D.comptes.find((x) => x.id === s.compte) || null;
  }
  function identifiantLibre(base) {
    let b = normId(base).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9._-]+/g, '').replace(/^[._-]+/, '').slice(0, 24);
    if (b.length < 3) b = 'spectateur';
    let i = b, n = 1;
    while (parIdentifiant(i)) i = b + (++n);
    return i;
  }

  function inscrire({ identifiant, email, motDePasse, nom }) {
    const i = normId(identifiant), e = normEmail(email);
    if (!identifiantValide(i)) throw erreur('Identifiant invalide : 3 à 30 caractères, lettres minuscules, chiffres, point, tiret ou souligné.');
    if (!emailValide(e)) throw erreur('Adresse e-mail invalide.');
    if (!motDePasseOk(motDePasse)) throw erreur('Mot de passe trop faible : au moins 8 caractères, avec des lettres et des chiffres.');
    if (parIdentifiant(i)) throw erreur('Cet identifiant est déjà pris, choisis-en un autre.', 409);
    if (parEmail(e)) throw erreur('Un compte existe déjà avec cette adresse e-mail : connecte-toi.', 409);
    const sel = crypto.randomBytes(16).toString('hex');
    const c = { id: nouvelId(), identifiant: i, email: e, nom: String(nom || '').trim().slice(0, 40) || i, sel, hash: hacher(motDePasse, sel), favoris: [], cree: Date.now() };
    D.comptes.push(c);
    return ouvrirSession(c);
  }

  function connecter({ identifiant, motDePasse }) {
    const k = normId(identifiant), b = echecs.get(k);
    if (b && b.jusqua > Date.now()) throw erreur('Trop d\'essais : réessaie dans ' + Math.ceil((b.jusqua - Date.now()) / 1000) + ' s.', 429);
    const c = trouver(k);
    if (c && !c.hash && c.google) throw erreur('Ce compte a été créé avec Google : utilise « Se connecter avec Google ».', 401);
    if (!c || !egal(hacher(String(motDePasse || ''), c.sel), c.hash)) {
      const n = (b ? b.n : 0) + 1; echecs.set(k, { n, jusqua: n >= 5 ? Date.now() + 60e3 * Math.min(15, n - 4) : 0 });
      throw erreur('Identifiant ou mot de passe incorrect.', 401);
    }
    echecs.delete(k);
    return ouvrirSession(c);
  }

  async function connecterGoogle({ credential }) {
    const g = await verifierJetonGoogle(credential, googleClientId(), fetchFn);
    let c = D.comptes.find((x) => x.google === g.sub);
    if (!c) {
      c = parEmail(g.email);
      if (c) c.google = g.sub;   // même adresse vérifiée par Google : on relie les deux connexions
      else { c = { id: nouvelId(), identifiant: identifiantLibre(g.email.split('@')[0]), email: g.email, nom: g.nom || g.email.split('@')[0], google: g.sub, favoris: [], cree: Date.now() }; D.comptes.push(c); }
    }
    if (g.photo) c.photo = g.photo;
    return ouvrirSession(c);
  }

  async function routes(req, res, p, lireJson, json) {
    if (!p.startsWith('/api/stream/')) return false;
    const r = p.slice('/api/stream'.length), M = req.method;
    try {
      if (r === '/config' && M === 'GET') { json(res, { google: googleClientId() || '' }); return true; }
      if (r === '/inscription' && M === 'POST') { json(res, inscrire(await lireJson(req))); return true; }
      if (r === '/connexion' && M === 'POST') { json(res, connecter(await lireJson(req))); return true; }
      if (r === '/google' && M === 'POST') { json(res, await connecterGoogle(await lireJson(req))); return true; }
      const moi = compteDe(req);
      if (!moi) { json(res, { erreur: 'Session expirée : reconnecte-toi.' }, 401); return true; }
      if (r === '/moi' && M === 'GET') { json(res, { moi: publicDe(moi) }); return true; }
      if (r === '/deconnexion' && M === 'POST') {
        const h = sha(String(req.headers['x-clipia-stream'] || '')); D.sessions = D.sessions.filter((s) => s.h !== h); ecrire();
        json(res, { ok: true }); return true;
      }
      if (r === '/favoris' && M === 'GET') { json(res, { favoris: moi.favoris || [] }); return true; }
      if (r === '/favoris' && M === 'PUT') {
        const b = await lireJson(req);
        moi.favoris = (Array.isArray(b.favoris) ? b.favoris : []).filter((x) => typeof x === 'string' && /^[\w-]{1,60}$/.test(x)).slice(0, MAX_FAVORIS);
        ecrire(); json(res, { favoris: moi.favoris }); return true;
      }
      json(res, { erreur: 'Route inconnue.' }, 404); return true;
    } catch (e) {
      json(res, { erreur: e instanceof SyntaxError ? 'Requête illisible.' : e.message }, e.status || 400); return true;
    }
  }

  return { routes, _donnees: () => D };
}
