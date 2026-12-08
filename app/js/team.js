'use strict';
/* Clipia X10 Ultra — la team humaine : un compte (e-mail + mot de passe) par personne, invitations,
   espace de travail personnel, discussion intégrée avec envoi de fichiers, et barre compacte
   des membres (avatar + prénom) toujours visible en haut à droite.
   Tout passe par le serveur Clipia du propriétaire (routes /api/team/ de source/server/team.js). */
(()=>{
const LIEN_APP='https://designexpert08-svg.github.io/Clipia/app/';
const TM=()=>M.lire('team',{serveur:'',session:'',moi:null});
const sauverTM=t=>M.ecrire('team',t);
const okEmail=v=>/^[^@\s<>"]+@[^@\s<>"]+\.[a-z]{2,}$/i.test(v||'');
const okMdp=m=>m.length>=8&&/[a-zA-ZÀ-ÿ]/.test(m)&&/\d/.test(m);
const nettoyer=u=>String(u||'').trim().replace(/\/+$/,'');
const base=()=>nettoyer(TM().serveur||E.pc.url);
const connecte=()=>!!(TM().session&&base());
const EMOJIS=['🙂','😎','🦊','🐼','🦉','🐻','🐢','🦁','🐱','🐶','🌟','🚀','🎨','💼'];
const COULEURS=['#7c5cff','#2f8cff','#43e6a8','#ff6ba8','#ff9a5c','#e0a020','#42d7ff','#c98a4b'];

async function api(chemin,{method='GET',body=null,binaire=false,serveur=null,delai=60000}={}){
  const b=nettoyer(serveur||base());if(!b)throw new Error('Aucun serveur Clipia : relie d\'abord ton serveur (Réglages → Mon PC) ou ouvre ton lien d\'invitation.');
  const t=TM(),h={'content-type':'application/json'};
  if(t.session)h['x-clipia-session']=t.session;
  if(E.pc.jeton&&nettoyer(E.pc.url)===b)h.authorization='Bearer '+E.pc.jeton;
  const r=await net(b+'/api/team'+chemin,{method,headers:h,body:body?JSON.stringify(body):null,binaire,delai});
  if(binaire&&r.ok)return r.blob;
  let j={};try{j=JSON.parse(r.texte||'{}')}catch(e){}
  if(!r.ok){if(r.status===401&&t.session&&!/connexion|proprietaire/.test(chemin)){sauverTM(Object.assign(t,{session:''}));majBarre()}
    throw new Error(j.erreur||('Serveur Clipia : erreur '+r.status))}
  return j}
function retenirSession(j,serveur){const t=TM();t.session=j.session;t.moi=j.moi;t.serveur=nettoyer(serveur||t.serveur||E.pc.url);sauverTM(t);demarrerSuivi();majBarre()}

/* ── avatars ─────────────────────────────────────────────────────────── */
function avatar(c,px=28){const a=(c&&c.avatar)||{},s=`width:${px}px;height:${px}px;border-radius:50%;flex:0 0 auto;`;
  return a.photo?`<img src="${esc(a.photo)}" alt="" style="${s}object-fit:cover">`
    :`<span style="${s}display:inline-grid;place-items:center;background:${esc(a.couleur||'#7c5cff')};font-size:${Math.round(px*.58)}px;line-height:1">${esc(a.emoji||'🙂')}</span>`}
const prenomDe=c=>String((c&&c.nom)||'').split(/\s+/)[0]||'?';
function photoReduite(fichier){return new Promise((ok,ko)=>{const u=URL.createObjectURL(fichier),i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=c.height=96;const x=c.getContext('2d'),m=Math.min(i.width,i.height);
  x.drawImage(i,(i.width-m)/2,(i.height-m)/2,m,m,0,0,96,96);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',.82))};i.onerror=()=>{URL.revokeObjectURL(u);ko(new Error('Image illisible.'))};i.src=u})}
function choixAvatar(r,init){let av=Object.assign({emoji:'🙂',couleur:'#7c5cff'},init||{});
  const z=r.querySelector('[data-avatar]');
  const dessiner=()=>{z.innerHTML=`<div style="display:flex;align-items:center;gap:12px;margin-bottom:8px">${avatar({avatar:av},54)}<label class="btn mini" style="margin:0;cursor:pointer">📷 Photo<input type="file" accept="image/*" hidden data-ph></label>${av.photo?'<button class="btn mini" data-sansph>Retirer la photo</button>':''}</div>
    <div class="rang" style="gap:6px;margin-bottom:8px">${EMOJIS.map(e=>`<span class="choix ${!av.photo&&av.emoji===e?'on':''}" data-em="${e}" style="padding:6px 9px;font-size:18px">${e}</span>`).join('')}</div>
    <div class="rang" style="gap:8px">${COULEURS.map(c=>`<span data-co="${c}" style="width:26px;height:26px;border-radius:50%;background:${c};cursor:pointer;border:2px solid ${av.couleur===c?'#fff':'transparent'}"></span>`).join('')}</div>`;
    z.querySelectorAll('[data-em]').forEach(x=>x.onclick=()=>{av.emoji=x.dataset.em;delete av.photo;dessiner()});
    z.querySelectorAll('[data-co]').forEach(x=>x.onclick=()=>{av.couleur=x.dataset.co;dessiner()});
    const sp=z.querySelector('[data-sansph]');if(sp)sp.onclick=()=>{delete av.photo;dessiner()};
    z.querySelector('[data-ph]').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{av.photo=await photoReduite(f);dessiner()}catch(x){toast(esc(x.message))}}};
  dessiner();return()=>av}

/* ── écran plein de la team ──────────────────────────────────────────── */
const css=document.createElement('style');css.textContent=`
#teamBarre{position:fixed;top:calc(var(--haut) + 8px);right:8px;z-index:13;display:none;align-items:center;gap:2px;padding:3px 8px 3px 3px;border-radius:99px;background:#0b0e2ae6;border:1px solid var(--bord);cursor:pointer;max-width:62vw;box-shadow:0 4px 14px #0007}
#teamBarre.on{display:flex}
body:has(#v-parler.on) #teamBarre{top:calc(var(--haut) + 62px)}
#teamBarre .tb{display:flex;align-items:center;gap:4px;padding-right:5px;position:relative;min-width:0}
#teamBarre .tb b{font-size:11px;font-weight:600;max-width:58px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--texte)}
#teamBarre .tb i{position:absolute;left:17px;top:17px;width:9px;height:9px;border-radius:50%;background:#5c6088;border:2px solid #0b0e2a}#teamBarre .tb i.on{background:var(--ok)}
#teamBarre .nb{min-width:18px;height:18px;border-radius:9px;background:var(--alerte);color:#fff;font-size:11px;font-weight:800;display:grid;place-items:center;padding:0 5px;margin-left:2px}
#teamVue{position:fixed;inset:0;z-index:55;background:var(--bg);display:none;flex-direction:column;padding-top:var(--haut);user-select:text;-webkit-user-select:text}
#teamVue.on{display:flex}
#teamVue .tete{display:flex;align-items:center;gap:10px;padding:8px 12px;border-bottom:1px solid var(--bord)}#teamVue .tete b{flex:1;font-size:17px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#teamVue .ong{display:flex;gap:6px;padding:8px 12px 0}#teamVue .ong .choix{flex:1;text-align:center;padding:8px 6px;font-size:13px}
#teamVue .corpsT{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:12px 14px calc(var(--bas) + 16px)}
#teamVue .fil{flex:1;min-height:0;overflow-y:auto;padding:12px 12px 6px;display:flex;flex-direction:column;gap:8px}
#teamVue .bul{max-width:84%;padding:8px 11px;border-radius:14px;background:var(--carte);border:1px solid var(--bord);font-size:14.5px;white-space:pre-wrap;word-wrap:break-word}
#teamVue .bul.moi{margin-left:auto;background:#3b2f8a;border-color:#5a4bd0}#teamVue .bul small{display:block;font-size:11px;color:var(--doux);margin-top:3px}
#teamVue .sysm{align-self:center;font-size:12.5px;color:var(--doux)}
#teamVue .pj{display:flex;align-items:center;gap:8px;margin-top:6px;padding:8px;border-radius:10px;background:#0006;cursor:pointer;font-size:13px}#teamVue .pj img{max-width:220px;max-height:220px;border-radius:8px;display:block}
#teamVue .saisieT{display:flex;gap:8px;align-items:flex-end;padding:8px 10px calc(var(--bas) + 8px);border-top:1px solid var(--bord)}
#teamVue .ligneC{display:flex;gap:10px;align-items:center;padding:10px;border-radius:14px;border:1px solid var(--bord);background:var(--carte);margin-bottom:8px;cursor:pointer}
#teamVue .ligneC div{flex:1;min-width:0}#teamVue .ligneC div span{display:block;font-size:12.5px;color:var(--doux);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
`;document.head.appendChild(css);
const V=document.createElement('div');V.id='teamVue';document.body.appendChild(V);
const B=document.createElement('div');B.id='teamBarre';B.setAttribute('role','button');B.setAttribute('aria-label','Ma team');document.body.appendChild(B);
B.onclick=()=>ouvrirTeam();
let onglet='discussions',canalOuvert=null,minuterieFil=null,dernierTs=0;
function fermerTeam(){V.classList.remove('on');canalOuvert=null;clearInterval(minuterieFil);minuterieFil=null;majBarre()}
function cadre(titre,corps,{retour=null,ongletsVisibles=false}={}){
  V.innerHTML=`<div class="tete"><button class="rond" data-x style="width:40px;height:40px">${retour?'←':'✕'}</button><b>${titre}</b></div>
  ${ongletsVisibles?`<div class="ong">${[['discussions','💬 Discussions'],['membres','👥 Membres'],['espace','📁 Mon espace']].map(([k,l])=>`<span class="choix ${onglet===k?'on':''}" data-o="${k}">${l}</span>`).join('')}</div>`:''}
  ${corps}`;V.classList.add('on');
  V.querySelector('[data-x]').onclick=()=>retour?retour():fermerTeam();
  V.querySelectorAll('[data-o]').forEach(x=>x.onclick=()=>{onglet=x.dataset.o;ouvrirTeam()})}

/* ── comptes : rejoindre, se connecter, compte propriétaire ──────────── */
function lireInvitation(texte){const s=String(texte||'');const m=s.match(/rejoindre=([^&\s]+)/),c=s.match(/[?&#]code=([A-Za-z0-9]+)/);
  if(!m||!c)return null;try{return{serveur:nettoyer(decodeURIComponent(m[1])),code:c[1].toUpperCase()}}catch(e){return null}}
async function ecranRejoindre(inv){
  cadre('Rejoindre la team',`<div class="corpsT"><p class="doux" id="rjInfo">Vérification de l'invitation…</p></div>`);
  let info;try{info=await api('/invitation?code='+inv.code,{serveur:inv.serveur})}catch(e){info={valide:false,erreur:e.message}}
  if(!info.valide){V.querySelector('.corpsT').innerHTML=`<p class="doux ko">${esc(info.erreur||'Cette invitation est expirée ou déjà utilisée. Demande une nouvelle invitation.')}</p><button class="btn" data-co>J'ai déjà un compte : me connecter</button>`;
    V.querySelector('[data-co]').onclick=()=>ecranConnexion(inv.serveur);return}
  const c=V.querySelector('.corpsT');
  c.innerHTML=`<p class="doux"><b>${esc(info.equipe)}</b> t'invite dans sa team Clipia. Crée ton compte : tu auras ton propre espace de travail, et la discussion commune pour échanger messages et fichiers.</p>
  <div class="champ"><label>Ton prénom (visible par la team)</label><input type="text" id="rjNom" value="${esc(E.profil.prenom||'')}" autocomplete="given-name"></div>
  <div class="champ"><label>Adresse e-mail</label><input type="text" inputmode="email" id="rjMail" value="${esc(info.email||'')}" autocomplete="email" autocapitalize="none" ${info.email?'readonly':''}></div>
  <div class="champ"><label>Mot de passe</label><input type="password" id="rjM1" autocomplete="new-password" placeholder="8 caractères, lettres et chiffres"></div>
  <div class="champ"><label>Confirme le mot de passe</label><input type="password" id="rjM2" autocomplete="new-password"></div>
  <label>Ton avatar</label><div data-avatar class="champ"></div>
  <div class="aide ko" id="rjErr"></div><button class="btn p" id="rjOk">Créer mon compte et rejoindre</button>`;
  const lireAv=choixAvatar(c);
  c.querySelector('#rjOk').onclick=async()=>{const nom=c.querySelector('#rjNom').value.trim(),email=c.querySelector('#rjMail').value.trim().toLowerCase(),a=c.querySelector('#rjM1').value,b=c.querySelector('#rjM2').value,err=c.querySelector('#rjErr');
    if(!nom){err.textContent='Indique ton prénom.';return}if(!okEmail(email)){err.textContent='Adresse e-mail invalide.';return}
    if(!okMdp(a)){err.textContent='Mot de passe : 8 caractères minimum, avec des lettres et des chiffres.';return}if(a!==b){err.textContent='Les deux mots de passe sont différents.';return}
    const bt=c.querySelector('#rjOk');bt.textContent='…';bt.disabled=true;
    try{const t=TM();t.session='';sauverTM(t);const j=await api('/rejoindre',{method:'POST',serveur:inv.serveur,body:{code:inv.code,email,nom,motDePasse:a,avatar:lireAv()}});
      retenirSession(j,inv.serveur);if(!E.profil.prenom){E.profil.prenom=nom;sauver()}
      try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}
      toast('🎉 Bienvenue dans la team, '+esc(nom)+' !');onglet='discussions';ouvrirTeam()}
    catch(e){err.textContent=e.message;bt.textContent='Créer mon compte et rejoindre';bt.disabled=false}}}
function ecranConnexion(serveur){
  const t=TM();serveur=nettoyer(serveur||t.serveur||E.pc.url);
  cadre('Se connecter à la team',`<div class="corpsT"><p class="doux">Connecte-toi avec l'adresse e-mail et le mot de passe de ton compte Clipia.</p>
  ${serveur?'':`<div class="champ"><label>Lien d'invitation ou adresse du serveur Clipia</label><input type="text" id="cxSrv" placeholder="https://…" autocapitalize="none"></div>`}
  <div class="champ"><label>Adresse e-mail</label><input type="text" inputmode="email" id="cxMail" value="${esc((t.moi&&t.moi.email)||'')}" autocomplete="email" autocapitalize="none"></div>
  <div class="champ"><label>Mot de passe</label><input type="password" id="cxMdp" autocomplete="current-password"></div>
  <div class="aide ko" id="cxErr"></div><button class="btn p" id="cxOk">Se connecter</button></div>`,{retour:accueilSansCompte});
  V.querySelector('#cxOk').onclick=async()=>{const err=V.querySelector('#cxErr');let s=serveur;
    if(!s){const v=V.querySelector('#cxSrv').value.trim(),inv=lireInvitation(v);s=inv?inv.serveur:nettoyer(v)}
    if(!/^https?:\/\//i.test(s)){err.textContent='Adresse du serveur invalide.';return}
    try{const j=await api('/connexion',{method:'POST',serveur:s,body:{email:V.querySelector('#cxMail').value.trim(),motDePasse:V.querySelector('#cxMdp').value}});retenirSession(j,s);toast('✔ Connecté à la team.');ouvrirTeam()}
    catch(e){err.textContent=e.message}}}
function ecranProprietaire(){
  const s=window.Securite&&Securite.etat(),email=s&&okEmail(s.id)?s.id:'';
  cadre('Créer mon compte',`<div class="corpsT"><p class="doux">Tu es le propriétaire de ce serveur Clipia. Crée ton compte (adresse e-mail et mot de passe) : c'est lui qui t'identifie dans la team et qui te permet d'inviter d'autres personnes.</p>
  <div class="champ"><label>Ton prénom</label><input type="text" id="prNom" value="${esc(E.profil.prenom||'')}"></div>
  <div class="champ"><label>Adresse e-mail</label><input type="text" inputmode="email" id="prMail" value="${esc(email)}" autocapitalize="none" autocomplete="email"></div>
  <div class="champ"><label>Mot de passe</label><input type="password" id="prM1" autocomplete="new-password" placeholder="8 caractères, lettres et chiffres"></div>
  <div class="champ"><label>Confirme le mot de passe</label><input type="password" id="prM2" autocomplete="new-password"></div>
  <label>Ton avatar</label><div data-avatar class="champ"></div>
  <div class="aide ko" id="prErr"></div><button class="btn p" id="prOk">Créer mon compte</button></div>`,{retour:accueilSansCompte});
  const lireAv=choixAvatar(V);
  V.querySelector('#prOk').onclick=async()=>{const err=V.querySelector('#prErr'),nom=V.querySelector('#prNom').value.trim(),em=V.querySelector('#prMail').value.trim().toLowerCase(),a=V.querySelector('#prM1').value;
    if(!okEmail(em)){err.textContent='Adresse e-mail invalide.';return}if(!okMdp(a)){err.textContent='Mot de passe : 8 caractères minimum, avec des lettres et des chiffres.';return}
    if(a!==V.querySelector('#prM2').value){err.textContent='Les deux mots de passe sont différents.';return}
    try{const j=await api('/proprietaire',{method:'POST',serveur:E.pc.url,body:{email:em,nom,motDePasse:a,avatar:lireAv()}});retenirSession(j,E.pc.url);toast('✔ Compte créé.');onglet='membres';ouvrirTeam()}
    catch(e){err.textContent=e.message}}}
async function accueilSansCompte(){
  let etat=null;if(E.pc.url&&E.pc.jeton){try{etat=await api('/etat',{serveur:E.pc.url})}catch(e){}}
  cadre('👥 Team',`<div class="corpsT"><p class="doux">Invite une ou plusieurs personnes dans ta team : chacune a son propre compte et son espace de travail, et vous discutez et vous envoyez des fichiers dans la discussion intégrée.</p>
  ${E.pc.url&&E.pc.jeton&&etat&&!etat.proprietaire?'<button class="btn p" data-a="pr">👑 Créer mon compte propriétaire</button>':''}
  ${!(E.pc.url&&E.pc.jeton)?'<p class="aide">Pour créer ta propre team, relie d\'abord ton serveur Clipia (Réglages → Mon PC / serveur AWS).</p>':''}
  <button class="btn ${etat&&etat.proprietaire?'p':''}" data-a="cx">🔑 Me connecter (e-mail + mot de passe)</button>
  <h3>Tu as reçu une invitation ?</h3><div class="champ"><input type="text" id="tInv" placeholder="Colle ici le lien d'invitation" autocapitalize="none"></div><button class="btn" data-a="rj">✉️ Rejoindre une team</button></div>`);
  const b=k=>V.querySelector(`[data-a="${k}"]`);
  if(b('pr'))b('pr').onclick=ecranProprietaire;b('cx').onclick=()=>ecranConnexion();
  b('rj').onclick=()=>{const inv=lireInvitation(V.querySelector('#tInv').value);if(!inv){toast('Lien d\'invitation incomplet : copie-le en entier depuis le mail.');return}ecranRejoindre(inv)}}

/* ── vue connectée ───────────────────────────────────────────────────── */
let cache={membres:[],canaux:[],moi:null};
const membre=id=>cache.membres.find(m=>m.id===id);
const heure=ts=>{const d=new Date(ts),a=new Date();return d.toDateString()===a.toDateString()?d.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):d.toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit'})+' '+d.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})};
const taille=n=>n>1048576?(n/1048576).toFixed(1)+' Mo':Math.max(1,Math.round(n/1024))+' Ko';
async function ouvrirTeam(){
  clearInterval(minuterieFil);minuterieFil=null;canalOuvert=null;
  if(!connecte())return accueilSansCompte();
  cadre('👥 Ma team',`<div class="corpsT" id="tCorps"><p class="doux">Chargement…</p></div>`,{ongletsVisibles:true});
  try{await rafraichir()}catch(e){V.querySelector('#tCorps').innerHTML=`<p class="ko">${esc(e.message)}</p><button class="btn" data-re>Réessayer</button>`;V.querySelector('[data-re]').onclick=ouvrirTeam;if(!connecte())accueilSansCompte();return}
  const c=V.querySelector('#tCorps');if(!c)return;
  if(onglet==='discussions')vueDiscussions(c);else if(onglet==='membres')vueMembres(c);else vueEspace(c)}
async function rafraichir(){const j=await api('/canaux');cache={membres:j.membres,canaux:j.canaux,moi:j.moi};const t=TM();t.moi=j.moi;sauverTM(t);annoncerArrivees();majBarre();return j}
function vueDiscussions(c){
  c.innerHTML=cache.canaux.map(k=>{const m=k.avec?membre(k.avec):null;const d=k.dernier;
    return `<div class="ligneC" data-c="${esc(k.canal)}">${m?avatar(m,40):'<span style="width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:var(--grad);font-size:20px">👥</span>'}
    <div><b>${esc(k.nom)}</b>${m&&m.enLigne?' <small class="ok">● en ligne</small>':''}<span>${d?esc((d.de===cache.moi.id?'Toi : ':'')+d.texte):(m?'Écris-lui en privé':'La discussion de toute la team')}</span></div>${k.nonLus?`<span class="nb" style="background:var(--alerte);border-radius:9px;padding:1px 7px;font-size:12px;font-weight:800">${k.nonLus}</span>`:''}</div>`}).join('')
    +(cache.membres.length<2?`<p class="aide">Tu es seul pour l'instant. ${cache.moi.role==='proprietaire'?'Invite quelqu\'un dans l\'onglet Membres.':''}</p>`:'');
  c.querySelectorAll('[data-c]').forEach(x=>x.onclick=()=>ouvrirCanal(x.dataset.c))}
async function ouvrirCanal(canal){
  const k=cache.canaux.find(x=>x.canal===canal)||{nom:'Général'};canalOuvert=canal;dernierTs=0;
  const m=k.avec?membre(k.avec):null;
  cadre(esc(k.nom)+(m?` <small style="font-size:12px;font-weight:400" class="${m.enLigne?'ok':''}">${m.enLigne?'● en ligne':''}</small>`:''),
  `<div class="fil" id="tFil"></div><div class="saisieT"><label class="rond" style="cursor:pointer" aria-label="Joindre un fichier">📎<input type="file" hidden id="tFich"></label><textarea id="tTxt" rows="1" placeholder="Message…" style="min-height:46px"></textarea><button class="rond p" id="tEnv" aria-label="Envoyer">➤</button></div>`,
  {retour:()=>{onglet='discussions';ouvrirTeam()}});
  const fil=V.querySelector('#tFil'),txt=V.querySelector('#tTxt');
  const envoyer=async(fichier)=>{const t=txt.value.trim();if(!t&&!fichier)return;const bt=V.querySelector('#tEnv');bt.disabled=true;
    try{await api('/messages',{method:'POST',body:{canal,texte:t,fichier},delai:180000});txt.value='';await charger()}catch(e){toast(esc(e.message))}bt.disabled=false};
  V.querySelector('#tEnv').onclick=()=>envoyer(null);
  txt.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!NATIF){e.preventDefault();envoyer(null)}};
  V.querySelector('#tFich').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(f.size>20*1048576){toast('Fichier trop lourd (20 Mo maximum).');return}
    toast('Envoi de « '+esc(f.name)+' »…',3000);envoyer({nom:f.name,mime:f.type||'application/octet-stream',b64:await blobB64(f)})};
  async function charger(){if(canalOuvert!==canal)return;let j;try{j=await api('/messages?canal='+encodeURIComponent(canal)+'&apres='+dernierTs)}catch(e){return}
    if(!j.messages.length)return;const enBas=fil.scrollHeight-fil.scrollTop-fil.clientHeight<80||!dernierTs;
    j.messages.forEach(msg=>{dernierTs=Math.max(dernierTs,msg.ts);fil.insertAdjacentHTML('beforeend',bulle(msg))});
    fil.querySelectorAll('[data-f]:not([data-lie])').forEach(lierPiece);
    if(enBas)fil.scrollTop=fil.scrollHeight}
  await charger();minuterieFil=setInterval(charger,4000)}
function bulle(msg){
  if(msg.de==='systeme')return `<div class="sysm">${esc(msg.texte)}</div>`;
  const moi=msg.de===cache.moi.id,a=membre(msg.de)||{nom:'Ancien membre'},f=msg.fichier;
  return `<div style="display:flex;gap:6px;align-items:flex-end;${moi?'flex-direction:row-reverse':''}">${moi?'':avatar(a,26)}<div class="bul ${moi?'moi':''}">${moi||canalOuvert!=='general'?'':`<b style="font-size:12px;color:#c9a0ff">${esc(a.nom)}</b><br>`}${esc(msg.texte)}
  ${f?`<div class="pj" data-f="${esc(f.id)}" data-nom="${esc(f.nom)}" data-mime="${esc(f.mime)}">${/^image\//.test(f.mime)?'🖼':'📎'} <span>${esc(f.nom)} · ${taille(f.taille)}</span></div>`:''}<small>${heure(msg.ts)}</small></div></div>`}
const apercus=new Map();
async function blobFichier(id){if(apercus.has(id))return apercus.get(id);const b=await api('/fichiers/'+id,{binaire:true,delai:180000});apercus.set(id,b);if(apercus.size>40)apercus.delete(apercus.keys().next().value);return b}
function lierPiece(el){el.dataset.lie='1';const{f:id,nom,mime}=el.dataset;
  if(/^image\//.test(mime))blobFichier(id).then(b=>{el.innerHTML=`<img src="${urlDe(b)}" alt="${esc(nom)}">`}).catch(()=>{});
  el.onclick=()=>telecharger(id,nom)}
async function telecharger(id,nom){try{toast('Téléchargement de « '+esc(nom)+' »…',2500);const b=await blobFichier(id);const r=await enregistrer({blob:b,titre:nom,type:'fichier',meta:{fichier:nom}});
  if(r.ok){toast('✔ Enregistré : '+esc(r.chemin||nom));if(r.natif&&NATIF.ouvrirFichier&&r.id)try{NATIF.ouvrirFichier(r.id)}catch(e){}}else toast(esc(r.erreur))}catch(e){toast(esc(e.message))}}
function vueMembres(c){
  const moi=cache.moi,proprio=moi.role==='proprietaire';
  c.innerHTML=cache.membres.map(m=>`<div class="ligneC" style="cursor:default">${avatar(m,40)}<div><b>${esc(m.nom)}${m.id===moi.id?' (toi)':''}</b> ${m.role==='proprietaire'?'👑':''}<span>${esc(m.email)} · ${m.enLigne?'<span class="ok" style="display:inline">● en ligne</span>':'vu '+(m.vu?heure(m.vu):'jamais')}</span></div>
    ${proprio&&m.role!=='proprietaire'?`<button class="btn mini danger" data-ret="${esc(m.id)}">Retirer</button>`:''}</div>`).join('')
  +(proprio?`<h3>Inviter dans la team</h3><div class="champ"><textarea id="tEm" rows="3" placeholder="Une ou plusieurs adresses e-mail (une par ligne ou séparées par des virgules)" style="width:100%"></textarea></div>
    <button class="btn p" id="tInv">✉️ Envoyer les invitations</button><p class="aide">Clipia envoie l'invitation depuis sa boîte Gmail. Sans Gmail connecté, tu reçois un lien à partager toi-même (WhatsApp, SMS…). Laisse vide pour créer un simple lien.</p><div id="tRes"></div><div id="tAtt"></div>`:'')
  +`<h3>Mon profil</h3><div class="champ"><label>Prénom</label><input type="text" id="tNom" value="${esc(moi.nom)}"></div><div data-avatar class="champ"></div>
  <details style="margin-bottom:12px"><summary class="aide" style="cursor:pointer">Changer mon mot de passe</summary><div class="champ"><input type="password" id="tA" placeholder="Mot de passe actuel" autocomplete="current-password"></div><div class="champ"><input type="password" id="tN" placeholder="Nouveau mot de passe" autocomplete="new-password"></div></details>
  <button class="btn" id="tPro">Enregistrer mon profil</button><button class="btn danger" id="tDec">Me déconnecter de la team</button>`;
  const lireAv=choixAvatar(c,moi.avatar);
  c.querySelectorAll('[data-ret]').forEach(b=>b.onclick=async()=>{const m=membre(b.dataset.ret);if(!m||b.dataset.ok!=='1'){b.dataset.ok='1';b.textContent='Confirmer ?';return}
    try{await api('/membres/'+m.id,{method:'DELETE'});toast(esc(m.nom)+' a été retiré de la team.');ouvrirTeam()}catch(e){toast(esc(e.message))}});
  c.querySelector('#tPro').onclick=async()=>{const body={nom:c.querySelector('#tNom').value.trim(),avatar:lireAv()},n=c.querySelector('#tN').value;
    if(n){if(!okMdp(n)){toast('Nouveau mot de passe : 8 caractères minimum, lettres et chiffres.');return}body.ancien=c.querySelector('#tA').value;body.motDePasse=n}
    try{await api('/profil',{method:'PUT',body});toast('✔ Profil enregistré.');ouvrirTeam()}catch(e){toast(esc(e.message))}};
  c.querySelector('#tDec').onclick=async()=>{try{await api('/deconnexion',{method:'POST'})}catch(e){}const t=TM();t.session='';sauverTM(t);majBarre();accueilSansCompte()};
  if(!proprio)return;
  const attente=async()=>{try{const j=await api('/invitations');c.querySelector('#tAtt').innerHTML=j.invitations.length?'<h3>Invitations en attente</h3>'+j.invitations.map(i=>`<div class="ligneC" style="cursor:default"><div><b>${esc(i.email||'Lien sans adresse')}</b><span>code ${esc(i.code)} · expire le ${new Date(i.exp).toLocaleDateString('fr-FR')}</span></div><button class="btn mini" data-an="${esc(i.code)}">Annuler</button></div>`).join(''):'';
    c.querySelectorAll('[data-an]').forEach(b=>b.onclick=async()=>{try{await api('/invitations/'+b.dataset.an,{method:'DELETE'});attente()}catch(e){toast(esc(e.message))}})}catch(e){}};
  attente();
  c.querySelector('#tInv').onclick=async()=>{const emails=c.querySelector('#tEm').value.split(/[\s,;]+/).map(x=>x.trim().toLowerCase()).filter(Boolean);
    const mauvais=emails.filter(x=>!okEmail(x));if(mauvais.length){toast('Adresse invalide : '+esc(mauvais[0]));return}
    const bt=c.querySelector('#tInv');bt.disabled=true;bt.textContent='Envoi…';
    try{const j=await api('/inviter',{method:'POST',body:{emails,serveur:base(),lienApp:LIEN_APP},delai:120000});
      c.querySelector('#tRes').innerHTML=j.invitations.map((i,n)=>`<div class="carte-m" style="cursor:default"><div style="min-width:0;flex:1"><b>${esc(i.email||'Lien d\'invitation')}</b><span>${i.erreur?'<span class="ko">'+esc(i.erreur)+'</span>':i.envoye?'✅ Invitation envoyée par mail.':(i.erreurMail?'⚠ Mail non envoyé ('+esc(i.erreurMail)+'). ':'')+'Partage ce lien toi-même :'}</span>
        ${i.lien&&!i.envoye?`<div class="rang" style="gap:6px;margin-top:6px"><button class="btn mini" data-cop="${n}">📋 Copier le lien</button><button class="btn mini" data-par="${n}">↗ Partager</button></div>`:''}</div></div>`).join('');
      c.querySelectorAll('[data-cop]').forEach(b=>b.onclick=async()=>{try{await navigator.clipboard.writeText(j.invitations[b.dataset.cop].lien);toast('Lien copié.')}catch(e){toast('Copie impossible.')}});
      c.querySelectorAll('[data-par]').forEach(b=>b.onclick=async()=>{const l=j.invitations[b.dataset.par].lien;try{await navigator.share({title:'Rejoins ma team Clipia',text:'Rejoins ma team Clipia : '+l})}catch(e){try{await navigator.clipboard.writeText(l);toast('Lien copié.')}catch(x){}}});
      c.querySelector('#tEm').value='';attente()}
    catch(e){toast(esc(e.message))}bt.disabled=false;bt.textContent='✉️ Envoyer les invitations'}}
async function vueEspace(c){
  c.innerHTML=`<p class="doux">Ton espace de travail personnel. Tes agents, tes conversations avec Clipia et tes créations restent sur ton téléphone ; les fichiers rangés ici sont gardés sur le serveur de la team et <b>visibles par toi seul</b>, depuis n'importe quel appareil où tu te connectes.</p>
  <label class="btn p" style="cursor:pointer">⬆ Ajouter un fichier<input type="file" hidden id="esF"></label><div id="esL"><p class="aide">Chargement…</p></div>`;
  const liste=async()=>{try{const j=await api('/espace');const L=c.querySelector('#esL');
    L.innerHTML=j.fichiers.length?j.fichiers.slice().reverse().map(f=>`<div class="ligneC" data-dl="${esc(f.id)}" data-nom="${esc(f.nom)}"><span style="font-size:26px">${/^image\//.test(f.mime)?'🖼':/^video\//.test(f.mime)?'🎬':/^audio\//.test(f.mime)?'🎵':'📄'}</span><div><b>${esc(f.nom)}</b><span>${taille(f.taille)} · ${heure(f.date)}</span></div><button class="btn mini danger" data-sup="${esc(f.id)}">🗑</button></div>`).join(''):'<p class="aide">Aucun fichier pour l\'instant.</p>';
    L.querySelectorAll('[data-dl]').forEach(x=>x.onclick=e=>{if(e.target.closest('[data-sup]'))return;telecharger(x.dataset.dl,x.dataset.nom)});
    L.querySelectorAll('[data-sup]').forEach(b=>b.onclick=async()=>{if(b.dataset.ok!=='1'){b.dataset.ok='1';b.textContent='Sûr ?';return}try{await api('/espace/'+b.dataset.sup,{method:'DELETE'});liste()}catch(e){toast(esc(e.message))}})}catch(e){c.querySelector('#esL').innerHTML='<p class="ko">'+esc(e.message)+'</p>'}};
  c.querySelector('#esF').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(f.size>20*1048576){toast('Fichier trop lourd (20 Mo maximum).');return}
    toast('Envoi…',2500);try{await api('/espace',{method:'POST',body:{nom:f.name,mime:f.type||'application/octet-stream',b64:await blobB64(f)},delai:180000});toast('✔ Fichier rangé dans ton espace.');liste()}catch(x){toast(esc(x.message))}};
  liste()}

/* ── barre compacte des membres ──────────────────────────────────────── */
function majBarre(){
  if(!connecte()||!cache.moi){B.classList.remove('on');return}
  const autres=cache.membres.filter(m=>m.id!==cache.moi.id).sort((a,b)=>(b.enLigne-a.enLigne)||(b.vu-a.vu));
  const nonLus=cache.canaux.reduce((s,k)=>s+(k.nonLus||0),0),montres=autres.slice(0,3);
  B.innerHTML=(montres.length?montres.map(m=>`<span class="tb" title="${esc(m.nom)}">${avatar(m,24)}<i class="${m.enLigne?'on':''}"></i><b>${esc(prenomDe(m))}</b></span>`).join('')
    +(autres.length>3?`<b style="font-size:11px;color:var(--doux)">+${autres.length-3}</b>`:''):`<span class="tb">${avatar(cache.moi,24)}<b>${cache.moi.role==='proprietaire'?'Inviter':'Team'}</b></span>`)
    +(nonLus?`<span class="nb">${nonLus>99?'99+':nonLus}</span>`:'');
  B.setAttribute('aria-label','Ma team'+(nonLus?', '+nonLus+' message(s) non lu(s)':''));
  B.classList.toggle('on',!V.classList.contains('on'))}
function annoncerArrivees(){const vus=new Set(M.lire('teamVus',[])),nouveaux=cache.membres.filter(m=>m.id!==cache.moi.id&&!vus.has(m.id));
  if(vus.size&&nouveaux.length)toast('👋 '+nouveaux.map(m=>esc(m.nom)).join(', ')+(nouveaux.length>1?' ont rejoint':' a rejoint')+' la team.');
  M.ecrire('teamVus',cache.membres.map(m=>m.id))}
let suivi=null;
function demarrerSuivi(){clearInterval(suivi);if(!connecte())return;
  const tic=async()=>{if(document.hidden||canalOuvert)return;const avant=cache.canaux.reduce((s,k)=>s+(k.nonLus||0),0);
    try{await rafraichir();const apres=cache.canaux.reduce((s,k)=>s+(k.nonLus||0),0);if(apres>avant&&!V.classList.contains('on'))toast('💬 Nouveau message dans ta team.',3500)}catch(e){}};
  tic();suivi=setInterval(tic,20000)}

/* ── compte propriétaire créé à l'installation (étape sécurité) ──────── */
window.addEventListener('clipia:compte-cree',async e=>{const d=e.detail||{};if(connecte()||!okEmail(d.email)||!(E.pc.url&&E.pc.jeton))return;
  try{const j=await api('/proprietaire',{method:'POST',serveur:E.pc.url,body:{email:d.email,nom:E.profil.prenom||'',motDePasse:d.motDePasse}});retenirSession(j,E.pc.url);toast('👑 Ton compte de la team est créé : invite qui tu veux depuis le bouton en haut à droite.')}catch(x){}});

/* ── réglages ────────────────────────────────────────────────────────── */
if(typeof majReglages==='function'){const _mr=majReglages;majReglages=function(){const r=_mr.apply(this,arguments);try{const p=document.getElementById('pReglages');if(p&&!p.querySelector('#rTeam')){
  const d=document.createElement('div');d.innerHTML=`<h3>Team</h3><button class="btn p" id="rTeam">👥 Ma team : comptes, invitations, discussion</button>${window.BoiteGmail?'<button class="btn" id="rGmail">📧 Boîte Gmail de Clipia (connexion)</button>':''}`;
  const h=p.querySelector('h1');if(h&&h.nextElementSibling)h.nextElementSibling.after(d);else p.prepend(d);
  d.querySelector('#rTeam').onclick=ouvrirTeam;const g=d.querySelector('#rGmail');if(g)g.onclick=()=>BoiteGmail.ouvrir()}}catch(e){}return r}}

window.Team={ouvrir:ouvrirTeam,connecte,moi:()=>TM().moi,api};
/* lien d'invitation ouvert dans l'appli : …/app/#rejoindre=<serveur>&code=<code> */
{const inv=lireInvitation(location.hash);if(inv)setTimeout(()=>ecranRejoindre(inv),600)}
window.addEventListener('hashchange',()=>{const inv=lireInvitation(location.hash);if(inv)ecranRejoindre(inv)});
if(connecte())demarrerSuivi();
})();
