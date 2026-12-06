/**
 * CLIPIA — Client des exécuteurs d'agents (source/agent-runner).
 *
 * Si CLIPIA_BAC_<AGENT> (ex. CLIPIA_BAC_DEVELOPPEUR=http://bac-developpeur:8790)
 * est défini, les commandes de cet agent partent dans SA machine au lieu de
 * tourner dans le serveur Clipia. Sinon, comportement d'avant (ordinateur local).
 * Jeton partagé : CLIPIA_BAC_JETON.
 */
export const urlBac = (agent) => {
  const u = process.env['CLIPIA_BAC_' + String(agent || '').toUpperCase()] || '';
  return /^https?:\/\/[^\s]+$/.test(u) ? u.replace(/\/+$/, '') : '';
};
export const actif = (agent) => Boolean(urlBac(agent) && (process.env.CLIPIA_BAC_JETON || '').length >= 24);

export async function executerDansBac(agent, { argv, commande, dossier = '.', delaiMs = 180000 }) {
  const base = urlBac(agent);
  if (!base) throw new Error(`Aucune machine configurée pour l'agent « ${agent} ».`);
  const r = await fetch(base + '/executer', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (process.env.CLIPIA_BAC_JETON || '') },
    body: JSON.stringify({ argv, commande, dossier, delaiMs }),
    signal: AbortSignal.timeout(Math.min(delaiMs, 15 * 60000) + 15000)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Machine de l'agent « ${agent} » : ${j.erreur || 'HTTP ' + r.status}`);
  return j;   // { code, signal, sortie, ms }
}
