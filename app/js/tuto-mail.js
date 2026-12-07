'use strict';
/* Clipia X10 — au début de l'installation : tuto pour créer l'adresse e-mail de l'équipe
   (une boîte Gmail partagée, une variante par agent) et son mot de passe d'application. */
(()=>{
if(typeof assistant!=='function')return;
const A=document.getElementById('assist');if(!A)return;
const lien=u=>{try{if(typeof ouvrirLien==='function')return ouvrirLien(u)}catch(e){}window.open(u,'_blank','noopener')};
const FAUTES={'gmaim.com':'gmail.com','gmial.com':'gmail.com','gamil.com':'gmail.com','gmail.fr':'gmail.com','gmal.com':'gmail.com','gmail.con':'gmail.com','gnail.com':'gmail.com'};
const ok=v=>/^[^@\s+]+@[^@\s]+\.[a-z]{2,}$/i.test(v);
const ETAPES=[
  ['1','Créer l\'adresse Gmail de l\'équipe','Touche « Créer le compte ». Choisis « Pour mon usage personnel », mets par exemple Prénom : Team, Nom : Clipia, puis choisis l\'adresse (ex. team.clipia@gmail.com) et un mot de passe solide. Google demande ton numéro de téléphone pour vérifier que tu es une vraie personne.','https://accounts.google.com/signup','Créer le compte'],
  ['2','Activer la validation en deux étapes','Connecté avec cette nouvelle adresse, active la « Validation en deux étapes ». Google l\'exige pour la suite.','https://myaccount.google.com/signinoptions/twosv','Ouvrir la validation'],
  ['3','Créer le mot de passe d\'application','Donne le nom « Clipia » et touche « Créer ». Google affiche un code de 16 lettres : garde-le de côté. Tu le colleras dans Équipe → Réglages d\'envoi → Gmail, une fois ton serveur Clipia relié. Ne le donne jamais dans une discussion.','https://myaccount.google.com/apppasswords','Créer le code']];
function ecran(){const b=M.lire('mailEquipe','')||'';
  A.classList.add('on');
  A.innerHTML=`<div class="prog">${Array.from({length:8},(_,i)=>`<i class="${i<=1?'f':''}"></i>`).join('')}</div><h1>L'adresse e-mail de l'équipe 📧</h1><div class="corps">
  <p class="doux">Tes 8 agents partagent <b>une seule boîte Gmail</b>. Chacun signe avec sa variante (ex. team.clipia<b>+leo</b>@gmail.com, team.clipia<b>+caramel</b>@gmail.com) et tous les mails arrivent dans cette boîte. Google interdit qu'un robot crée des comptes : c'est toi qui la crées, en 3 minutes.</p>
  ${ETAPES.map(([n,t,d,u,bt])=>`<div class="carte-m" style="cursor:default;align-items:flex-start"><span style="flex:none;width:26px;height:26px;border-radius:50%;background:#7c5cff;color:#fff;display:grid;place-items:center;font-weight:800">${n}</span><div><b>${t}</b><span>${d}</span><button class="btn mini" data-l="${u}" style="margin-top:8px">${bt} ↗</button></div></div>`).join('')}
  <div class="champ"><label>4. L'adresse de l'équipe</label><input type="text" id="tmA" placeholder="team.clipia@gmail.com" value="${b.replace(/"/g,'&quot;')}" autocomplete="off" inputmode="email"></div><div class="aide" id="tmM">Tu as déjà une adresse pour l'équipe ? Saisis-la directement.</div>
  </div><div class="pied"><button class="btn" id="tmRet">Retour</button><button class="btn" id="tmPasse">Plus tard</button><button class="btn p" id="tmOk">Suivant</button></div>`;
  A.querySelectorAll('[data-l]').forEach(x=>x.onclick=()=>lien(x.dataset.l));
  const i=A.querySelector('#tmA'),m=A.querySelector('#tmM');
  const verif=()=>{const v=i.value.trim().toLowerCase(),d=v.split('@')[1]||'';if(FAUTES[d]){m.innerHTML=`⚠ « ${d} » : vouliez-vous dire <a href="#" id="tmFix" style="color:var(--cyan,#29c7ff)">${FAUTES[d]}</a> ?`;m.querySelector('#tmFix').onclick=e=>{e.preventDefault();i.value=v.replace(/@.*/,'@'+FAUTES[d]);verif()}}else if(v&&ok(v)){const [l,dd]=v.split('@');m.innerHTML=`✓ Léo aura <b>${l}+leo@${dd}</b>, Caramel <b>${l}+caramel@${dd}</b>…`}else m.textContent='Tu as déjà une adresse pour l\'équipe ? Saisis-la directement.'};
  i.oninput=verif;verif();
  const fin=()=>{M.ecrire('tutoMailVu',true);_as(1)};
  A.querySelector('#tmRet').onclick=()=>_as(0);
  A.querySelector('#tmPasse').onclick=fin;
  A.querySelector('#tmOk').onclick=()=>{const v=i.value.trim().toLowerCase();if(v&&!ok(v)){m.innerHTML='<span class="ko">Adresse e-mail invalide.</span>';return}if(v)M.ecrire('mailEquipe',v);fin()};
  try{if(typeof parler==='function'&&E.voixActive)parler('Crée maintenant l\'adresse e-mail de ton équipe : une seule boîte Gmail, que les huit agents partageront.')}catch(e){}}
const _as=assistant;
assistant=function(n){if(n===1&&!M.lire('tutoMailVu',false)){try{const p=document.getElementById('aPrenom');if(p){E.profil.prenom=(p.value||'').trim();sauver()}}catch(e){}return ecran()}return _as.apply(this,arguments)};
window.TutoMail={ouvrir:()=>{ecran()}};
})();
