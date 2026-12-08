'use strict';
/* Clipia X10 Ultra — la boîte Gmail de Clipia : page de connexion que Clipia utilise pour communiquer
   (invitations de la team, prospection, factures, lecture des réponses).
   Pendant l'installation, elle s'affiche juste après l'étape « Ton ordinateur / serveur » et avant
   la création du compte, pour pouvoir tester la connexion tout de suite. Elle reste ouverte depuis
   Réglages → Team → « Boîte Gmail de Clipia ».
   Google interdit le mot de passe habituel : Clipia utilise un « mot de passe d'application »,
   rangé dans le coffre chiffré du serveur (il ne revient jamais sur le téléphone). */
(()=>{
const A=document.getElementById('assist');if(!A)return;
const lien=u=>{try{if(typeof ouvrirLien==='function')return ouvrirLien(u)}catch(e){}window.open(u,'_blank','noopener')};
const FAUTES={'gmaim.com':'gmail.com','gmial.com':'gmail.com','gamil.com':'gmail.com','gmail.fr':'gmail.com','gmal.com':'gmail.com','gmail.con':'gmail.com','gnail.com':'gmail.com'};
const ok=v=>/^[^@\s+]+@[^@\s]+\.[a-z]{2,}$/i.test(v);
const srv=()=>{const b=(E.pc.url||'').trim().replace(/\/+$/,'');return b&&E.pc.jeton?b:''};
async function appel(chemin,opt={}){const b=srv();if(!b)throw new Error('Aucun serveur Clipia relié.');
  const r=await net(b+chemin,{method:opt.method||'GET',headers:{'content-type':'application/json',authorization:'Bearer '+E.pc.jeton},body:opt.body?JSON.stringify(opt.body):null,delai:opt.delai||60000});
  let j={};try{j=JSON.parse(r.texte||'{}')}catch(e){}if(!r.ok)throw new Error(j.erreur||('Serveur Clipia : erreur '+r.status));return j}
const ETAPES=[
  ['1','Créer l\'adresse Gmail de Clipia','Choisis « Pour mon usage personnel », par exemple Prénom : Team, Nom : Clipia, puis l\'adresse (ex. team.clipia@gmail.com) et un mot de passe solide. Tu as déjà une adresse ? Passe à l\'étape 2.','https://accounts.google.com/signup','Créer le compte'],
  ['2','Activer la validation en deux étapes','Connecté avec cette adresse, active la « Validation en deux étapes ». Google l\'exige pour la suite.','https://myaccount.google.com/signinoptions/twosv','Ouvrir la validation'],
  ['3','Créer le mot de passe d\'application','Donne le nom « Clipia » et touche « Créer ». Google affiche un code de 16 lettres : colle-le ci-dessous. Ne le donne jamais dans une discussion.','https://myaccount.google.com/apppasswords','Créer le code']];
let mode='installation';
async function ecran(quel){mode=quel||'installation';
  const adr=M.lire('mailEquipe','')||'',G=M.lire('gmailServeur',{configure:false,adresse:''}),inst=mode==='installation';
  A.classList.add('on');
  A.innerHTML=`${inst?`<div class="prog">${Array.from({length:8},(_,i)=>`<i class="${i<=6?'f':''}"></i>`).join('')}</div>`:''}<h1>📧 La boîte Gmail de Clipia</h1><div class="corps">
  <div class="carte-m on" style="cursor:default" id="gbEtat"><span class="r"></span><div><b>${G.configure&&srv()?'✅ Connectée : '+esc(G.adresse):'Pas encore connectée'}</b><span>${srv()?'Serveur Clipia relié.':'Aucun serveur Clipia relié : relie-le d\'abord (étape « Ton ordinateur » ou Réglages → Mon PC), puis reviens ici.'}</span></div></div>
  <p class="doux">C'est l'adresse que Clipia utilise pour <b>communiquer</b> : inviter les membres de ta team, envoyer les propositions et les factures, et lire les réponses. Tes agents signent avec leur variante (ex. team.clipia<b>+leo</b>@gmail.com) et tout arrive dans cette boîte.</p>
  ${ETAPES.map(([n,t,d,u,bt])=>`<div class="carte-m" style="cursor:default;align-items:flex-start"><span style="flex:none;width:26px;height:26px;border-radius:50%;background:#7c5cff;color:#fff;display:grid;place-items:center;font-weight:800">${n}</span><div><b>${t}</b><span>${d}</span><button class="btn mini" data-l="${u}" style="margin-top:8px">${bt} ↗</button></div></div>`).join('')}
  <div class="champ"><label>4. Adresse Gmail de Clipia</label><input type="text" id="gbA" placeholder="team.clipia@gmail.com" value="${esc(G.adresse||adr)}" autocomplete="off" inputmode="email" autocapitalize="none"></div><div class="aide" id="gbM"></div>
  <div class="champ"><label>5. Mot de passe d'application (16 lettres)</label><input type="password" id="gbP" placeholder="${G.configure?'•••• déjà enregistré — colle un nouveau code pour le changer':'abcd efgh ijkl mnop'}" autocomplete="off" ${srv()?'':'disabled'}></div>
  <button class="btn p" id="gbCo" ${srv()?'':'disabled style="opacity:.5"'}>🔌 Tester et connecter</button>
  ${G.configure&&srv()?'<button class="btn" id="gbTest">✉️ M\'envoyer un mail de test</button><button class="btn danger" id="gbOff">Déconnecter la boîte</button>':''}
  <div class="aide" id="gbR"></div>
  </div><div class="pied">${inst?'<button class="btn" id="gbRet">Retour</button><button class="btn" id="gbPasse">Plus tard</button><button class="btn p" id="gbOk">Suivant</button>':'<button class="btn p" id="gbFer">Fermer</button>'}</div>`;
  A.querySelectorAll('[data-l]').forEach(x=>x.onclick=()=>lien(x.dataset.l));
  const i=A.querySelector('#gbA'),m=A.querySelector('#gbM'),r=A.querySelector('#gbR');
  const verif=()=>{const v=i.value.trim().toLowerCase(),d=v.split('@')[1]||'';
    if(FAUTES[d]){m.innerHTML=`⚠ « ${esc(d)} » : vouliez-vous dire <a href="#" id="gbFix" style="color:var(--cyan)">${FAUTES[d]}</a> ?`;m.querySelector('#gbFix').onclick=e=>{e.preventDefault();i.value=v.replace(/@.*/,'@'+FAUTES[d]);verif()}}
    else if(v&&ok(v)){const [l,dd]=v.split('@');m.innerHTML=`✓ Léo signera <b>${esc(l)}+leo@${esc(dd)}</b>, Caramel <b>${esc(l)}+caramel@${esc(dd)}</b>…`}
    else m.textContent=v?'Adresse incomplète.':''};
  i.oninput=verif;verif();
  const garderAdresse=()=>{const v=i.value.trim().toLowerCase();if(v&&!ok(v)){m.innerHTML='<span class="ko">Adresse e-mail invalide.</span>';return false}if(v)M.ecrire('mailEquipe',v);return true};
  A.querySelector('#gbCo').onclick=async()=>{if(!garderAdresse())return;const mdp=A.querySelector('#gbP').value.replace(/\s+/g,'');
    if(mdp.length!==16){r.innerHTML='<span class="ko">Le mot de passe d\'application fait 16 lettres (ton mot de passe Gmail habituel ne marche pas).</span>';return}
    const b=A.querySelector('#gbCo');b.disabled=true;b.textContent='Connexion à Gmail…';r.textContent='Clipia teste l\'envoi et la lecture des mails…';
    try{const j=await appel('/api/telephone/gmail/config',{method:'POST',body:{adresse:i.value.trim().toLowerCase(),motDePasse:mdp},delai:90000});
      M.ecrire('gmailServeur',{configure:true,adresse:j.adresse});toast('✅ Gmail connecté : '+esc(j.adresse));ecran(mode)}
    catch(e){r.innerHTML='<span class="ko">'+esc(e.message)+'</span>';b.disabled=false;b.textContent='🔌 Tester et connecter'}};
  const t=A.querySelector('#gbTest');if(t)t.onclick=async()=>{const a=G.adresse,enc=s=>btoa(unescape(encodeURIComponent(s)));r.textContent='Envoi…';
    try{await appel('/api/telephone/gmail/envoyer',{method:'POST',body:{a,mime:`To: ${a}\r\nSubject: =?UTF-8?B?${enc('Test de Clipia')}?=\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${enc('Bonjour ! Ce mail prouve que Clipia peut communiquer depuis cette boîte Gmail.')}`},delai:90000});r.innerHTML='<span class="ok">✓ Mail de test envoyé à '+esc(a)+'.</span>'}
    catch(e){r.innerHTML='<span class="ko">'+esc(e.message)+'</span>'}};
  const off=A.querySelector('#gbOff');if(off)off.onclick=async()=>{if(off.dataset.ok!=='1'){off.dataset.ok='1';off.textContent='Confirmer la déconnexion ?';return}
    try{await appel('/api/telephone/gmail/config',{method:'DELETE'})}catch(e){}M.ecrire('gmailServeur',{configure:false,adresse:''});ecran(mode)};
  if(inst){const fin=()=>{M.ecrire('tutoMailVu2',true);_as(6)};
    A.querySelector('#gbRet').onclick=()=>_as(5);A.querySelector('#gbPasse').onclick=fin;A.querySelector('#gbOk').onclick=()=>{if(garderAdresse())fin()};
    try{if(typeof parler==='function'&&E.voixActive)parler('Connectons maintenant la boîte Gmail que j\'utiliserai pour communiquer : crée l\'adresse, puis colle le mot de passe d\'application de seize lettres.')}catch(e){}}
  else A.querySelector('#gbFer').onclick=()=>{if(!garderAdresse())return;A.classList.remove('on');A.innerHTML='';try{if(document.querySelector('#v-reglages.on'))majReglages()}catch(e){}};
  /* l'état réel est sur le serveur : on le relit */
  if(srv()&&!ecran.relu){ecran.relu=true;try{const j=await appel('/api/telephone/gmail/etat',{delai:12000});const avant=M.lire('gmailServeur',{});M.ecrire('gmailServeur',{configure:!!j.configure,adresse:j.adresse||''});
    if(!!j.configure!==!!avant.configure||j.adresse!==avant.adresse)ecran(mode)}catch(e){}finally{ecran.relu=false}}}
const _as=typeof assistant==='function'?assistant:null;
if(_as)assistant=function(n){
  const membre=((window.Team&&Team.moi())||{}).role==='membre';   // la boîte Gmail est celle du propriétaire
  if(n===6&&!M.lire('tutoMailVu2',false)&&!membre){try{etapeA=6}catch(e){}return ecran('installation')}
  return _as.apply(this,arguments)};
window.BoiteGmail={ouvrir:()=>ecran('reglages')};
window.TutoMail={ouvrir:()=>ecran('reglages')};
})();
