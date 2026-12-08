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
console.log(`\n${ok} vérifications réussies`);
