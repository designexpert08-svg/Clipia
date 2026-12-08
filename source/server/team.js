/**
 * CLIPIA — la team humaine : comptes (e-mail + mot de passe), invitations, espace de travail
 * personnel, discussion intégrée avec envoi de fichiers et présence des membres.
 *
 * Toutes les données restent sur le serveur Clipia du propriétaire (dossier data/team).
 * Les mots de passe ne sont jamais gardés : seule leur empreinte scrypt (sel aléatoire) l'est.
 * Les jetons de session ne sont gardés que sous forme d'empreinte SHA-256.
 *
 * Authentification : en-tête « x-clipia-session: <jeton> » (le jeton d'appairage du téléphone
 * du propriétaire reste dans « authorization »). Routes sous /api/team/ :
 *   GET    /etat                         { proprietaire, moi }
 *   POST   /proprietaire  { email, nom, motDePasse }   (téléphone appairé ou ordinateur seulement)
 *   POST   /connexion     { email, motDePasse }
 *   POST   /deconnexion
 *   GET    /invitation?code=             { valide, email, equipe }
 *   POST   /rejoindre     { code, email, nom, motDePasse, avatar }
 *   GET    /membres                       PUT /profil { nom, avatar, ancien, motDePasse }
 *   POST   /inviter       { emails:[], serveur, lienApp }   (propriétaire)
 *   GET    /invitations   DELETE /invitations/<code>   DELETE /membres/<id>   (propriétaire)
 *   GET    /canaux        GET /messages?canal=&apres=   POST /messages { canal, texte, fichier }
 *   GET    /fichiers/<id> (binaire)
 *   GET    /espace        POST /espace { nom, mime, b64 }   DELETE /espace/<id>
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const LIEN_APP = 'https://designexpert08-svg.github.io/Clipia/app/';
const DUREE_SESSION = 60 * 864e5;          // 60 jours
const DUREE_INVITATION = 7 * 864e5;        // 7 jours
const EN_LIGNE = 2 * 60e3;                 // vu dans les 2 dernières minutes
const MAX_FICHIER = 20 * 1024 * 1024;      // 20 Mo
const MAX_MESSAGES = 5000;

const emailValide = (a) => /^[^@\s<>"]+@[^@\s<>"]+\.[a-z]{2,}$/i.test(a || '');
const normEmail = (a) => String(a || '').trim().toLowerCase();
const motDePasseOk = (m) => typeof m === 'string' && m.length >= 8 && /[a-zA-ZÀ-ÿ]/.test(m) && /\d/.test(m);
const sha = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
const hacher = (mdp, sel) => crypto.scryptSync(String(mdp), sel, 64).toString('hex');
const egal = (a, b) => { const x = Buffer.from(a, 'hex'), y = Buffer.from(b, 'hex'); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const id = (p) => p + Date.now().toString(36) + crypto.randomBytes(5).toString('hex');
const codeInvitation = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = crypto.randomBytes(10); return [...b].map((x) => A[x % A.length]).join(''); };
const nomFichier = (n) => String(n || 'fichier').replace(/[\\/\0<>:"|?*]+/g, '_').replace(/^\.+/, '').slice(0, 120) || 'fichier';

function nettoyerAvatar(a) {
  if (!a || typeof a !== 'object') return { emoji: '🙂', couleur: '#7c5cff' };
  const out = { emoji: String(a.emoji || '🙂').slice(0, 8), couleur: /^#[0-9a-f]{6}$/i.test(a.couleur || '') ? a.couleur : '#7c5cff' };
  if (typeof a.photo === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(a.photo) && a.photo.length < 90_000) out.photo = a.photo;
  return out;
}

export function creerTeam({ dossier, appareilProprietaire, envoyerMail }) {
  const DIR = path.join(dossier, 'team'), FICHIERS = path.join(DIR, 'fichiers'), BASE = path.join(DIR, 'team.json');
  fs.mkdirSync(FICHIERS, { recursive: true });
  let D = { comptes: [], sessions: [], invitations: [], messages: [], fichiers: [], lus: {} };
  try { D = Object.assign(D, JSON.parse(fs.readFileSync(BASE, 'utf8'))); } catch {}
  let minuterie = null;
  const ecrireMaintenant = () => { const t = BASE + '.tmp'; fs.writeFileSync(t, JSON.stringify(D)); fs.renameSync(t, BASE); };
  const ecrire = (vite) => { if (vite) { clearTimeout(minuterie); minuterie = null; return ecrireMaintenant(); } if (!minuterie) minuterie = setTimeout(() => { minuterie = null; try { ecrireMaintenant(); } catch {} }, 1500); };
  const echecs = new Map();   // email -> { n, jusqua }

  const publicDe = (c) => ({ id: c.id, email: c.email, nom: c.nom, avatar: c.avatar, role: c.role, cree: c.cree, vu: c.vu || 0, enLigne: Date.now() - (c.vu || 0) < EN_LIGNE });
  const proprio = () => D.comptes.find((c) => c.role === 'proprietaire');
  const parEmail = (e) => D.comptes.find((c) => c.email === normEmail(e));
  function ouvrirSession(c) {
    const jeton = crypto.randomBytes(32).toString('hex');
    D.sessions = D.sessions.filter((s) => s.exp > Date.now());
    D.sessions.push({ h: sha(jeton), compte: c.id, exp: Date.now() + DUREE_SESSION });
    c.vu = Date.now(); ecrire(true);
    return { session: jeton, moi: publicDe(c) };
  }
  function compteDe(req) {
    const j = String(req.headers['x-clipia-session'] || ''); if (!j) return null;
    const s = D.sessions.find((x) => x.h === sha(j) && x.exp > Date.now()); if (!s) return null;
    const c = D.comptes.find((x) => x.id === s.compte); if (!c) return null;
    if (Date.now() - (c.vu || 0) > 30e3) { c.vu = Date.now(); ecrire(); }
    return c;
  }
  function verifierMdp(email, mdp) {
    const e = normEmail(email), b = echecs.get(e);
    if (b && b.jusqua > Date.now()) { const err = new Error('Trop d\'essais : réessaie dans ' + Math.ceil((b.jusqua - Date.now()) / 1000) + ' s.'); err.status = 429; throw err; }
    const c = parEmail(e);
    if (!c || !egal(hacher(mdp, c.sel), c.hash)) {
      const n = (b ? b.n : 0) + 1; echecs.set(e, { n, jusqua: n >= 5 ? Date.now() + 60e3 * Math.min(15, n - 4) : 0 });
      const err = new Error('Adresse e-mail ou mot de passe incorrect.'); err.status = 401; throw err;
    }
    echecs.delete(e); return c;
  }
  function nouveauCompte({ email, nom, motDePasse, avatar, role }) {
    const sel = crypto.randomBytes(16).toString('hex');
    const c = { id: id('u'), email: normEmail(email), nom: String(nom || '').trim().slice(0, 40) || normEmail(email).split('@')[0], avatar: nettoyerAvatar(avatar), role, sel, hash: hacher(motDePasse, sel), cree: Date.now(), vu: Date.now() };
    D.comptes.push(c); return c;
  }
  const canalDM = (a, b) => 'dm:' + [a, b].sort().join(':');
  function accesCanal(c, canal) {
    if (canal === 'general') return true;
    const m = /^dm:([\w]+):([\w]+)$/.exec(canal || ''); if (!m) return false;
    return (m[1] === c.id || m[2] === c.id) && D.comptes.some((x) => x.id === m[1]) && D.comptes.some((x) => x.id === m[2]);
  }
  function deposer(c, { nom, mime, b64 }, usage) {
    const buf = Buffer.from(String(b64 || ''), 'base64');
    if (!buf.length) throw Object.assign(new Error('Fichier vide.'), { status: 400 });
    if (buf.length > MAX_FICHIER) throw Object.assign(new Error('Fichier trop lourd (20 Mo maximum).'), { status: 413 });
    const f = { id: id('f'), nom: nomFichier(nom), mime: /^[\w.+-]+\/[\w.+-]+$/.test(mime || '') ? mime : 'application/octet-stream', taille: buf.length, par: c.id, usage, date: Date.now() };
    fs.writeFileSync(path.join(FICHIERS, f.id), buf); D.fichiers.push(f); return f;
  }
  function supprimerFichier(f) { try { fs.unlinkSync(path.join(FICHIERS, f.id)); } catch {} D.fichiers = D.fichiers.filter((x) => x.id !== f.id); }
  const lienInvitation = (lienApp, serveur, code) => `${lienApp}#rejoindre=${encodeURIComponent(serveur)}&code=${code}`;
  const err = (res, json, m, code = 400) => { json(res, { erreur: m }, code); return true; };

  async function routes(req, res, p, url, lireJson, json) {
    if (!p.startsWith('/api/team/')) return false;
    const r = p.slice('/api/team'.length), M = req.method;
    try {
      /* ── sans compte ─────────────────────────────────────────── */
      if (r === '/etat' && M === 'GET') { const c = compteDe(req); json(res, { proprietaire: !!proprio(), moi: c ? publicDe(c) : null }); return true; }
      if (r === '/proprietaire' && M === 'POST') {
        if (!appareilProprietaire(req)) return err(res, json, 'Seul le téléphone appairé du propriétaire (ou l\'ordinateur) peut créer le compte propriétaire.', 403);
        const b = await lireJson(req), email = normEmail(b.email);
        const p0 = proprio();
        if (p0) { if (p0.email !== email) return err(res, json, 'Le compte propriétaire existe déjà (' + p0.email.replace(/^(.).*(@.*)$/, '$1…$2') + ').', 409); json(res, ouvrirSession(verifierMdp(email, b.motDePasse))); return true; }
        if (!emailValide(email)) return err(res, json, 'Adresse e-mail invalide.');
        if (!motDePasseOk(b.motDePasse)) return err(res, json, 'Mot de passe : 8 caractères minimum, avec des lettres et des chiffres.');
        if (parEmail(email)) return err(res, json, 'Cette adresse est déjà utilisée par un membre.', 409);
        const c = nouveauCompte({ email, nom: b.nom, motDePasse: b.motDePasse, avatar: b.avatar, role: 'proprietaire' });
        json(res, ouvrirSession(c)); return true;
      }
      if (r === '/connexion' && M === 'POST') { const b = await lireJson(req); json(res, ouvrirSession(verifierMdp(b.email, b.motDePasse))); return true; }
      if (r === '/invitation' && M === 'GET') {
        const i = D.invitations.find((x) => x.code === String(url.searchParams.get('code') || '').toUpperCase() && !x.utilisee && x.exp > Date.now());
        json(res, i ? { valide: true, email: i.email || '', equipe: (proprio() || {}).nom || 'Clipia' } : { valide: false }); return true;
      }
      if (r === '/rejoindre' && M === 'POST') {
        const b = await lireJson(req), code = String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), email = normEmail(b.email);
        const i = D.invitations.find((x) => x.code === code && !x.utilisee && x.exp > Date.now());
        if (!i) return err(res, json, 'Invitation introuvable, déjà utilisée ou expirée : demande une nouvelle invitation.', 404);
        if (!emailValide(email)) return err(res, json, 'Adresse e-mail invalide.');
        if (i.email && i.email !== email) return err(res, json, 'Cette invitation a été envoyée à une autre adresse e-mail.', 403);
        if (!motDePasseOk(b.motDePasse)) return err(res, json, 'Mot de passe : 8 caractères minimum, avec des lettres et des chiffres.');
        if (parEmail(email)) return err(res, json, 'Un compte existe déjà avec cette adresse : connecte-toi.', 409);
        const c = nouveauCompte({ email, nom: b.nom, motDePasse: b.motDePasse, avatar: b.avatar, role: 'membre' });
        i.utilisee = Date.now(); i.par_compte = c.id;
        D.messages.push({ id: id('m'), canal: 'general', de: 'systeme', texte: `👋 ${c.nom} a rejoint la team.`, ts: Date.now() });
        json(res, ouvrirSession(c)); return true;
      }

      /* ── avec compte ─────────────────────────────────────────── */
      const moi = compteDe(req);
      if (!moi) return err(res, json, 'Session expirée : reconnecte-toi avec ton adresse e-mail et ton mot de passe.', 401);
      const estProprio = moi.role === 'proprietaire';
      if (r === '/deconnexion' && M === 'POST') { const h = sha(req.headers['x-clipia-session']); D.sessions = D.sessions.filter((s) => s.h !== h); ecrire(true); json(res, { ok: true }); return true; }
      if (r === '/membres' && M === 'GET') { json(res, { membres: D.comptes.map(publicDe), moi: publicDe(moi) }); return true; }
      if (r === '/profil' && M === 'PUT') {
        const b = await lireJson(req);
        if (b.nom !== undefined) moi.nom = String(b.nom).trim().slice(0, 40) || moi.nom;
        if (b.avatar !== undefined) moi.avatar = nettoyerAvatar(b.avatar);
        if (b.motDePasse) {
          if (!egal(hacher(b.ancien || '', moi.sel), moi.hash)) return err(res, json, 'Ancien mot de passe incorrect.', 401);
          if (!motDePasseOk(b.motDePasse)) return err(res, json, 'Mot de passe : 8 caractères minimum, avec des lettres et des chiffres.');
          moi.sel = crypto.randomBytes(16).toString('hex'); moi.hash = hacher(b.motDePasse, moi.sel);
        }
        ecrire(true); json(res, { moi: publicDe(moi) }); return true;
      }
      if (r === '/inviter' && M === 'POST') {
        if (!estProprio) return err(res, json, 'Seul le propriétaire peut inviter.', 403);
        const b = await lireJson(req);
        const serveur = String(b.serveur || '').trim().replace(/\/+$/, '');
        if (!/^https?:\/\/[^\s/]+/i.test(serveur)) return err(res, json, 'Adresse du serveur Clipia invalide.');
        const lienApp = /^https:\/\/[^\s]+$/.test(b.lienApp || '') ? b.lienApp : LIEN_APP;
        const emails = [...new Set([].concat(b.emails || []).map(normEmail).filter(Boolean))].slice(0, 20);
        if (!emails.length) emails.push('');                         // invitation sans adresse : lien à partager soi-même
        const out = [];
        for (const e of emails) {
          if (e && !emailValide(e)) { out.push({ email: e, erreur: 'Adresse invalide.' }); continue; }
          if (e && parEmail(e)) { out.push({ email: e, erreur: 'Déjà membre de la team.' }); continue; }
          const i = { code: codeInvitation(), email: e, par: moi.id, cree: Date.now(), exp: Date.now() + DUREE_INVITATION };
          D.invitations.push(i);
          const lien = lienInvitation(lienApp, serveur, i.code), r1 = { email: e, code: i.code, lien, envoye: false };
          if (e && envoyerMail) {
            try {
              await envoyerMail({ a: e, sujet: `${moi.nom} t'invite dans sa team Clipia`, texte:
                `Bonjour,\n\n${moi.nom} t'invite à rejoindre sa team sur Clipia : tu auras ton propre espace de travail et une discussion commune pour échanger messages et fichiers.\n\n` +
                `1. Ouvre ce lien sur ton téléphone :\n${lien}\n\n2. Crée ton compte avec cette adresse e-mail (${e}) et un mot de passe.\n\n` +
                `Tu as déjà l'application Clipia ? Réglages → Team → « Rejoindre une team », puis colle le lien ci-dessus.\n\nL'invitation est valable 7 jours. Si tu ne connais pas ${moi.nom}, ignore simplement ce message.\n` });
              r1.envoye = true;
            } catch (x) { r1.erreurMail = x.message || String(x); }
          }
          out.push(r1);
        }
        ecrire(true); json(res, { invitations: out }); return true;
      }
      if (r === '/invitations' && M === 'GET') {
        if (!estProprio) return err(res, json, 'Réservé au propriétaire.', 403);
        json(res, { invitations: D.invitations.filter((i) => !i.utilisee && i.exp > Date.now()).map((i) => ({ code: i.code, email: i.email, cree: i.cree, exp: i.exp })) }); return true;
      }
      let m;
      if ((m = /^\/invitations\/([A-Z0-9]+)$/.exec(r)) && M === 'DELETE') {
        if (!estProprio) return err(res, json, 'Réservé au propriétaire.', 403);
        D.invitations = D.invitations.filter((i) => i.code !== m[1]); ecrire(true); json(res, { ok: true }); return true;
      }
      if ((m = /^\/membres\/(\w+)$/.exec(r)) && M === 'DELETE') {
        if (!estProprio) return err(res, json, 'Réservé au propriétaire.', 403);
        const c = D.comptes.find((x) => x.id === m[1]); if (!c) return err(res, json, 'Membre introuvable.', 404);
        if (c.role === 'proprietaire') return err(res, json, 'Le propriétaire ne peut pas être retiré.', 400);
        D.comptes = D.comptes.filter((x) => x.id !== c.id); D.sessions = D.sessions.filter((s) => s.compte !== c.id);
        D.fichiers.filter((f) => f.usage === 'espace' && f.par === c.id).forEach(supprimerFichier);
        D.messages.push({ id: id('m'), canal: 'general', de: 'systeme', texte: `${c.nom} a quitté la team.`, ts: Date.now() });
        ecrire(true); json(res, { ok: true }); return true;
      }

      /* discussion */
      if (r === '/canaux' && M === 'GET') {
        const lus = D.lus[moi.id] || {};
        const resume = (canal) => { const L = D.messages.filter((x) => x.canal === canal); const d = L[L.length - 1];
          return { nonLus: L.filter((x) => x.ts > (lus[canal] || 0) && x.de !== moi.id).length, dernier: d ? { de: d.de, texte: d.texte || (d.fichier ? '📎 ' + d.fichier.nom : ''), ts: d.ts } : null }; };
        const canaux = [{ canal: 'general', nom: 'Général', ...resume('general') }]
          .concat(D.comptes.filter((c) => c.id !== moi.id).map((c) => ({ canal: canalDM(moi.id, c.id), nom: c.nom, avec: c.id, ...resume(canalDM(moi.id, c.id)) })));
        json(res, { canaux, membres: D.comptes.map(publicDe), moi: publicDe(moi) }); return true;
      }
      if (r === '/messages' && M === 'GET') {
        const canal = url.searchParams.get('canal') || 'general'; if (!accesCanal(moi, canal)) return err(res, json, 'Discussion inaccessible.', 403);
        const apres = +url.searchParams.get('apres') || 0;
        const L = D.messages.filter((x) => x.canal === canal && x.ts > apres).slice(-200);
        (D.lus[moi.id] ||= {})[canal] = Date.now(); ecrire();
        json(res, { messages: L }); return true;
      }
      if (r === '/messages' && M === 'POST') {
        const b = await lireJson(req), canal = b.canal || 'general'; if (!accesCanal(moi, canal)) return err(res, json, 'Discussion inaccessible.', 403);
        const texte = String(b.texte || '').trim().slice(0, 4000);
        if (!texte && !b.fichier) return err(res, json, 'Message vide.');
        const msg = { id: id('m'), canal, de: moi.id, texte, ts: Date.now() };
        if (b.fichier) { const f = deposer(moi, b.fichier, 'discussion'); f.canal = canal; msg.fichier = { id: f.id, nom: f.nom, mime: f.mime, taille: f.taille }; }
        D.messages.push(msg);
        if (D.messages.length > MAX_MESSAGES) {
          const partis = D.messages.splice(0, D.messages.length - MAX_MESSAGES);
          partis.filter((x) => x.fichier).forEach((x) => { const f = D.fichiers.find((y) => y.id === x.fichier.id); if (f) supprimerFichier(f); });
        }
        (D.lus[moi.id] ||= {})[canal] = Date.now();
        ecrire(true); json(res, { message: msg }); return true;
      }
      if ((m = /^\/fichiers\/(\w+)$/.exec(r)) && M === 'GET') {
        const f = D.fichiers.find((x) => x.id === m[1]);
        const ok = f && (f.usage === 'espace' ? f.par === moi.id : accesCanal(moi, f.canal));
        if (!ok) return err(res, json, 'Fichier introuvable.', 404);
        const buf = fs.readFileSync(path.join(FICHIERS, f.id));
        res.writeHead(200, { 'content-type': f.mime, 'content-length': buf.length, 'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(f.nom)}`, 'x-content-type-options': 'nosniff', 'content-security-policy': 'sandbox' });
        res.end(buf); return true;
      }

      /* espace de travail personnel : fichiers visibles par leur seul propriétaire */
      if (r === '/espace' && M === 'GET') { json(res, { fichiers: D.fichiers.filter((f) => f.usage === 'espace' && f.par === moi.id).map(({ id: i, nom, mime, taille, date }) => ({ id: i, nom, mime, taille, date })) }); return true; }
      if (r === '/espace' && M === 'POST') { const f = deposer(moi, await lireJson(req), 'espace'); ecrire(true); json(res, { fichier: { id: f.id, nom: f.nom, mime: f.mime, taille: f.taille, date: f.date } }); return true; }
      if ((m = /^\/espace\/(\w+)$/.exec(r)) && M === 'DELETE') {
        const f = D.fichiers.find((x) => x.id === m[1] && x.usage === 'espace' && x.par === moi.id); if (!f) return err(res, json, 'Fichier introuvable.', 404);
        supprimerFichier(f); ecrire(true); json(res, { ok: true }); return true;
      }
      return err(res, json, 'Route inconnue.', 404);
    } catch (e) {
      json(res, { erreur: e instanceof SyntaxError ? 'Requête illisible.' : (e.message || String(e)) }, e.status || (e instanceof SyntaxError ? 400 : 500)); return true;
    }
  }
  return { routes, _donnees: () => D, _ecrire: () => ecrire(true) };
}
