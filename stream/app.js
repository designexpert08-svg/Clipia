'use strict';
/* Clipia Stream — appli installable (PWA) : comptes (identifiant + mot de passe, ou Google), catalogue, favoris synchronisés, lecteur. */
(() => {
  const $ = (s) => document.querySelector(s);
  const CAT = window.CATALOGUE;
  const L = {
    lire: (k, d) => { try { const v = localStorage.getItem('stream.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    ecrire: (k, v) => { try { localStorage.setItem('stream.' + k, JSON.stringify(v)); } catch {} },
    vider: (k) => { try { localStorage.removeItem('stream.' + k); } catch {} }
  };
  const surPages = /\.github\.io$/.test(location.hostname) || location.protocol === 'file:';
  const serveur = () => String(L.lire('serveur', '') || (window.CLIPIA_STREAM && window.CLIPIA_STREAM.SERVEUR) || (surPages ? '' : location.origin)).replace(/\/+$/, '');

  let session = L.lire('session', '');
  let moi = L.lire('moi', null);
  let favoris = L.lire('favoris', []);
  let vue = 'tout';
  let enCours = null;

  function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.m); toast.m = setTimeout(() => e.classList.remove('on'), 2800); }

  async function api(chemin, { method = 'GET', corps } = {}) {
    const base = serveur();
    if (!base) throw new Error('Indique d\'abord l\'adresse de ton serveur Clipia (en bas, « Serveur Clipia »).');
    let r;
    try {
      r = await fetch(base + '/api/stream' + chemin, { method, headers: Object.assign({ 'content-type': 'application/json' }, session ? { 'x-clipia-stream': session } : {}), body: corps ? JSON.stringify(corps) : undefined });
    } catch { throw new Error('Serveur Clipia injoignable (' + base + '). Vérifie ta connexion ou l\'adresse du serveur.'); }
    let j = {}; try { j = await r.json(); } catch {}
    if (!r.ok) { const e = new Error(j.erreur || ('Erreur ' + r.status)); e.status = r.status; throw e; }
    return j;
  }

  /* ───────── Comptes ───────── */
  function msg(t, ok) { const m = $('#msgCompte'); m.textContent = t || ''; m.classList.toggle('ok', !!ok); }
  function ouvrir(r) {
    session = r.session; moi = r.moi; L.ecrire('session', session); L.ecrire('moi', moi);
    chargerFavoris(); afficherAppli();
  }
  function onglet(insc) {
    $('#formConnexion').hidden = insc; $('#formInscription').hidden = !insc;
    $('#ongConnexion').classList.toggle('on', !insc); $('#ongInscription').classList.toggle('on', insc);
    $('#ongConnexion').setAttribute('aria-selected', String(!insc)); $('#ongInscription').setAttribute('aria-selected', String(insc));
    msg('');
  }
  async function soumettre(form, chemin, prep) {
    const b = form.querySelector('button[type=submit]'); const d = Object.fromEntries(new FormData(form));
    const err = prep && prep(d); if (err) return msg(err);
    b.disabled = true; msg('');
    try { ouvrir(await api(chemin, { method: 'POST', corps: d })); form.reset(); }
    catch (e) { msg(e.message); }
    finally { b.disabled = false; }
  }

  let googleCharge = false;
  async function preparerGoogle() {
    $('#zoneGoogle').hidden = true;
    let cid = '';
    try { cid = (await api('/config')).google; } catch { return; }
    if (!cid) return;
    const lancer = () => {
      if (!window.google || !google.accounts) return;
      google.accounts.id.initialize({
        client_id: cid, ux_mode: 'popup', auto_select: false, cancel_on_tap_outside: true,
        callback: async (rep) => { msg('Connexion avec Google…', true); try { ouvrir(await api('/google', { method: 'POST', corps: { credential: rep.credential } })); } catch (e) { msg(e.message); } }
      });
      google.accounts.id.renderButton($('#boutonGoogle'), { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', locale: 'fr', width: Math.min(340, $('.carte-compte').clientWidth - 48) });
      $('#zoneGoogle').hidden = false;
    };
    if (googleCharge) return lancer();
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => { googleCharge = true; lancer(); }; s.onerror = () => {};
    document.head.appendChild(s);
  }

  function afficherCompte() {
    $('#ecranAppli').hidden = true; $('#lecteur').hidden = true; $('#ecranCompte').hidden = false;
    $('#champServeur').value = serveur();
    if (!serveur()) { $('.serveur').open = true; msg('Pour créer un compte, indique l\'adresse de ton serveur Clipia ci-dessous.'); }
    preparerGoogle();
  }

  async function deconnexion() {
    try { await api('/deconnexion', { method: 'POST' }); } catch {}
    try { window.google && google.accounts && google.accounts.id.disableAutoSelect(); } catch {}
    session = ''; moi = null; ['session', 'moi'].forEach(L.vider); arreter(); $('#menuProfil').hidden = true; afficherCompte();
  }

  /* ───────── Favoris (synchronisés sur le compte) ───────── */
  async function chargerFavoris() {
    try { favoris = (await api('/favoris')).favoris; L.ecrire('favoris', favoris); rendre(); }
    catch (e) { if (e.status === 401) deconnexion(); }
  }
  async function basculerFavori(id) {
    favoris = favoris.includes(id) ? favoris.filter((x) => x !== id) : favoris.concat(id);
    L.ecrire('favoris', favoris); rendre();
    try { await api('/favoris', { method: 'PUT', corps: { favoris } }); } catch (e) { toast('Favori gardé sur cet appareil : ' + e.message); }
  }

  /* ───────── Catalogue ───────── */
  function tuile(s) {
    const b = document.createElement('div'); b.className = 'tuile' + (enCours && enCours.id === s.id ? ' joue' : '');
    b.style.setProperty('--c', s.couleur || '#7c5cff'); b.tabIndex = 0; b.setAttribute('role', 'button');
    b.setAttribute('aria-label', s.nom + (s.type === 'audio' ? ', écouter' : ', ouvrir'));
    const ico = document.createElement('div'); ico.className = 'ico'; const mots = s.nom.split(/[\s.'’-]+/).filter(Boolean); ico.textContent = (mots.length > 1 ? mots[0][0] + mots[1][0] : s.nom.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2)).toUpperCase();
    const n = document.createElement('strong'); n.textContent = s.nom;
    const d = document.createElement('span'); d.textContent = (s.type === 'audio' ? '▶ ' : '↗ ') + s.desc;
    const f = document.createElement('button'); f.className = 'fav' + (favoris.includes(s.id) ? ' on' : ''); f.textContent = favoris.includes(s.id) ? '★' : '☆';
    f.setAttribute('aria-label', favoris.includes(s.id) ? 'Retirer des favoris' : 'Ajouter aux favoris');
    f.onclick = (e) => { e.stopPropagation(); basculerFavori(s.id); };
    b.append(ico, f, n, d);
    const go = () => jouer(s);
    b.onclick = go; b.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
    return b;
  }
  function section(titre, liste) {
    const frag = document.createDocumentFragment();
    if (titre) { const h = document.createElement('h2'); h.textContent = titre; frag.append(h); }
    if (!liste.length) { const p = document.createElement('p'); p.className = 'vide'; p.textContent = vue === 'favoris' ? 'Aucun favori pour l\'instant : touche ☆ sur une chaîne ou une radio.' : 'Aucun résultat.'; frag.append(p); return frag; }
    const g = document.createElement('div'); g.className = 'grille'; liste.forEach((s) => g.append(tuile(s))); frag.append(g); return frag;
  }
  function rendre() {
    const nav = $('#cats'); nav.textContent = '';
    [{ id: 'tout', nom: 'Tout', icone: '✨' }, { id: 'favoris', nom: 'Favoris', icone: '★' }].concat(CAT.categories).forEach((c) => {
      const b = document.createElement('button'); b.textContent = c.icone + ' ' + c.nom; b.className = vue === c.id ? 'on' : '';
      b.onclick = () => { location.hash = c.id; }; nav.append(b);
    });
    const q = ($('#recherche').value || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const ok = (s) => !q || (s.nom + ' ' + s.desc).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q);
    const main = $('#contenu'); main.textContent = '';
    if (vue === 'favoris') return main.append(section('Mes favoris', CAT.sources.filter((s) => favoris.includes(s.id) && ok(s))));
    if (vue === 'tout') {
      const fav = CAT.sources.filter((s) => favoris.includes(s.id) && ok(s));
      if (fav.length) main.append(section('★ Mes favoris', fav));
      CAT.categories.forEach((c) => { const l = CAT.sources.filter((s) => s.cat === c.id && ok(s)); if (l.length) main.append(section(c.icone + ' ' + c.nom, l)); });
      if (!main.children.length) main.append(section('', []));
      return;
    }
    const c = CAT.categories.find((x) => x.id === vue);
    main.append(section(c ? c.icone + ' ' + c.nom : '', CAT.sources.filter((s) => s.cat === vue && ok(s))));
  }

  /* ───────── Lecteur ───────── */
  const audio = $('#audio');
  function jouer(s) {
    if (s.type !== 'audio') { window.open(s.url, '_blank', 'noopener'); return; }
    if (enCours && enCours.id === s.id) return basculer();
    enCours = s; audio.src = s.url; $('#lecNom').textContent = s.nom; $('#lecEtat').textContent = 'Connexion…';
    $('#lecPastille').style.setProperty('--c', s.couleur); $('#lecteur').hidden = false;
    audio.play().catch(() => { $('#lecEtat').textContent = 'Lecture impossible pour le moment.'; });
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: s.nom, artist: 'Clipia Stream · en direct', artwork: [{ src: 'icones/stream-512.png', sizes: '512x512', type: 'image/png' }] });
      navigator.mediaSession.setActionHandler('play', () => audio.play()); navigator.mediaSession.setActionHandler('pause', () => audio.pause()); navigator.mediaSession.setActionHandler('stop', arreter);
    }
    rendre();
  }
  function basculer() { if (audio.paused) audio.play().catch(() => {}); else audio.pause(); }
  function arreter() { audio.pause(); audio.removeAttribute('src'); audio.load(); enCours = null; $('#lecteur').hidden = true; rendre(); }
  audio.addEventListener('playing', () => { $('#lecEtat').textContent = '● En direct'; $('#lecPlay').textContent = '⏸'; });
  audio.addEventListener('pause', () => { $('#lecEtat').textContent = 'En pause'; $('#lecPlay').textContent = '▶'; });
  audio.addEventListener('waiting', () => { $('#lecEtat').textContent = 'Chargement…'; });
  audio.addEventListener('error', () => { if (enCours) $('#lecEtat').textContent = 'Flux indisponible, réessaie plus tard.'; });

  /* ───────── Écran principal ───────── */
  function afficherAppli() {
    $('#ecranCompte').hidden = true; $('#ecranAppli').hidden = false;
    const a = $('#avatar'); a.textContent = '';
    if (moi && moi.photo) { const i = document.createElement('img'); i.src = moi.photo; i.alt = ''; i.referrerPolicy = 'no-referrer'; a.append(i); }
    else a.textContent = ((moi && (moi.nom || moi.identifiant)) || '?').slice(0, 1).toUpperCase();
    $('#nomProfil').textContent = moi ? (moi.nom || moi.identifiant) + ' (@' + moi.identifiant + ')' : '';
    $('#emailProfil').textContent = moi ? moi.email + (moi.google ? ' · Google' : '') : '';
    lireHash(); rendre();
  }
  function lireHash() { const h = location.hash.slice(1); vue = ['tout', 'favoris'].concat(CAT.categories.map((c) => c.id)).includes(h) ? h : 'tout'; }

  /* ───────── Installation sur l'appareil ───────── */
  let invite = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invite = e; $('#bInstaller').hidden = false; });
  window.addEventListener('appinstalled', () => { $('#bInstaller').hidden = true; toast('Clipia Stream est installée ✔'); });
  $('#bInstaller').onclick = async () => {
    if (invite) { invite.prompt(); await invite.userChoice; invite = null; $('#bInstaller').hidden = true; return; }
    toast(/iphone|ipad|ipod/i.test(navigator.userAgent) ? 'Sur iPhone : bouton Partager, puis « Sur l\'écran d\'accueil ».' : 'Menu du navigateur, puis « Installer l\'application ».');
  };
  if (/iphone|ipad|ipod/i.test(navigator.userAgent) && !navigator.standalone) $('#bInstaller').hidden = false;

  /* ───────── Branchements ───────── */
  $('#ongConnexion').onclick = () => onglet(false);
  $('#ongInscription').onclick = () => onglet(true);
  $('#formConnexion').onsubmit = (e) => { e.preventDefault(); soumettre(e.target, '/connexion', (d) => (!d.identifiant || !d.motDePasse) && 'Remplis ton identifiant et ton mot de passe.'); };
  $('#formInscription').onsubmit = (e) => {
    e.preventDefault();
    soumettre(e.target, '/inscription', (d) => {
      d.identifiant = String(d.identifiant || '').trim().toLowerCase();
      if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(d.identifiant)) return 'Identifiant : 3 à 30 caractères (lettres minuscules, chiffres, point, tiret, souligné).';
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(d.email || '')) return 'Adresse e-mail invalide.';
      if (d.motDePasse.length < 8 || !/\d/.test(d.motDePasse) || !/[a-zA-ZÀ-ÿ]/.test(d.motDePasse)) return 'Mot de passe : au moins 8 caractères, avec des lettres et des chiffres.';
      if (d.motDePasse !== d.confirmation) return 'Les deux mots de passe ne sont pas identiques.';
      delete d.confirmation;
    });
  };
  $('#bServeur').onclick = () => {
    const v = $('#champServeur').value.trim().replace(/\/+$/, '');
    if (v && !/^https?:\/\/[^\s/]+/.test(v)) return msg('Adresse invalide : elle commence par https://');
    if (v && location.protocol === 'https:' && v.startsWith('http://')) return msg('Depuis cette page sécurisée, le serveur doit être en https://');
    L.ecrire('serveur', v); msg(v ? 'Serveur enregistré ✔' : 'Serveur effacé.', true); preparerGoogle();
  };
  $('#bProfil').onclick = (e) => { e.stopPropagation(); $('#menuProfil').hidden = !$('#menuProfil').hidden; };
  document.addEventListener('click', (e) => { if (!$('#menuProfil').contains(e.target)) $('#menuProfil').hidden = true; });
  $('#bDeconnexion').onclick = deconnexion;
  $('#recherche').oninput = rendre;
  $('#lecPlay').onclick = basculer;
  $('#lecStop').onclick = arreter;
  window.addEventListener('hashchange', () => { lireHash(); rendre(); });

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

  // Démarrage : session gardée → appli directement (hors ligne aussi), puis vérification auprès du serveur
  if (session && moi) {
    afficherAppli();
    api('/moi').then((r) => { moi = r.moi; L.ecrire('moi', moi); afficherAppli(); chargerFavoris(); }).catch((e) => { if (e.status === 401) deconnexion(); });
  } else afficherCompte();
})();
