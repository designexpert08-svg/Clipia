/**
 * CLIPIA — Vitrine : héberge les maquettes HTML envoyées aux prospects et compte leurs ouvertures.
 *
 *   Public  GET  /m/<id>                         la maquette, telle que le client la voit
 *   Public  GET  /m/<id>/aller?u=<url>           suit un clic dans la maquette puis redirige
 *   Téléphone (jeton d'appairage) :
 *           POST /api/telephone/vitrine/publier  { id?, titre, html } -> { id, url }
 *           GET  /api/telephone/vitrine/suivi    -> { <id>: { vues, premiere, derniere, clics } }
 *
 * La maquette est servie avec une CSP « sandbox » : elle s'exécute dans une origine opaque
 * et n'a donc accès à rien de Clipia (ni cookies, ni API). Aucune adresse IP n'est conservée.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function creerVitrine({ dossier, urlPublique }) {
  const DOS = path.join(dossier, 'vitrine');
  fs.mkdirSync(DOS, { recursive: true });
  const FSUIVI = path.join(DOS, 'suivi.json');
  let suivi = {};
  try { suivi = JSON.parse(fs.readFileSync(FSUIVI, 'utf8')); } catch {}
  let tSauve = null;
  const sauver = () => { clearTimeout(tSauve); tSauve = setTimeout(() => { try { fs.writeFileSync(FSUIVI, JSON.stringify(suivi)); } catch {} }, 400); };
  const idValide = (id) => /^[a-z0-9]{8,40}$/.test(id || '');
  // Les robots d'aperçu (messageries, antivirus) ouvrent les liens : on ne les compte pas comme une lecture.
  const robot = (ua) => !ua || /bot|crawl|spider|preview|prefetch|scanner|facebookexternalhit|slurp|python|curl|wget|headless|googleimageproxy|proofpoint|mimecast|barracuda/i.test(ua);

  function marquer(id, champ, req) {
    if (robot(req.headers['user-agent'])) return;
    const s = suivi[id] || (suivi[id] = { vues: 0, clics: 0 });
    const t = new Date().toISOString();
    if (champ === 'vue') { s.vues++; s.premiere = s.premiere || t; s.derniere = t; }
    else { s.clics++; s.dernierClic = t; }
    sauver();
  }

  /* Routes publiques. Renvoie true si la requête a été traitée. */
  function publique(req, res, p, url) {
    const m = /^\/m\/([a-z0-9]+)(\/aller)?\/?$/.exec(p);
    if (!m || req.method !== 'GET') return false;
    const id = m[1];
    if (!idValide(id)) { res.writeHead(404); res.end(); return true; }
    if (m[2]) {
      const u = url.searchParams.get('u') || '';
      if (!/^https?:\/\//i.test(u) && !/^(mailto|tel):/i.test(u)) { res.writeHead(400); res.end(); return true; }
      // Pas de redirection ouverte : seulement vers un lien présent dans cette maquette.
      let src = ''; try { src = fs.readFileSync(path.join(DOS, id + '.html'), 'utf8'); } catch {}
      if (!src.includes(u) && !src.includes(u.replace(/&/g, '&amp;')) && !src.includes(encodeURIComponent(u))) { res.writeHead(404); res.end(); return true; }
      marquer(id, 'clic', req);
      res.writeHead(302, { location: u, 'cache-control': 'no-store' }); res.end(); return true;
    }
    let html;
    try { html = fs.readFileSync(path.join(DOS, id + '.html'), 'utf8'); } catch { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); res.end('Cette maquette n\'existe plus.'); return true; }
    marquer(id, 'vue', req);
    res.writeHead(200, {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'content-security-policy': 'sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-modals',
      'x-robots-tag': 'noindex',
      'referrer-policy': 'no-referrer'
    });
    res.end(html);
    return true;
  }

  /* Routes du téléphone (déjà authentifiées par le jeton d'appairage). */
  async function telephone(req, res, p, lireJson, json) {
    if (p === '/api/telephone/vitrine/publier' && req.method === 'POST') {
      const b = await lireJson(req);
      const html = String(b.html || '');
      if (!html.trim()) return json(res, { erreur: 'Maquette vide.' }, 400), true;
      if (html.length > 3_000_000) return json(res, { erreur: 'Maquette trop lourde (3 Mo maximum, mets les photos en liens).' }, 413), true;
      const id = idValide(b.id) ? b.id : crypto.randomBytes(9).toString('hex');
      fs.writeFileSync(path.join(DOS, id + '.html'), html);
      const base = (urlPublique() || `http://${req.headers.host}`).replace(/\/+$/, '');
      return json(res, { id, url: `${base}/m/${id}` }), true;
    }
    if (p === '/api/telephone/vitrine/suivi' && req.method === 'GET') return json(res, suivi), true;
    if (p.startsWith('/api/telephone/vitrine/') && req.method === 'DELETE') {
      const id = p.split('/').pop();
      if (idValide(id)) { try { fs.unlinkSync(path.join(DOS, id + '.html')); } catch {} delete suivi[id]; sauver(); }
      return json(res, { ok: true }), true;
    }
    return false;
  }

  return { publique, telephone };
}
