#!/usr/bin/env node
/** CLIPIA — auto-test sans dépendance : syntaxe, garde-fous d'évolution, démarrage du serveur. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { cheminAutorise, extraireJson, appliquerPlan } from './evolution.mjs';

const racine = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
let ok = 0; const t = (nom, f) => { f(); ok++; console.log('  ✓ ' + nom); };

// 1. Syntaxe de tous les JS
const js = [];
(function marche(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
  if (['node_modules', 'data', 'dist', '.git', 'android', 'desktop'].includes(e.name)) continue;
  const p = path.join(d, e.name); e.isDirectory() ? marche(p) : /\.(js|mjs)$/.test(e.name) && js.push(p); } })(racine);
t(`syntaxe de ${js.length} fichiers`, () => { for (const f of js) { const r = spawnSync(process.execPath, ['--check', f]); assert.equal(r.status, 0, f + '\n' + r.stderr); } });

// 2. Garde-fous de l'agent d'évolution
t('chemins interdits refusés', () => {
  for (const p of ['../x', '/etc/passwd', '.github/workflows/x.yml', 'package.json', '.env', 'server/../.env', 'data/x', 'scripts/evolution.mjs', 'server/', 'a\\b', ''])
    assert.equal(cheminAutorise(p), false, p);
});
t('chemins autorisés acceptés', () => { for (const p of ['server/noyau/x.js', 'web/app.js', 'docs/a.md', 'README.md']) assert.equal(cheminAutorise(p), true, p); });
t('extraction JSON', () => { assert.deepEqual(extraireJson('```json\n{"a":1}\n```'), { a: 1 }); assert.equal(extraireJson('rien'), null); });
t('plan appliqué / ambigu refusé', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'evo-')); fs.mkdirSync(path.join(d, 'web'));
  fs.writeFileSync(path.join(d, 'web/a.js'), 'x=1;y=1;');
  assert.throws(() => appliquerPlan({ edits: [{ chemin: 'web/a.js', ancien: '1', nouveau: '2' }] }, d), /ambigu/);
  assert.throws(() => appliquerPlan({ fichiers: [{ chemin: '.github/workflows/p.yml', contenu: 'x' }] }, d), /refusé/);
  appliquerPlan({ edits: [{ chemin: 'web/a.js', ancien: 'x=1', nouveau: 'x=2' }], fichiers: [{ chemin: 'web/b.js', contenu: 'ok' }] }, d);
  assert.equal(fs.readFileSync(path.join(d, 'web/a.js'), 'utf8'), 'x=2;y=1;');
  fs.rmSync(d, { recursive: true });
});

// 3. Le serveur démarre et répond ; Clipia est gratuite (aucun 402), l'option développeur est inactive par défaut
async function lancer(env) {
  const port = 4700 + Math.floor(Math.random() * 200);
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clipia-data-'));
  const srv = spawn(process.execPath, ['server/index.js'], { cwd: racine, env: { ...process.env, PORT: String(port), CLIPIA_DATA_DIR: dataDir, ...env }, stdio: 'ignore' });
  let statut = 0, licence = null, agents = null;
  for (let i = 0; i < 40 && !statut; i++) {
    await new Promise(r => setTimeout(r, 250));
    try { const r = await fetch(`http://127.0.0.1:${port}/api/etat`); statut = r.status; licence = await (await fetch(`http://127.0.0.1:${port}/api/licence/etat`)).json(); agents = await (await fetch(`http://127.0.0.1:${port}/api/agents/activite`)).json(); } catch {}
  }
  srv.kill();
  await new Promise(r => { srv.once('exit', r); setTimeout(r, 1500); });
  try { fs.rmSync(dataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
  return { statut, licence, agents };
}
const avec = await lancer({ CLIPIA_TEST_SANS_LICENCE: '1' });
t('le serveur répond sur /api/etat', () => assert.equal(avec.statut, 200, 'serveur injoignable'));
const sans = await lancer({ CLIPIA_TEST_SANS_LICENCE: '' });
t('gratuite : l\'API répond sans licence (pas de 402) et l\'option développeur est inactive', () => { assert.equal(sans.statut, 200); assert.equal(sans.licence?.active, true); assert.equal(sans.licence?.dev, false); });
t('tableau de bord : /api/agents/activite liste les agents', () => { assert.ok(Array.isArray(avec.agents?.agents)); assert.ok(avec.agents.agents.some(a => a.id === 'travaux')); });
const act = await import(new URL('../server/noyau/activite.js', import.meta.url));
t('activité : les secrets sont masqués et les étapes suivies', () => {
  act._reinitialiser();
  const suivi = act.suivre('developpeur', 'essai');
  suivi({ type: 'outil', outil: 'executer', parametres: { commande: 'ls', api_key: 'gsk_abcdefghijklmnop1234' } });
  suivi.terminer('ok');
  const i = act.instantane();
  assert.equal(i.evenements.length, 3);
  assert.ok(!JSON.stringify(i).includes('gsk_abcdefghijklmnop1234'));
  assert.equal(i.agents.find(a => a.id === 'developpeur').statut, 'repos');
});
const { verifier } = await import(new URL('../server/noyau/licence.js', import.meta.url));
t('un faux code de licence est rejeté', () => { assert.equal(verifier('CLIPX-AAAAA-BBBBB-CCCCC', 'a@b.fr').ok, false); assert.equal(verifier('n\'importe quoi'.repeat(12), 'a@b.fr').ok, false); });
const postes = await import(new URL('../server/noyau/postes.js', import.meta.url));
t('postes : « @agent » vise le bon agent', () => {
  assert.equal(postes.viser('@developpeur ajoute un bouton').agent, 'developpeur');
  assert.equal(postes.viser('@Agent développeur : fais X').texte, 'fais X');
  assert.equal(postes.viser('bonjour'), null);
});
t('postes : instruction en direct lue une seule fois, fichier assaini', () => {
  postes._reinitialiser();
  postes.recevoir('developpeur', 'change la couleur', { travaille: true });
  assert.match(postes.instructionsPourContexte('developpeur'), /change la couleur/);
  assert.equal(postes.instructionsPourContexte('developpeur'), '');
  const f = postes.deposerFichier('developpeur', '../../etc/passwd', Buffer.from('x'));
  assert.ok(!f.fichier.includes('/'));
  assert.ok(postes.cheminFichier('developpeur', f.fichier));
  assert.equal(postes.cheminFichier('developpeur', '../messages.json'), null);
});
const { creerTeam } = await import(new URL('../server/team.js', import.meta.url));
{
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'clipia-team-'));
  const mails = [];
  const tm = creerTeam({ dossier, appareilProprietaire: (req) => req.headers.authorization === 'Bearer appaire', envoyerMail: async (m) => { mails.push(m); } });
  const appel = async (methode, chemin, corps, entetes = {}) => {
    const u = new URL('http://x/api/team' + chemin); let sortie = null;
    const res = { writeHead(c, h) { sortie = { code: c, h }; }, end(b) { sortie.corps = b; } };
    const json = (r, d, c = 200) => { sortie = { code: c, json: d }; };
    await tm.routes({ method: methode, headers: entetes }, res, u.pathname, u, async () => corps || {}, json);
    return sortie;
  };
  const r1 = await appel('POST', '/proprietaire', { email: 'Moi@Exemple.fr', nom: 'Moi', motDePasse: 'secret123' });
  const r2 = await appel('POST', '/proprietaire', { email: 'moi@exemple.fr', nom: 'Moi', motDePasse: 'secret123' }, { authorization: 'Bearer appaire' });
  const s1 = { 'x-clipia-session': r2.json.session };
  const inv = await appel('POST', '/inviter', { emails: ['ami@exemple.fr'], serveur: 'https://clipia.exemple.fr' }, s1);
  const code = inv.json.invitations[0].code;
  const mauvais = await appel('POST', '/rejoindre', { code, email: 'autre@exemple.fr', nom: 'X', motDePasse: 'secret123' });
  const rj = await appel('POST', '/rejoindre', { code, email: 'ami@exemple.fr', nom: 'Ami', motDePasse: 'motdepasse9' });
  const s2 = { 'x-clipia-session': rj.json.session };
  const encore = await appel('POST', '/rejoindre', { code, email: 'ami2@exemple.fr', nom: 'Y', motDePasse: 'secret123' });
  const dm = 'dm:' + [r2.json.moi.id, rj.json.moi.id].sort().join(':');
  const envoi = await appel('POST', '/messages', { canal: dm, texte: 'salut', fichier: { nom: '../plan.txt', mime: 'text/plain', b64: Buffer.from('bonjour').toString('base64') } }, s2);
  const canaux = await appel('GET', '/canaux', null, s1);
  const lu = await appel('GET', '/messages?canal=' + encodeURIComponent(dm), null, s1);
  const fich = await appel('GET', '/fichiers/' + envoi.json.message.fichier.id, null, s1);
  const esp = await appel('POST', '/espace', { nom: 'perso.txt', mime: 'text/plain', b64: Buffer.from('à moi').toString('base64') }, s2);
  const vole = await appel('GET', '/fichiers/' + esp.json.fichier.id, null, s1);
  const mauvaisMdp = await appel('POST', '/connexion', { email: 'ami@exemple.fr', motDePasse: 'faux1234' });
  const bonMdp = await appel('POST', '/connexion', { email: 'AMI@exemple.fr', motDePasse: 'motdepasse9' });
  const membreInvite = await appel('POST', '/inviter', { emails: ['z@exemple.fr'], serveur: 'https://clipia.exemple.fr' }, s2);
  t('team : comptes, invitation, discussion, fichiers et espace privé', () => {
    assert.equal(r1.code, 403, 'compte propriétaire sans appairage refusé');
    assert.equal(r2.code, 200); assert.equal(r2.json.moi.email, 'moi@exemple.fr'); assert.equal(r2.json.moi.role, 'proprietaire');
    assert.ok(!JSON.stringify(tm._donnees()).includes('secret123'), 'mot de passe jamais gardé en clair');
    assert.ok(!JSON.stringify(tm._donnees()).includes(r2.json.session), 'jeton de session jamais gardé en clair');
    assert.equal(mails.length, 1); assert.match(mails[0].texte, new RegExp(code));
    assert.match(inv.json.invitations[0].lien, /#rejoindre=https%3A%2F%2Fclipia\.exemple\.fr&code=/);
    assert.equal(mauvais.code, 403); assert.equal(rj.code, 200); assert.equal(encore.code, 404);
    assert.equal(envoi.code, 200); assert.equal(envoi.json.message.fichier.nom, '.._plan.txt'.replace(/^\.+/, ''));
    assert.equal(canaux.json.canaux.find((c) => c.canal === dm).nonLus, 1);
    assert.equal(lu.json.messages.length, 1); assert.equal(fich.code, 200); assert.equal(String(fich.corps), 'bonjour');
    assert.equal(vole.code, 404, 'l\'espace d\'un membre reste privé');
    assert.equal(mauvaisMdp.code, 401); assert.equal(bonMdp.code, 200);
    assert.equal(membreInvite.code, 403, 'seul le propriétaire invite');
  });
  tm._ecrire(); fs.rmSync(dossier, { recursive: true, force: true });
}
// Clipia Stream : inscription, connexion par identifiant ou e-mail, Google (vérifié côté serveur), favoris
const { creerStreamComptes } = await import(new URL('../server/stream-comptes.js', import.meta.url));
{
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'clipia-stream-'));
  const CID = 'cid-test.apps.googleusercontent.com';
  const jetons = {
    bon: { aud: CID, iss: 'https://accounts.google.com', exp: String(Math.floor(Date.now() / 1000) + 600), email: 'Marie@Exemple.fr', email_verified: 'true', sub: 'g-1', name: 'Marie' },
    neuf: { aud: CID, iss: 'accounts.google.com', exp: String(Math.floor(Date.now() / 1000) + 600), email: 'jean.dupont@gmail.com', email_verified: true, sub: 'g-2', name: 'Jean' },
    autre: { aud: 'pirate.apps.googleusercontent.com', iss: 'accounts.google.com', exp: String(Math.floor(Date.now() / 1000) + 600), email: 'x@y.fr', email_verified: true, sub: 'g-3' }
  };
  const fetchFn = async (u) => { const k = new URL(u).searchParams.get('id_token').replace(/^jwt-/, '').split('.')[0]; return jetons[k] ? { ok: true, json: async () => jetons[k] } : { ok: false, json: async () => ({}) }; };
  const sc = creerStreamComptes({ dossier, googleClientId: () => CID, fetchFn });
  const appel = async (methode, chemin, corps, session) => {
    let sortie = null; const json = (r, d, c = 200) => { sortie = { code: c, json: d }; };
    await sc.routes({ method: methode, headers: session ? { 'x-clipia-stream': session } : {} }, {}, '/api/stream' + chemin, async () => corps || {}, json);
    return sortie;
  };
  const cfg = await appel('GET', '/config');
  const faible = await appel('POST', '/inscription', { identifiant: 'marie.d', email: 'marie@exemple.fr', motDePasse: 'court' });
  const ins = await appel('POST', '/inscription', { identifiant: 'Marie.D', email: 'marie@exemple.fr', motDePasse: 'motdepasse9', nom: 'Marie' });
  const doublon = await appel('POST', '/inscription', { identifiant: 'marie.d', email: 'autre@exemple.fr', motDePasse: 'motdepasse9' });
  const parId = await appel('POST', '/connexion', { identifiant: 'marie.d', motDePasse: 'motdepasse9' });
  const parMail = await appel('POST', '/connexion', { identifiant: 'MARIE@exemple.fr', motDePasse: 'motdepasse9' });
  const faux = await appel('POST', '/connexion', { identifiant: 'marie.d', motDePasse: 'mauvais99' });
  const fav = await appel('PUT', '/favoris', { favoris: ['fip', 'france-inter', '<script>'] }, parId.json.session);
  const favLu = await appel('GET', '/favoris', null, parMail.json.session);
  const jwt = (k) => 'jwt-' + k + '.0123456789abcdefghij';
  const gRelie = await appel('POST', '/google', { credential: jwt('bon') });
  const gNeuf = await appel('POST', '/google', { credential: jwt('neuf') });
  const gAutre = await appel('POST', '/google', { credential: jwt('autre') });
  const gFaux = await appel('POST', '/google', { credential: jwt('inconnu') });
  const gMdp = await appel('POST', '/connexion', { identifiant: 'jean.dupont', motDePasse: 'motdepasse9' });
  const sansSession = await appel('GET', '/moi');
  const deco = await appel('POST', '/deconnexion', null, parId.json.session);
  const apresDeco = await appel('GET', '/moi', null, parId.json.session);
  t('stream : inscription, connexion par identifiant ou e-mail, favoris, déconnexion', () => {
    assert.equal(cfg.json.google, CID);
    assert.equal(faible.code, 400); assert.equal(ins.code, 200); assert.equal(ins.json.moi.identifiant, 'marie.d');
    assert.equal(doublon.code, 409); assert.equal(parId.code, 200); assert.equal(parMail.code, 200); assert.equal(faux.code, 401);
    assert.deepEqual(fav.json.favoris, ['fip', 'france-inter']); assert.deepEqual(favLu.json.favoris, ['fip', 'france-inter']);
    assert.equal(sansSession.code, 401); assert.equal(deco.code, 200); assert.equal(apresDeco.code, 401);
    assert.ok(!JSON.stringify(sc._donnees()).includes('motdepasse9'), 'mot de passe jamais gardé en clair');
    assert.ok(!JSON.stringify(sc._donnees()).includes(parId.json.session), 'jeton de session jamais gardé en clair');
  });
  t('stream : connexion Google vérifiée côté serveur (compte relié ou créé, jeton étranger refusé)', () => {
    assert.equal(gRelie.code, 200); assert.equal(gRelie.json.moi.id, ins.json.moi.id, 'même e-mail vérifié : compte relié'); assert.equal(gRelie.json.moi.google, true);
    assert.equal(gNeuf.code, 200); assert.equal(gNeuf.json.moi.identifiant, 'jean.dupont'); assert.equal(gNeuf.json.moi.motDePasse, false);
    assert.equal(gAutre.code, 401); assert.equal(gFaux.code, 401);
    assert.equal(gMdp.code, 401); assert.match(gMdp.json.erreur, /Google/);
  });
  fs.rmSync(dossier, { recursive: true, force: true });
}
// Vente par abonnement : Stripe simulé (aucun appel réseau)
{
  const { creerVente } = await import(new URL('../server/vente.js', import.meta.url));
  const dos = fs.mkdtempSync(path.join(os.tmpdir(), 'clipia-vente-'));
  const appels = []; let cle = 'sk_test_x', mails = [];
  const sub = { id: 'sub_1', customer: 'cus_1', status: 'trialing', trial_end: 2e9, current_period_end: 2e9, cancel_at_period_end: false, metadata: { clipia_formule: 'essai', clipia_email: 'a@b.fr' } };
  const fetchFn = async (u, o) => { appels.push({ u, o }); const r = (j) => ({ ok: true, status: 200, json: async () => j });
    if (u.endsWith('/checkout/sessions')) return r({ id: 'cs_test_abcdefgh', url: 'https://checkout.stripe.com/x' });
    if (u.includes('/checkout/sessions/cs_test_abcdefgh')) return r({ status: 'complete', customer_details: { email: 'a@b.fr' }, subscription: sub });
    if (u.includes('/billing_portal/sessions')) return r({ url: 'https://billing.stripe.com/p' });
    return { ok: false, status: 404, json: async () => ({ error: { message: 'inconnu' } }) }; };
  const v = creerVente({ dossier: dos, cleStripe: () => cle, urlAppli: () => 'https://exemple.fr/app/', fetchFn, envoyerMail: async (m) => mails.push(m) });
  const c = await v.commander({ formule: 'essai', email: 'A@b.fr' });
  const corps = new URLSearchParams(appels[0].o.body);
  const act = await v.activer({ session: c.session });
  const st = await v.statut({ jeton: act.jeton });
  const inconnu = await v.statut({ jeton: 'faux' });
  const d = await v.commander({ formule: 'direct', email: 'c@d.fr' }); const corps2 = new URLSearchParams(appels.at(-1).o.body);
  await v.retrouver({ email: 'a@b.fr' }); const code = /: (\d{6})/.exec(mails[0]?.sujet || '')?.[1];
  let refus = null; try { v.code({ email: 'a@b.fr', code: '000000' === code ? '111111' : '000000' }); } catch (e) { refus = e.message; }
  const rec = v.code({ email: 'a@b.fr', code });
  v.evenement({ type: 'customer.subscription.deleted', data: { object: { ...sub, status: 'canceled' } } });
  const apres = await v.statut({ jeton: act.jeton });
  cle = ''; const vs = creerVente({ dossier: dos, cleStripe: () => '', urlAppli: () => 'x', simulation: () => true, envoyerMail: async () => {} });
  const sim = await vs.commander({ formule: 'direct', email: 'e@f.fr' }); const simAct = await vs.activer({ session: sim.session });
  const fichier = fs.readFileSync(path.join(dos, 'vente', 'abonnes.json'), 'utf8');
  t('vente : essai 7 jours puis 9,90 €, carte demandée dès l\'essai', () => {
    assert.equal(corps.get('mode'), 'subscription'); assert.equal(corps.get('subscription_data[trial_period_days]'), '7');
    assert.equal(corps.get('line_items[0][price_data][unit_amount]'), '990'); assert.equal(corps.get('payment_method_collection'), 'always');
    assert.equal(corps.get('customer_email'), 'a@b.fr'); assert.match(corps.get('success_url'), /\{CHECKOUT_SESSION_ID\}/);
  });
  t('vente : formule directe à 5,90 € sans essai', () => { assert.equal(corps2.get('line_items[0][price_data][unit_amount]'), '590'); assert.equal(corps2.get('subscription_data[trial_period_days]'), null); assert.ok(d.url); });
  t('vente : activation → jeton, statut, jeton inconnu refusé, résiliation suivie', () => {
    assert.equal(act.jeton.length, 64); assert.equal(st.abonnement.acces, true); assert.equal(st.abonnement.statut, 'trialing');
    assert.equal(inconnu.abonnement, null); assert.equal(apres.abonnement.acces, false);
    assert.ok(!fichier.includes(act.jeton), 'le jeton ne doit pas être stocké en clair');
  });
  t('vente : retrouver par code e-mail (mauvais code refusé)', () => { assert.ok(code); assert.match(refus || '', /incorrect/); assert.equal(rec.jeton.length, 64); });
  t('vente : mode simulation sans compte Stripe', () => { assert.equal(sim.simulation, true); assert.equal(simAct.abonnement.acces, true); assert.equal(simAct.abonnement.simulation, true); });
  fs.rmSync(dos, { recursive: true, force: true });
}
// Dashboard Clipia X10 : synchro des applis, vue fusionnée, réglages par prompt (Claude simulé)
const dash = await import(new URL('../server/dashboard.js', import.meta.url));
t('dashboard : réglages vérifiés (liste fermée, bornes, cible existante)', () => {
  assert.equal(dash.validerChangement('profil.tu', 'false'), false);
  assert.equal(dash.validerChangement('vitesse', '0,9'), 0.9);
  assert.throws(() => dash.validerChangement('vitesse', 5), /entre/);
  assert.throws(() => dash.validerChangement('cles.groq', 'x'), /inconnu/);
  assert.throws(() => dash.validerChangement('agent.zzz.instructions', 'x', { agents: ['leo'] }), /introuvable/);
  assert.equal(dash.validerChangement('projet.p1.actif', 'oui', { projets: ['p1'] }), true);
});
{
  const http = await import('node:http');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clipia-dash-'));
  const coffre = new Map();
  const vault = { get: (k) => coffre.get(k) || '', resolve: (k) => coffre.get(k) || '', has: (k) => coffre.has(k), set: (k, v) => coffre.set(k, v), remove: (k) => coffre.delete(k) };
  let envoye = null;
  const fauxFetch = async (url, o) => { envoye = JSON.parse(o.body); return { ok: true, status: 200, json: async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ reponse: 'Je passe au vouvoiement et je mets le projet en pause.', changements: [{ cle: 'profil.tu', valeur: 'false', pourquoi: 'vouvoiement' }, { cle: 'projet.p1.actif', valeur: 'false', pourquoi: 'pause' }, { cle: 'cles.groq', valeur: 'x', pourquoi: 'interdit' }] }) }] }) }; };
  const d = dash.creerDashboard({ dossier: dir, vault, activite: null, fetchImpl: fauxFetch });
  const json = (res, data, code = 200) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(data)); };
  const jbody = async (req) => { let b = ''; for await (const c of req) b += c; return b ? JSON.parse(b) : {}; };
  const srv = http.createServer(async (req, res) => { const url = new URL(req.url, 'http://x'); if (!(await d.routes(req, res, url.pathname, url, jbody, json))) { res.writeHead(404); res.end(); } });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const B = `http://127.0.0.1:${srv.address().port}/api/telephone/dashboard`;
  const post = async (c, corps) => { const r = await fetch(B + c, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) }); return { s: r.status, j: await r.json() }; };
  const donnees = { reglages: { 'profil.tu': true }, agents: [{ id: 'leo', nom: 'Léo', role: 'chef', instructions: 'x' }],
    projets: [{ id: 'p1', nom: 'Boulangerie', actif: true, equipe: [{ nom: 'Prospecteur', emoji: '🦊', role: 'trouve' }],
      cycles: [{ n: 1, debut: 1, fin: 2, rapports: [{ agent: 'Prospecteur', texte: '3 contacts trouvés', actions: 4, creations: ['c1'], debut: 1, fin: 2 }] }],
      contacts: [{ id: 'k1', nom: 'Marie', entreprise: 'Pain Doré', tel: '03 26 00 00 00', email: 'marie@paindore.fr', site: 'javascript:alert(1)', statut: 'client', paye: true }],
      creations: [{ id: 'c1', titre: 'Site Pain Doré', genre: 'site', de: 'Développeur web', quand: 3 }], echanges: [] }],
    equipe: { prospects: [{ id: 7, entreprise: 'Garage Martin', ville: 'Reims', email: 'contact@garage.fr', site: 'https://garage.fr', statut: 'a_relancer', notes: [], envois: [{ a: 'contact@garage.fr', sujet: 'Votre site', texte: 'Bonjour', statut: 'envoye', date: 5 }] }] },
    missions: [] };
  const s1 = await post('/synchro', { appareil: 'tel-test1', nom: 'Test', donnees });
  const v = await (await fetch(B + '/vue')).json();
  const s3 = await post('/prompt', { texte: 'vouvoie-moi' });
  coffre.set('provider:anthropic', 'sk-ant-test-aaaaaaaaaaaaaaaaaaaaaaaa');
  const s4 = await post('/prompt', { texte: 'vouvoie-moi et mets la boulangerie en pause' });
  const s5 = await post('/consignes', { changements: s4.j.changements.filter((c) => !c.erreur) });
  const s6 = await post('/synchro', { appareil: 'tel-test1', nom: 'Test', donnees });
  const s7 = await post('/creation', { appareil: 'tel-test1', id: 'c1', titre: 'Site', html: '<h1>Pain Doré</h1>' });
  const crea = await fetch(B + '/creation/c1');
  await post('/consignes/' + s6.j.consignes[0].id + '/fait', { appareil: 'tel-test1', ok: true });
  const v2 = await (await fetch(B + '/vue')).json();
  srv.close(); await new Promise((r) => setTimeout(r, 1300)); fs.rmSync(dir, { recursive: true, force: true });
  t('dashboard : la synchro fusionne projets, audit, contacts et créations', () => {
    assert.equal(s1.s, 200); assert.deepEqual(s1.j.besoinCreations, ['c1']);
    assert.equal(v.resume.projets, 1); assert.equal(v.resume.contacts, 2); assert.equal(v.resume.clients, 1); assert.equal(v.resume.aRelancer, 1);
    assert.equal(v.audit[0].agent, 'Prospecteur'); assert.equal(v.contacts.find((k) => k.nom === 'Marie').site, '', 'lien javascript: refusé');
    assert.equal(v.echanges.length, 1);
  });
  t('dashboard : sans clé API, le prompt est refusé proprement', () => { assert.equal(s3.s, 400); assert.match(s3.j.erreur, /clé API/); });
  t('dashboard : Claude propose, le serveur filtre, l\'appli reçoit puis confirme', () => {
    assert.equal(envoye.model, 'claude-opus-5-5'); assert.equal(envoye.output_config.format.type, 'json_schema');
    assert.equal(s4.s, 200); assert.equal(s4.j.changements.length, 3); assert.ok(s4.j.changements[2].erreur);
    assert.equal(s5.j.consignes.length, 2);
    assert.deepEqual(s6.j.consignes.map((c) => [c.cle, c.valeur]), [['profil.tu', false], ['projet.p1.actif', false]]);
    assert.equal(v2.consignes.find((c) => c.id === s6.j.consignes[0].id).statut, 'appliquee');
  });
  t('dashboard : création reçue et servie isolée (CSP sandbox)', () => {
    assert.equal(s7.s, 200); assert.equal(crea.status, 200); assert.match(crea.headers.get('content-security-policy'), /sandbox/);
    assert.equal(v2.creations[0].disponible, true);
  });
}
console.log(`\n${ok} vérifications réussies`);
