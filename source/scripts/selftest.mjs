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
