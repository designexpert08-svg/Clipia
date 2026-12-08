'use strict';
/* Clipia — abonnement à l'appli (Stripe, carte bancaire).
   Deux formules : 7 jours offerts puis 9,90 € par mois, ou 5,90 € par mois tout de suite.
   Le paiement se fait sur la page sécurisée de Stripe ; la carte ne passe jamais par l'appli.
   Le serveur de vente (celui du propriétaire, sur AWS) donne à chaque téléphone abonné un jeton de licence.

   Qui doit s'abonner ?
   • Le propriétaire (téléphone relié à son serveur dans Réglages → Mon PC) : jamais, l'appli reste libre.
   • Tant que SERVEUR_VENTE est vide (ou que le serveur répond « abonnements fermés ») : personne.
   • Sinon : sans abonnement actif, un écran demande de choisir une formule. */
(()=>{
/* ⬇ Adresse du serveur Clipia qui vend l'appli, par exemple 'https://clipia.mon-domaine.fr'.
   Vide = abonnements pas encore ouverts : l'appli reste libre pour tout le monde. */
const SERVEUR_VENTE='';

const FORMULES_DEF=[
  {id:'essai',nom:'Essai gratuit',prix:9.9,essaiJours:7,resume:'7 jours gratuits, puis 9,90 € par mois. Sans engagement.'},
  {id:'direct',nom:'Abonnement direct',prix:5.9,essaiJours:0,resume:'5,90 € par mois dès aujourd\'hui, sans période d\'essai. Sans engagement.'}];
const GRACE=3*864e5;   // hors ligne : l'accès tient encore 3 jours après la dernière échéance connue
const ec=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const eur=n=>(+n).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' €';
const jour=d=>d?new Date(d).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'}):'';
const etat=()=>{try{return E}catch(e){return null}};
const memo={lire:(k,d)=>{try{return M.lire(k,d)}catch(e){return d}},ecrire:(k,v)=>{try{M.ecrire(k,v)}catch(e){}}};
const dire=t=>{try{toast(t)}catch(e){}};

/* ?vente=https://… dans l'adresse : règle le serveur de vente (essais du propriétaire) */
try{const v=new URLSearchParams(location.search).get('vente');if(v!==null)memo.ecrire('venteServeur',/^(https:\/\/|http:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$))[^\s"<>]*$/.test(v)?v.replace(/\/+$/,''):'')}catch(e){}

const proprietaire=()=>{const e=etat();return !!(e&&e.pc&&e.pc.url&&e.pc.jeton)};
const serveur=()=>(memo.lire('venteServeur','')||SERVEUR_VENTE||'').trim().replace(/\/+$/,'');
let A=memo.lire('abo',{});   // { jeton, a:{formule,statut,acces,finEssai,prochainPaiement,…}, vu, session, email, ferme }
const garder=()=>memo.ecrire('abo',A);
let formules=FORMULES_DEF;

async function api(chemin,corps){const b=serveur();if(!b)throw new Error('Les abonnements ne sont pas encore ouverts.');
  const r=await net(b+'/api/vente/'+chemin,{method:corps?'POST':'GET',headers:{'content-type':'application/json'},body:corps?JSON.stringify(corps):null,delai:30000});
  let j={};try{j=JSON.parse(r.texte||'{}')}catch(e){}if(!r.ok)throw new Error(j.erreur||('Serveur : erreur '+r.status));return j}

function accesLocal(){const a=A.a;if(!a||!a.acces)return false;
  const fin=Date.parse(a.prochainPaiement||a.finEssai||0)||0;return Date.now()<fin+GRACE}
function doitPayer(){return !!serveur()&&!proprietaire()&&!A.ferme&&!accesLocal()}

function ouvrirLienExt(u){try{if(typeof NATIF!=='undefined'&&NATIF&&NATIF.ouvrirLien){NATIF.ouvrirLien(u);return}}catch(e){}location.href=u}

/* ── écran ──────────────────────────────────────────────────────── */
const css=document.createElement('style');css.textContent=`
#aboMur{position:fixed;inset:0;z-index:100;background:radial-gradient(120% 80% at 50% 0%,#2a1d6e 0%,#0b0d26 55%,#05061a 100%);color:#eef0ff;display:none;overflow-y:auto;padding:calc(env(safe-area-inset-top) + 18px) 18px calc(env(safe-area-inset-bottom) + 24px);box-sizing:border-box;font-family:system-ui,sans-serif}
#aboMur.on{display:block}#aboMur .in{max-width:520px;margin:0 auto}
#aboMur .x{position:absolute;top:calc(env(safe-area-inset-top) + 10px);right:12px;background:#ffffff14;border:0;color:inherit;font-size:20px;border-radius:20px;width:38px;height:38px;cursor:pointer}
#aboMur h2{font-size:24px;margin:8px 0 6px;text-align:center}#aboMur .s{text-align:center;color:#c9cdf2;font-size:14.5px;margin:0 0 16px;line-height:1.45}
.aboOffres{display:grid;gap:12px;text-align:left}
.aboOffre{position:relative;border:1.5px solid #ffffff26;background:#ffffff0d;border-radius:18px;padding:14px 15px;cursor:pointer;color:#eef0ff;font:inherit;text-align:left;width:100%;box-sizing:border-box;transition:border-color .2s,background .2s}
.aboOffre.on{border-color:#a48bff;background:#7c5cff26;box-shadow:0 8px 30px #7c5cff33}
.aboOffre .n{font-weight:700;font-size:15.5px}.aboOffre .p{font-size:24px;font-weight:800;margin:4px 0 2px}.aboOffre .p small{font-size:13px;font-weight:500;opacity:.8}
.aboOffre .r{font-size:13px;color:#c9cdf2;line-height:1.4}.aboOffre .badge{position:absolute;top:-9px;right:14px;background:linear-gradient(135deg,#ffb703,#ff7a59);color:#1b1030;font-size:11.5px;font-weight:800;padding:3px 9px;border-radius:20px}
#aboMur label{display:block;font-size:13px;color:#c9cdf2;margin:16px 0 5px}
#aboMur input{width:100%;box-sizing:border-box;background:#0b0d22;border:1px solid #ffffff2a;color:inherit;border-radius:12px;padding:12px;font:inherit;font-size:16px}
#aboMur .go{width:100%;margin-top:14px;border:0;border-radius:14px;padding:14px;font:700 16px system-ui,sans-serif;color:#fff;background:linear-gradient(135deg,#7c5cff,#b05cff);box-shadow:0 8px 30px #7c5cff55;cursor:pointer}
#aboMur .go:disabled{opacity:.6}#aboMur .lien{display:block;margin:14px auto 0;background:none;border:0;color:#b9a8ff;text-decoration:underline;font:inherit;font-size:14px;cursor:pointer}
#aboMur .msg{font-size:13.5px;margin-top:10px;text-align:center;min-height:18px}#aboMur .msg.ko{color:#ff98ab}#aboMur .msg.ok{color:#7ff0bf}
#aboMur .legal{font-size:11.5px;color:#9aa0cc;text-align:center;margin-top:14px;line-height:1.45}
#aboMur .bloc{background:#ffffff0d;border:1px solid #ffffff1c;border-radius:16px;padding:14px;margin-top:12px}`;
document.head.appendChild(css);
const mur=document.createElement('div');mur.id='aboMur';mur.setAttribute('role','dialog');mur.setAttribute('aria-modal','true');
const monter=()=>{if(!mur.isConnected)document.body.appendChild(mur)};

function cartes(choix){return formules.map(f=>`<button class="aboOffre ${f.id===choix?'on':''}" data-abo="${f.id}">${f.essaiJours?`<span class="badge">${f.essaiJours} jours offerts</span>`:''}
  <div class="n">${ec(f.nom)}</div><div class="p">${f.essaiJours?'0,00 €':eur(f.prix)} <small>${f.essaiJours?`pendant ${f.essaiJours} jours, puis ${eur(f.prix)} / mois`:'/ mois'}</small></div><div class="r">${ec(f.resume)}</div></button>`).join('')}

let choix='essai',vueMur='offres',bloquant=false;
function rendre(){monter();const f=formules.find(x=>x.id===choix)||formules[0];
  if(vueMur==='retrouver'){mur.innerHTML=`<div class="in">${bloquant?'':'<button class="x" data-a="fermer" aria-label="Fermer">✕</button>'}
    <h2>Retrouver mon abonnement</h2><p class="s">Tu t'es déjà abonné sur un autre téléphone ? Entre ton adresse e-mail : un code à 6 chiffres t'y sera envoyé.</p>
    <label for="aboMail2">Adresse e-mail de l'abonnement</label><input id="aboMail2" type="email" autocomplete="email" inputmode="email" value="${ec(A.email||'')}">
    <button class="go" data-a="code">Recevoir un code</button>
    <div id="aboCodeBloc" style="display:none"><label for="aboCode">Code reçu par e-mail</label><input id="aboCode" inputmode="numeric" maxlength="6" autocomplete="one-time-code"><button class="go" data-a="valider">Valider le code</button></div>
    <div class="msg" id="aboMsg"></div><button class="lien" data-a="offres">← Revenir aux formules</button></div>`;return}
  const s=A.a;
  mur.innerHTML=`<div class="in">${bloquant?'':'<button class="x" data-a="fermer" aria-label="Fermer">✕</button>'}
  <h2>${s&&!s.acces?'Ton abonnement est terminé':'Choisis ta formule'}</h2>
  <p class="s">${s&&!s.acces?'Pour continuer à utiliser Clipia, choisis une formule.':'Toute l\'équipe d\'agents Clipia, sur ton téléphone. Paiement sécurisé par carte bancaire, résiliable à tout moment.'}</p>
  <div class="aboOffres">${cartes(choix)}</div>
  <label for="aboMail">Ton adresse e-mail (pour le reçu et les factures)</label><input id="aboMail" type="email" autocomplete="email" inputmode="email" value="${ec(A.email||'')}" placeholder="prenom@exemple.fr">
  <button class="go" data-a="payer">${f.essaiJours?`Commencer mes ${f.essaiJours} jours gratuits`:`S'abonner pour ${eur(f.prix)} / mois`}</button>
  <div class="msg" id="aboMsg"></div>
  ${A.session?'<button class="lien" data-a="verifier">J\'ai terminé le paiement</button>':''}
  <button class="lien" data-a="retrouver">J'ai déjà un abonnement</button>
  <p class="legal">${f.essaiJours?`Ta carte est enregistrée aujourd'hui sans être débitée. Sans résiliation avant le ${jour(Date.now()+f.essaiJours*864e5)}, ${eur(f.prix)} seront prélevés puis chaque mois.`:`${eur(f.prix)} prélevés aujourd'hui puis chaque mois.`} Paiement géré par Stripe : la carte ne passe jamais par Clipia. Résiliation en un clic dans Réglages → Mon abonnement.</p></div>`}
const msg=(t,k)=>{const m=mur.querySelector('#aboMsg');if(m){m.textContent=t||'';m.className='msg '+(k||'')}};

function ouvrir(formule,{bloque=false}={}){if(formule)choix=formule;bloquant=bloque;vueMur='offres';rendre();mur.classList.add('on');
  chargerOffres()}
function fermer(){mur.classList.remove('on')}
async function chargerOffres(){if(!serveur())return;try{const o=await api('offres');
  if(o.mode==='inactif'){A.ferme=true;garder();if(bloquant)fermer();return}
  if(A.ferme){A.ferme=false;garder()}
  if(Array.isArray(o.formules)&&o.formules.length){formules=o.formules;if(mur.classList.contains('on')&&vueMur==='offres'){const m=mur.querySelector('#aboMail'),v=m&&m.value;rendre();const n=mur.querySelector('#aboMail');if(n&&v)n.value=v}}
  if(o.mode==='simulation')setTimeout(()=>msg('Mode simulation : aucun paiement réel ne sera fait.'),50)}catch(e){}}

async function payer(){const mail=(mur.querySelector('#aboMail').value||'').trim();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)){msg('Entre une adresse e-mail valide.','ko');return}
  const b=mur.querySelector('[data-a="payer"]');b.disabled=true;msg('Ouverture de la page de paiement…');
  try{A.email=mail;garder();const r=await api('commander',{formule:choix,email:mail});A.session=r.session;garder();
    if(r.simulation){await activer(r.session);return}
    ouvrirLienExt(r.url);msg('Termine le paiement sur la page Stripe, puis reviens ici.');rendre();msg('Termine le paiement sur la page Stripe, puis reviens ici.')}
  catch(e){msg(e.message,'ko')}finally{const bb=mur.querySelector('[data-a="payer"]');if(bb)bb.disabled=false}}

async function activer(session){session=session||A.session;if(!session)return false;
  try{const r=await api('activer',{session});A.jeton=r.jeton;A.a=r.abonnement;A.vu=Date.now();delete A.session;garder();
    fermer();const a=r.abonnement;
    dire(a.statut==='trialing'?`🎉 Bienvenue ! Tes ${formules.find(f=>f.id==='essai')?.essaiJours||7} jours gratuits commencent : premier prélèvement le ${jour(a.finEssai)}.`:'🎉 Merci ! Ton abonnement Clipia est actif.');
    try{window.dispatchEvent(new Event('clipia:abonnement'))}catch(e){}return true}
  catch(e){if(mur.classList.contains('on'))msg(e.message,'ko');return false}}

async function verifier(){if(!serveur()||proprietaire())return;
  if(A.session&&await activer())return;
  if(A.jeton){try{const r=await api('statut',{jeton:A.jeton});A.a=r.abonnement;A.vu=Date.now();if(!r.abonnement){delete A.jeton}garder()}catch(e){/* hors ligne : on garde le dernier état */}}
  else if(!A.ferme)await chargerOffres();
  if(doitPayer()&&!enPresentation())ouvrir(null,{bloque:true});else if(accesLocal()&&bloquant)fermer()}
const enPresentation=()=>!!(document.getElementById('diapo')||document.getElementById('intro')||(window.Diaporama&&Diaporama.aVenir&&Diaporama.aVenir()));

async function demanderCode(){const mail=(mur.querySelector('#aboMail2').value||'').trim();if(!mail){msg('Entre ton adresse e-mail.','ko');return}
  try{A.email=mail;garder();const r=await api('retrouver',{email:mail});msg(r.message,'ok');mur.querySelector('#aboCodeBloc').style.display=''}catch(e){msg(e.message,'ko')}}
async function validerCode(){const mail=(mur.querySelector('#aboMail2').value||'').trim(),code=(mur.querySelector('#aboCode').value||'').trim();
  try{const r=await api('code',{email:mail,code});A.jeton=r.jeton;A.a=r.abonnement;A.vu=Date.now();garder();fermer();dire('✅ Abonnement retrouvé sur ce téléphone.')}catch(e){msg(e.message,'ko')}}

async function portail(){try{const r=await api('portail',{jeton:A.jeton});ouvrirLienExt(r.url)}catch(e){dire(ec(e.message))}}

mur.addEventListener('click',ev=>{const o=ev.target.closest('[data-abo]');if(o){choix=o.dataset.abo;const v=mur.querySelector('#aboMail').value;rendre();mur.querySelector('#aboMail').value=v;return}
  const a=ev.target.closest('[data-a]');if(!a)return;const k=a.dataset.a;
  if(k==='fermer')fermer();else if(k==='payer')payer();else if(k==='verifier')activer().then(ok=>{if(!ok&&!mur.querySelector('#aboMsg').textContent)msg('Paiement pas encore confirmé.','ko')});
  else if(k==='retrouver'){vueMur='retrouver';rendre()}else if(k==='offres'){vueMur='offres';rendre()}
  else if(k==='code')demanderCode();else if(k==='valider')validerCode()});

/* retour de la page Stripe (appli web) : ?abo=ok&session=cs_… */
try{const q=new URLSearchParams(location.search);if(q.get('abo')==='ok'&&q.get('session')){A.session=q.get('session');garder()}
  if(q.get('abo')){q.delete('abo');q.delete('session');history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:'')+location.hash)}}catch(e){}

/* on vérifie au démarrage, après la présentation, et quand on revient dans l'appli (après Stripe) */
const lancer=()=>setTimeout(verifier,400);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',lancer);else lancer();
addEventListener('clipia:diaporama-fin',()=>setTimeout(verifier,900));
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')verifier()});
setInterval(()=>{if(document.visibilityState==='visible'&&A.jeton&&Date.now()-(A.vu||0)>6*3600e3)verifier()},15*60e3);

/* ── Réglages → Mon abonnement ─────────────────────────────────── */
function blocReglages(){const a=A.a,f=a&&formules.find(x=>x.id===a.formule);
  if(proprietaire())return`<p class="aide" style="margin-top:0">Ce téléphone est relié à ton serveur : Clipia y est libre, sans abonnement.</p>`;
  if(!serveur())return`<p class="aide" style="margin-top:0">Les abonnements ne sont pas encore ouverts : Clipia est libre pour l'instant.</p>`;
  if(!a)return`<p class="aide" style="margin-top:0">Aucun abonnement sur ce téléphone.</p><button class="btn" data-ab="offres">💳 Voir les formules</button><button class="btn" data-ab="retrouver">🔑 J'ai déjà un abonnement</button>`;
  const etatTxt=a.statut==='trialing'?`Essai gratuit jusqu'au ${jour(a.finEssai)}, puis ${eur(f?f.prix:9.9)} par mois`:a.acces?`${a.resilieFinPeriode?'Résilié, actif':'Actif'} jusqu'au ${jour(a.prochainPaiement)}${a.resilieFinPeriode?'':' (renouvellement automatique)'}`:'Terminé';
  return`<p class="aide" style="margin-top:0"><b>${ec(f?f.nom:a.formule)}</b> · ${ec(etatTxt)}${a.email?'<br>'+ec(a.email):''}${a.simulation?'<br><i>Mode simulation</i>':''}</p>
  ${a.acces?'<button class="btn" data-ab="portail">💳 Carte, factures et résiliation</button>':'<button class="btn" data-ab="offres">💳 Reprendre un abonnement</button>'}`}
if(typeof majReglages==='function'){const avant=majReglages;majReglages=function(){const r=avant.apply(this,arguments);try{const pc=document.getElementById('rPc');
  if(pc&&!document.getElementById('rAbo')){const h=document.createElement('h3');h.textContent='Mon abonnement';const d=document.createElement('div');d.id='rAbo';d.innerHTML=blocReglages();
    pc.after(h,d);d.addEventListener('click',ev=>{const b=ev.target.closest('[data-ab]');if(!b)return;const k=b.dataset.ab;
      if(k==='offres')ouvrir();else if(k==='retrouver'){ouvrir();vueMur='retrouver';rendre()}else if(k==='portail')portail()})}}catch(e){}return r}}

window.Abonnement={ouvrir,verifier,doitPayer,formules:()=>formules,
  cartes:()=>cartes(null),etat:()=>({...A,jeton:A.jeton?'••••':null})};
})();
