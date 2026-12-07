/**
 * CLIPIA — Exécuteur d'agent (« bac à sable »).
 *
 * Un exécuteur par agent, chacun dans SA machine (conteneur aujourd'hui, VM
 * Fargate ou EC2 demain). Il ne fait qu'une chose : lancer les commandes que
 * l'orchestrateur Clipia lui confie, dans son propre espace (/espace), et
 * rendre la sortie. Il ne détient aucune clé d'IA ni aucun secret de Clipia.
 *
 * Isolation (fixée par docker-compose, pas par ce fichier) : utilisateur non
 * root, système de fichiers en lecture seule sauf /espace et /tmp, aucune
 * capacité Linux, réseau interne seulement (pas d'internet par défaut).
 *
 * API (jeton Bearer obligatoire, CLIPIA_BAC_JETON) :
 *   GET  /sante                 → { ok, agent }
 *   POST /executer { argv?:[…], commande?:"…", dossier?:"rel", delaiMs? }
 *        → { code, signal, sortie, ms }
 * Zéro dépendance : Node 22 seul.
 */
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';

const AGENT = process.env.CLIPIA_AGENT || 'agent';
const ESPACE = path.resolve(process.env.CLIPIA_ESPACE || '/espace');
const JETON = process.env.CLIPIA_BAC_JETON || '';
const PORT = Number(process.env.PORT || 8790);
const MAX_SORTIE = 200_000;
const DELAI_MAX = 15 * 60_000;

if (JETON.length < 24) { console.error('[bac] CLIPIA_BAC_JETON absent ou trop court : refus de démarrer.'); process.exit(1); }
fs.mkdirSync(ESPACE, { recursive: true });

const egal = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const repondre = (res, code, d) => { const b = JSON.stringify(d); res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(b) }); res.end(b); };

function dossier(rel) {
  const d = path.resolve(ESPACE, String(rel || '.').replace(/^\/+/, ''));
  if (d !== ESPACE && !d.startsWith(ESPACE + path.sep)) throw new Error('Dossier hors de l\'espace de l\'agent.');
  fs.mkdirSync(d, { recursive: true });
  return d;
}

function executer({ argv, commande, dossier: rel, delaiMs }) {
  const cwd = dossier(rel);
  const delai = Math.min(Number(delaiMs) || 180_000, DELAI_MAX);
  const env = { PATH: process.env.PATH, HOME: ESPACE, LANG: 'C.UTF-8', CLIPIA_AGENT: AGENT, TMPDIR: '/tmp' };
  return new Promise((ok) => {
    const t0 = Date.now();
    let ps;
    try {
      ps = Array.isArray(argv) && argv.length
        ? spawn(String(argv[0]), argv.slice(1).map(String), { cwd, env, timeout: delai })
        : spawn(String(commande || ''), { cwd, env, timeout: delai, shell: '/bin/sh' });
    } catch (e) { return ok({ code: -1, sortie: 'Échec du lancement : ' + e.message, ms: 0 }); }
    let sortie = '';
    const avaler = d => { if (sortie.length < MAX_SORTIE) sortie += d; };
    ps.stdout.on('data', avaler); ps.stderr.on('data', avaler);
    ps.on('error', e => ok({ code: -1, sortie: 'Échec du lancement : ' + e.message, ms: Date.now() - t0 }));
    ps.on('close', (code, signal) => ok({ code: code ?? -1, signal, sortie, ms: Date.now() - t0 }));
  });
}

http.createServer(async (req, res) => {
  try {
    if (req.url === '/sante') return repondre(res, 200, { ok: true, agent: AGENT });
    if (!egal(req.headers.authorization || '', 'Bearer ' + JETON)) return repondre(res, 401, { erreur: 'jeton' });
    if (req.url === '/executer' && req.method === 'POST') {
      let b = ''; for await (const c of req) { b += c; if (b.length > 1_000_000) return repondre(res, 413, { erreur: 'trop gros' }); }
      const j = JSON.parse(b || '{}');
      if (!j.commande && !(Array.isArray(j.argv) && j.argv.length)) return repondre(res, 400, { erreur: 'commande vide' });
      return repondre(res, 200, await executer(j));
    }
    repondre(res, 404, { erreur: 'introuvable' });
  } catch (e) { repondre(res, 400, { erreur: String(e.message || e) }); }
}).listen(PORT, '0.0.0.0', () => console.log(`[bac] agent « ${AGENT} » prêt sur ${PORT}, espace ${ESPACE}`));
