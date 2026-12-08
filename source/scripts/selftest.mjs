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
console.log(`\n${ok} vérifications réussies`);
