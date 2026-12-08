'use strict';
/* Dashboard Clipia X10 — poste de pilotage de toutes les applis Clipia.
   Il lit le serveur Clipia (adresse + jeton d'appairage, comme l'appli téléphone) :
   résultats, audit de chaque agent, contacts clients, créations, mails ; et il règle l'appli par des prompts
   envoyés à Claude via la clé API Anthropic gardée dans le coffre du serveur.
   Le flux en direct (SSE) rafraîchit la vue dès qu'une appli se synchronise ou qu'un agent agit. */
(()=>{
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const quand=t=>{if(!t)return'';const d=new Date(t),s=(Date.now()-d)/1000;if(s<60)return'à l\'instant';if(s<3600)return'il y a '+Math.floor(s/60)+' min';if(s<86400)return'il y a '+Math.floor(s/3600)+' h';return d.toLocaleString('fr-FR',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'})};
const dateComplete=t=>t?new Date(t).toLocaleString('fr-FR'):'';
const lienWeb=u=>/^https?:\/\//i.test(u||'')?u:'';
const telHref=t=>{const n=String(t||'').replace(/[^\d+]/g,'');return n.length>=6?'tel:'+n:''};
const mailHref=m=>/^[^@\s<>"]+@[^@\s<>"]+\.[a-z]{2,}$/i.test(m||'')?'mailto:'+encodeURIComponent(m).replace('%40','@'):'';
const domaine=u=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch(e){return u}};
let _t;const toast=(h,ms=3500)=>{const t=$('#toast');t.innerHTML=h;t.classList.add('on');clearTimeout(_t);_t=setTimeout(()=>t.classList.remove('on'),ms)};

/* ── connexion ─────────────────────────────────────────────────────────── */
const LS='clipiaX10.';
const lire=(k,d)=>{try{const v=localStorage.getItem(LS+k);return v===null?d:JSON.parse(v)}catch(e){return d}};
const ecrire=(k,v)=>{try{localStorage.setItem(LS+k,JSON.stringify(v))}catch(e){}};
let C=lire('connexion',{serveur:'',jeton:''});
(()=>{ // lien rapide : …/dashboard/#serveur=https://…&jeton=…
  const h=new URLSearchParams(location.hash.slice(1));if(h.get('serveur')&&h.get('jeton')){C={serveur:h.get('serveur').replace(/\/+$/,''),jeton:h.get('jeton')};ecrire('connexion',C);history.replaceState(null,'',location.pathname+'#accueil')}
})();
const relie=()=>!!(C.serveur&&C.jeton);
async function api(chemin,{method='GET',corps}={}){
  if(!relie())throw new Error('Relie d\'abord le dashboard à ton serveur Clipia (onglet Connexion).');
  let r;try{r=await fetch(C.serveur+'/api/telephone/dashboard'+chemin,{method,headers:{authorization:'Bearer '+C.jeton,...(corps?{'content-type':'application/json'}:{})},body:corps?JSON.stringify(corps):undefined})}
  catch(e){throw new Error('Serveur Clipia injoignable : vérifie son adresse et qu\'il est allumé.')}
  const j=await r.json().catch(()=>({}));
  if(r.status===401)throw new Error('Jeton refusé : copie le jeton d\'accès distant du serveur dans Connexion.');
  if(!r.ok)throw new Error(j.erreur||('Erreur '+r.status));
  return j;
}
const lienCreation=id=>C.serveur+'/api/telephone/dashboard/creation/'+encodeURIComponent(id)+'?k='+encodeURIComponent(C.jeton);

/* ── état ──────────────────────────────────────────────────────────────── */
let V=null,vueCourante='accueil',arg={},flux=null,derniereMaj=0;
const fluxAgents=[];
async function charger(silencieux){
  if(!relie()){V=null;majEtat(false);return rendre()}
  try{V=await api('/vue');derniereMaj=Date.now();majEtat(true)}catch(e){majEtat(false,e.message);if(!silencieux)toast(esc(e.message),5000)}
  rendre();
}
let _rec;const rechargerBientot=()=>{clearTimeout(_rec);_rec=setTimeout(()=>charger(true),1200)};
function majEtat(ok,msg){const e=$('#etatLien');e.classList.toggle('ok',ok);e.lastElementChild.textContent=ok?'En direct avec '+domaine(C.serveur):(relie()?(msg||'Hors ligne'):'Non relié');majHeure()}
function majHeure(){$('#maj').textContent=derniereMaj?'Mis à jour '+quand(derniereMaj):''}
setInterval(majHeure,20000);
function ouvrirFlux(){
  if(flux){flux.close();flux=null}if(!relie()||typeof EventSource==='undefined')return;
  flux=new EventSource(C.serveur+'/api/telephone/dashboard/flux?k='+encodeURIComponent(C.jeton));
  flux.onmessage=ev=>{let d;try{d=JSON.parse(ev.data)}catch(e){return}
    if(d.type==='agent'){fluxAgents.unshift(d.evenement);fluxAgents.splice(60);if(vueCourante==='accueil')majFlux()}
    else if(d.type!=='bonjour')rechargerBientot();
    $('#etatLien').classList.add('ok')};
  flux.onerror=()=>{$('#etatLien').classList.remove('ok')};
}
setInterval(()=>{if(!document.hidden)charger(true)},60000);   // filet de sécurité si le flux est coupé par un proxy

/* ── navigation ────────────────────────────────────────────────────────── */
const TITRES={accueil:'Vue d\'ensemble',prompt:'Réglages par prompt',projets:'Projets',projet:'Projet',audit:'Audit des agents',contacts:'Contacts clients',creations:'Créations et sites',echanges:'Mails et échanges',agents:'Agents',connexion:'Connexion'};
function aller(v,a={}){vueCourante=TITRES[v]?v:'accueil';arg=a;const h='#'+vueCourante+(a.id?'/'+encodeURIComponent(a.id):'');if(location.hash!==h)history.pushState(null,'',h);rendre();window.scrollTo(0,0)}
function lireHash(){const[v,id]=location.hash.slice(1).split('/');vueCourante=TITRES[v]?v:'accueil';arg=id?{id:decodeURIComponent(id)}:{}}
window.addEventListener('popstate',()=>{lireHash();rendre()});
document.addEventListener('click',e=>{const a=e.target.closest('[data-aller]');if(!a)return;e.preventDefault();let x={};try{x=JSON.parse(a.dataset.arg||'{}')}catch(_){}aller(a.dataset.aller,x)});
$('#rafraichir').onclick=()=>charger();

function rendre(){
  const v=relie()?vueCourante:'connexion';
  $$('#nav a').forEach(a=>a.classList.toggle('on',a.dataset.v===(v==='projet'?'projets':v)));
  $('#titre').textContent=TITRES[v];
  const c=$('#vue');
  if(vueCourante==='connexion')return VUES.connexion(c);
  if(!relie())return VUES.connexion(c);
  if(!V){c.innerHTML='<div class="vide-etat">Chargement…</div>';return}
  (VUES[vueCourante]||VUES.accueil)(c);
}

/* ── morceaux réutilisables ────────────────────────────────────────────── */
const LIB_STATUT={nouveau:'Nouveau',contacte:'Contacté',a_relancer:'À relancer',a_rappeler:'À rappeler',client:'Client',perdu:'Perdu',audite:'Audité',maquette:'Maquette prête',envoye:'Mail envoyé',ouvert:'Mail lu',repondu:'A répondu',a_valider:'À valider',abonne_actif:'Abonné',abonne_resilie:'Abonnement résilié'};
const classeStatut=s=>/client|repondu|abonne_actif/.test(s)?'ok':/relancer|rappeler|valider/.test(s)?'alerte':/perdu|resilie/.test(s)?'erreur':'';
const puceStatut=s=>s?`<span class="puce ${classeStatut(s)}">${esc(LIB_STATUT[s]||s)}</span>`:'';
function liensContact(k){
  const L=[];const t=telHref(k.tel),m=mailHref(k.email),s=lienWeb(k.site),q=lienWeb(k.maquette);
  if(t)L.push(`<a href="${esc(t)}">📞 ${esc(k.tel)}</a>`);
  if(m)L.push(`<a href="${esc(m)}">✉ ${esc(k.email)}</a>`);
  if(s)L.push(`<a href="${esc(s)}" target="_blank" rel="noopener noreferrer">🌐 ${esc(domaine(s))}</a>`);
  if(q)L.push(`<a href="${esc(q)}" target="_blank" rel="noopener noreferrer">✨ Nouvelle maquette</a>`);
  if(k.entreprise||k.nom)L.push(`<a href="https://www.google.com/maps/search/${encodeURIComponent([k.entreprise||k.nom,k.ville].filter(Boolean).join(' '))}" target="_blank" rel="noopener noreferrer">📍 Carte</a>`);
  return L.length?`<div class="liens">${L.join('')}</div>`:'';
}
function lienCrea(c){return c.disponible?`<a href="${esc(lienCreation(c.id))}" target="_blank" rel="noopener">${esc(c.titre||'Création')} ↗</a>`:`<span>${esc(c.titre||'Création')}</span> <span class="puce">en attente du téléphone</span>`}
function elementAudit(x){
  const crea=(x.creations||[]).map(id=>V.creations.find(c=>c.id===id)).filter(Boolean);
  const ou=x.source==='projet'?`<a href="#projet/${encodeURIComponent(x.projet)}" data-aller="projet" data-arg='${esc(JSON.stringify({id:x.projet}))}'>${esc(x.projetNom)}</a> · cycle ${x.cycle}`:x.source==='mission'?'Mission « '+esc(x.missionTitre)+' »':'Serveur Clipia';
  const long=(x.texte||'').length>220;
  return `<div class="el"><div class="ligne1"><b>${esc(x.emoji||'')} ${esc(x.agent||'Clipia')}</b><span class="doux petit">${ou}</span>${x.erreur?'<span class="puce erreur">erreur</span>':''}${x.actions?`<span class="puce">${x.actions} action${x.actions>1?'s':''}</span>`:''}<span class="quand" title="${esc(dateComplete(x.quand))}">${quand(x.quand)}</span></div>
    ${x.titre?`<div>${esc(x.titre)}</div>`:''}${x.erreur?`<div class="texte" style="color:var(--erreur)">${esc(x.erreur)}</div>`:''}
    ${x.texte?(long?`<div class="texte">${esc(x.texte.slice(0,220))}…</div><details><summary>Tout le compte rendu</summary><pre>${esc(x.texte)}</pre></details>`:`<div class="texte">${esc(x.texte)}</div>`):''}
    ${crea.length?`<div class="liens">${crea.map(lienCrea).join('')}</div>`:''}</div>`;
}
function elementContact(k){
  return `<div class="el"><div class="ligne1"><b>${esc(k.entreprise||k.nom||'Contact')}</b>${k.entreprise&&k.nom?`<span class="doux">${esc(k.nom)}</span>`:''}${puceStatut(k.statut)}${k.paye?'<span class="puce ok">payé</span>':''}${k.score!=null?`<span class="puce ${k.score<50?'alerte':''}">site ${k.score}/100</span>`:''}<span class="quand">${quand(k.quand)}</span></div>
    <div class="doux petit">${[k.metier,k.ville,k.projetNom?'Projet « '+k.projetNom+' »':k.source==='prospection'?'Prospection':k.source==='abonnement'?'Abonnement '+(k.formule||''):'',k.de?'trouvé par '+k.de:''].filter(Boolean).map(esc).join(' · ')}</div>
    ${liensContact(k)}${(k.notes||[]).length?`<details><summary>Notes (${k.notes.length})</summary><pre>${esc(k.notes.join('\n'))}</pre></details>`:''}</div>`;
}
const libelle=cle=>{let m;if((m=/^agent\.([\w-]+)\.(\w+)$/.exec(cle))){const a=(V&&V.agents||[]).find(x=>x.id===m[1]);return 'Agent « '+(a?a.nom:m[1])+' » · '+({nom:'nom',role:'rôle',instructions:'instructions'}[m[2]]||m[2])}
  if((m=/^projet\.([\w-]+)\.actif$/.exec(cle))){const p=(V&&V.projets||[]).find(x=>x.id===m[1]);return 'Projet « '+(p?p.nom:m[1])+' » actif'}
  const d=V&&V.reglagesPossibles&&V.reglagesPossibles[cle];return d?d.desc.replace(/\.$/,''):cle};
const vide=t=>`<div class="vide-etat">${t}</div>`;

/* ── les vues ──────────────────────────────────────────────────────────── */
const VUES={};
VUES.accueil=c=>{
  const R=V.resume,K=(v,l,vue,a={},cl='')=>`<button class="kpi ${cl}" data-aller="${vue}" data-arg='${esc(JSON.stringify(a))}'><b>${v}</b><span>${l}</span></button>`;
  const ap=V.appareils.length?V.appareils.map(a=>`<div class="el"><div class="ligne1"><b>📱 ${esc(a.nom)}</b><span class="puce ${Date.now()-a.maj<90000?'ok':''}">${Date.now()-a.maj<90000?'en ligne':'vu '+quand(a.maj)}</span></div></div>`).join(''):`<p class="doux">Aucune appli n'a encore envoyé ses données. Sur le téléphone : <b>Réglages → Mon PC</b>, mets l'adresse et le jeton de ce serveur ; l'appli se synchronise alors toutes les 30 secondes.</p>`;
  c.innerHTML=`<div class="kpis">
    ${K(R.projets,'projets ('+R.projetsActifs+' actifs)','projets')}${K(R.actions,'actions des agents','audit')}${K(R.erreurs,'erreurs','audit',{filtre:'erreurs'},R.erreurs?'erreur':'')}
    ${K(R.contacts,'contacts','contacts')}${K(R.clients,'clients payés','contacts',{filtre:'payes'},'ok')}${K(R.aRelancer,'à relancer','contacts',{filtre:'relancer'},R.aRelancer?'alerte':'')}
    ${K(R.creations,'créations et sites','creations')}${K(R.mails,'mails','echanges')}${K(R.agents,'agents','agents')}</div>
  <div class="grille" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr))">
    <div class="carte"><h2>Dernières actions des agents</h2><div class="liste">${V.audit.slice(0,8).map(elementAudit).join('')||vide('Rien pour l\'instant.')}</div><button class="btn mini" data-aller="audit">Tout l'audit →</button></div>
    <div><div class="carte"><h2>Applis reliées</h2><div class="liste">${ap}</div></div>
    <div class="carte"><h2>Agents du serveur en direct</h2><div class="liste flux" id="fluxAgents"></div></div>
    <div class="carte"><h2>Derniers contacts</h2><div class="liste">${V.contacts.slice(0,5).map(elementContact).join('')||vide('Aucun contact.')}</div><button class="btn mini" data-aller="contacts">Tous les contacts →</button></div></div>
  </div>`;
  majFlux();
};
function majFlux(){const f=$('#fluxAgents');if(!f)return;f.innerHTML=fluxAgents.slice(0,8).map(e=>`<div class="el"><div class="ligne1"><b>${esc(e.agent)}</b><span class="doux petit">${esc(e.titre||'')}</span><span class="quand">${quand(Date.parse(e.t))}</span></div>${e.texte?`<div class="texte petit">${esc(e.texte)}</div>`:''}</div>`).join('')||'<p class="doux petit">En attente d\'activité…</p>'}

/* réglages par prompt */
let conversation=lire('conversation',[]);
VUES.prompt=c=>{
  const enAttente=V.consignes.filter(x=>x.statut==='en_attente');
  c.innerHTML=`${V.claude.cle?'':`<div class="carte" style="border-color:var(--alerte)">Ajoute ta clé API Anthropic dans <a href="#connexion" data-aller="connexion">Connexion</a> pour régler Clipia par des prompts.</div>`}
  <div class="carte"><div class="chat" id="chat"></div>
    <div class="saisie"><textarea id="pTexte" placeholder="Ex. : vouvoie-moi, ralentis un peu la voix et mets le projet boulangerie en pause"></textarea><button class="btn p" id="pEnvoi">Envoyer</button></div>
    <div class="exemples">${['Passe Clipia au vouvoiement avec un ton professionnel','Ralentis la voix de Clipia','Mets tous les projets en pause','Fais valider chaque mail de prospection avant envoi','Combien de prospects ont répondu cette semaine ?','Quel agent a fait le plus d\'erreurs ?'].map(t=>`<button>${esc(t)}</button>`).join('')}
    ${conversation.length?'<button id="pEffacer">🗑 Nouvelle conversation</button>':''}</div>
    <p class="aide">Claude (${esc(V.claude.modele)}) propose les changements ; rien n'est modifié avant que tu cliques sur « Appliquer ». L'appli les reçoit à sa prochaine synchronisation (30 s quand elle est ouverte).</p></div>
  <div class="carte"><h2>Réglages envoyés aux applis</h2><div class="liste">${V.consignes.slice(0,30).map(x=>`<div class="el"><div class="ligne1"><span>${esc(libelle(x.cle))}</span> → <b>${esc(JSON.stringify(x.valeur).slice(0,120))}</b>
      <span class="puce ${x.statut==='appliquee'?'ok':x.statut==='echec'?'erreur':x.statut==='en_attente'?'alerte':''}">${{en_attente:'en attente de l\'appli',appliquee:'appliqué',echec:'échec',annulee:'annulé'}[x.statut]||esc(x.statut)}</span>
      ${x.statut==='en_attente'?`<button class="btn mini" data-annuler="${esc(x.id)}">Annuler</button>`:''}<span class="quand">${quand(x.appliquee||x.cree)}</span></div>${x.erreur?`<div class="petit" style="color:var(--erreur)">${esc(x.erreur)}</div>`:''}${x.pourquoi?`<div class="doux petit">${esc(x.pourquoi)}</div>`:''}</div>`).join('')||vide('Aucun réglage envoyé pour l\'instant.')}</div>
    ${enAttente.length?`<p class="aide">${enAttente.length} réglage(s) attendent que l'appli soit ouverte.</p>`:''}</div>
  <div class="carte"><h2>Réglages actuels (${esc(V.reglages.appareil||'aucune appli')})</h2><div class="tableau"><table>${Object.entries(V.reglagesPossibles).filter(([k])=>!k.includes('*')).map(([k,m])=>`<tr><td><code>${esc(k)}</code><div class="doux petit">${esc(m.desc)}</div></td><td>${esc(V.reglages[k]===undefined?'—':JSON.stringify(V.reglages[k]))}</td></tr>`).join('')}</table></div></div>`;
  dessinerChat();
  const t=$('#pTexte');t.focus();
  t.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();envoyerPrompt()}};
  $('#pEnvoi').onclick=envoyerPrompt;
  $$('.exemples button:not(#pEffacer)',c).forEach(b=>b.onclick=()=>{t.value=b.textContent;envoyerPrompt()});
  const ef=$('#pEffacer');if(ef)ef.onclick=()=>{conversation=[];ecrire('conversation',conversation);rendre()};
  $$('[data-annuler]',c).forEach(b=>b.onclick=async()=>{try{await api('/consignes/'+encodeURIComponent(b.dataset.annuler),{method:'DELETE'});charger(true)}catch(e){toast(esc(e.message))}});
  if(arg.texte){t.value=arg.texte;arg={}}
};
function dessinerChat(){
  const ch=$('#chat');if(!ch)return;
  ch.innerHTML=conversation.map((m,i)=>m.role==='user'?`<div class="bulle moi">${esc(m.texte)}</div>`:`<div class="bulle ia">${esc(m.texte)}${(m.changements||[]).length?`<div>${m.changements.map((x,j)=>`<label class="changement ${x.erreur?'ko':''}">${x.erreur?'⚠':`<input type="checkbox" data-m="${i}" data-j="${j}" ${m.applique?'disabled':''} checked>`}<span><b>${esc(libelle(x.cle))}</b> <code class="petit">${esc(x.cle)}</code><br>${x.avant!==undefined&&x.avant!==null?`<s class="doux">${esc(JSON.stringify(x.avant).slice(0,80))}</s> → `:''}<b>${esc(JSON.stringify(x.valeur).slice(0,300))}</b>${x.pourquoi?`<br><span class="doux petit">${esc(x.pourquoi)}</span>`:''}${x.erreur?`<br><span class="petit" style="color:var(--erreur)">${esc(x.erreur)}</span>`:''}</span></label>`).join('')}
      ${m.changements.some(x=>!x.erreur)?(m.applique?'<p class="petit" style="color:var(--ok)">✓ Envoyé aux applis</p>':`<div style="margin-top:8px"><button class="btn p mini" data-appliquer="${i}">Appliquer</button></div>`):''}</div>`:''}</div>`).join('')||'<p class="doux">Écris ce que tu veux changer dans Clipia, ou pose une question sur les résultats.</p>';
  $$('[data-appliquer]',ch).forEach(b=>b.onclick=()=>appliquer(+b.dataset.appliquer,b));
  ch.scrollTop=ch.scrollHeight;
}
async function envoyerPrompt(){
  const t=$('#pTexte'),texte=t.value.trim();if(!texte)return;
  const historique=conversation.slice(-10).map(m=>({role:m.role,texte:m.texte}));
  conversation.push({role:'user',texte});t.value='';dessinerChat();
  const b=$('#pEnvoi');b.disabled=true;b.textContent='Claude réfléchit…';
  try{const r=await api('/prompt',{method:'POST',corps:{texte,historique}});conversation.push({role:'assistant',texte:r.reponse,changements:r.changements})}
  catch(e){conversation.push({role:'assistant',texte:'⚠ '+e.message})}
  conversation=conversation.slice(-40);ecrire('conversation',conversation);
  b.disabled=false;b.textContent='Envoyer';dessinerChat();
}
async function appliquer(i,b){
  const m=conversation[i];if(!m)return;
  const choisis=m.changements.filter((x,j)=>!x.erreur&&($(`input[data-m="${i}"][data-j="${j}"]`)||{}).checked);
  if(!choisis.length)return toast('Coche au moins un changement.');
  b.disabled=true;
  try{await api('/consignes',{method:'POST',corps:{changements:choisis.map(({cle,valeur,pourquoi})=>({cle,valeur,pourquoi}))}});m.applique=true;ecrire('conversation',conversation);toast('✓ Envoyé : les applis appliquent les réglages à leur prochaine synchro.');charger(true)}
  catch(e){b.disabled=false;toast(esc(e.message),5000)}
}

/* projets */
VUES.projets=c=>{
  c.innerHTML=V.projets.length?`<div class="grille">${V.projets.map(p=>`<div class="carte" style="margin:0;cursor:pointer" data-aller="projet" data-arg='${esc(JSON.stringify({id:p.id}))}'>
    <div class="ligne1" style="display:flex;gap:8px;align-items:center"><b style="font-size:16px">${esc(p.nom)}</b><span class="puce ${p.actif?'ok':''}">${p.actif?'actif':'en pause'}</span></div>
    <p class="doux petit">${esc(p.prompt.slice(0,140))}</p>
    <div class="kpis" style="grid-template-columns:repeat(4,1fr);margin:8px 0 0">${[['cycles',p.cycles],['contacts',p.contacts],['créations',p.creations],['échanges',p.echanges]].map(([l,v])=>`<div><b style="font-size:18px">${v}</b><div class="doux petit">${l}</div></div>`).join('')}</div>
    <p class="doux petit" style="margin:8px 0 0">${p.equipe.map(g=>esc(g.emoji+' '+g.nom)).join(' · ')}<br>Dernière activité ${quand(p.dernier)} · ${esc(p.appareilNom)}</p></div>`).join('')}</div>`
  :vide('Aucun projet. Crée-en un dans l\'onglet Projets de l\'appli Clipia : il apparaîtra ici à la synchro suivante.');
};
VUES.projet=c=>{
  const p=V.projets.find(x=>x.id===arg.id);if(!p){c.innerHTML=vide('Projet introuvable.');return}
  $('#titre').textContent=p.nom;
  const au=V.audit.filter(x=>x.projet===p.id),ks=V.contacts.filter(x=>x.projet===p.id),cr=V.creations.filter(x=>x.projet===p.id),ec=V.echanges.filter(x=>x.projet===p.id);
  const pl=p.planning;
  c.innerHTML=`<div class="carte"><div class="ligne1" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="puce ${p.actif?'ok':''}">${p.actif?'actif':'en pause'}</span><span class="doux petit">${esc(p.type)} · ${esc(p.appareilNom)}${pl&&pl.debut?' · de '+esc(pl.debut)+' à '+esc(pl.fin||''):''}</span>
    <button class="btn mini" style="margin-left:auto" data-aller="prompt" data-arg='${esc(JSON.stringify({texte:(p.actif?'Mets en pause le projet « ':'Réactive le projet « ')+p.nom+' »'}))}'>${p.actif?'⏸ Mettre en pause':'▶ Réactiver'} par prompt</button></div>
    <p>${esc(p.prompt)}</p><p class="doux petit">Équipe : ${p.equipe.map(g=>esc(g.emoji+' '+g.nom+' — '+g.role)).join('<br>')}</p></div>
  <div class="grille" style="grid-template-columns:repeat(auto-fit,minmax(340px,1fr))">
    <div class="carte"><h2>Audit (${au.length})</h2><div class="liste">${au.slice(0,40).map(elementAudit).join('')||vide('Aucun cycle encore.')}</div></div>
    <div><div class="carte"><h2>Contacts (${ks.length})</h2><div class="liste">${ks.map(elementContact).join('')||vide('Aucun contact.')}</div></div>
    <div class="carte"><h2>Créations (${cr.length})</h2><div class="liste">${cr.map(x=>`<div class="el"><div class="ligne1">${lienCrea(x)}<span class="puce">${esc(x.genre)}</span><span class="quand">${quand(x.quand)}</span></div><div class="doux petit">par ${esc(x.de)}</div></div>`).join('')||vide('Aucune création.')}</div></div>
    <div class="carte"><h2>Échanges (${ec.length})</h2><div class="liste">${ec.slice(0,30).map(elementEchange).join('')||vide('Aucun échange.')}</div></div></div></div>`;
};

/* audit */
VUES.audit=c=>{
  const f=arg.filtre||'tous',ag=[...new Set(V.audit.map(x=>x.agent).filter(Boolean))].sort();
  c.innerHTML=`<div class="filtres"><input type="search" id="aQ" placeholder="Chercher dans l'audit…" value="${esc(arg.q||'')}">
    <select id="aSrc"><option value="tous">Toutes les sources</option><option value="projet">Projets</option><option value="mission">Missions de prospection</option><option value="serveur">Serveur</option><option value="erreurs">Erreurs seulement</option></select>
    <select id="aAg"><option value="">Tous les agents</option>${ag.map(a=>`<option>${esc(a)}</option>`).join('')}</select></div>
    <div class="carte"><div class="liste" id="aListe"></div><p class="aide" id="aN"></p></div>`;
  $('#aSrc').value=f;$('#aAg').value=arg.agent||'';
  const maj=()=>{const q=norm($('#aQ').value),s=$('#aSrc').value,a=$('#aAg').value;
    const L=V.audit.filter(x=>(s==='tous'||(s==='erreurs'?x.erreur:x.source===s))&&(!a||x.agent===a)&&(!q||norm([x.agent,x.texte,x.titre,x.projetNom,x.missionTitre,x.erreur].join(' ')).includes(q)));
    $('#aListe').innerHTML=L.slice(0,300).map(elementAudit).join('')||vide('Aucune action ne correspond.');$('#aN').textContent=L.length+' action(s)'+(L.length>300?' — les 300 plus récentes sont affichées':'')};
  ['aQ','aSrc','aAg'].forEach(i=>$('#'+i).oninput=maj);maj();
};

/* contacts */
VUES.contacts=c=>{
  const st=[...new Set(V.contacts.map(x=>x.statut).filter(Boolean))];
  c.innerHTML=`<div class="filtres"><input type="search" id="kQ" placeholder="Nom, entreprise, ville, e-mail…">
    <select id="kF"><option value="tous">Tous</option><option value="payes">Clients payés</option><option value="relancer">À relancer</option><option value="email">Avec e-mail</option><option value="tel">Avec téléphone</option><option value="sans_site">Sans site</option>${st.map(s=>`<option value="s:${esc(s)}">${esc(LIB_STATUT[s]||s)}</option>`).join('')}</select>
    <select id="kS"><option value="">Toutes les sources</option><option value="projet">Projets</option><option value="prospection">Prospection</option><option value="abonnement">Abonnements</option></select>
    <button class="btn mini" id="kCsv">⬇ Exporter (Excel)</button></div><div class="carte"><div class="liste" id="kListe"></div><p class="aide" id="kN"></p></div>`;
  $('#kF').value=arg.filtre||'tous';
  let L=[];
  const maj=()=>{const q=norm($('#kQ').value),f=$('#kF').value,s=$('#kS').value;
    L=V.contacts.filter(k=>(!s||k.source===s)&&(f==='tous'||(f==='payes'?k.paye:f==='relancer'?k.relancer:f==='email'?k.email:f==='tel'?k.tel:f==='sans_site'?!k.site:k.statut===f.slice(2)))&&(!q||norm([k.nom,k.entreprise,k.ville,k.email,k.tel,k.metier,k.projetNom].join(' ')).includes(q)));
    $('#kListe').innerHTML=L.slice(0,400).map(elementContact).join('')||vide('Aucun contact ne correspond.');$('#kN').textContent=L.length+' contact(s)'};
  ['kQ','kF','kS'].forEach(i=>$('#'+i).oninput=maj);maj();
  $('#kCsv').onclick=()=>{const col=['entreprise','nom','tel','email','site','ville','statut','paye','source','projetNom','maquette'];
    const cel=v=>{let s=String(v??'');if(/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
    const csv='﻿'+col.join(';')+'\n'+L.map(k=>col.map(x=>cel(x==='paye'?(k.paye?'oui':'non'):k[x])).join(';')).join('\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='contacts-clipia-x10-'+new Date().toISOString().slice(0,10)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
};

/* créations */
VUES.creations=c=>{
  const maq=V.contacts.filter(k=>k.maquette);
  c.innerHTML=`<div class="filtres"><input type="search" id="cQ" placeholder="Chercher une création…"></div><div class="grille" id="cGrille"></div>
    ${maq.length?`<div class="carte" style="margin-top:14px"><h2>Maquettes de sites envoyées aux prospects (${maq.length})</h2><div class="liste">${maq.map(k=>`<div class="el"><div class="ligne1"><a href="${esc(k.maquette)}" target="_blank" rel="noopener noreferrer">✨ ${esc(k.entreprise)}</a>${puceStatut(k.statut)}${k.vues?`<span class="puce ok">vue ${k.vues} fois</span>`:''}<span class="quand">${quand(k.quand)}</span></div></div>`).join('')}</div></div>`:''}`;
  const maj=()=>{const q=norm($('#cQ').value),L=V.creations.filter(x=>!q||norm([x.titre,x.genre,x.de,x.projetNom].join(' ')).includes(q));
    $('#cGrille').innerHTML=L.slice(0,120).map(x=>`<div class="crea">${x.disponible?`<iframe sandbox="" loading="lazy" src="${esc(lienCreation(x.id))}" title="${esc(x.titre)}"></iframe>`:'<div class="vide">Aperçu disponible dès que l\'appli du téléphone l\'aura envoyé.</div>'}
      <div class="pied">${lienCrea(x)}<div class="doux petit">${esc(x.genre)} · par ${esc(x.de)}${x.projetNom?' · '+esc(x.projetNom):''} · ${quand(x.quand)}</div></div></div>`).join('')||vide('Aucune création pour l\'instant.')};
  $('#cQ').oninput=maj;maj();
};

/* échanges */
function elementEchange(e){
  const g={mail:'✉ Mail',reponse:'↩ Réponse',discussion:'💬 Discussion',brouillon:'📝 Brouillon'}[e.genre]||e.genre;
  const m=mailHref(e.a);
  return `<div class="el"><div class="ligne1"><span class="puce violet">${esc(g)}</span><b>${esc(e.sujet||'(sans sujet)')}</b>${e.statut?puceStatut(e.statut):''}<span class="quand">${quand(e.quand)}</span></div>
    <div class="doux petit">${e.de?'de '+esc(e.de):''}${e.a?' → '+(m?`<a href="${esc(m)}">${esc(e.a)}</a>`:esc(e.a)):''}${e.prospect?' · '+esc(e.prospect):''}${e.projetNom?' · '+esc(e.projetNom):''}</div>
    ${e.texte?`<details><summary>Lire</summary><pre>${esc(e.texte)}</pre></details>`:''}</div>`;
}
VUES.echanges=c=>{
  c.innerHTML=`<div class="filtres"><input type="search" id="eQ" placeholder="Sujet, destinataire, texte…"><select id="eG"><option value="">Tous</option><option value="mail">Mails</option><option value="reponse">Réponses</option><option value="discussion">Discussions</option><option value="brouillon">Brouillons</option></select></div><div class="carte"><div class="liste" id="eListe"></div></div>`;
  const maj=()=>{const q=norm($('#eQ').value),g=$('#eG').value,L=V.echanges.filter(e=>(!g||e.genre===g)&&(!q||norm([e.sujet,e.a,e.de,e.texte,e.prospect].join(' ')).includes(q)));$('#eListe').innerHTML=L.slice(0,300).map(elementEchange).join('')||vide('Aucun échange.')};
  ['eQ','eG'].forEach(i=>$('#'+i).oninput=maj);maj();
};

/* agents */
VUES.agents=c=>{
  const nb=a=>V.audit.filter(x=>x.agent===a.nom).length;
  c.innerHTML=V.agents.length?`<div class="grille">${V.agents.map(a=>`<div class="carte" style="margin:0"><div style="display:flex;gap:8px;align-items:center"><b>${esc(a.nom)}</b><span class="puce">${esc(a.id)}</span></div><p class="doux petit">${esc(a.role)}</p>
    <details><summary>Instructions</summary><pre>${esc(a.instructions)}</pre></details>
    <div class="liens"><a href="#audit" data-aller="audit" data-arg='${esc(JSON.stringify({agent:a.nom}))}'>☰ ${nb(a)} action(s) dans l'audit</a><a href="#prompt" data-aller="prompt" data-arg='${esc(JSON.stringify({texte:'Modifie les instructions de l\'agent « '+a.nom+' » ('+a.id+') : '}))}'>✦ Modifier par prompt</a></div></div>`).join('')}</div>`
  :vide('Aucun agent reçu : ouvre l\'appli Clipia reliée à ce serveur.');
};

/* connexion */
VUES.connexion=async c=>{
  c.innerHTML=`<div class="carte"><h2>1. Serveur Clipia</h2>
    <div class="champ"><label>Adresse du serveur</label><input id="cS" type="url" placeholder="https://13-37-42-1.sslip.io" value="${esc(C.serveur)}" autocomplete="off"></div>
    <div class="champ"><label>Jeton d'accès</label><input id="cJ" type="password" value="${esc(C.jeton)}" autocomplete="off"></div>
    <button class="btn p" id="cOk">Relier</button> ${relie()?'<button class="btn" id="cOff">Délier</button>':''}
    <p class="aide">Le même jeton que l'appli téléphone (Réglages → Mon PC), ou le jeton d'accès distant affiché par le serveur Clipia. Il reste dans ce navigateur.</p></div>
  <div class="carte" id="blocCle"><h2>2. Clé API Anthropic (Claude)</h2><p class="doux" id="cleEtat">${relie()?'Vérification…':'Relie d\'abord le serveur.'}</p>
    <div class="champ"><input id="cK" type="password" placeholder="sk-ant-…" autocomplete="off" ${relie()?'':'disabled'}></div>
    <button class="btn p" id="cKOk" ${relie()?'':'disabled'}>Enregistrer la clé</button> <button class="btn" id="cKSup" hidden>Retirer la clé</button>
    <p class="aide">Crée-la sur <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener noreferrer">platform.claude.com → API Keys</a>. Elle est gardée chiffrée dans le coffre du serveur Clipia, jamais dans ce navigateur. Les prompts du dashboard sont facturés sur ton compte Anthropic.</p></div>`;
  $('#cOk').onclick=async()=>{const s=$('#cS').value.trim().replace(/\/+$/,''),j=$('#cJ').value.trim();if(!/^https?:\/\//.test(s))return toast('Adresse invalide : elle commence par https://');
    C={serveur:s,jeton:j};ecrire('connexion',C);
    try{await api('/cle');toast('✓ Dashboard relié à '+esc(domaine(s)));ouvrirFlux();await charger(true);aller('accueil')}catch(e){toast(esc(e.message),5000);rendre()}};
  const off=$('#cOff');if(off)off.onclick=()=>{C={serveur:'',jeton:''};ecrire('connexion',C);if(flux)flux.close();V=null;majEtat(false);rendre()};
  if(!relie())return;
  const majCle=async()=>{try{const k=await api('/cle');$('#cleEtat').innerHTML=k.cle?`<span style="color:var(--ok)">✓ Clé enregistrée</span> ${esc(k.indice||'(variable d\'environnement du serveur)')}`:'Aucune clé : les réglages par prompt sont désactivés.';$('#cKSup').hidden=!k.indice}catch(e){$('#cleEtat').textContent=e.message}};
  $('#cKOk').onclick=async()=>{try{await api('/cle',{method:'POST',corps:{cle:$('#cK').value.trim()}});$('#cK').value='';toast('✓ Clé enregistrée sur le serveur');majCle();charger(true)}catch(e){toast(esc(e.message),5000)}};
  $('#cKSup').onclick=async()=>{try{await api('/cle',{method:'DELETE'});toast('Clé retirée');majCle()}catch(e){toast(esc(e.message))}};
  majCle();
};

lireHash();rendre();ouvrirFlux();charger(true);
})();
