/**
 * CLIPIA — Gmail avec un « mot de passe d'application » (Google bloque le mot de passe habituel).
 * Envoi par SMTP (smtp.gmail.com:465), lecture par IMAP (imap.gmail.com:993), en TLS, sans dépendance.
 * L'adresse et le mot de passe d'application sont rangés dans le coffre chiffré du serveur ;
 * ils ne repartent jamais vers le téléphone.
 *
 * Routes du téléphone (jeton d'appairage) :
 *   GET  /api/telephone/gmail/etat                   { configure, adresse }
 *   POST /api/telephone/gmail/config   { adresse, motDePasse }  (teste la connexion avant d'enregistrer)
 *   DELETE /api/telephone/gmail/config
 *   POST /api/telephone/gmail/envoyer  { a, mime }   mime = message complet (sans From, ajouté ici)
 *   GET  /api/telephone/gmail/chercher?de=<adresse>&depuis=<ms>&n=3
 */
import tls from 'node:tls';

const HOTES = () => ({
  smtp: { host: process.env.GMAIL_SMTP_HOTE || 'smtp.gmail.com', port: +(process.env.GMAIL_SMTP_PORT || 465) },
  imap: { host: process.env.GMAIL_IMAP_HOTE || 'imap.gmail.com', port: +(process.env.GMAIL_IMAP_PORT || 993) },
  verifier: process.env.GMAIL_TLS_TEST !== '1'
});
const adresseValide = (a) => /^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$/.test(a || '');

/* Lecture ligne par ligne d'une socket TLS */
function connexion({ host, port }, verifier) {
  return new Promise((ok, ko) => {
    const s = tls.connect({ host, port, servername: host, rejectUnauthorized: verifier, timeout: 30000 }, () => ok(lecteur(s)));
    s.once('error', ko);
    s.once('timeout', () => { s.destroy(); ko(new Error('Délai dépassé avec ' + host)); });
  });
}
function lecteur(s) {
  let tampon = Buffer.alloc(0); const attente = [];
  s.on('data', (d) => { tampon = Buffer.concat([tampon, d]); vider(); });
  s.on('error', (e) => { while (attente.length) attente.shift().ko(e); });
  s.on('close', () => { while (attente.length) attente.shift().ko(new Error('Connexion fermée')); });
  function vider() {
    while (attente.length) {
      const a = attente[0];
      if (a.octets != null) { if (tampon.length < a.octets) return; const r = tampon.subarray(0, a.octets); tampon = tampon.subarray(a.octets); attente.shift().ok(r.toString('utf8')); continue; }
      const i = tampon.indexOf('\r\n'); if (i < 0) return;
      const l = tampon.subarray(0, i).toString('utf8'); tampon = tampon.subarray(i + 2); attente.shift().ok(l);
    }
  }
  return {
    ligne: () => new Promise((ok, ko) => { attente.push({ ok, ko }); vider(); }),
    octets: (n) => new Promise((ok, ko) => { attente.push({ ok, ko, octets: n }); vider(); }),
    ecrire: (t) => s.write(t),
    fermer: () => { try { s.end(); } catch {} }
  };
}

/* ── SMTP ─────────────────────────────────────────────────────────────── */
async function smtpReponse(c) { let l, tout = []; do { l = await c.ligne(); tout.push(l); } while (/^\d{3}-/.test(l)); return { code: +l.slice(0, 3), texte: tout.join(' ') }; }
async function smtpCmd(c, cmd, attendu) {
  if (cmd != null) c.ecrire(cmd + '\r\n');
  const r = await smtpReponse(c);
  if (!attendu.includes(r.code)) {
    if (r.code === 535) throw new Error('Gmail refuse la connexion : vérifie l\'adresse et le mot de passe d\'application (16 lettres, sans espaces).');
    throw new Error('Gmail (SMTP) : ' + r.texte.slice(0, 160));
  }
  return r;
}
export async function envoyerSmtp({ adresse, motDePasse }, a, mime) {
  const H = HOTES(), c = await connexion(H.smtp, H.verifier);
  try {
    await smtpCmd(c, null, [220]);
    await smtpCmd(c, 'EHLO clipia', [250]);
    await smtpCmd(c, 'AUTH PLAIN ' + Buffer.from('\0' + adresse + '\0' + motDePasse).toString('base64'), [235]);
    if (!a) { await smtpCmd(c, 'QUIT', [221]).catch(() => {}); return { ok: true }; }   // simple test de connexion
    await smtpCmd(c, `MAIL FROM:<${adresse}>`, [250]);
    for (const dest of [].concat(a).filter(Boolean)) await smtpCmd(c, `RCPT TO:<${dest}>`, [250, 251]);
    await smtpCmd(c, 'DATA', [354]);
    const corps = (/^from:/im.test(mime.split(/\r?\n\r?\n/)[0]) ? '' : `From: <${adresse}>\r\n`) + `Date: ${new Date().toUTCString()}\r\nMessage-ID: <${Date.now().toString(36)}.${Math.random().toString(36).slice(2)}@clipia>\r\n` + mime;
    c.ecrire(corps.replace(/\r?\n/g, '\r\n').replace(/^\./gm, '..') + '\r\n.\r\n');
    await smtpCmd(c, null, [250]);
    await smtpCmd(c, 'QUIT', [221]).catch(() => {});
    return { ok: true };
  } finally { c.fermer(); }
}

/* ── IMAP ─────────────────────────────────────────────────────────────── */
let tagN = 0;
async function imapCmd(c, cmd) {
  const tag = 'C' + (++tagN); c.ecrire(`${tag} ${cmd}\r\n`);
  const lignes = [];
  for (;;) {
    let l = await c.ligne();
    // un littéral {n} : les n octets suivent, puis la suite de la ligne
    let m; while ((m = /\{(\d+)\}$/.exec(l))) { const lit = await c.octets(+m[1]); const suite = await c.ligne(); l = l.slice(0, m.index) + JSON.stringify(lit) + suite; }
    if (l.startsWith(tag + ' ')) {
      if (!/^\S+ OK/i.test(l)) {
        if (/AUTHENTICATIONFAILED|Invalid credentials/i.test(l)) throw new Error('Gmail refuse la connexion : vérifie l\'adresse et le mot de passe d\'application.');
        throw new Error('Gmail (IMAP) : ' + l.slice(tag.length + 1, 200));
      }
      return lignes;
    }
    lignes.push(l);
  }
}
const qImap = (s) => '"' + String(s).replace(/["\\]/g, '') + '"';
const MOIS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function decoderEntete(v) {
  return String(v || '').replace(/=\?([^?]+)\?([BQ])\?([^?]*)\?=/gi, (_, cs, e, t) => {
    try { return e.toUpperCase() === 'B' ? Buffer.from(t, 'base64').toString('utf8') : Buffer.from(t.replace(/_/g, ' ').replace(/=([0-9A-F]{2})/gi, (x, h) => String.fromCharCode(parseInt(h, 16))), 'latin1').toString('utf8'); } catch { return t; }
  }).trim();
}
export async function chercherImap({ adresse, motDePasse }, { de, depuis, n = 3 } = {}) {
  const H = HOTES(), c = await connexion(H.imap, H.verifier);
  try {
    const salut = await c.ligne(); if (!/^\* OK/i.test(salut)) throw new Error('Gmail (IMAP) indisponible.');
    await imapCmd(c, `LOGIN ${qImap(adresse)} ${qImap(motDePasse)}`);
    if (de === undefined && depuis === undefined) { await imapCmd(c, 'LOGOUT').catch(() => {}); return []; }   // simple test
    await imapCmd(c, 'EXAMINE INBOX');                       // lecture seule : rien n'est marqué comme lu
    const d = new Date(+depuis || Date.now() - 30 * 864e5);
    const crit = [de && adresseValide(de) ? `FROM ${qImap(de)}` : '', `SINCE ${d.getUTCDate()}-${MOIS[d.getUTCMonth()]}-${d.getUTCFullYear()}`].filter(Boolean).join(' ');
    const r = await imapCmd(c, `SEARCH ${crit}`);
    const ids = ((r.find((l) => l.startsWith('* SEARCH')) || '').slice(8).trim().split(/\s+/).filter(Boolean)).slice(-Math.min(10, +n || 3));
    const out = [];
    for (const id of ids.reverse()) {
      const f = await imapCmd(c, `FETCH ${id} (BODY.PEEK[HEADER.FIELDS (FROM SUBJECT DATE)] BODY.PEEK[TEXT]<0.1500>)`);
      const tout = f.join('\n');
      const lits = [...tout.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => { try { return JSON.parse('"' + m[1] + '"'); } catch { return m[1]; } });
      const ent = lits.find((x) => /^(from|subject|date):/im.test(x)) || '';
      const h = (k) => decoderEntete(((new RegExp('^' + k + ':\\s*(.*(?:\\r?\\n[ \\t].*)*)', 'im').exec(ent) || [])[1] || '').replace(/\r?\n[ \t]+/g, ' '));
      const texte = (lits.find((x) => x !== ent) || '').replace(/<[^>]+>/g, ' ').replace(/=\r?\n/g, '').replace(/\s+/g, ' ').trim();
      out.push({ de: h('From'), sujet: h('Subject'), date: h('Date'), extrait: texte.slice(0, 400) });
    }
    await imapCmd(c, 'LOGOUT').catch(() => {});
    return out;
  } finally { c.fermer(); }
}

/* Message complet (texte + pièces jointes HTML), encodé pour SMTP */
export function construireMime({ a, sujet, texte, pieces = [] }) {
  const b64 = (t) => Buffer.from(t, 'utf8').toString('base64').replace(/.{76}/g, '$&\r\n');
  const f = 'clipia' + Math.random().toString(36).slice(2);
  let m = `To: ${a}\r\nSubject: =?UTF-8?B?${Buffer.from(sujet || '', 'utf8').toString('base64')}?=\r\nMIME-Version: 1.0\r\n`;
  if (!pieces.length) return m + `Content-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(texte)}`;
  m += `Content-Type: multipart/mixed; boundary="${f}"\r\n\r\n--${f}\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(texte)}\r\n`;
  for (const p of pieces) { const nom = String(p.nom).replace(/[^\w.-]/g, '_'); m += `--${f}\r\nContent-Type: text/html; charset=UTF-8; name="${nom}"\r\nContent-Disposition: attachment; filename="${nom}"\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(p.html)}\r\n`; }
  return m + `--${f}--`;
}

/* ── Routes ───────────────────────────────────────────────────────────── */
export function creerGmailAppli({ vault }) {
  const id = () => ({ adresse: vault.get('GMAIL_ADRESSE'), motDePasse: vault.get('GMAIL_MDP_APPLI') });
  return async function routes(req, res, p, url, lireJson, json) {
    if (!p.startsWith('/api/telephone/gmail/')) return false;
    try {
      if (p.endsWith('/etat') && req.method === 'GET') { const i = id(); json(res, { configure: !!(i.adresse && i.motDePasse), adresse: i.adresse || '' }); return true; }
      if (p.endsWith('/config') && req.method === 'DELETE') { vault.remove('GMAIL_ADRESSE'); vault.remove('GMAIL_MDP_APPLI'); json(res, { ok: true }); return true; }
      if (p.endsWith('/config') && req.method === 'POST') {
        const b = await lireJson(req), adresse = String(b.adresse || '').trim(), motDePasse = String(b.motDePasse || '').replace(/\s+/g, '');
        if (!adresseValide(adresse)) { json(res, { erreur: 'Adresse Gmail invalide.' }, 400); return true; }
        if (motDePasse.length < 16) { json(res, { erreur: 'Le mot de passe d\'application fait 16 lettres (ton mot de passe habituel ne marche pas).' }, 400); return true; }
        await envoyerSmtp({ adresse, motDePasse }, null, null);   // teste l'envoi
        await chercherImap({ adresse, motDePasse });              // teste la lecture
        vault.set('GMAIL_ADRESSE', adresse, { label: 'Gmail — adresse' });
        vault.set('GMAIL_MDP_APPLI', motDePasse, { label: 'Gmail — mot de passe d\'application' });
        json(res, { ok: true, adresse }); return true;
      }
      const i = id(); if (!i.adresse || !i.motDePasse) { json(res, { erreur: 'Gmail n\'est pas configuré sur le serveur.' }, 409); return true; }
      if (p.endsWith('/envoyer') && req.method === 'POST') {
        const b = await lireJson(req);
        if (!adresseValide(b.a)) { json(res, { erreur: 'Destinataire invalide.' }, 400); return true; }
        if (!b.mime || String(b.mime).length > 15_000_000) { json(res, { erreur: 'Message vide ou trop lourd.' }, 400); return true; }
        await envoyerSmtp(i, b.a, String(b.mime)); json(res, { ok: true }); return true;
      }
      if (p.endsWith('/chercher') && req.method === 'GET') {
        json(res, { messages: await chercherImap(i, { de: url.searchParams.get('de') || '', depuis: url.searchParams.get('depuis') || '', n: url.searchParams.get('n') || 3 }) }); return true;
      }
    } catch (e) { json(res, { erreur: e.message || String(e) }, 502); return true; }
    return false;
  };
}
