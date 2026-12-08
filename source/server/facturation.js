/**
 * CLIPIA — Facturation des abonnements mensuels.
 * Quand un paiement est confirmé : le client et son abonnement sont créés ou prolongés d'un mois,
 * une facture numérotée (mentions légales françaises) est émise, et au premier paiement le contrat
 * d'abonnement est joint. Les deux partent par e-mail au client (Gmail du serveur).
 * Le moyen de paiement réel sera branché plus tard : en attendant, le mode « test » simule les paiements.
 *
 * Routes du téléphone (jeton d'appairage) :
 *   GET  /api/telephone/facturation/etat
 *   POST /api/telephone/facturation/config        { vendeur, formules, tva, mentionTva, ... }
 *   POST /api/telephone/facturation/simuler       { formule, client:{nom,societe,email,adresse} }  (mode test)
 *   GET  /api/telephone/facturation/document/<F-2026-0001|C-...>   la facture ou le contrat (HTML)
 *   POST /api/telephone/facturation/resilier      { client }
 * Public (pour le futur moyen de paiement) :
 *   POST /api/facturation/paiement/<moyen>        renvoie 501 tant qu'aucun moyen n'est branché
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DEF = {
  mode: 'test',
  vendeur: { raison: '', forme: '', adresse: '', siret: '', tvaIntra: '', email: '', tel: '', site: '', iban: '' },
  tva: 20, mentionTva: '',
  formules: [
    { id: 'essentiel', nom: 'Essentiel', prixHT: 0, description: 'Clipia et ses agents, usage personnel' },
    { id: 'pro', nom: 'Pro', prixHT: 0, description: 'Équipe d\'agents, prospection, maquettes et mails' },
    { id: 'entreprise', nom: 'Entreprise', prixHT: 0, description: 'Plusieurs équipes, accompagnement et support prioritaire' }
  ],
  prefixe: 'F', prochain: 1, annee: new Date().getFullYear(),
  copieA: ''   // copie de chaque facture (souvent l'adresse du vendeur)
};
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const eur = (n) => (Math.round(n * 100) / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const dateFr = (d) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
const plusUnMois = (d) => { const x = new Date(d); const j = x.getDate(); x.setMonth(x.getMonth() + 1); if (x.getDate() < j) x.setDate(0); return x.getTime(); };
const adresseValide = (a) => /^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$/.test(a || '');

export function creerFacturation({ dossier, envoyerMail }) {
  const DOS = path.join(dossier, 'facturation'), DOCS = path.join(DOS, 'documents');
  fs.mkdirSync(DOCS, { recursive: true });
  const F = (n) => path.join(DOS, n);
  const lire = (n, d) => { try { return JSON.parse(fs.readFileSync(F(n), 'utf8')); } catch { return d; } };
  const ecrire = (n, v) => { const t = F(n) + '.tmp'; fs.writeFileSync(t, JSON.stringify(v, null, 1), { mode: 0o600 }); fs.renameSync(t, F(n)); };
  const config = () => { const c = lire('config.json', {}); return { ...DEF, ...c, vendeur: { ...DEF.vendeur, ...(c.vendeur || {}) }, formules: c.formules || DEF.formules }; };
  const base = () => lire('base.json', { clients: [], factures: [] });

  /* numéro de facture : chronologique, sans trou, repart à 1 chaque année */
  function numero(c) {
    const an = new Date().getFullYear();
    if (c.annee !== an) { c.annee = an; c.prochain = 1; }
    const n = `${c.prefixe || 'F'}-${an}-${String(c.prochain).padStart(4, '0')}`; c.prochain++; ecrire('config.json', c); return n;
  }

  function enTete(c, titre, num, date) {
    const v = c.vendeur;
    return `<header style="display:flex;justify-content:space-between;gap:20px;align-items:flex-start;margin-bottom:26px">
      <div><div style="font-size:22px;font-weight:800;color:#2d1f8f">${esc(v.raison || 'Votre entreprise')}</div><div style="color:#555;font-size:12.5px;line-height:1.5">${esc(v.forme)}${v.forme ? '<br>' : ''}${esc(v.adresse).replace(/\n/g, '<br>')}${v.siret ? '<br>SIRET : ' + esc(v.siret) : ''}${v.tvaIntra ? '<br>TVA : ' + esc(v.tvaIntra) : ''}${v.email ? '<br>' + esc(v.email) : ''}${v.tel ? ' · ' + esc(v.tel) : ''}</div></div>
      <div style="text-align:right"><div style="font-size:26px;font-weight:800;letter-spacing:.04em">${titre}</div><div style="font-size:13px;color:#444">N° <b>${esc(num)}</b><br>du ${dateFr(date)}</div></div></header>`;
  }
  const STYLE = `body{font:12.5px/1.55 "Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#1c1d2b;max-width:760px;margin:0 auto;padding:30px}table{width:100%;border-collapse:collapse;margin:14px 0}th,td{padding:9px;border-bottom:1px solid #e2e0f0;text-align:left}th{background:#f2f0ff;font-size:12px;text-transform:uppercase;letter-spacing:.04em}td.n,th.n{text-align:right}h2{font-size:15px;color:#2d1f8f;margin:20px 0 6px}.paye{display:inline-block;border:2px solid #17a673;color:#17a673;font-weight:800;padding:4px 12px;border-radius:8px;transform:rotate(-4deg)}.pied{margin-top:30px;font-size:10.5px;color:#777;border-top:1px solid #eee;padding-top:10px}@media print{body{padding:0}}`;

  function htmlFacture(c, f, client) {
    const ht = f.prixHT, tva = c.mentionTva ? 0 : Math.round(ht * c.tva) / 100, ttc = ht + tva;
    return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Facture ${esc(f.numero)}</title><style>${STYLE}</style></head><body>
    ${enTete(c, 'FACTURE', f.numero, f.date)}
    <div style="display:flex;justify-content:space-between;gap:20px"><div><b>Facturé à</b><br>${esc(client.societe || client.nom)}${client.societe ? '<br>' + esc(client.nom) : ''}<br>${esc(client.adresse || '').replace(/\n/g, '<br>')}${client.email ? '<br>' + esc(client.email) : ''}</div>
    <div style="text-align:right"><span class="paye">ACQUITTÉE</span><br><small>Payée le ${dateFr(f.date)}${f.moyen ? ' · ' + esc(f.moyen) : ''}${f.reference ? '<br>Réf. ' + esc(f.reference) : ''}</small></div></div>
    <table><thead><tr><th>Désignation</th><th class="n">Qté</th><th class="n">Prix unitaire HT</th><th class="n">Total HT</th></tr></thead><tbody>
    <tr><td><b>Abonnement Clipia — formule ${esc(f.formule)}</b><br><small>Période du ${dateFr(f.debut)} au ${dateFr(f.fin - 864e5)}</small></td><td class="n">1</td><td class="n">${eur(ht)}</td><td class="n">${eur(ht)}</td></tr></tbody></table>
    <table style="width:auto;margin-left:auto;min-width:280px"><tr><td>Total HT</td><td class="n">${eur(ht)}</td></tr><tr><td>TVA ${c.mentionTva ? '' : c.tva + ' %'}</td><td class="n">${c.mentionTva ? '—' : eur(tva)}</td></tr><tr><td><b>Total TTC</b></td><td class="n"><b>${eur(ttc)}</b></td></tr></table>
    ${c.mentionTva ? `<p><i>${esc(c.mentionTva)}</i></p>` : ''}
    <div class="pied">Facture acquittée : aucun montant restant dû. En cas de paiement tardif d'une échéance par un professionnel : pénalités au taux d'intérêt légal majoré de 10 points et indemnité forfaitaire pour frais de recouvrement de 40 € (art. L441-10 du Code de commerce). Pas d'escompte pour paiement anticipé.<br>${esc(c.vendeur.raison)}${c.vendeur.siret ? ' · SIRET ' + esc(c.vendeur.siret) : ''}${c.vendeur.site ? ' · ' + esc(c.vendeur.site) : ''}</div></body></html>`;
  }
  function htmlContrat(c, a, client) {
    const v = c.vendeur, ttc = a.prixHT * (c.mentionTva ? 1 : 1 + c.tva / 100);
    return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Contrat ${esc(a.contrat)}</title><style>${STYLE} p{margin:0 0 8px}</style></head><body>
    ${enTete(c, 'CONTRAT', a.contrat, a.debut)}
    <h1 style="font-size:19px;text-align:center;margin:0 0 18px">Contrat d'abonnement mensuel à Clipia</h1>
    <h2>Entre les parties</h2><p><b>Le prestataire :</b> ${esc(v.raison || '—')}${v.forme ? ', ' + esc(v.forme) : ''}, ${esc(v.adresse || '').replace(/\n/g, ', ')}${v.siret ? ', SIRET ' + esc(v.siret) : ''}.</p>
    <p><b>Le client :</b> ${esc(client.societe ? client.societe + ', représentée par ' + client.nom : client.nom)}${client.adresse ? ', ' + esc(client.adresse).replace(/\n/g, ', ') : ''}, ${esc(client.email)}.</p>
    <h2>1. Objet</h2><p>Le prestataire met à disposition du client l'application Clipia (assistant et équipe d'agents d'intelligence artificielle) selon la formule <b>${esc(a.formule)}</b> : ${esc(a.description || '')}.</p>
    <h2>2. Durée</h2><p>Le contrat prend effet le ${dateFr(a.debut)} pour une durée d'un mois. Il est reconduit tacitement chaque mois, sauf résiliation dans les conditions de l'article 5.</p>
    <h2>3. Prix et paiement</h2><p>L'abonnement coûte <b>${eur(a.prixHT)} HT par mois</b>${c.mentionTva ? ` (${esc(c.mentionTva)})` : ` soit ${eur(ttc)} TTC (TVA ${c.tva} %)`}, payable d'avance à chaque échéance mensuelle. Une facture acquittée est envoyée par e-mail à chaque paiement. Le prestataire peut faire évoluer ses prix en prévenant le client au moins 30 jours avant ; le client peut alors résilier sans frais.</p>
    <h2>4. Obligations</h2><p>Le prestataire assure l'accès au service et ses mises à jour, avec une obligation de moyens. Le client utilise Clipia conformément à la loi, notamment pour la prospection (entre professionnels, avec possibilité de refus) et le respect des droits des tiers. Les contenus créés appartiennent au client ; les services tiers (moteurs d'IA, messagerie) restent soumis à leurs propres conditions.</p>
    <h2>5. Résiliation</h2><p>Le client peut résilier à tout moment, par simple e-mail à ${esc(v.email || 'l\'adresse du prestataire')}, avant la prochaine échéance : la résiliation prend effet à la fin du mois payé, sans autres frais. Le prestataire peut résilier en cas de manquement grave du client, après une mise en demeure restée sans effet pendant 15 jours.</p>
    <h2>6. Données personnelles</h2><p>Les données du client sont traitées pour la gestion de l'abonnement et la facturation, conservées le temps légal (10 ans pour les factures), et jamais revendues. Le client dispose d'un droit d'accès, de rectification, d'effacement et d'opposition auprès de ${esc(v.email || 'du prestataire')}, et peut saisir la CNIL.</p>
    <h2>7. Rétractation (clients particuliers)</h2><p>Le client consommateur dispose de 14 jours pour se rétracter. S'il demande à utiliser le service immédiatement, il reconnaît que l'exécution commence avant la fin de ce délai et qu'il paiera le service fourni jusqu'à sa rétractation.</p>
    <h2>8. Droit applicable</h2><p>Le contrat est soumis au droit français. En cas de litige, les parties cherchent d'abord une solution amiable ; le client consommateur peut recourir gratuitement à un médiateur de la consommation.</p>
    <p style="margin-top:22px">Contrat accepté électroniquement par le client lors de son paiement du ${dateFr(a.debut)} (référence ${esc(a.reference || a.contrat)}).</p>
    <div class="pied">${esc(v.raison)}${v.siret ? ' · SIRET ' + esc(v.siret) : ''} · Contrat ${esc(a.contrat)}</div></body></html>`;
  }

  async function paiementConfirme({ formule, client, moyen = 'test', reference = '' }) {
    const c = config(), b = base();
    const fo = c.formules.find((x) => x.id === formule);
    if (!fo) throw new Error('Formule inconnue : ' + formule);
    if (!(fo.prixHT > 0)) throw new Error(`Le prix de la formule « ${fo.nom} » n'est pas encore défini.`);
    if (!client || !client.nom || !adresseValide(client.email)) throw new Error('Il faut le nom et un e-mail valide du client.');
    let cl = b.clients.find((x) => x.email.toLowerCase() === client.email.toLowerCase());
    const maintenant = Date.now(); let nouveau = false;
    if (!cl) { cl = { id: crypto.randomBytes(6).toString('hex'), ...client, cree: maintenant, abonnement: null }; b.clients.push(cl); }
    else Object.assign(cl, { nom: client.nom, societe: client.societe || cl.societe, adresse: client.adresse || cl.adresse });
    let a = cl.abonnement;
    if (!a || a.statut !== 'actif' || a.formuleId !== fo.id) {
      nouveau = true;
      a = cl.abonnement = { formuleId: fo.id, formule: fo.nom, description: fo.description, prixHT: fo.prixHT, debut: maintenant, prochaine: maintenant, statut: 'actif', contrat: 'C-' + new Date().getFullYear() + '-' + crypto.randomBytes(3).toString('hex').toUpperCase(), reference };
    }
    const debut = Math.max(a.prochaine || maintenant, maintenant - 3 * 864e5), fin = plusUnMois(debut);
    a.prochaine = fin;
    const f = { numero: numero(c), date: maintenant, client: cl.id, formule: fo.nom, prixHT: a.prixHT, tva: c.mentionTva ? 0 : c.tva, debut, fin, moyen, reference, mode: c.mode };
    f.ttc = Math.round(f.prixHT * (1 + f.tva / 100) * 100) / 100;
    fs.writeFileSync(path.join(DOCS, f.numero + '.html'), htmlFacture(c, f, cl));
    if (nouveau) fs.writeFileSync(path.join(DOCS, a.contrat + '.html'), htmlContrat(c, a, cl));
    b.factures.push(f); ecrire('base.json', b);
    // envoi au client
    let envoi = 'non envoyé';
    if (envoyerMail) {
      try {
        const pieces = [{ nom: f.numero + '.html', html: fs.readFileSync(path.join(DOCS, f.numero + '.html'), 'utf8') }];
        if (nouveau) pieces.push({ nom: 'contrat-' + a.contrat + '.html', html: fs.readFileSync(path.join(DOCS, a.contrat + '.html'), 'utf8') });
        const sujet = (c.mode === 'test' ? '[TEST] ' : '') + `Votre facture ${f.numero} — Clipia ${fo.nom}`;
        const texte = `Bonjour ${cl.nom},\n\nMerci pour votre paiement de ${eur(f.ttc)} pour l'abonnement Clipia ${fo.nom} (du ${dateFr(debut)} au ${dateFr(fin - 864e5)}).\n\nVous trouverez ci-joint votre facture acquittée${nouveau ? ' et votre contrat d\'abonnement' : ''}.\n\nVotre abonnement se renouvelle chaque mois ; vous pouvez le résilier à tout moment en répondant à ce message.\n\nBien cordialement,\n${c.vendeur.raison || 'Clipia'}`;
        await envoyerMail({ a: cl.email, copie: c.copieA || '', sujet, texte, pieces });
        envoi = 'envoyé à ' + cl.email;
      } catch (e) { envoi = 'échec de l\'envoi : ' + e.message; }
    }
    f.envoi = envoi; ecrire('base.json', b);
    return { facture: f.numero, contrat: nouveau ? a.contrat : null, client: cl.id, envoi, ttc: f.ttc, prochaine: fin };
  }

  async function routes(req, res, p, url, lireJson, json) {
    if (p.startsWith('/api/facturation/paiement/')) { json(res, { erreur: 'Aucun moyen de paiement branché pour l\'instant.' }, 501); return true; }
    if (!p.startsWith('/api/telephone/facturation/')) return false;
    try {
      if (p.endsWith('/etat') && req.method === 'GET') {
        const b = base(), c = config(), mois = new Date().toISOString().slice(0, 7);
        const actifs = b.clients.filter((x) => x.abonnement && x.abonnement.statut === 'actif');
        json(res, { config: c, clients: b.clients.slice(-200).reverse(), factures: b.factures.slice(-200).reverse(),
          stats: { clients: b.clients.length, actifs: actifs.length, mrr: actifs.reduce((s, x) => s + x.abonnement.prixHT, 0), caMois: b.factures.filter((f) => new Date(f.date).toISOString().startsWith(mois)).reduce((s, f) => s + f.prixHT, 0) } });
        return true;
      }
      if (p.endsWith('/config') && req.method === 'POST') {
        const b = await lireJson(req), c = config();
        if (b.vendeur) for (const k of Object.keys(DEF.vendeur)) if (k in b.vendeur) c.vendeur[k] = String(b.vendeur[k] || '').slice(0, 300);
        if (Array.isArray(b.formules)) c.formules = b.formules.slice(0, 8).map((f, i) => ({ id: String(f.id || 'f' + i).toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 30) || 'f' + i, nom: String(f.nom || 'Formule').slice(0, 40), prixHT: Math.max(0, Math.round(+f.prixHT * 100) / 100 || 0), description: String(f.description || '').slice(0, 200) }));
        if (b.tva != null) c.tva = Math.min(30, Math.max(0, +b.tva || 0));
        if (b.mentionTva != null) c.mentionTva = String(b.mentionTva).slice(0, 120);
        if (b.prefixe != null) c.prefixe = String(b.prefixe).replace(/[^A-Za-z0-9]/g, '').slice(0, 6) || 'F';
        if (b.copieA != null) c.copieA = adresseValide(b.copieA) ? b.copieA : '';
        ecrire('config.json', c); json(res, { ok: true, config: c }); return true;
      }
      if (p.endsWith('/simuler') && req.method === 'POST') {
        const c = config(); if (c.mode !== 'test') { json(res, { erreur: 'Simulation possible seulement en mode test.' }, 409); return true; }
        const b = await lireJson(req); json(res, await paiementConfirme({ formule: b.formule, client: b.client, moyen: 'test (simulation)', reference: 'TEST-' + Date.now().toString(36).toUpperCase() })); return true;
      }
      if (p.endsWith('/resilier') && req.method === 'POST') {
        const b = await lireJson(req), d = base(), cl = d.clients.find((x) => x.id === b.client);
        if (!cl || !cl.abonnement) { json(res, { erreur: 'Client ou abonnement introuvable.' }, 404); return true; }
        cl.abonnement.statut = 'resilie'; cl.abonnement.finLe = cl.abonnement.prochaine; ecrire('base.json', d); json(res, { ok: true, finLe: cl.abonnement.finLe }); return true;
      }
      const m = /\/document\/([A-Za-z0-9-]{4,40})$/.exec(p);
      if (m && req.method === 'GET') {
        let h; try { h = fs.readFileSync(path.join(DOCS, m[1] + '.html'), 'utf8'); } catch { json(res, { erreur: 'Document introuvable.' }, 404); return true; }
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': 'sandbox' }); res.end(h); return true;
      }
    } catch (e) { json(res, { erreur: e.message || String(e) }, 400); return true; }
    return false;
  }
  return { routes, paiementConfirme, config, base };
}
