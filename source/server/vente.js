/**
 * CLIPIA — Vente de l'appli par abonnement (Stripe Checkout + Billing).
 *
 * Deux formules, paiement par carte bancaire (et les autres moyens activés dans Stripe) :
 *   • « essai »  : 7 jours gratuits, puis 9,90 € par mois. La carte est enregistrée au départ,
 *                  le premier prélèvement a lieu au bout des 7 jours (sauf résiliation avant).
 *   • « direct » : 5,90 € par mois tout de suite, sans période d'essai.
 *
 * Le serveur ne voit jamais la carte : Stripe l'enregistre sur sa page de paiement. Chaque appareil
 * abonné reçoit un jeton de licence (seule son empreinte SHA-256 est gardée ici).
 *
 * Réglages (fichier .env du serveur ou Coffre) :
 *   STRIPE_SECRET_KEY       sk_test_… (mode test) ou sk_live_… (vrais paiements)
 *   STRIPE_WEBHOOK_SECRET   whsec_… (Stripe → Développeurs → Webhooks → /api/webhooks/stripe)
 *   CLIPIA_URL_APPLI        adresse de l'appli où Stripe renvoie après paiement
 *   VENTE_SIMULATION=1      sans compte Stripe : les paiements sont simulés (aucun débit)
 *   STRIPE_PRICE_ESSAI / STRIPE_PRICE_DIRECT  facultatifs : tarifs créés dans Stripe (sinon créés à la volée)
 *
 * Routes publiques (appelées par l'appli, sans jeton d'appairage) :
 *   GET  /api/vente/offres
 *   POST /api/vente/commander  { formule, email }      → { url, session }
 *   POST /api/vente/activer    { session }             → { jeton, abonnement }
 *   POST /api/vente/statut     { jeton }               → { abonnement }
 *   POST /api/vente/portail    { jeton }               → { url }   (changer de carte, résilier, factures)
 *   POST /api/vente/retrouver  { email }               → code à 6 chiffres envoyé par e-mail
 *   POST /api/vente/code       { email, code }         → { jeton, abonnement }
 * Route du propriétaire (jeton d'appairage) :
 *   GET  /api/telephone/vente/abonnes
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const FORMULES = [
  { id: 'essai', nom: 'Essai gratuit', prix: 9.9, essaiJours: 7, priceEnv: 'STRIPE_PRICE_ESSAI',
    libelle: 'Clipia — 7 jours offerts puis 9,90 € par mois',
    resume: '7 jours gratuits, puis 9,90 € par mois. Sans engagement.' },
  { id: 'direct', nom: 'Abonnement direct', prix: 5.9, essaiJours: 0, priceEnv: 'STRIPE_PRICE_DIRECT',
    libelle: 'Clipia — 5,90 € par mois',
    resume: '5,90 € par mois dès aujourd\'hui, sans période d\'essai. Sans engagement.' }
];
const ACCES = new Set(['trialing', 'active', 'past_due']);   // past_due : Stripe retente le prélèvement quelques jours
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const emailValide = (a) => /^[^@\s<>"]{1,64}@[^@\s<>"]{1,190}\.[^@\s<>"]{2,24}$/.test(a || '');
const iso = (sec) => (sec ? new Date(sec * 1000).toISOString() : null);

export function creerVente({ dossier, envoyerMail, cleStripe, prixStripe = () => '', urlAppli, simulation = () => false, fetchFn = fetch, maintenant = () => Date.now() }) {
  const DOS = path.join(dossier, 'vente');
  fs.mkdirSync(DOS, { recursive: true });
  const FIC = path.join(DOS, 'abonnes.json');
  const lire = () => { try { return JSON.parse(fs.readFileSync(FIC, 'utf8')); } catch { return { abonnes: [], codes: [] }; } };
  const ecrire = (d) => { const t = FIC + '.tmp'; fs.writeFileSync(t, JSON.stringify(d, null, 1), { mode: 0o600 }); fs.renameSync(t, FIC); };

  const mode = () => { const k = cleStripe() || ''; return k.startsWith('sk_live_') || k.startsWith('rk_live_') ? 'reel' : k ? 'test' : simulation() ? 'simulation' : 'inactif'; };

  async function stripe(chemin, methode = 'GET', form = null) {
    const k = cleStripe();
    if (!k) throw new Error('Paiement pas encore configuré sur le serveur (clé Stripe absente).');
    const r = await fetchFn('https://api.stripe.com/v1' + chemin, { method: methode,
      headers: { authorization: 'Bearer ' + k, 'content-type': 'application/x-www-form-urlencoded', 'stripe-version': '2024-06-20' },
      body: form ? new URLSearchParams(form).toString() : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('Stripe : ' + (j.error?.message || ('erreur ' + r.status)));
    return j;
  }

  /* Fiche publique d'un abonnement (rien de secret). */
  const fiche = (a) => a && ({ formule: a.formule, statut: a.statut, acces: ACCES.has(a.statut), email: a.email,
    finEssai: a.finEssai, prochainPaiement: a.finPeriode, resilieFinPeriode: !!a.resilieFinPeriode, simulation: !!a.simulation, verifie: a.verifie });

  function depuisStripe(d, sub, extra = {}) {
    let a = d.abonnes.find(x => x.abonnement === sub.id);
    if (!a) { a = { id: 'ab_' + crypto.randomBytes(8).toString('hex'), abonnement: sub.id, jetons: [], cree: new Date(maintenant()).toISOString() }; d.abonnes.push(a); }
    const it = sub.items?.data?.[0];
    Object.assign(a, {
      client: typeof sub.customer === 'string' ? sub.customer : sub.customer?.id || a.client,
      formule: sub.metadata?.clipia_formule || a.formule || 'essai',
      statut: sub.status,
      finEssai: iso(sub.trial_end) || a.finEssai || null,
      finPeriode: iso(sub.current_period_end || it?.current_period_end) || a.finPeriode || null,
      resilieFinPeriode: !!sub.cancel_at_period_end,
      verifie: new Date(maintenant()).toISOString(), ...extra
    });
    if (!a.email && sub.metadata?.clipia_email) a.email = sub.metadata.clipia_email;
    return a;
  }
  function nouveauJeton(a) {
    const j = crypto.randomBytes(32).toString('hex');
    a.jetons = [...(a.jetons || []), sha(j)].slice(-5);   // 5 appareils au plus par abonnement
    return j;
  }
  const parJeton = (d, j) => { const h = sha(j || ''); return j ? d.abonnes.find(a => (a.jetons || []).includes(h)) : null; };

  async function commander({ formule, email }) {
    const f = FORMULES.find(x => x.id === formule);
    if (!f) throw new Error('Formule inconnue.');
    email = String(email || '').trim().toLowerCase();
    if (!emailValide(email)) throw new Error('Adresse e-mail invalide.');
    const m = mode();
    if (m === 'inactif') throw new Error('Les abonnements ne sont pas encore ouverts sur ce serveur.');
    if (m === 'simulation') {
      const d = lire(), fin = maintenant() + (f.essaiJours || 30) * 864e5;
      const sessionId = 'sim_' + crypto.randomBytes(12).toString('hex');
      d.abonnes.push({ id: 'ab_' + crypto.randomBytes(8).toString('hex'), abonnement: 'sim_sub_' + crypto.randomBytes(6).toString('hex'), session: sha(sessionId),
        email, formule: f.id, statut: f.essaiJours ? 'trialing' : 'active', finEssai: f.essaiJours ? new Date(fin).toISOString() : null,
        finPeriode: new Date(fin).toISOString(), simulation: true, jetons: [], cree: new Date(maintenant()).toISOString(), verifie: new Date(maintenant()).toISOString() });
      ecrire(d);
      return { url: null, session: sessionId, simulation: true };
    }
    const base = urlAppli();
    const sep = base.includes('?') ? '&' : '?';
    const prix = prixStripe(f.priceEnv);
    const form = {
      mode: 'subscription', locale: 'fr', customer_email: email, client_reference_id: f.id,
      success_url: `${base}${sep}abo=ok&session={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}${sep}abo=annule`,
      'line_items[0][quantity]': '1',
      'subscription_data[metadata][clipia_formule]': f.id,
      'subscription_data[metadata][clipia_email]': email,
      'metadata[clipia_formule]': f.id
    };
    if (prix) form['line_items[0][price]'] = prix;
    else Object.assign(form, {
      'line_items[0][price_data][currency]': 'eur',
      'line_items[0][price_data][unit_amount]': String(Math.round(f.prix * 100)),
      'line_items[0][price_data][recurring][interval]': 'month',
      'line_items[0][price_data][product_data][name]': f.libelle
    });
    if (f.essaiJours) Object.assign(form, {
      'subscription_data[trial_period_days]': String(f.essaiJours),
      payment_method_collection: 'always',                               // la carte est demandée dès l'essai
      'subscription_data[trial_settings][end_behavior][missing_payment_method]': 'cancel'
    });
    const s = await stripe('/checkout/sessions', 'POST', form);
    return { url: s.url, session: s.id, simulation: false };
  }

  async function activer({ session }) {
    session = String(session || '');
    if (!/^(cs|sim)_[A-Za-z0-9_]{8,200}$/.test(session)) throw new Error('Session de paiement invalide.');
    const d = lire();
    if (session.startsWith('sim_')) {
      const a = d.abonnes.find(x => x.session === sha(session));
      if (!a) throw new Error('Paiement introuvable.');
      const jeton = nouveauJeton(a); ecrire(d); return { jeton, abonnement: fiche(a) };
    }
    const s = await stripe(`/checkout/sessions/${encodeURIComponent(session)}?expand[]=subscription`);
    if (s.status !== 'complete' || !s.subscription || typeof s.subscription !== 'object') throw new Error('Le paiement n\'est pas encore terminé.');
    const a = depuisStripe(d, s.subscription, { email: (s.customer_details?.email || s.customer_email || '').toLowerCase() || undefined });
    const jeton = nouveauJeton(a); ecrire(d);
    return { jeton, abonnement: fiche(a) };
  }

  async function statut({ jeton }) {
    const d = lire(), a = parJeton(d, jeton);
    if (!a) return { abonnement: null };
    const age = maintenant() - Date.parse(a.verifie || 0);
    if (!a.simulation && cleStripe() && age > 6 * 3600e3) {          // revérifie chez Stripe toutes les 6 h au plus
      try { depuisStripe(d, await stripe(`/subscriptions/${encodeURIComponent(a.abonnement)}`)); ecrire(d); } catch { /* Stripe injoignable : on garde le dernier état */ }
    }
    if (a.simulation && a.finPeriode && Date.parse(a.finPeriode) < maintenant() && a.statut !== 'canceled') {
      a.statut = 'active'; a.finEssai = null; a.finPeriode = new Date(maintenant() + 30 * 864e5).toISOString(); ecrire(d);   // simulation : « prélevé » au bout de l'essai
    }
    return { abonnement: fiche(a) };
  }

  async function portail({ jeton }) {
    const d = lire(), a = parJeton(d, jeton);
    if (!a) throw new Error('Abonnement introuvable sur cet appareil.');
    if (a.simulation) throw new Error('Mode simulation : pas d\'espace de paiement réel.');
    const s = await stripe('/billing_portal/sessions', 'POST', { customer: a.client, return_url: urlAppli(), locale: 'fr' });
    return { url: s.url };
  }

  /* Récupérer son abonnement sur un nouveau téléphone : code à 6 chiffres par e-mail. */
  const ESSAIS = new Map();
  function limite(cle, n, ms) { const t = maintenant(), l = (ESSAIS.get(cle) || []).filter(x => t - x < ms); l.push(t); ESSAIS.set(cle, l); return l.length > n; }
  async function retrouver({ email }, ip = '') {
    email = String(email || '').trim().toLowerCase();
    if (!emailValide(email)) throw new Error('Adresse e-mail invalide.');
    if (limite('r:' + email, 3, 15 * 60e3) || limite('ip:' + ip, 10, 15 * 60e3)) throw new Error('Trop de demandes : attends un quart d\'heure.');
    const d = lire(), a = d.abonnes.find(x => x.email === email && ACCES.has(x.statut));
    if (a) {
      const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
      d.codes = (d.codes || []).filter(c => c.email !== email && Date.parse(c.expire) > maintenant());
      d.codes.push({ email, code: sha(email + ':' + code), expire: new Date(maintenant() + 15 * 60e3).toISOString(), essais: 0 });
      ecrire(d);
      await envoyerMail({ a: email, sujet: 'Ton code Clipia : ' + code,
        texte: `Bonjour,\n\nVoici ton code pour retrouver ton abonnement Clipia sur ce téléphone : ${code}\n\nIl est valable 15 minutes. Si tu n'as rien demandé, ignore ce message.\n\nClipia` });
    }
    return { ok: true, message: 'Si un abonnement existe pour cette adresse, un code vient d\'y être envoyé.' };
  }
  function code({ email, code: c }) {
    email = String(email || '').trim().toLowerCase();
    const d = lire(), k = (d.codes || []).find(x => x.email === email && Date.parse(x.expire) > maintenant());
    if (!k) throw new Error('Code expiré : demande-en un nouveau.');
    k.essais++;
    if (k.essais > 5) { d.codes = d.codes.filter(x => x !== k); ecrire(d); throw new Error('Trop d\'essais : demande un nouveau code.'); }
    const a = String(c || '').trim(), h = Buffer.from(sha(email + ':' + a)), b = Buffer.from(k.code);
    if (!/^\d{6}$/.test(a) || !crypto.timingSafeEqual(h, b)) { ecrire(d); throw new Error('Code incorrect.'); }
    d.codes = d.codes.filter(x => x !== k);
    const ab = d.abonnes.find(x => x.email === email && ACCES.has(x.statut));
    if (!ab) { ecrire(d); throw new Error('Abonnement introuvable.'); }
    const jeton = nouveauJeton(ab); ecrire(d);
    return { jeton, abonnement: fiche(ab) };
  }

  /* Événements Stripe (déjà vérifiés par la signature). */
  function evenement(evt) {
    const o = evt?.data?.object || {};
    if (!/^customer\.subscription\./.test(evt?.type || '')) return false;
    if (!o.metadata?.clipia_formule) return false;          // un abonnement qui ne vient pas de cette vente
    const d = lire(); depuisStripe(d, o); ecrire(d); return true;
  }

  async function routes(req, res, p, lireJson, json) {
    if (p === '/api/telephone/vente/abonnes') {
      const d = lire();
      json(res, { mode: mode(), abonnes: d.abonnes.map(a => ({ ...fiche(a), cree: a.cree, appareils: (a.jetons || []).length })) });
      return true;
    }
    if (!p.startsWith('/api/vente/')) return false;
    try {
      if (p === '/api/vente/offres') { json(res, { mode: mode(), formules: FORMULES.map(({ priceEnv, ...f }) => f) }); return true; }
      if (req.method !== 'POST') { json(res, { erreur: 'Méthode non permise.' }, 405); return true; }
      const b = await lireJson(req);
      const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
      if (p === '/api/vente/commander') { if (limite('c:' + ip, 20, 15 * 60e3)) throw new Error('Trop de demandes : réessaie plus tard.'); json(res, await commander(b)); return true; }
      if (p === '/api/vente/activer') { json(res, await activer(b)); return true; }
      if (p === '/api/vente/statut') { json(res, await statut(b)); return true; }
      if (p === '/api/vente/portail') { json(res, await portail(b)); return true; }
      if (p === '/api/vente/retrouver') { json(res, await retrouver(b, ip)); return true; }
      if (p === '/api/vente/code') { if (limite('k:' + ip, 20, 15 * 60e3)) throw new Error('Trop d\'essais : réessaie plus tard.'); json(res, code(b)); return true; }
      json(res, { erreur: 'Route inconnue.' }, 404); return true;
    } catch (e) { json(res, { erreur: e.message || String(e) }, 400); return true; }
  }

  return { routes, evenement, mode, commander, activer, statut, portail, retrouver, code };
}
