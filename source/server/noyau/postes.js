/**
 * CLIPIA — Postes des agents : chaque agent a son « petit écran ».
 *
 * Un poste, c'est pour UN agent :
 *   • son fil d'activité en direct (repris de noyau/activite.js) ;
 *   • sa discussion dédiée avec la personne (écran ou WhatsApp) ;
 *   • les instructions données en temps réel, que l'agent lit à chaque étape ;
 *   • sa boîte de fichiers reçus (tout type : images, PDF, vidéos, archives…).
 *
 * Tout est rangé dans DATA_DIR/postes/<agent>/ : messages.json et entree/.
 * Ce découpage par dossier prépare la suite : chaque agent sur sa propre machine,
 * avec son propre disque, sans rien changer à cette API.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DATA_DIR } from '../lib/env.js';
import { store } from '../lib/store.js';
import { AGENTS, noter } from './activite.js';

export const POSTES_DIR = path.join(DATA_DIR, 'postes');
const MAX_MESSAGES = 500;
const MAX_FICHIER = 200 * 1024 * 1024;          // 200 Mo par fichier

const cache = new Map();                          // agent -> messages[]
const instructions = new Map();                   // agent -> [{ id, texte, fichiers }]
const abonnes = new Set();
let repondeur = null;                             // (agent, texte, historique) => Promise<string>
let envoyeurWhatsApp = null;                      // ({ destinataire, texte }) => Promise

export const existe = agent => Object.prototype.hasOwnProperty.call(AGENTS, agent);

function dossier(agent, ...sous) {
  if (!existe(agent)) throw new Error(`Agent inconnu : ${agent}`);
  const d = path.join(POSTES_DIR, agent, ...sous);
  fs.mkdirSync(d, { recursive: true });
  return d;
}

function messages(agent) {
  if (cache.has(agent)) return cache.get(agent);
  let l = [];
  try { l = JSON.parse(fs.readFileSync(path.join(dossier(agent), 'messages.json'), 'utf8')); } catch {}
  if (!Array.isArray(l)) l = [];
  cache.set(agent, l);
  return l;
}

function sauver(agent) {
  const f = path.join(dossier(agent), 'messages.json');
  const l = messages(agent).slice(-MAX_MESSAGES);
  cache.set(agent, l);
  fs.writeFileSync(f + '.tmp', JSON.stringify(l));
  fs.renameSync(f + '.tmp', f);
}

function diffuser(evt) { for (const f of [...abonnes]) { try { f(evt); } catch { abonnes.delete(f); } } }
export function abonner(f) { abonnes.add(f); return () => abonnes.delete(f); }

function ajouter(agent, m) {
  const msg = { id: crypto.randomBytes(6).toString('hex'), t: new Date().toISOString(), agent, fichiers: [], canal: 'ecran', ...m };
  msg.texte = String(msg.texte || '').slice(0, 8000);
  messages(agent).push(msg);
  sauver(agent);
  diffuser({ type: 'message', agent, message: msg });
  return msg;
}

/* ── Réglages ───────────────────────────────────────────────────────── */

/** Le numéro WhatsApp de la personne (format international sans +, ex. 33612345678). */
export const numeroWhatsApp = () => store.setting('postes:whatsapp') || '';
export function reglerWhatsApp(numero) {
  const n = String(numero || '').replace(/[^0-9]/g, '');
  if (n && (n.length < 8 || n.length > 15)) throw new Error('Numéro WhatsApp invalide : indicatif pays compris, sans le +.');
  store.setting('postes:whatsapp', n);
  return n;
}

export function brancher({ repondre, whatsapp } = {}) {
  if (repondre) repondeur = repondre;
  if (whatsapp) envoyeurWhatsApp = whatsapp;
}

/* ── Côté personne ──────────────────────────────────────────────────── */

/**
 * Message de la personne vers un agent. S'il travaille, c'est une instruction en
 * temps réel (lue à sa prochaine étape). S'il est au repos, l'agent répond.
 */
export async function recevoir(agent, texte, { canal = 'ecran', fichiers = [], travaille = false } = {}) {
  texte = String(texte || '').trim();
  if (!texte && !fichiers.length) throw new Error('Message vide.');
  const msg = ajouter(agent, { de: 'personne', texte, fichiers, canal });
  instructions.set(agent, [...(instructions.get(agent) || []), { id: msg.id, texte, fichiers }]);
  noter(agent, { type: 'info', texte: `Instruction reçue${canal === 'whatsapp' ? ' (WhatsApp)' : ''} : ${texte || fichiers.map(f => f.nom).join(', ')}` });
  if (!travaille && repondeur && texte) {
    // Au repos : l'agent répond dans sa discussion (sans bloquer l'appel).
    Promise.resolve()
      .then(() => repondeur(agent, texte, messages(agent).slice(-12)))
      .then(r => { if (r) { instructions.delete(agent); return contacterPersonne(agent, String(r), { whatsapp: canal === 'whatsapp' }); } })
      .catch(e => ajouter(agent, { de: 'agent', texte: '⚠ ' + String(e.message).slice(0, 300) }));
  }
  return msg;
}

/** Fichier envoyé à un agent (tout type). Le nom est assaini ; le contenu n'est jamais exécuté. */
export function deposerFichier(agent, nom, contenu, type = 'application/octet-stream') {
  if (!Buffer.isBuffer(contenu) || !contenu.length) throw new Error('Fichier vide.');
  if (contenu.length > MAX_FICHIER) throw new Error('Fichier trop gros (200 Mo au plus).');
  const propre = String(nom || 'fichier').normalize('NFC').replace(/[\\/\0]/g, '_').replace(/^\.+/, '').replace(/[^\p{L}\p{N} ._()-]/gu, '_').slice(0, 120) || 'fichier';
  const final = `${Date.now().toString(36)}-${propre}`;
  fs.writeFileSync(path.join(dossier(agent, 'entree'), final), contenu);
  return { nom: propre, fichier: final, octets: contenu.length, type: String(type).slice(0, 100) };
}

export function cheminFichier(agent, fichier) {
  const base = dossier(agent, 'entree');
  const f = path.resolve(base, path.basename(String(fichier)));
  if (!f.startsWith(base + path.sep) || !fs.existsSync(f)) return null;
  return f;
}

export function listerFichiers(agent) {
  const base = dossier(agent, 'entree');
  return fs.readdirSync(base).filter(n => !n.startsWith('.')).map(n => {
    const st = fs.statSync(path.join(base, n));
    return { fichier: n, nom: n.replace(/^[a-z0-9]+-/, ''), octets: st.size, recu: st.mtime.toISOString() };
  }).sort((a, b) => b.recu.localeCompare(a.recu));
}

/* ── Côté agent ─────────────────────────────────────────────────────── */

/** Instructions arrivées depuis le dernier appel (vide la file). */
export function prendreInstructions(agent) {
  const l = instructions.get(agent) || [];
  instructions.delete(agent);
  return l;
}

/** Texte prêt à glisser dans le contexte d'un agent, ou '' s'il n'y a rien. */
export function instructionsPourContexte(agent) {
  const l = prendreInstructions(agent);
  if (!l.length) return '';
  return 'NOUVELLES INSTRUCTIONS DE LA PERSONNE (en direct, prioritaires sur le plan en cours) :\n' + l.map(i => {
    const f = i.fichiers?.length ? ` [fichiers reçus : ${i.fichiers.map(x => x.fichier).join(', ')}]` : '';
    return `- ${i.texte}${f}`;
  }).join('\n');
}

/**
 * L'agent écrit à la personne : toujours dans sa discussion dédiée, et aussi par
 * WhatsApp si demandé (ou si la personne a écrit par WhatsApp) et si c'est configuré.
 */
export async function contacterPersonne(agent, texte, { whatsapp = false } = {}) {
  const msg = ajouter(agent, { de: 'agent', texte });
  noter(agent, { type: 'info', texte: `Message à la personne : ${texte}` });
  const numero = numeroWhatsApp();
  if (whatsapp && numero && envoyeurWhatsApp) {
    try {
      await envoyeurWhatsApp({ destinataire: numero, texte: `[${AGENTS[agent].nom}] ${texte}`.slice(0, 4000) });
      msg.canal = 'whatsapp'; sauver(agent);
    } catch (e) { noter(agent, { type: 'erreur', texte: 'WhatsApp : ' + e.message }); }
  }
  return msg;
}

/* ── Messages entrants (WhatsApp, Telegram…) adressés à un agent ─────── */

/**
 * « @developpeur ajoute un bouton » ou « @Agent développeur … » → poste de cet agent.
 * Retourne { agent, texte } si le message vise un agent, sinon null.
 */
export function viser(texte) {
  const m = /^@\s*([^\s:,]+(?:\s+[^\s:,]+)?)\s*[:,]?\s*([\s\S]*)$/.exec(String(texte || '').trim());
  if (!m) return null;
  const sans = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const cible = sans(m[1]);
  for (const [id, a] of Object.entries(AGENTS)) {
    if (sans(id) === cible || sans(a.nom) === cible) return { agent: id, texte: m[2].trim() };
  }
  // Un seul mot (« @developpeur ») : on retente sur le premier mot seulement.
  const premier = sans(m[1].split(/\s+/)[0]);
  for (const [id, a] of Object.entries(AGENTS)) {
    if (sans(id) === premier || sans(a.nom).startsWith(premier) && premier.length >= 4) {
      const reste = m[1].split(/\s+/).slice(1).join(' ');
      return { agent: id, texte: [reste, m[2]].filter(Boolean).join(' ').trim() };
    }
  }
  return null;
}

/* ── Lecture ────────────────────────────────────────────────────────── */

export function poste(agent, n = 150) {
  if (!existe(agent)) return null;
  return {
    agent: { id: agent, ...AGENTS[agent] },
    messages: messages(agent).slice(-n),
    enAttente: (instructions.get(agent) || []).length,
    fichiers: listerFichiers(agent).slice(0, 100),
    whatsapp: { numero: numeroWhatsApp() ? '…' + numeroWhatsApp().slice(-4) : '', branche: Boolean(envoyeurWhatsApp) }
  };
}

/** Tests. */
export function _reinitialiser() { cache.clear(); instructions.clear(); abonnes.clear(); repondeur = null; envoyeurWhatsApp = null; }
