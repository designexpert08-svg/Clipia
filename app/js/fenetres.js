'use strict';
/* Clipia X10 — discussions écrites avec Clipia et chaque agent, fichiers joints, tiroir des agents
   et bouton retour.
   · Accueil : la grille d'applications laisse la place à une discussion avec Clipia.
   · Tiroir des agents (étiquette « Agents » à gauche) : nom + fonction de chacun.
   · Toucher un agent = sa fenêtre de discussion (texte + images, photos, 3D, vidéos, tout fichier).
   · Retour (flèche ou bouton du téléphone) : ferme la fenêtre ou revient à l'accueil ; à l'accueil,
     « Voulez-vous quitter Clipia ? ». */
(()=>{
if(typeof E==='undefined'||typeof boucle!=='function')return;
/* Au démarrage : Clipia est l'interlocutrice principale, et elle répond toujours à voix haute. */
if(E.agentActif){E.agentActif='';try{sauver()}catch(e){}}
if(!E.voixActive){E.voixActive=true;try{sauver()}catch(e){}}
const $q=(s,r=document)=>r.querySelector(s);
const ESC=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DPR=Math.min(2,window.devicePixelRatio||1);

/* ── qui est qui ─────────────────────────────────────────────────────────── */
const fonction=a=>{if(!a)return'Elle dirige toute l\'équipe';const r=String(a.role||'').split(/[:.]/)[0].trim();return r.length>38?r.split(' ').slice(0,5).join(' ')+'…':r};
const qui=id=>id==='clipia'||!id?{id:'clipia',nom:'Clipia',fonction:fonction(null),agent:null}:(a=>a?{id:a.id,nom:a.nom,fonction:fonction(a),agent:a}:null)(E.agents.find(x=>x.id===id));

/* ── styles ──────────────────────────────────────────────────────────────── */
const css=document.createElement('style');
css.textContent=`
#accPanneau{display:none!important}
.fil{display:flex;flex-direction:column;min-height:0;flex:1}
.fil .msgs{flex:1;min-height:0;overflow-y:auto;padding:12px 12px 6px 30px;display:flex;flex-direction:column;gap:8px;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;user-select:text;-webkit-user-select:text}
.fil .bul{max-width:86%;padding:9px 12px;border-radius:16px;font-size:15px;line-height:1.42;white-space:pre-wrap;word-wrap:break-word}
.fil .bul.moi{align-self:flex-end;background:linear-gradient(135deg,#6d4dff,#3a7bff);color:#fff;border-bottom-right-radius:5px}
.fil .bul.elle{align-self:flex-start;background:#161a44;border:1px solid var(--bord);color:#eef0ff;border-bottom-left-radius:5px}
.fil .bul.sys{align-self:center;background:none;border:1px dashed var(--bord);color:var(--doux);font-size:13px}
.fil .bul.att{align-self:flex-start;color:var(--cyan);font-size:13px;background:none}
.fil .pj{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;align-items:flex-start}
.fil .pj>*{border-radius:10px;max-width:180px}
.fil .pj img{max-height:160px;object-fit:cover;display:block}
.fil .pj video{max-height:180px;display:block}
.fil .pj .doc{display:flex;gap:6px;align-items:center;padding:6px 9px;background:#0007;font-size:12.5px;max-width:220px;overflow:hidden}
.fil .pj .doc b{font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fil .vide{margin:auto;text-align:center;color:var(--doux);font-size:14px;padding:20px}
.fil .compo{flex:none;padding:8px 10px calc(8px + var(--bas,0px));border-top:1px solid var(--bord);background:#080a1cf2}
.fil .prets{display:flex;gap:6px;overflow-x:auto;padding-bottom:6px}
.fil .prets:empty{display:none}
.fil .pret{position:relative;flex:none;width:58px;height:58px;border-radius:10px;background:#161a44;border:1px solid var(--bord);display:flex;align-items:center;justify-content:center;font-size:22px;overflow:hidden}
.fil .pret img,.fil .pret video{width:100%;height:100%;object-fit:cover}
.fil .pret button{position:absolute;top:1px;right:1px;width:20px;height:20px;border-radius:50%;border:0;background:#000b;color:#fff;font-size:12px;line-height:20px;padding:0}
.fil .ligne{display:flex;gap:8px;align-items:flex-end}
.fil textarea{flex:1;min-height:42px;max-height:130px;resize:none;border-radius:21px;border:1px solid var(--bord);background:#11143a;color:#fff;padding:10px 14px;font:inherit;font-size:15px;line-height:1.35}
.fil .ligne button{flex:none;width:42px;height:42px;border-radius:50%;border:1px solid var(--bord);background:#161a44;color:#fff;font-size:19px}
.fil .ligne button.env{background:var(--grad);border:0}
#v-accueil .fil{pointer-events:auto;background:linear-gradient(180deg,#0b0e2aee,#080a1cf7);border-top:1px solid var(--bord);border-radius:26px 26px 0 0;overflow:hidden}
#fenAg{position:fixed;inset:0;z-index:60;background:#070920;display:flex;flex-direction:column;transform:translateX(100%);transition:transform .25s ease}
#fenAg.on{transform:none}
#fenAg header{flex:none;display:flex;align-items:center;gap:10px;padding:calc(var(--haut,0px) + 8px) 12px 8px;border-bottom:1px solid var(--bord);background:#0b0e2a}
#fenAg header canvas{width:46px;height:46px;flex:none}
#fenAg header .id{flex:1;min-width:0}
#fenAg header .id b{display:block;font-size:17px}
#fenAg header .id span{display:block;font-size:12.5px;color:var(--doux);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.retour{flex:none;width:40px;height:40px;border-radius:50%;border:1px solid var(--bord);background:#161a44;color:#fff;font-size:20px;line-height:1}
#retourVue{position:fixed;left:10px;top:calc(var(--haut,0px) + 8px);z-index:12;display:none}
body.hors-accueil #retourVue{display:block}
body.hors-accueil #v-parler header.h,body.hors-accueil .vue .plein>h1:first-child{padding-left:50px}
#tiroirAg{position:fixed;left:0;top:0;bottom:calc(var(--tab) + var(--bas));width:214px;z-index:40;transform:translateX(-100%);transition:transform .25s ease;
 background:linear-gradient(180deg,#0b0e2afa,#080a1cf7);border-right:1px solid var(--bord);overflow-y:auto;padding:calc(var(--haut,0px) + 10px) 8px 10px;-webkit-overflow-scrolling:touch;box-shadow:8px 0 30px #0009}
#tiroirAg.on{transform:none}
#tiroirAg h4{margin:2px 6px 8px;font-size:12px;letter-spacing:2px;color:var(--doux);text-transform:uppercase}
#tiroirAg .ta{display:flex;align-items:center;gap:9px;padding:6px;border-radius:14px;cursor:pointer;-webkit-tap-highlight-color:transparent}
#tiroirAg .ta:active,#tiroirAg .ta.on{background:#7c5cff26}
#tiroirAg .ta canvas{width:44px;height:44px;flex:none}
#tiroirAg .ta.parle canvas{filter:drop-shadow(0 0 8px var(--c,#7c5cff))}
#tiroirAg .ta div{min-width:0}
#tiroirAg .ta b{display:block;font-size:14px}
#tiroirAg .ta span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:11.5px;line-height:1.3;color:var(--doux)}
#tiroirAg .sep{height:1px;background:var(--bord);margin:6px 8px}
#etiqAg{position:fixed;left:0;top:42%;z-index:41;border:1px solid var(--bord);border-left:0;border-radius:0 12px 12px 0;background:linear-gradient(180deg,#6d4dff,#3a7bff);color:#fff;
 writing-mode:vertical-rl;transform:rotate(180deg);padding:12px 5px;font:600 12px system-ui,sans-serif;letter-spacing:2px;box-shadow:0 0 18px #6d4dff66;transition:left .25s ease}
#tiroirAg.on+#etiqAg{left:214px}
#voileAg{position:fixed;inset:0;z-index:39;background:#0006;display:none}
#voileAg.on{display:block}
#quitter{position:fixed;inset:0;z-index:90;background:#000a;display:none;align-items:center;justify-content:center;padding:24px}
#quitter.on{display:flex}
#quitter div{background:#11143a;border:1px solid var(--bord);border-radius:20px;padding:20px;max-width:320px;width:100%;text-align:center}
#quitter p{font-size:17px;margin:0 0 16px}
#quitter button{width:46%;margin:0 2%;padding:11px;border-radius:14px;border:1px solid var(--bord);background:#161a44;color:#fff;font-size:15px}
#quitter button.p{background:var(--grad);border:0}
#fenAg .reg{flex:1;overflow-y:auto;padding:14px 14px 30px}
#fenAg .reg label{display:block;font-size:13px;color:var(--doux);margin:14px 0 5px}
#fenAg .reg input,#fenAg .reg textarea{width:100%;box-sizing:border-box;border-radius:12px;border:1px solid var(--bord);background:#11143a;color:#fff;padding:10px 12px;font:inherit;font-size:15px}
#fenAg .reg textarea{min-height:190px;resize:vertical;line-height:1.4}
#fenAg .reg .lc{display:flex;gap:8px;align-items:flex-start;padding:7px 9px;border-radius:10px;background:#161a44;margin:5px 0;font-size:13.5px}
#fenAg .reg .lc span{flex:1}#fenAg .reg .lc button{border:0;background:none;color:var(--doux);font-size:15px}
#fenAg .reg .act{display:flex;gap:8px;margin-top:18px}
#fenAg .reg .act button{flex:1;padding:12px;border-radius:14px;border:1px solid var(--bord);background:#161a44;color:#fff;font-size:15px}
#fenAg .reg .act button.p{background:var(--grad);border:0}
#cChat{position:fixed;inset:0;z-index:58;background:#070920;display:flex;flex-direction:column;transform:translateX(100%);transition:transform .25s ease}
#cChat.on{transform:none}
#cChat header{flex:none;display:flex;align-items:center;gap:10px;padding:calc(var(--haut,0px) + 8px) 12px 10px;border-bottom:1px solid var(--bord);background:#0b0e2a}
#cChat header b{font-size:19px;flex:1}
#cChat .liste{flex:1;overflow-y:auto}
#cChat .conv{display:flex;align-items:center;gap:11px;padding:10px 14px;border-bottom:1px solid #ffffff0d;cursor:pointer}
#cChat .conv:active{background:#7c5cff1f}
#cChat .conv canvas,#cChat .conv .ic{width:50px;height:50px;flex:none}
#cChat .conv .ic{border-radius:50%;background:var(--grad);display:flex;align-items:center;justify-content:center;font-size:24px}
#cChat .conv .t{flex:1;min-width:0}
#cChat .conv .t b{display:block;font-size:15.5px}
#cChat .conv .t small{display:block;color:var(--cyan);font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#cChat .conv .t span{display:block;color:var(--doux);font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#cChat .conv .d{text-align:right;font-size:11.5px;color:var(--doux)}
.nonlu:empty{display:none!important}
.nonlu{display:inline-block;min-width:20px;height:20px;border-radius:10px;background:#25d366;color:#04210f;font:700 12px/20px system-ui,sans-serif;text-align:center;padding:0 5px;margin-top:4px}
#tiroirAg .chatb{display:flex;align-items:center;gap:8px;width:100%;margin:0 0 8px;padding:9px 10px;border-radius:12px;border:0;background:var(--grad);color:#fff;font-size:14px;font-weight:600}
#tiroirAg .ta .nonlu{margin:0 0 0 auto;flex:none}
#etiqAg .nonlu{writing-mode:horizontal-tb;transform:rotate(180deg);margin:6px 0 0;min-width:16px;height:16px;font-size:10px;line-height:16px}
/* Parler : quand du texte s'affiche, la sphère monte et le texte a son propre espace */
body.sphere-haut #v-parler .espace{flex:0 0 26dvh}
body.sphere-haut #v-parler .sous{flex:1 1 auto;padding-left:30px!important;background:linear-gradient(180deg,#0b0e2ad9,#080a1cee);border-top:1px solid var(--bord);border-radius:22px 22px 0 0;padding-top:12px}
body.sphere-haut #v-parler .sous .elle{font-size:17px;text-align:left}
`;
document.head.append(css);

/* ── fichiers joints ─────────────────────────────────────────────────────── */
const EXT3D=/\.(glb|gltf|obj|stl|fbx|ply|3mf|usdz|blend|dae|3ds)$/i;
const TEXTE=/^text\/|json|xml|javascript|csv|markdown|yaml|svg/i,EXTT=/\.(txt|md|csv|json|xml|html?|css|js|ts|py|java|c|cpp|h|sh|yml|yaml|ini|log|sql|svg|srt|vtt)$/i;
const genre=f=>/^image\//.test(f.type)?'image':/^video\//.test(f.type)?'video':/^audio\//.test(f.type)?'audio':EXT3D.test(f.name)?'3d':(TEXTE.test(f.type)||EXTT.test(f.name))?'texte':/pdf/.test(f.type)?'pdf':'fichier';
const ICONE={image:'🖼',video:'🎬',audio:'🎵','3d':'🧊',texte:'📄',pdf:'📕',fichier:'📎'};
const taille=n=>n>1e6?(n/1e6).toFixed(1)+' Mo':Math.max(1,Math.round(n/1e3))+' Ko';
const vignette=f=>new Promise(res=>{const u=URL.createObjectURL(f),i=new Image();i.onload=()=>{const k=Math.min(1,240/Math.max(i.width,i.height)),c=document.createElement('canvas');
  c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);c.getContext('2d').drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);try{res(c.toDataURL('image/jpeg',.72))}catch(e){res('')}};i.onerror=()=>{URL.revokeObjectURL(u);res('')};i.src=u});
const lireTexte=f=>f.size>2e6?Promise.resolve(''):f.text().then(t=>t.slice(0,30000)).catch(()=>'');
function mesure(f){if(!/^(video|audio)\//.test(f.type))return Promise.resolve(null);return new Promise(res=>{const u=URL.createObjectURL(f),m=document.createElement(/^video/.test(f.type)?'video':'audio');
  m.preload='metadata';m.onloadedmetadata=()=>{const d={duree:Math.round(m.duration||0),l:m.videoWidth||0,h:m.videoHeight||0};URL.revokeObjectURL(u);res(d)};m.onerror=()=>{URL.revokeObjectURL(u);res(null)};m.src=u})}

/* ── fils de discussion, un par interlocuteur, gardés dans le téléphone ───── */
const FILS=M.lire('fils',{});const garder=()=>{for(const k in FILS)FILS[k]=FILS[k].slice(-60);M.ecrire('fils',FILS)};
const SESSION=new Map();
const nonLus=id=>(FILS[id]||[]).filter(m=>m.nl).length;
const totalNonLus=()=>Object.keys(FILS).reduce((n,k)=>n+nonLus(k),0);
const vus=new Set();   // fils affichés à l'écran en ce moment
function lire(id){let m=false;(FILS[id]||[]).forEach(x=>{if(x.nl){delete x.nl;m=true}});if(m){garder();majBadges()}}
const heure=t=>{if(!t)return'';const d=new Date(t),j=new Date();return d.toDateString()===j.toDateString()?d.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):d.toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit'})};
const FILS_MONTES=new Map();   // fichiers de cette session (lecture plein format)

function monterFil(racine,id){
  const p=qui(id);if(!p)return;
  racine.innerHTML=`<div class="fil"><div class="msgs"></div><div class="compo"><div class="prets"></div><div class="ligne">
    <button class="joindre" aria-label="Joindre des fichiers">📎</button><textarea rows="1" placeholder="Écris à ${ESC(p.nom)}…" enterkeyhint="send"></textarea><button class="env" aria-label="Envoyer">➤</button>
    <input type="file" multiple hidden></div></div></div>`;
  const msgs=$q('.msgs',racine),prets=$q('.prets',racine),zone=$q('textarea',racine),inp=$q('input[type=file]',racine);
  let attente=[];   // {f,g,v}
  const fil=()=>FILS[p.id]||(FILS[p.id]=[]);
  FILS_MONTES.set(p.id,()=>rendre());
  function pjHtml(l){return l&&l.length?'<div class="pj">'+l.map(x=>{const s=SESSION.get(x.k);
    if(x.g==='image'&&(s||x.v))return `<img src="${ESC(s||x.v)}" alt="${ESC(x.nom)}" data-k="${ESC(x.k||'')}">`;
    if(x.g==='video'&&s)return `<video src="${ESC(s)}" controls playsinline preload="metadata"></video>`;
    if(x.g==='audio'&&s)return `<audio src="${ESC(s)}" controls></audio>`;
    return `<span class="doc">${ICONE[x.g]||'📎'} <b>${ESC(x.nom)}</b> <small>${ESC(x.t||'')}</small></span>`}).join('')+'</div>':''}
  function rendre(){const l=fil();msgs.innerHTML=l.length?l.map(m=>`<div class="bul ${m.de}">${ESC(m.t||'')}${pjHtml(m.f)}${(m.cr||[]).map(c=>`<div class="cr" data-cr="${ESC(c)}"></div>`).join('')}</div>`).join(''):
    `<div class="vide">${p.id==='clipia'?'Parle à Clipia par écrit, ou joins des images, photos, vidéos, modèles 3D ou documents.':'Discute avec <b>'+ESC(p.nom)+'</b> ('+ESC(p.fonction)+').<br>Tu peux joindre tous tes fichiers.'}</div>`;
    msgs.querySelectorAll('.cr').forEach(async d=>{try{if(typeof carte==='function')d.replaceWith(await carte(d.dataset.cr))}catch(e){}});
    msgs.scrollTop=msgs.scrollHeight;if(racine.isConnected&&racine.offsetParent!==null&&!document.hidden)lire(p.id)}
  function majPrets(){prets.innerHTML=attente.map((a,i)=>`<div class="pret">${a.g==='image'&&a.u?`<img src="${a.u}">`:a.g==='video'&&a.u?`<video src="${a.u}" muted></video>`:ICONE[a.g]}<button data-i="${i}" aria-label="Retirer">✕</button></div>`).join('')}
  prets.onclick=e=>{const b=e.target.closest('button[data-i]');if(!b)return;const a=attente.splice(+b.dataset.i,1)[0];if(a&&a.u&&!a.garde)URL.revokeObjectURL(a.u);majPrets()};
  $q('.joindre',racine).onclick=()=>inp.click();
  inp.onchange=()=>{for(const f of inp.files){const g=genre(f);attente.push({f,g,u:/^(image|video)$/.test(g)?URL.createObjectURL(f):''})}inp.value='';majPrets();zone.focus()};
  const ajuste=()=>{zone.style.height='auto';zone.style.height=Math.min(zone.scrollHeight,130)+'px'};zone.oninput=ajuste;
  zone.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!/Android|iPhone/i.test(navigator.userAgent)){e.preventDefault();envoyer()}};
  $q('.env',racine).onclick=()=>envoyer();
  let occupe=false;
  async function envoyer(){
    const texte=zone.value.trim();if((!texte&&!attente.length)||occupe)return;occupe=true;
    const pieces=attente;attente=[];majPrets();zone.value='';ajuste();
    const f=[],blocs=[];
    for(const a of pieces){const k=Math.random().toString(36).slice(2);if(a.u){SESSION.set(k,a.u);a.garde=true}else if(/^(audio)$/.test(a.g))SESSION.set(k,URL.createObjectURL(a.f));
      const x={k,nom:a.f.name,g:a.g,t:taille(a.f.size)};if(a.g==='image')x.v=await vignette(a.f);f.push(x);
      const me=await mesure(a.f);let d=`[Fichier joint : « ${a.f.name} » — ${a.g}, ${a.f.type||'type inconnu'}, ${x.t}${me&&me.duree?', '+me.duree+' s':''}${me&&me.l?', '+me.l+'×'+me.h:''}]`;
      if(a.g==='texte'){const t=await lireTexte(a.f);if(t)d+='\nContenu :\n'+t}
      else if(a.g==='image')d+=' (image reçue par la personne : décris ce que tu peux faire avec, ou demande-lui ce qu\'elle montre si tu ne peux pas la voir)';
      blocs.push(d)}
    fil().push({de:'moi',t:texte,f,h:Date.now()});garder();rendre();
    const att=document.createElement('div');att.className='bul att';att.textContent='⏳ '+p.nom+' réfléchit…';msgs.append(att);msgs.scrollTop=msgs.scrollHeight;
    const entree=[texte||'Voici des fichiers.',...blocs].join('\n\n');
    const hist=fil().slice(-11,-1).map(m=>({role:m.de==='moi'?'user':'assistant',content:(m.t||'')+(m.f&&m.f.length?' ['+m.f.map(x=>x.nom).join(', ')+']':'')}));
    const avant=E.agentActif,prefAvant=E.moteurPref;E.agentActif=p.agent?p.agent.id:'';
    if(p.agent&&p.agent.moteur&&p.agent.moteur!=='auto')E.moteurPref=p.agent.moteur;
    try{try{stopParole()}catch(e){}
      const vx=typeof voixEff==='function'?voixEff():{};
      const r=await boucle({agent:p.agent,entree,historique:hist,profondeur:0,etape:m=>{att.textContent='⏳ '+m},voix:vx});
      const rep=r.texte||(r.creations&&r.creations.length?'C\'est fait.':'Je n\'ai rien à répondre.');
      const loin=document.hidden||!racine.isConnected||racine.offsetParent===null;
      if(E.voixActive&&!loin){try{parler(rep,vx)}catch(e){}}   // la voix part en même temps que le texte
      fil().push({de:'elle',t:rep,cr:r.creations||[],h:Date.now(),nl:loin||undefined});garder();rendre();majBadges();
      if(document.hidden)envoyerNotif(p.id,rep);
    }catch(e){fil().push({de:'sys',t:e.message||'Erreur inconnue.',h:Date.now()});garder();rendre()}
    finally{E.moteurPref=prefAvant;if(!$q('#fenAg.on'))E.agentActif=avant;occupe=false}
  }
  rendre();
}

/* ── accueil : la discussion avec Clipia remplace la grille d'applications ─── */
const acc=document.getElementById('v-accueil');
if(acc&&!document.getElementById('accFil')){const d=document.createElement('div');d.id='accFil';d.style.cssText='flex:1;min-height:0;display:flex';acc.append(d);monterFil(d,'clipia')}

/* ── fenêtre d'un agent ──────────────────────────────────────────────────── */
const fen=document.createElement('section');fen.id='fenAg';fen.setAttribute('aria-modal','true');document.body.append(fen);
let ouvertId=null,avantFen='';
function ouvrirAgent(id){const p=qui(id);if(!p)return;fermerTiroir(false);
  if(!ouvertId){avantFen=E.agentActif||'';pousser()}
  ouvertId=p.id;E.agentActif=p.agent?p.agent.id:'';try{sauver()}catch(e){}
  fen.innerHTML=`<header><button class="retour" aria-label="Retour">←</button><canvas data-av="${ESC(p.id)}"></canvas><div class="id"><b>${ESC(p.nom)}</b><span>${ESC(p.fonction)}</span></div>
    ${window.MACHINES&&(p.id==='clipia'||(p.agent&&p.agent.equipe==='startup'))?'<button class="retour" data-m aria-label="Sa machine">🖥</button>':''}<button class="retour" data-reg aria-label="Configurer">⚙</button></header><div class="corps" style="flex:1;min-height:0;display:flex"></div>`;
  const c=$q('canvas',fen);c.width=c.height=Math.round(46*DPR);try{Avatars.attacher(c,p.id)}catch(e){}
  $q('.retour',fen).onclick=()=>history.back();
  const m=$q('[data-m]',fen);if(m)m.onclick=()=>{try{MACHINES.voir(p.id)}catch(e){}};
  $q('[data-reg]',fen).onclick=()=>reglerAgent(p.id);
  monterFil($q('.corps',fen),p.id);requestAnimationFrame(()=>fen.classList.add('on'));majTiroir(true)}
function fermerAgent(){if(!ouvertId)return false;ouvertId=null;enReglage=false;fen.classList.remove('on');E.agentActif=avantFen;try{sauver()}catch(e){}try{stopParole()}catch(e){}setTimeout(()=>{if(!ouvertId)fen.innerHTML=''},300);majTiroir(true);return true}

/* ── configurer un agent : fonction, consignes (prompt), leçons apprises ─── */
let enReglage=false;
function reglerAgent(id){const p=qui(id);if(!p)return;const c=$q('.corps',fen);if(!c)return;enReglage=true;pousser();
  const a=p.agent,role=a?a.role||'':'Assistante personnelle, elle dirige toute l\'équipe',ins=a?a.instructions||'':E.promptClipia||'',lc=(a?a.lecons:E.leconsClipia)||[];
  c.innerHTML=`<div class="reg"><b style="font-size:17px">Configurer ${ESC(p.nom)}</b>
   ${a?`<label>Sa fonction (affichée sous son nom)</label><input id="rgRole" value="${ESC(role)}" maxlength="160">`:''}
   <label>${a?'Son rôle exact (prompt) : ce qu\'il est, ce qu\'il fait, comment il travaille':'Tes consignes permanentes pour Clipia (prompt)'}</label>
   <textarea id="rgIns" placeholder="Ex : Tu es développeur web senior. Tu fabriques des sites rapides, beaux et accessibles…">${ESC(ins)}</textarea>
   <label>Ce qu'${a?'il':'elle'} a appris en travaillant (${lc.length})</label>
   <div id="rgLc">${lc.length?lc.map((x,i)=>`<div class="lc"><span>${ESC(x)}</span><button data-i="${i}" aria-label="Oublier">✕</button></div>`).join(''):'<p class="aide" style="font-size:13px;color:var(--doux)">Rien pour l\'instant. Au fil du travail, '+(a?'il':'elle')+' note ici ses leçons pour se perfectionner.</p>'}</div>
   <div class="act"><button data-annule>Annuler</button><button class="p" data-ok>Enregistrer</button></div></div>`;
  const oubli=[];
  $q('#rgLc',c).onclick=e=>{const b=e.target.closest('button[data-i]');if(!b)return;oubli.push(+b.dataset.i);b.parentElement.remove()};
  $q('[data-annule]',c).onclick=()=>history.back();
  $q('[data-ok]',c).onclick=()=>{const t=$q('#rgIns',c).value.trim();const garde=l=>(l||[]).filter((_,i)=>!oubli.includes(i));
    if(a){const r=$q('#rgRole',c).value.trim();if(r)a.role=r;a.instructions=t;a.lecons=garde(a.lecons)}else{E.promptClipia=t;E.leconsClipia=garde(E.leconsClipia)}
    try{sauver()}catch(e){}try{UI.majAgents()}catch(e){}sig='';toast('Configuration de '+p.nom+' enregistrée.');history.back()}}
function quitterReglage(){if(!enReglage)return false;enReglage=false;if(ouvertId){const id=ouvertId;const c=$q('.corps',fen);if(c)monterFil(c,id);const s=$q('header .id span',fen);const p=qui(id);if(s&&p)s.textContent=p.fonction}return true}

/* ── Clipia Chat : toutes les discussions, comme une messagerie ───────────── */
const cc=document.createElement('section');cc.id='cChat';document.body.append(cc);
function apercu(id){const l=FILS[id]||[];const m=l[l.length-1];if(!m)return{t:'',h:0};return{t:(m.de==='moi'?'Toi : ':'')+(m.t||((m.f||[]).length?'📎 '+m.f.map(x=>x.nom).join(', '):'')),h:m.h||0}}
function rendreChat(){if(!cc.classList.contains('on'))return;
  const gens=[qui('clipia'),...E.agents.map(a=>qui(a.id))].filter(Boolean).map(p=>Object.assign(p,apercu(p.id),{n:nonLus(p.id)}));
  gens.sort((a,b)=>(b.n-a.n)||(b.h-a.h)||(a.id==='clipia'?-1:b.id==='clipia'?1:0));
  const g=window.EQUIPE&&EQUIPE.groupe?EQUIPE.groupe():null,dg=g&&g.length?g[g.length-1]:null;
  cc.innerHTML=`<header><button class="retour" aria-label="Retour">←</button><b>Clipia Chat</b></header><div class="liste">
   ${window.EQUIPE&&EQUIPE.ouvrirGroupe?`<div class="conv" data-groupe><div class="ic">👥</div><div class="t"><b>Team Clipia</b><small>Le groupe de toute l'équipe</small><span>${ESC(dg?dg.de+' : '+dg.texte:'Aucun message')}</span></div></div>`:''}
   ${gens.map(p=>`<div class="conv" data-id="${ESC(p.id)}"><canvas data-av="${ESC(p.id)}"></canvas><div class="t"><b>${ESC(p.nom)}</b><small>${ESC(p.fonction)}</small><span>${ESC(p.t||'Commencer la discussion')}</span></div><div class="d">${heure(p.h)}${p.n?'<br><span class="nonlu">'+p.n+'</span>':''}</div></div>`).join('')}</div>`;
  cc.querySelectorAll('canvas[data-av]').forEach(c=>{c.width=c.height=Math.round(50*DPR);try{Avatars.attacher(c,c.dataset.av)}catch(e){}});
  $q('.retour',cc).onclick=()=>history.back()}
cc.addEventListener('click',e=>{const x=e.target.closest('.conv');if(!x)return;if(x.hasAttribute('data-groupe')){try{EQUIPE.ouvrirGroupe()}catch(er){}return}ouvrirAgent(x.dataset.id)});
function ouvrirChat(){fermerTiroir(false);if(!cc.classList.contains('on')){cc.classList.add('on');pousser()}rendreChat()}
function fermerChat(){if(!cc.classList.contains('on'))return false;cc.classList.remove('on');return true}

/* ── notifications : un agent a besoin de la personne ───────────────────── */
function envoyerNotif(id,texte){const p=qui(id)||qui('clipia');const court=String(texte).slice(0,300);
  let ok=false;try{if(NATIF){const r=NATIF.action('notifier',JSON.stringify({id:p.id,titre:p.nom+' · Clipia Chat',texte:court}));ok=r==='ok';if(r==='permission')toast('Autorise les notifications de Clipia pour être prévenu par tes agents.')}}catch(e){}
  if(!ok&&'Notification' in window){const go=()=>{try{const n=new Notification(p.nom+' · Clipia Chat',{body:court,tag:'clipia-'+p.id});n.onclick=()=>{window.focus();ouvrirAgent(p.id)}}catch(e){}};
    if(Notification.permission==='granted')go();else if(Notification.permission!=='denied')Notification.requestPermission().then(x=>{if(x==='granted')go()}).catch(()=>{})}}
function notifier(id,texte){const p=qui(id)||qui('clipia');const l=FILS[p.id]||(FILS[p.id]=[]);
  const visible=ouvertId===p.id&&!document.hidden;
  l.push({de:'elle',t:texte,h:Date.now(),nl:visible?undefined:true});garder();
  const r=FILS_MONTES.get(p.id);if(r)try{r()}catch(e){}
  majBadges();rendreChat();
  if(!visible){envoyerNotif(p.id,texte);if(!document.hidden)try{toast('💬 '+p.nom+' : '+String(texte).slice(0,90))}catch(e){}}}
function majBadges(){try{majBadges2()}catch(e){}}
function majBadges2(){const n=totalNonLus();etq.innerHTML='AGENTS'+(n?'<span class="nonlu">'+n+'</span>':'');
  tir.querySelectorAll('.ta').forEach(x=>{const k=nonLus(x.dataset.id),b=x.querySelector('.nonlu');if(k){if(b)b.textContent=k;else x.insertAdjacentHTML('beforeend','<span class="nonlu">'+k+'</span>')}else if(b)b.remove()});
  const cb=tir.querySelector('.chatb .nonlu');if(cb)cb.textContent=n||'';rendreChat()}
window.__clipiaAgent=id=>{try{NATIF&&NATIF.agentEnAttente()}catch(e){}if(qui(id))ouvrirAgent(id)};

/* ── tiroir des agents + étiquette ───────────────────────────────────────── */
const tir=document.createElement('nav');tir.id='tiroirAg';tir.setAttribute('aria-label','Agents');
const etq=document.createElement('button');etq.id='etiqAg';etq.textContent='AGENTS';etq.setAttribute('aria-label','Ouvrir la liste des agents');
const voile=document.createElement('div');voile.id='voileAg';
document.body.append(voile,tir,etq);
let sig='';
function majTiroir(force){const eq=E.agents.filter(a=>a.equipe==='startup'),autres=E.agents.filter(a=>a.equipe!=='startup');
  const s=JSON.stringify([ouvertId,eq.map(a=>a.id+a.nom+a.role),autres.map(a=>a.id+a.nom+a.role)]);if(s===sig&&!force)return;sig=s;
  const it=p=>`<div class="ta ${ouvertId===p.id?'on':''}" data-id="${ESC(p.id)}" style="--c:${ESC((Avatars.COULEURS||{})[p.id]||'#7c5cff')}"><canvas data-av="${ESC(p.id)}"></canvas><div><b>${ESC(p.nom)}</b><span>${ESC(p.fonction)}</span></div></div>`;
  tir.innerHTML='<button class="chatb">💬 Clipia Chat <span class="nonlu" style="margin-left:auto"></span></button><h4>Ton équipe</h4>'+it(qui('clipia'))+'<div class="sep"></div>'+eq.map(a=>it(qui(a.id))).join('')+(autres.length?'<div class="sep"></div>'+autres.map(a=>it(qui(a.id))).join(''):'');
  tir.querySelectorAll('canvas[data-av]').forEach(c=>{c.width=c.height=Math.round(44*DPR);try{Avatars.attacher(c,c.dataset.av)}catch(e){}});
  $q('.chatb',tir).onclick=()=>ouvrirChat();majBadges()}
function ouvrirTiroir(){majTiroir();tir.classList.add('on');voile.classList.add('on');pousser()}
function fermerTiroir(retour){if(!tir.classList.contains('on'))return false;tir.classList.remove('on');voile.classList.remove('on');if(retour!==false)return true;return true}
etq.onclick=()=>tir.classList.contains('on')?history.back():ouvrirTiroir();
voile.onclick=()=>history.back();
let appui=null,long=false;
tir.addEventListener('pointerdown',e=>{const x=e.target.closest('.ta');if(!x)return;long=false;clearTimeout(appui);appui=setTimeout(()=>{long=true;if(window.MACHINES)MACHINES.voir(x.dataset.id)},650)});
['pointerup','pointercancel','pointerleave'].forEach(t=>tir.addEventListener(t,()=>clearTimeout(appui)));
tir.addEventListener('scroll',()=>clearTimeout(appui),{passive:true});
tir.addEventListener('click',e=>{if(e.target.closest('.chatb'))return;const x=e.target.closest('.ta');if(!x||long)return;ouvrirAgent(x.dataset.id)});
setInterval(()=>{majTiroir();const id=E.parle?(E.agentActif||'clipia'):'';tir.querySelectorAll('.ta').forEach(x=>x.classList.toggle('parle',x.dataset.id===id))},1000);

/* l'ancienne barre fixe laisse la place au tiroir */
const ancienne=document.getElementById('barreAg');if(ancienne)ancienne.remove();document.body.classList.remove('avec-barre-ag');
window.BarreAgents={maj:()=>majTiroir(true)};

/* ── retour : flèche + bouton du téléphone ───────────────────────────────── */
const fleche=document.createElement('button');fleche.id='retourVue';fleche.className='retour';fleche.textContent='←';fleche.setAttribute('aria-label','Retour');document.body.append(fleche);
fleche.onclick=()=>history.back();
const vueOn=()=>{const v=document.querySelector('.vue.on');return v?v.id.slice(2):'accueil'};
const dlg=document.createElement('div');dlg.id='quitter';dlg.innerHTML='<div><p>Voulez-vous quitter Clipia ?</p><button data-r="non" class="p">Non</button><button data-r="oui">Oui</button></div>';document.body.append(dlg);
let gardes=0;
function pousser(){try{history.pushState({clipia:++gardes},'')}catch(e){}}
const _cv=changerVue;
changerVue=function(v){const r=_cv.apply(this,arguments);document.body.classList.toggle('hors-accueil',v!=='accueil');if(v!=='parler')document.body.classList.remove('sphere-haut');if(v!=='accueil'&&!(history.state&&history.state.vue))try{history.pushState({clipia:++gardes,vue:1},'')}catch(e){}return r};
window.addEventListener('popstate',()=>{
  if(dlg.classList.contains('on')){dlg.classList.remove('on');return}
  if(fermerTiroir())return;
  if(quitterReglage())return;
  if(fermerAgent())return;
  if(fermerChat())return;
  if(document.querySelector('.feuille.on')){try{fermerTout()}catch(e){}pousser();return}
  if(vueOn()!=='accueil'){_cv('accueil');document.body.classList.remove('hors-accueil');return}
  dlg.classList.add('on');pousser()});
dlg.onclick=e=>{const b=e.target.closest('button');if(!b)return;dlg.classList.remove('on');
  if(b.dataset.r==='oui'){let ok=false;try{ok=NATIF&&NATIF.action('quitter','')==='ok'}catch(er){}
    if(!ok){gardes=0;try{history.go(-(history.length-1))}catch(er){}try{toast('Appuie encore sur retour pour fermer Clipia.')}catch(er){}}}};
pousser();

/* ── Parler : le texte ne recouvre plus la sphère ────────────────────────── */
if(typeof afficher==='function'){const _af=afficher;afficher=async function(o){const r=await _af.apply(this,arguments);
  const s=document.getElementById('sous');document.body.classList.toggle('sphere-haut',!!(s&&s.textContent.trim()));return r}}

window.Fenetres={ouvrirAgent,fermerAgent,ouvrirTiroir,monterFil,notifier,ouvrirChat,reglerAgent};
majBadges();
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;if(ouvertId)lire(ouvertId);else if(vueOn()==='accueil')lire('clipia')});
setTimeout(()=>{try{const a=NATIF&&NATIF.agentEnAttente&&NATIF.agentEnAttente();if(a&&qui(a))ouvrirAgent(a)}catch(e){}},600);
})();
