'use strict';
/* Clipia X10 — sécurité à l'ouverture : adresse e-mail + mot de passe, et empreinte digitale ou visage.
   Créée à la dernière étape de l'installation, expliquée à la voix par Clipia.
   Le mot de passe n'est jamais gardé : seule son empreinte PBKDF2 (210 000 tours, sel aléatoire) l'est.
   Un code de secours, à noter sur papier, permet de choisir un nouveau mot de passe en cas d'oubli. */
(()=>{
const $v=(s,r=document)=>r.querySelector(s);
const V=()=>M.lire('verrou',null),sauverV=v=>M.ecrire('verrou',v);
const tu=()=>E.profil.tu!==false,T=(a,b)=>tu()?a:b;
const prenom=()=>(E.profil.prenom||'').trim();
const salut=()=>{const h=new Date().getHours();return h>=18||h<5?'Bonsoir':'Bonjour'};
const guideOn=()=>M.lire('guideVoix',true);
function dire(t){if(!guideOn())return;try{stopParole()}catch(e){}setTimeout(()=>{try{parler(t)}catch(e){}},300)}

/* ── cryptographie ───────────────────────────────────────────────────── */
const enc=new TextEncoder(),hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const aleatoire=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
async function empreinte(secret,sel){const k=await crypto.subtle.importKey('raw',enc.encode(secret),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(sel),iterations:210000,hash:'SHA-256'},k,256))}
const egal=(a,b)=>{if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0};
function codeSecours(){const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',b=crypto.getRandomValues(new Uint8Array(12));return [...b].map(x=>A[x%A.length]).join('').replace(/(.{4})(?=.)/g,'$1-')}
const normId=s=>String(s||'').trim().toLowerCase();
const normCode=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
function regles(m){return{long:m.length>=8,lettre:/[a-zA-ZÀ-ÿ]/.test(m),chiffre:/\d/.test(m)}}

/* ── biométrie : Android (BiometricPrompt) ou navigateur (WebAuthn) ───── */
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))),deb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const Bio={
  natif:()=>!!(NATIF&&typeof NATIF.biometrie==='function'),
  async dispo(){
    if(this.natif()){try{return NATIF.biometrieDispo()||'non'}catch(e){return 'non'}}
    try{if(window.PublicKeyCredential&&PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable&&await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())return 'ok'}catch(e){}
    return 'non'},
  demanderNatif(titre,sous){return new Promise(res=>{const id='b'+Date.now();window.__clipiaBio=(i,etat,msg)=>{if(i===id)res({etat,msg})};try{NATIF.biometrie(id,titre,sous)}catch(e){res({etat:'erreur',msg:e.message})}})},
  async inscrire(identifiant){
    if(this.natif()){const r=await this.demanderNatif('Activer l\'empreinte','Pose ton doigt pour confirmer');return r.etat==='ok'?{ok:true}:{ok:false,msg:r.msg,etat:r.etat}}
    try{const c=await navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rp:{name:'Clipia'},user:{id:crypto.getRandomValues(new Uint8Array(16)),name:identifiant,displayName:identifiant},
      pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'discouraged'},timeout:60000,attestation:'none'}});
      return{ok:true,cred:b64(c.rawId)}}catch(e){return{ok:false,msg:e.message,etat:e.name==='NotAllowedError'?'annule':'erreur'}}},
  async verifier(v){
    if(this.natif())return(await this.demanderNatif('Ouvrir Clipia','Pose ton doigt sur le capteur')).etat==='ok';
    if(!v.cred)return false;
    try{await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),allowCredentials:[{type:'public-key',id:deb64(v.cred)}],userVerification:'required',timeout:60000}});return true}catch(e){return false}}};

/* ── écran de verrouillage ───────────────────────────────────────────── */
const css=document.createElement('style');css.textContent=`
#verrou{position:fixed;inset:0;z-index:10000;background:radial-gradient(circle at 50% 30%,#1b1650,#05061a 70%);color:#eef0ff;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;padding-top:calc(24px + env(safe-area-inset-top));overflow-y:auto}
#verrou .vl{width:112px;height:112px;border-radius:50%;margin-bottom:14px;animation:vrP 2.4s ease-in-out infinite;filter:drop-shadow(0 0 22px #7c5cffaa)}
@keyframes vrP{50%{transform:scale(1.06);filter:drop-shadow(0 0 34px #7c5cffdd)}}
#verrou h1{margin:0 0 4px;font-size:24px;text-align:center}#verrou p{margin:0 0 18px;color:#a9afd6;text-align:center;font-size:14.5px}
#verrou form{width:100%;max-width:340px;display:flex;flex-direction:column;gap:10px}
#verrou input{width:100%;padding:14px;border-radius:14px;border:1px solid #2a3070;background:#11153a;color:#eef0ff;font-size:16px;outline:none}
#verrou button{padding:14px;border-radius:14px;border:0;font-size:16px;font-weight:700;cursor:pointer;color:#fff;background:linear-gradient(135deg,#7c5cff,#2f8cff)}
#verrou button.sec{background:#ffffff12;border:1px solid #2a3070;font-weight:600}
#verrou .bio{width:100%;max-width:340px;margin-bottom:16px;display:flex;align-items:center;justify-content:center;gap:10px;font-size:17px;padding:16px}
#verrou .err{color:#ff8a96;min-height:1.3em;font-size:14px;text-align:center}
#verrou a{color:#9ec5ff;font-size:14px;text-align:center;cursor:pointer;margin-top:6px}
.secu-r{display:flex;flex-direction:column;gap:3px;font-size:13px;margin:4px 0 0}.secu-r span{color:#a9afd6}.secu-r span.ok{color:#43e6a8}
.secu-code{font:800 26px/1.3 ui-monospace,Menlo,monospace;letter-spacing:.08em;text-align:center;padding:18px;border-radius:16px;background:#11153a;border:2px dashed #7c5cff;margin:10px 0;user-select:all;-webkit-user-select:all}`;
document.head.append(css);
let essais=0,deverrouille=false;
function afficherVerrou(raison){
  const v=V();if(!v||document.getElementById('verrou'))return;
  window.__clipiaVerrou=true;deverrouille=false;
  const d=document.createElement('div');d.id='verrou';
  d.innerHTML=`<img class="vl" src="icones/clipia-192.png" alt=""><h1>${salut()}${prenom()?' '+esc(prenom()):''}</h1><p>${raison==='retour'?'Clipia s\'est verrouillée pendant ton absence.':'Clipia est protégée.'}</p>
  ${v.bio?'<button class="bio" id="vrBio" type="button">👆 Ouvrir avec mon empreinte</button>':''}
  <form id="vrForm" autocomplete="on"><input id="vrId" type="text" inputmode="email" placeholder="Adresse e-mail" autocomplete="username" autocapitalize="none" spellcheck="false"><input id="vrMdp" type="password" placeholder="Mot de passe" autocomplete="current-password"><div class="err" id="vrErr"></div><button type="submit">Ouvrir Clipia</button></form>
  <a id="vrOubli">Mot de passe oublié ?</a>`;
  document.body.append(d);
  $v('#vrForm',d).onsubmit=async e=>{e.preventDefault();await essayer($v('#vrId',d).value,$v('#vrMdp',d).value)};
  $v('#vrOubli',d).onclick=()=>oubli(d);
  const bio=$v('#vrBio',d);
  if(bio){bio.onclick=async()=>{if(await Bio.verifier(V()))ouvrir();else{$v('#vrErr',d).textContent=T('Empreinte non reconnue : réessaie ou entre ton mot de passe.','Empreinte non reconnue : réessayez ou entrez votre mot de passe.')}};
    dire(T(`${salut()}${prenom()?' '+prenom():''} ! Pose ton doigt sur le capteur pour ouvrir Clipia.`,`${salut()}${prenom()?' '+prenom():''} ! Posez votre doigt sur le capteur pour ouvrir Clipia.`));
    setTimeout(()=>{if(document.getElementById('verrou'))bio.click()},700)}
  else{dire(T(`${salut()}${prenom()?' '+prenom():''} ! Entre ton adresse e-mail et ton mot de passe pour ouvrir Clipia.`,`${salut()}${prenom()?' '+prenom():''} ! Entrez votre adresse e-mail et votre mot de passe pour ouvrir Clipia.`));setTimeout(()=>{const i=$v('#vrId',d);if(i)i.focus()},400)}}
async function essayer(id,mdp){
  const v=V(),err=$v('#vrErr');if(!v)return ouvrir();
  if(v.bloque&&Date.now()<v.bloque){err.textContent='Trop d\'essais : attends encore '+Math.ceil((v.bloque-Date.now())/1000)+' s.';return}
  const h=await empreinte(normId(id)+'\n'+mdp,v.sel);
  if(normId(id)===v.id&&egal(h,v.hash)){v.echecs=0;delete v.bloque;sauverV(v);ouvrir();return}
  v.echecs=(v.echecs||0)+1;if(v.echecs>=5)v.bloque=Date.now()+30000*Math.pow(2,Math.min(6,v.echecs-5));sauverV(v);
  err.textContent=v.bloque?'Trop d\'essais : Clipia est bloquée '+Math.round((v.bloque-Date.now())/1000)+' s.':'Adresse e-mail ou mot de passe incorrect ('+(5-v.echecs)+' essai(s) avant blocage).';
  const m=$v('#vrMdp');if(m){m.value='';m.focus()}}
function ouvrir(){deverrouille=true;window.__clipiaVerrou=false;try{sessionStorage.setItem('clipia.ouvert','1')}catch(e){}
  const d=document.getElementById('verrou');if(d){d.style.transition='opacity .4s';d.style.opacity='0';setTimeout(()=>d.remove(),420)}
  try{stopParole()}catch(e){}setTimeout(()=>{if(window.ClipiaSphere&&ClipiaSphere.introAuto)ClipiaSphere.introAuto()},450)}
function oubli(d){
  const f=$v('#vrForm',d);$v('#vrOubli',d).style.display='none';
  f.innerHTML=`<input id="vrCode" type="text" placeholder="Code de secours (XXXX-XXXX-XXXX)" autocapitalize="characters" spellcheck="false"><input id="vrN1" type="password" placeholder="Nouveau mot de passe" autocomplete="new-password"><input id="vrN2" type="password" placeholder="Confirme le nouveau mot de passe" autocomplete="new-password"><div class="err" id="vrErr"></div><button type="submit">Changer le mot de passe</button><button type="button" class="sec" id="vrRet">Retour</button>`;
  dire(T('Entre le code de secours que tu as noté pendant l\'installation, puis choisis un nouveau mot de passe.','Entrez le code de secours noté pendant l\'installation, puis choisissez un nouveau mot de passe.'));
  $v('#vrRet',f).onclick=()=>{d.remove();afficherVerrou()};
  f.onsubmit=async e=>{e.preventDefault();const v=V(),err=$v('#vrErr',f),n1=$v('#vrN1',f).value,n2=$v('#vrN2',f).value,r=regles(n1);
    if(v.bloque&&Date.now()<v.bloque){err.textContent='Trop d\'essais : attends encore '+Math.ceil((v.bloque-Date.now())/1000)+' s.';return}
    if(!egal(await empreinte(normCode($v('#vrCode',f).value),v.selCode),v.code)){v.echecs=(v.echecs||0)+1;if(v.echecs>=5)v.bloque=Date.now()+30000*Math.pow(2,Math.min(6,v.echecs-5));sauverV(v);err.textContent='Code de secours incorrect.';return}
    if(!(r.long&&r.lettre&&r.chiffre)){err.textContent='Au moins 8 caractères, avec des lettres et des chiffres.';return}
    if(n1!==n2){err.textContent='Les deux mots de passe sont différents.';return}
    v.sel=aleatoire(16);v.hash=await empreinte(v.id+'\n'+n1,v.sel);v.echecs=0;delete v.bloque;sauverV(v);toast('Nouveau mot de passe enregistré. Ton adresse e-mail : <b>'+esc(v.id)+'</b>');ouvrir()}}

/* verrouillage au démarrage et après une absence */
if(V()&&!(()=>{try{return sessionStorage.getItem('clipia.ouvert')}catch(e){return null}})()){window.__clipiaVerrou=true;afficherVerrou('demarrage')}
let cache=0;document.addEventListener('visibilitychange',()=>{const v=V();if(!v)return;
  if(document.hidden){cache=Date.now();return}
  if(cache&&Date.now()-cache>=(v.delai??5)*60000&&!document.getElementById('verrou')){try{sessionStorage.removeItem('clipia.ouvert')}catch(e){}afficherVerrou('retour')}});

/* ── étape finale de l'installation : créer son accès ─────────────────── */
const A=document.getElementById('assist');
function cadre(titre,corps,pied){A.innerHTML=`<div class="prog">${Array.from({length:7},(_,i)=>`<i class="${i<6?'f':''}" ${i===6?'style="background:linear-gradient(90deg,#7c5cff 50%,var(--bord) 50%)"':''}></i>`).join('')}</div>
  <div id="guideBarre"><span style="font-size:20px">🎙</span><span class="g-txt" id="scTxt"></span><button id="scRe" title="Répéter">🔁</button></div><h1>${titre}</h1><div class="corps">${corps}</div><div class="pied">${pied}</div>`;
  A.classList.add('on')}
function guide(texte){const t=$v('#scTxt',A);if(t)t.textContent=texte;const r=$v('#scRe',A);if(r)r.onclick=()=>{const g=guideOn();M.ecrire('guideVoix',true);dire(texte);if(!g)M.ecrire('guideVoix',false)};dire(texte)}
function etapeAcces(){
  cadre('🔐 Ta sécurité',`<p class="doux">${T('Clipia va garder tes clés, tes clients et tes mails : on la protège. À chaque ouverture, elle te demandera ton adresse e-mail et ton mot de passe, ou ton empreinte.','Clipia va garder vos clés, vos clients et vos mails : on la protège. À chaque ouverture, elle vous demandera votre adresse e-mail et votre mot de passe, ou votre empreinte.')}</p>
  <div class="champ"><label>${T('Ton adresse e-mail','Votre adresse e-mail')}</label><input type="text" inputmode="email" id="scId" value="${esc(((window.Team&&Team.moi())||{}).email||'')}" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="prenom@exemple.fr"></div>
  <div class="champ"><label>Mot de passe</label><input type="password" id="scM1" autocomplete="new-password" placeholder="8 caractères minimum"><div class="secu-r" id="scR"><span data-r="long">○ 8 caractères minimum</span><span data-r="lettre">○ des lettres</span><span data-r="chiffre">○ des chiffres</span></div></div>
  <div class="champ"><label>Confirme le mot de passe</label><input type="password" id="scM2" autocomplete="new-password"></div><div class="aide" id="scErr" style="color:var(--alerte)"></div>`,
  `<button class="btn" id="scRet">Retour</button><button class="btn p" id="scOk">Créer mon accès</button>`);
  guide(T('Dernière étape : ta sécurité. Entre ton adresse e-mail, puis choisis un mot de passe d\'au moins huit caractères, avec des lettres et des chiffres. Écris-le une deuxième fois pour confirmer, puis touche « Créer mon accès ».','Dernière étape : votre sécurité. Entrez votre adresse e-mail, puis choisissez un mot de passe d\'au moins huit caractères, avec des lettres et des chiffres. Écrivez-le une deuxième fois pour confirmer, puis touchez « Créer mon accès ».'));
  const m1=$v('#scM1',A),maj=()=>{const r=regles(m1.value);A.querySelectorAll('#scR span').forEach(s=>{const ok=r[s.dataset.r];s.classList.toggle('ok',ok);s.textContent=(ok?'✓ ':'○ ')+s.textContent.slice(2)})};m1.oninput=maj;
  $v('#scRet',A).onclick=()=>assistant(5);
  $v('#scOk',A).onclick=async()=>{const id=normId($v('#scId',A).value),a=m1.value,b=$v('#scM2',A).value,r=regles(a),err=$v('#scErr',A);
    if(!/^[^@\s<>"]+@[^@\s<>"]+\.[a-z]{2,}$/i.test(id)){err.textContent='Adresse e-mail invalide.';return}
    if(!(r.long&&r.lettre&&r.chiffre)){err.textContent='Le mot de passe doit avoir au moins 8 caractères, avec des lettres et des chiffres.';return}
    if(a!==b){err.textContent='Les deux mots de passe sont différents.';dire(T('Les deux mots de passe ne sont pas identiques. Réécris-les.','Les deux mots de passe ne sont pas identiques. Réécrivez-les.'));return}
    $v('#scOk',A).textContent='…';const code=codeSecours(),sel=aleatoire(16),selCode=aleatoire(16);
    sauverV({id,sel,hash:await empreinte(id+'\n'+a,sel),selCode,code:await empreinte(normCode(code),selCode),bio:false,delai:5,cree:Date.now()});
    try{sessionStorage.setItem('clipia.ouvert','1')}catch(e){}
    try{window.dispatchEvent(new CustomEvent('clipia:compte-cree',{detail:{email:id,motDePasse:a}}))}catch(e){}   // crée aussi le compte de la team (team.js)
    etapeCode(code)}}
function etapeCode(code){
  cadre('🧾 Ton code de secours',`<p class="doux">${T('Si tu oublies ton mot de passe, ce code te permettra d\'en choisir un nouveau. Il ne sera plus jamais affiché.','Si vous oubliez votre mot de passe, ce code vous permettra d\'en choisir un nouveau. Il ne sera plus jamais affiché.')}</p>
  <div class="secu-code">${code}</div><button class="btn" id="scCop">📋 Copier le code</button>
  <label class="carte-m" style="cursor:pointer;margin-top:12px"><input type="checkbox" id="scNote" style="width:auto;margin-right:10px"><div><b>${T('Je l\'ai noté sur papier','Je l\'ai noté sur papier')}</b><span>${T('Garde-le à l\'abri, loin du téléphone.','Gardez-le à l\'abri, loin du téléphone.')}</span></div></label>`,`<button class="btn p" id="scOk2" disabled style="opacity:.5">Continuer</button>`);
  guide(T('Voici ton code de secours. Note-le sur un papier et garde-le à l\'abri : il te permettra de retrouver l\'accès si tu oublies ton mot de passe. Coche la case quand c\'est fait.','Voici votre code de secours. Notez-le sur un papier et gardez-le à l\'abri : il vous permettra de retrouver l\'accès si vous oubliez votre mot de passe. Cochez la case quand c\'est fait.'));
  $v('#scCop',A).onclick=async()=>{try{await navigator.clipboard.writeText(code);toast('Code copié.')}catch(e){toast('Copie impossible : recopie-le à la main.')}};
  const ok=$v('#scOk2',A);$v('#scNote',A).onchange=e=>{ok.disabled=!e.target.checked;ok.style.opacity=e.target.checked?1:.5;if(e.target.checked){dire(T('Parfait !','Parfait !'));setTimeout(()=>{if($v('#scNote',A)&&$v('#scNote',A).checked)etapeBio()},1300)}};
  ok.onclick=()=>etapeBio()}
async function etapeBio(){
  const d=await Bio.dispo();
  const corps=d==='ok'?`<p class="doux">${T('Pour ouvrir Clipia d\'un simple geste, active ton empreinte digitale ou ton visage. Ton mot de passe restera valable.','Pour ouvrir Clipia d\'un simple geste, activez votre empreinte digitale ou votre visage. Votre mot de passe restera valable.')}</p><button class="btn p" id="scBio" style="width:100%;padding:18px;font-size:17px">👆 Activer l'empreinte</button><div class="aide" id="scBioMsg"></div>`
    :d==='aucune'?`<p class="doux">${T('Ton téléphone a un capteur, mais aucune empreinte n\'y est enregistrée. Ouvre les réglages du téléphone, rubrique Sécurité, ajoute ton empreinte, puis reviens ici.','Votre téléphone a un capteur, mais aucune empreinte n\'y est enregistrée. Ouvrez les réglages du téléphone, rubrique Sécurité, ajoutez votre empreinte, puis revenez ici.')}</p><button class="btn" id="scBioRe" style="width:100%">🔄 C'est fait, réessayer</button>`
    :`<p class="doux">${T('Cet appareil ne permet pas l\'empreinte ici : ton adresse e-mail et ton mot de passe protégeront Clipia.','Cet appareil ne permet pas l\'empreinte ici : votre adresse e-mail et votre mot de passe protégeront Clipia.')}</p>`;
  cadre('👆 Empreinte digitale',corps,`<button class="btn" id="scPlus">${d==='ok'||d==='aucune'?'Plus tard':'Continuer'}</button>`);
  guide(d==='ok'?T('Pour aller plus vite, active ton empreinte : touche le bouton « Activer l\'empreinte », puis pose ton doigt sur le capteur.','Pour aller plus vite, activez votre empreinte : touchez le bouton « Activer l\'empreinte », puis posez votre doigt sur le capteur.')
    :d==='aucune'?T('Aucune empreinte n\'est enregistrée dans ton téléphone. Ajoute-la dans les réglages, rubrique Sécurité, puis touche « Réessayer ».','Aucune empreinte n\'est enregistrée dans votre téléphone. Ajoutez-la dans les réglages, rubrique Sécurité, puis touchez « Réessayer ».')
    :T('Ton appareil ne permet pas l\'empreinte ici. Ton mot de passe suffira. Touche « Continuer ».','Votre appareil ne permet pas l\'empreinte ici. Votre mot de passe suffira. Touchez « Continuer ».'));
  $v('#scPlus',A).onclick=fin;
  const re=$v('#scBioRe',A);if(re)re.onclick=etapeBio;
  const b=$v('#scBio',A);if(b){const b2=b.cloneNode(true);b.replaceWith(b2);b2.classList.add('guide-cible');b2.onclick=async()=>{const v=V(),r=await Bio.inscrire(v.id);
    if(r.ok){v.bio=true;if(r.cred)v.cred=r.cred;sauverV(v);$v('#scBioMsg',A).innerHTML='<span class="ok">✓ Empreinte activée</span>';dire(T('Parfait, ton empreinte est activée !','Parfait, votre empreinte est activée !'));setTimeout(fin,1600)}
    else $v('#scBioMsg',A).textContent=r.etat==='annule'?'Annulé : tu peux réessayer ou passer.':'Impossible : '+(r.msg||'erreur')+'.'}}}
function fin(){assistant(6)}
const _as=assistant;
assistant=function(n){if(n===6&&!V()){try{etapeA=6}catch(e){}return etapeAcces()}return _as.apply(this,arguments)};

/* ── Réglages → Sécurité ─────────────────────────────────────────────── */
function panneau(){const v=V();
  libre(`<h2>🔐 Sécurité</h2>${v?`<p class="doux">Compte : <b>${esc(v.id)}</b> · empreinte ${v.bio?'activée ✓':'désactivée'}</p>
    <label>Verrouiller après une absence de</label><select id="sgD">${[[0,'immédiatement'],[1,'1 minute'],[5,'5 minutes'],[15,'15 minutes'],[60,'1 heure']].map(([m,l])=>`<option value="${m}" ${(v.delai??5)===m?'selected':''}>${l}</option>`).join('')}</select>
    <div style="height:10px"></div><button class="btn" id="sgBio">${v.bio?'Désactiver l\'empreinte':'👆 Activer l\'empreinte'}</button>
    <h3>Changer le mot de passe</h3><input type="password" id="sgA" placeholder="Mot de passe actuel" autocomplete="current-password"><div style="height:8px"></div><input type="password" id="sgN" placeholder="Nouveau mot de passe" autocomplete="new-password"><div style="height:8px"></div><button class="btn p" id="sgChg">Changer</button>
    <div style="height:14px"></div><button class="btn" id="sgL">🔒 Verrouiller maintenant</button><p class="aide" id="sgMsg"></p>`
    :`<p class="doux">Clipia n'est pas protégée. Crée ton adresse e-mail et ton mot de passe : ${T('tu pourras','vous pourrez')} aussi activer l'empreinte.</p><button class="btn p" id="sgCre">🔐 Protéger Clipia</button>`}`,r=>{
    const msg=t=>{const m=$v('#sgMsg',r);if(m)m.textContent=t};
    const cr=$v('#sgCre',r);if(cr)cr.onclick=()=>{fermerTout();etapeAcces();A.dataset.depuis='reglages'};
    if(!v)return;
    $v('#sgD',r).onchange=e=>{const x=V();x.delai=+e.target.value;sauverV(x);msg('Enregistré.')};
    $v('#sgL',r).onclick=()=>{fermerTout();try{sessionStorage.removeItem('clipia.ouvert')}catch(e){}afficherVerrou('retour')};
    $v('#sgBio',r).onclick=async()=>{const x=V();if(x.bio){x.bio=false;delete x.cred;sauverV(x);panneau();return}if(await Bio.dispo()!=='ok'){msg('Empreinte indisponible sur cet appareil (ou aucune enregistrée dans le téléphone).');return}const o=await Bio.inscrire(x.id);if(o.ok){x.bio=true;if(o.cred)x.cred=o.cred;sauverV(x);panneau()}else msg('Impossible : '+(o.msg||'annulé'))};
    $v('#sgChg',r).onclick=async()=>{const x=V(),a=$v('#sgA',r).value,n=$v('#sgN',r).value,q=regles(n);
      if(!egal(await empreinte(x.id+'\n'+a,x.sel),x.hash)){msg('Mot de passe actuel incorrect.');return}
      if(!(q.long&&q.lettre&&q.chiffre)){msg('Au moins 8 caractères, avec des lettres et des chiffres.');return}
      x.sel=aleatoire(16);x.hash=await empreinte(x.id+'\n'+n,x.sel);sauverV(x);msg('Mot de passe changé ✓')}})}
/* fin de la création depuis les réglages : on revient simplement à l'appli */
{const _fin=fin;fin=function(){if(A.dataset.depuis==='reglages'){delete A.dataset.depuis;A.classList.remove('on');toast('🔐 Clipia est protégée.');return}_fin()}}
if(typeof majReglages==='function'){const _mr=majReglages;majReglages=function(){_mr.apply(this,arguments);const p=document.getElementById('pReglages');if(!p||p.querySelector('#rSecu'))return;
  const b=document.createElement('button');b.className='btn';b.id='rSecu';b.textContent=V()?'🔐 Sécurité (compte e-mail, empreinte)':'🔐 Protéger Clipia (compte e-mail, empreinte)';b.onclick=panneau;const h=p.querySelector('h1');if(h&&h.nextElementSibling)h.nextElementSibling.after(b);else p.prepend(b)}}
/* déjà installée sans protection (mise à jour) : on le propose une fois */
if(E.profil.fait&&!V()&&!M.lire('secuProposee',false)){M.ecrire('secuProposee',true);setTimeout(()=>{if(!document.getElementById('intro'))toast('🔐 Nouveau : protège Clipia par mot de passe et empreinte, dans Réglages → Sécurité.',8000)},9000)}
window.Securite={Bio,afficherVerrou,panneau,etat:()=>{const v=V();return v?{id:v.id,bio:!!v.bio,delai:v.delai}:null}};
})();
