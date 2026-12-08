'use strict';
/* Clipia X10.1 mobile — interface : sphère 3D, voix, onglets, assistant de démarrage */

/* ═══ SPHÈRE 3D ═════════════════════════════════════════════════════════════ */
const cv=$('#scene'),cx=cv.getContext('2d');let W=0,H=0,DPR=1;
const NP=900,PTS=[];{const g=Math.PI*(3-Math.sqrt(5));for(let i=0;i<NP;i++){const y=1-2*(i+.5)/NP,r=Math.sqrt(1-y*y),t=g*i;PTS.push([Math.cos(t)*r,y,Math.sin(t)*r,Math.random()])}}
let _lw=0;function dim(){if(innerWidth===_lw&&W)return;_lw=innerWidth;DPR=Math.min(devicePixelRatio||1,2.5);W=innerWidth;H=innerHeight;cv.width=W*DPR;cv.height=H*DPR;cx.setTransform(DPR,0,0,DPR,0,0)}
addEventListener('resize',dim);dim();
const S3={rot:0,tx:.25,ty:0,vx:0,vy:0,amp:0,vit:1};
/* bleu = au repos ; rose et anneaux verts = Clipia écoute, parle ou travaille */
/* bleu = au repos · orange = écoute · violet et bleu profond = réfléchit · rose et anneaux verts = parle */
const COUL={calme:[150,130,255],ecoute:[255,140,120],travail:[125,70,255],parle:[240,100,210]};let coul=[150,130,255],actif=0;
const ANN={calme:[150,130,255],ecoute:[255,140,120],travail:[40,70,210],parle:[60,220,150]};let annC=[150,130,255];
/* pointes : la sphère se hérisse en cônes (voix captée ou réflexion) */
const LOBES=Array.from({length:9},(_,i)=>({a:i*2.4,b:Math.acos(1-2*(i+.5)/9),v:.3+Math.random()*.7,p:Math.random()*6.28}));let pique=0;
const modeSphere=()=>E.ecoute?'ecoute':(E.occupe||E.creation)?'travail':E.parle?'parle':'calme';
/* ═══ VISAGE DES AGENTS : quand on parle à un agent, la sphère prend son visage ═══
   Mêmes couleurs et mêmes animations que la sphère ; yeux qui clignent, bouche
   ovale qui s'ouvre quand il parle, son emblème et son nom au-dessus. */
const EMBLEME_DEF={codeur:'💻',illustrateur:'🎨',compositeur:'🎵',realisateur:'🎬',chef:'🧭',conseil:'💡',psychologue:'🌿',coach:'🔥',conteur:'📖',professeur:'🎓'};
const emblemeAgent=a=>(a&&(a.emoji||EMBLEME_DEF[a.id]))||'✨';
const VIS={cl:-1,proch:1500,bou:0};
function visageAgent(X,Y,base,m,t,ag){
  if(VIS.cl<0&&t>VIS.proch){VIS.cl=t;VIS.proch=t+1800+Math.random()*3600}
  let lid=1;if(VIS.cl>=0){const p=(t-VIS.cl)/190;if(p>=1)VIS.cl=-1;else lid=Math.max(.08,Math.abs(1-2*p))}
  let lx=Math.sin(t/1700)*.22,ly=.05;if(m==='travail'){lx=Math.cos(t/380)*.45;ly=-.4+Math.sin(t/380)*.18}else if(m==='ecoute'){lx*=.3;ly=0}
  const ouv=m==='parle'?.25+.75*Math.abs(Math.sin(t/95))*Math.abs(Math.sin(t/240+1)):0;VIS.bou+=(ouv-VIS.bou)*.35;
  const iris=(ag&&ag.yeux)||'#3a2a8c';
  cx.save();cx.shadowColor='rgba(0,0,0,.35)';cx.shadowBlur=base*.06;
  [-1,1].forEach(sg=>{const ex=X+sg*base*.34,ey=Y-base*.1,w=base*.17,h=base*.21*lid;
    cx.fillStyle='#fff';cx.beginPath();cx.ellipse(ex,ey,w,Math.max(1.5,h),0,0,6.283);cx.fill();
    if(lid>.35){cx.shadowBlur=0;const px=ex+lx*w*.45,py=ey+ly*h*.45;cx.fillStyle=iris;cx.beginPath();cx.ellipse(px,py,w*.62,h*.66,0,0,6.283);cx.fill();
      cx.fillStyle='#0d0b22';cx.beginPath();cx.ellipse(px,py,w*.34,h*.38,0,0,6.283);cx.fill();
      cx.fillStyle='#fff';cx.beginPath();cx.arc(px-w*.22,py-h*.25,w*.17,0,6.283);cx.fill();cx.beginPath();cx.arc(px+w*.18,py+h*.18,w*.08,0,6.283);cx.fill();cx.shadowBlur=base*.06}
    else{cx.strokeStyle='#2a1640';cx.lineWidth=Math.max(1.5,base*.025);cx.beginPath();cx.arc(ex,ey-h,w*.8,.25*Math.PI,.75*Math.PI);cx.stroke()}});
  cx.shadowBlur=0;
  // joues
  [-1,1].forEach(sg=>{cx.fillStyle='rgba(255,120,170,.38)';cx.beginPath();cx.ellipse(X+sg*base*.55,Y+base*.16,base*.11,base*.065,0,0,6.283);cx.fill()});
  // bouche
  const my=Y+base*.33;cx.lineCap='round';
  if(m==='parle'||VIS.bou>.05){const w=base*.13,h=base*(.04+.13*VIS.bou);cx.fillStyle='#3b0d33';cx.beginPath();cx.ellipse(X,my,w,h,0,0,6.283);cx.fill();
    cx.fillStyle='#ff7fa8';cx.beginPath();cx.ellipse(X,my+h*.45,w*.6,h*.4,0,0,6.283);cx.fill()}
  else if(m==='ecoute'){cx.fillStyle='#3b0d33';cx.beginPath();cx.ellipse(X,my,base*.055,base*.065,0,0,6.283);cx.fill()}
  else if(m==='travail'){cx.strokeStyle='#3b0d33';cx.lineWidth=Math.max(2,base*.035);cx.beginPath();for(let k=0;k<=12;k++){const xx=X-base*.12+k*base*.02,yy=my+Math.sin(k*1.1+t/160)*base*.018;k?cx.lineTo(xx,yy):cx.moveTo(xx,yy)}cx.stroke()}
  else{cx.strokeStyle='#3b0d33';cx.lineWidth=Math.max(2,base*.04);cx.beginPath();cx.arc(X,my-base*.09,base*.13,.2*Math.PI,.8*Math.PI);cx.stroke()}
  // emblème et nom
  const bob=Math.sin(t/500)*base*.03;cx.font=`${Math.round(base*.42)}px system-ui,"Apple Color Emoji","Noto Color Emoji",sans-serif`;cx.textAlign='center';cx.textBaseline='middle';
  const nom=(ag&&ag.nom)||'';cx.font=`800 ${Math.max(14,Math.round(base*.24))}px system-ui,sans-serif`;const cn=window.Avatars?Avatars.rgb(ag):[150,120,255];cx.shadowColor=`rgba(${cn[0]},${cn[1]},${cn[2]},.95)`;cx.shadowBlur=base*.14;cx.fillStyle='#f4f2ff';
  cx.fillText(nom,X,Y-base*1.42+bob);cx.restore();
}
function dessiner(t){
  const m=modeSphere(),agA=E.agentActif?E.agents.find(a=>a.id===E.agentActif):null,cA=agA&&window.Avatars?Avatars.rgb(agA):null,c=(m==='calme'&&cA)||COUL[m];for(let i=0;i<3;i++)coul[i]+=(c[i]-coul[i])*.06;actif+=((m==='calme'?0:1)-actif)*.06;const ca2=cA&&m!=='parle'?cA:ANN[m];for(let i=0;i<3;i++)annC[i]+=(ca2[i]-annC[i])*.06;const ann=annC.map(Math.round);const actA=cA?Math.max(actif,.75):actif;if(document.body.classList.contains('agent-on')!==!!agA)document.body.classList.toggle('agent-on',!!agA);
  const piqueV=m==='ecoute'?.2+E.niveau*.75:m==='travail'?.8+.3*Math.sin(t/420):0;pique+=(piqueV-pique)*.15;
  const DIR=LOBES.map((l,k)=>{const a=l.a+t/1000*l.v*.6,bb=l.b+.4*Math.sin(t/1700+l.p),f=m==='ecoute'?Math.max(0,Math.sin(t/(110+k*23)+l.p))*(.5+E.niveau):(.5+.5*Math.sin(t/(260+k*41)+l.p));return[Math.sin(bb)*Math.cos(a),Math.cos(bb),Math.sin(bb)*Math.sin(a),f]});
  const vit=m==='travail'?2.8:m==='ecoute'?1.5:m==='parle'?1.2:.55;S3.vit+=(vit-S3.vit)*.05;
  let amp=m==='ecoute'?.05+E.niveau*.12:m==='parle'?.06+.05*Math.abs(Math.sin(t/140))*Math.abs(Math.sin(t/330+1)):m==='travail'?.04*Math.sin(t/180):.015*Math.sin(t/1200);
  S3.amp+=(amp-S3.amp)*.18;S3.rot+=.004*S3.vit;S3.tx+=S3.vy;S3.ty+=S3.vx;S3.vx*=.94;S3.vy*=.94;S3.tx+=(.25-S3.tx)*.01;
  const accOn=document.getElementById('v-accueil').classList.contains('on')||document.body.classList.contains('sphere-haut');S3.ty2=(S3.ty2===undefined?.34:S3.ty2)+((accOn?.145:.34)-(S3.ty2===undefined?.34:S3.ty2))*.12;S3.sc=(S3.sc||1)+((accOn?.62:1)-(S3.sc||1))*.12;const base=Math.min(W,H*.6)*.29*S3.sc*(1+S3.amp),X=W/2,Y=H*S3.ty2;cx.clearRect(0,0,W,H);
  const [r,g,b]=coul.map(Math.round);const gr=cx.createRadialGradient(X,Y,base*.2,X,Y,base*2.3);gr.addColorStop(0,`rgba(${r},${g},${b},.30)`);gr.addColorStop(.5,`rgba(${r},${g},${b},.08)`);gr.addColorStop(1,'rgba(8,10,28,0)');cx.fillStyle=gr;cx.fillRect(0,0,W,H);
  /* Clipia en personne à la place de la sphère (les autres agents gardent leur sphère et leur visage) */
  if(!agA&&window.ClipiaVisage&&ClipiaVisage.utilisable()){if(!document.getElementById('intro'))ClipiaVisage.dessiner(cx,X,Y+base*(accOn?.18:.32),base*(accOn?2.25:1.75)/270,performance.now(),{mode:m,orbes:accOn?6:8,fluide:accOn?0:2});requestAnimationFrame(dessiner);return}
  const ca=Math.cos(S3.rot+S3.ty),sa=Math.sin(S3.rot+S3.ty),cb=Math.cos(S3.tx),sb=Math.sin(S3.tx),out=[];
  for(let i=0;i<NP;i++){const p=PTS[i],w=1+S3.amp*1.4*Math.sin(t/260+p[0]*5+p[1]*4+(m==='parle'?p[2]*6:0))+(pique>.01?pique*DIR.reduce((acc,d)=>{const q=p[0]*d[0]+p[1]*d[1]+p[2]*d[2];return q>0?acc+Math.pow(q,14)*d[3]*1.05:acc},0):0),x0=p[0]*w,y0=p[1]*w,z0=p[2]*w,x=x0*ca+z0*sa,z=-x0*sa+z0*ca;out.push([x,y0*cb-z*sb,y0*sb+z*cb,p[3]])}
  out.sort((a,b)=>a[2]-b[2]);
  for(const p of out){const f=1/(1.9-p[2]*.62),l=(p[2]+1)/2,s=(1.2+p[3]*1.8)*f*(base/110)*(.6+l*.8);cx.fillStyle=`rgba(${Math.min(255,r+Math.round(l*60))},${Math.min(255,g+Math.round(l*50))},${Math.min(255,b+20)},${.18+l*.8})`;cx.beginPath();cx.arc(X+p[0]*base*f*1.08,Y+p[1]*base*f*1.08,Math.max(.5,s),0,6.283);cx.fill()}
  [[.34,.5,1],[.22,-.9,-1],[.42,1.7,1]].forEach((q,k)=>{cx.save();cx.translate(X,Y);cx.rotate(S3.rot*q[2]*.8+q[1]);cx.scale(1,q[0]);cx.strokeStyle=`rgba(${ann[0]},${ann[1]},${ann[2]},${.28-k*.05+actA*.45})`;cx.lineWidth=1.3+actA*.9;cx.setLineDash(actA>.5?[]:[2,7]);cx.beginPath();cx.arc(0,0,base*(1.32+k*.08),0,6.283);cx.stroke();cx.restore()});
  if(m==='ecoute'||m==='parle'||m==='travail'){cx.strokeStyle=`rgba(${ann[0]},${ann[1]},${ann[2]},.4)`;cx.lineWidth=2;for(let k=0;k<3;k++){const ph=((t/900)+k/3)%1;cx.globalAlpha=1-ph;cx.beginPath();cx.arc(X,Y,base*(1.1+ph*.9),0,6.283);cx.stroke()}cx.globalAlpha=1}
  cx.setLineDash([]);{const ag=E.agentActif?E.agents.find(a=>a.id===E.agentActif):null;if(ag)visageAgent(X,Y,base,m,t,ag)}
  requestAnimationFrame(dessiner);
}
requestAnimationFrame(dessiner);
let _dp=null;
cv.addEventListener('pointerdown',e=>{_dp={x:e.clientX,y:e.clientY,t:Date.now(),m:false}});
cv.addEventListener('pointermove',e=>{if(!_dp)return;const dx=e.clientX-_dp.x,dy=e.clientY-_dp.y;if(Math.abs(dx)+Math.abs(dy)>8)_dp.m=true;S3.vx+=dx*.00018;S3.vy+=dy*.00018;_dp.x=e.clientX;_dp.y=e.clientY});
cv.addEventListener('pointerup',()=>{if(_dp&&!_dp.m&&Date.now()-_dp.t<500){if($('#v-parler').classList.contains('on'))basculeConv();else if($('#v-accueil').classList.contains('on')){changerVue('parler');if(!E.conversation)basculeConv()}}_dp=null});

/* ═══ PETITS OUTILS D'INTERFACE ═════════════════════════════════════════════ */
const majEtat=(t,type)=>{$('#etatTexte').textContent=t;$('#point').className='point'+(type?' '+type:'')};
let _toast;function toast(h,ms=4500){const t=$('#toast');t.innerHTML=h;t.classList.add('on');clearTimeout(_toast);_toast=setTimeout(()=>t.classList.remove('on'),ms)}
const ouvrirLien=u=>{if(NATIF&&NATIF.ouvrirLien)NATIF.ouvrirLien(u);else window.open(u,'_blank','noopener')};
function ouvrir(s){$('#voile').classList.add('on');$(s).classList.add('on')}
function fermerTout(){$('#voile').classList.remove('on');$$('.feuille').forEach(f=>f.classList.remove('on'))}
$('#voile').addEventListener('click',fermerTout);
function libre(html,binder){$('#libreContenu').innerHTML=html;if(binder)binder($('#libreContenu'));ouvrir('#feuilleLibre')}
const ICO={image:'🖼',musique:'🎵',video:'🎬',code:'💻',app:'🧩'};

/* ═══ CARTES DE CRÉATION ════════════════════════════════════════════════════ */
async function carte(id){
  const c=typeof id==='string'?await BD.lire(id):id;if(!c)return document.createElement('span');
  const d=document.createElement('div');d.className='cc';const u=urlDe(c.blob);let tete='';
  if(c.type==='image')tete=`<img src="${u}" alt="${esc(c.titre)}">`;
  else if(c.type==='musique')tete=`<audio controls src="${u}"></audio>`;
  else if(c.type==='video')tete=`<video controls playsinline src="${u}"></video>`;
  else tete=`<div style="padding:14px;font-size:30px;text-align:center">${c.type==='app'?esc((c.meta&&c.meta.icone)||'🧩'):'💻'}</div>`;
  d.innerHTML=tete+`<div class="pied"><b>${esc(c.titre)}</b>${c.type==='code'||c.type==='app'?'<button data-a="ouvrir">▶ Ouvrir</button>':c.type==='image'?'<button data-a="ouvrir">⛶</button>':''}<button data-a="sauver">⬇ Enregistrer</button><button data-a="partager">↗</button></div>`;
  d.addEventListener('click',async e=>{const a=e.target.dataset&&e.target.dataset.a;if(!a)return;
    if(a==='ouvrir')visualiser(c);
    if(a==='sauver')sauverCreation(c);
    if(a==='partager'){const r=await enregistrerSiBesoin(c);partager(c,r&&r.id)}});
  return d;
}
const _enreg={};
async function enregistrerSiBesoin(c){if(_enreg[c.id])return _enreg[c.id];const r=await enregistrer(c);if(r.ok)_enreg[c.id]=r;return r}
async function sauverCreation(c){
  const r=await enregistrerSiBesoin(c);
  if(!r.ok){toast('<span class="ko">'+esc(r.erreur)+'</span>');return}
  toast('✓ Enregistré : <b>'+esc(r.chemin)+'</b>'+(r.natif?' <button class="btn mini" id="tOuvrir" style="display:inline-flex;margin-left:8px">Ouvrir</button>':''),7000);
  const o=$('#tOuvrir');if(o)o.onclick=()=>NATIF.ouvrirFichier(r.id);
}
let _visu=null;
async function visualiser(c){
  _visu=c;$('#visuTitre').textContent=c.titre;const corps=$('#visuCorps');corps.innerHTML='';
  if(c.type==='code'||c.type==='app'){
    const t=await c.blob.text();
    if(/html?$/.test((c.meta&&c.meta.ext)||'')||/^\s*<(!doctype|html)/i.test(t)){const f=document.createElement('iframe');f.setAttribute('sandbox','allow-scripts allow-forms allow-modals allow-pointer-lock');f.srcdoc=t;corps.appendChild(f)}
    else{const p=document.createElement('pre');p.textContent=t;corps.appendChild(p)}
  }else if(c.type==='image'){corps.innerHTML=`<img src="${urlDe(c.blob)}" style="flex:1;min-height:0;object-fit:contain;background:#000">`}
  else if(c.type==='video'){corps.innerHTML=`<video controls autoplay playsinline src="${urlDe(c.blob)}" style="flex:1;min-height:0;background:#000"></video>`}
  else corps.innerHTML=`<div style="padding:24px"><audio controls autoplay src="${urlDe(c.blob)}" style="width:100%"></audio></div>`;
  $('#visu').classList.add('on');
}
$('#visuFermer').onclick=()=>{$('#visu').classList.remove('on');$('#visuCorps').innerHTML=''};
$('#visuSauver').onclick=()=>_visu&&sauverCreation(_visu);

/* ═══ CONVERSATION ══════════════════════════════════════════════════════════ */
const zone=$('#zone'),sous=$('#sous');
const IDEES=['Crée une image d\'un dragon en néon','Compose une musique lofi','Code-moi un jeu de serpent','Fais un clip sur l\'espace','Crée une équipe d\'agents pour mon projet'];
$('#idees').innerHTML=IDEES.map(t=>`<span class="idee">${esc(t)}</span>`).join('');
$('#idees').addEventListener('click',e=>{if(e.target.classList.contains('idee'))demander(e.target.textContent)});
async function afficher({moi='',elle='',sys='',etape='',creations=[]}={}){
  sous.innerHTML='';
  const add=(cl,t)=>{const d=document.createElement('div');d.className=cl;d.textContent=t;sous.appendChild(d)};
  if(moi)add('moi',moi);if(elle)add('elle',elle);
  for(const id of creations){sous.appendChild(await carte(id))}
  if(etape)add('etape','⏳ '+etape);if(sys)add('sys',sys);
  sous.scrollTop=sous.scrollHeight;$('#idees').style.display=(E.messages.length||moi||elle||sys||etape)?'none':'flex';
}
const majMoteur=()=>{const p=moteursPrets()[0];const m=MOTEURS[p];$('#moteurAff').textContent=(E.agentActif?'🧩 '+((E.agents.find(a=>a.id===E.agentActif)||{}).nom||'')+' · ':'')+m.court+(p==='libre'?' (limité)':'')};
const nettoyerParole=t=>t.replace(/```[\s\S]*?```/g,' ').replace(/https?:\/\/\S+/g,' ').replace(/[*_#`>]/g,'').replace(/\s+/g,' ').trim();

const agentActif=()=>E.agentActif?E.agents.find(a=>a.id===E.agentActif):null;
function voixEff(opts){const a=agentActif(),va=voixAgent(a),vo=(opts&&opts.voix)||{};return{nom:vo.nom||va.nom||'',vitesse:vo.vitesse||va.vitesse||E.vitesse,hauteur:vo.hauteur||va.hauteur||1,style:vo.style||va.style||'',narration:!!vo.narration}}
async function demander(texte,opts){
  texte=(texte||'').trim();if(!texte||E.occupe)return;const vx=voixEff(opts);
  /* Le moteur choisi dans la catégorie ou sur l'agent passe devant pour cette
     demande seulement ; les autres restent en secours. */
  E.moteurPref=(opts&&opts.moteur&&opts.moteur!=='auto')?opts.moteur:'';
  stopParole();arreterEcoute();E.occupe=true;zone.value='';ajuste();
  afficher({moi:texte,etape:'Clipia réfléchit…'});majEtat('Clipia réfléchit…','att');
  definirInfo(m=>afficher({moi:texte,etape:m||'Clipia réfléchit…'}));
  try{
    const r=await traiter(texte,m=>{E.creation=true;afficher({moi:texte,etape:m});majEtat(m.slice(0,40),'att')},vx);
    E.creation=false;
    const rep=r.texte||(r.creations.length?'C\'est fait.':'Je n\'ai rien à répondre.');
    E.messages.push({role:'user',contenu:texte},{role:'assistant',contenu:rep,cr:r.creations});sauver();
    const dire=!!(rep&&(E.voixActive||(opts&&opts.voix)));
    E.occupe=false;if(dire)parler(rep,vx);   // la voix part en même temps que le texte s'affiche
    await afficher({moi:texte,elle:rep,creations:r.creations,sys:r.moteur==='libre'&&moteursPrets()[0]!=='libre'?'':''});
    if(!E.parle)majEtat('Prête');majMoteur();
    if(r.creations.length&&M.lire('autoSave',!!NATIF)){for(const id of r.creations){const c=await BD.lire(id);if(c)await enregistrerSiBesoin(c)}toast('✓ Enregistré dans <b>Téléchargements/Clipia</b>')}
    if(!dire&&E.conversation)relancerEcoute();
  }catch(e){
    E.occupe=false;E.creation=false;afficher({moi:texte,sys:e.message||'Erreur inconnue.'});majEtat('Erreur','off');
    if(moteursPrets()[0]==='libre'&&!M.lire('conseilCle',false)){M.ecrire('conseilCle',true);setTimeout(()=>changerVue('reglages'),900)}
  }finally{definirInfo(null);E.occupe=false;E.creation=false}
}

/* ═══ VOIX ══════════════════════════════════════════════════════════════════ */
const synth=window.speechSynthesis;let voixDispo=[];
function remplirVoix(l,auto){const sel=$('#voix');if(!sel)return;sel.innerHTML=l.map(v=>`<option value="${esc(v.nom)}">${esc(v.nom)} (${esc(v.langue)})</option>`).join('');if(E.voixNom&&l.some(v=>v.nom===E.voixNom))sel.value=E.voixNom;else if(l[0]){E.voixNom=l[0].nom;sel.value=E.voixNom}const a=$('#aideVoix');if(a)a.textContent=l.length?l.length+' voix française(s) disponible(s).':'Aucune voix française : Réglages Android → Langues → Synthèse vocale.'}
let chargerVoix=()=>{if(!synth)return;let l=synth.getVoices().filter(v=>/^fr/i.test(v.lang));if(!l.length)l=synth.getVoices();voixDispo=l;remplirVoix(l.map(v=>({nom:v.name,langue:v.lang})))};
if(synth){synth.onvoiceschanged=()=>chargerVoix()}
const finParole=()=>{E.parle=false;if(E.guet){E.guet=false;try{NATIF.annulerEcoute()}catch(e){}}majEtat('Prête');if(E.conversation)relancerEcoute()};
/* Mots de la personne : « stop » coupe la parole, « Clipia » la réveille. */
const motsDe=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9' -]+/g,' ').trim();
const estStop=t=>{const m=motsDe(t);return m.split(/\s+/).length<=4&&/\b(stop|stoppe|stopper|arrete|arretez|arrete toi|tais toi|taisez vous|silence|chut|ca suffit|tais-toi)\b/.test(m)};
function entendu(t){const m=motsDe(t);
  if(estStop(t)){stopParole();E.parle=false;majEtat('Prête');if(E.conversation)relancerEcoute();return true}
  if(/^(ok |hey |he |eh |dis )?(clipia|clip ia|klipia|clipya)$/.test(m)){parler('Oui, je t\'écoute.',Object.assign(voixEff(),{force:true}));return true}
  const reste=String(t).trim().replace(/^(?:ok|hey|hé|he|eh|dis)?[\s,]*(?:clipia|clip ia|klipia|clipya)[\s,.!?:]+/i,'');
  if(reste!==String(t).trim()&&reste.length>1){demander(reste);return true}
  return false}
const guetter=()=>{if(!NATIF||!E.parle||!E.conversation||E.guet||!NATIF.guetter)return;E.guet=true;try{NATIF.guetter()}catch(e){E.guet=false}};
let parler=(t,vx)=>{if(!synth){finParole();return}vx=vx||{};synth.cancel();arreterEcoute();const u=new SpeechSynthesisUtterance(nettoyerParole(t));const v=voixDispo.find(x=>x.name===(vx.nom||E.voixNom));if(v){u.voice=v;u.lang=v.lang}else u.lang='fr-FR';u.rate=vx.vitesse||E.vitesse;u.pitch=vx.hauteur||1;u.onstart=()=>{E.parle=true;majEtat('Clipia parle…','att')};u.onend=finParole;u.onerror=finParole;synth.speak(u)};
let stopParole=()=>{if(synth)synth.cancel();E.parle=false};
const Reco=window.SpeechRecognition||window.webkitSpeechRecognition;let reco=null,recoOn=false,arretVoulu=false;
function creerReco(){if(!Reco)return null;const r=new Reco();r.lang='fr-FR';r.continuous=false;r.interimResults=true;
  r.onstart=()=>{recoOn=true;E.ecoute=true;majMode();majEtat('Je t\'écoute…','att')};
  r.onresult=ev=>{let f='',i2='';for(let i=0;i<ev.results.length;i++){const t=ev.results[i][0].transcript;if(ev.results[i].isFinal)f+=t;else i2+=t}zone.value=(f||i2).trim();afficher({moi:zone.value});E.niveau=.5};
  r.onerror=ev=>{recoOn=false;E.ecoute=false;majMode();if(ev.error==='not-allowed'||ev.error==='service-not-allowed'){E.conversation=false;majMode();afficher({sys:'Le micro est bloqué : autorise-le puis réessaie.'});majEtat('Micro refusé','off')}else if(ev.error==='no-speech'){majEtat('Prête');if(E.conversation)relancerEcoute()}else majEtat('Prête')};
  r.onend=()=>{recoOn=false;E.ecoute=false;majMode();const t=zone.value.trim();if(!arretVoulu&&t){if(!entendu(t))demander(t)}else if(!arretVoulu&&E.conversation)relancerEcoute();else majEtat('Prête');arretVoulu=false};return r}
let demarrerEcoute=()=>{if(!Reco){afficher({sys:'La dictée n\'est pas disponible ici : utilise Chrome ou l\'application Android.'});return}if(recoOn)return;stopParole();if(!reco)reco=creerReco();zone.value='';try{reco.start()}catch(e){}};
let arreterEcoute=()=>{if(reco&&recoOn){arretVoulu=true;try{reco.stop()}catch(e){}}};
const relancerEcoute=()=>{if(!E.conversation||E.occupe)return;setTimeout(()=>{if(E.conversation&&!E.occupe&&!E.ecoute&&!E.parle)demarrerEcoute()},350)};
function majMode(){$('#bMicro').classList.toggle('on',E.conversation||E.ecoute);$('#modeTexte').textContent=E.conversation?'Conversation vocale active — touche pour arrêter':'Touche Clipia ou le micro : conversation vocale continue'}
/* Toucher la sphère (ou le micro) : elle se met à écouter ; toucher encore : elle s'éteint, même si elle parlait. */
function basculeConv(){if(E.conversation||E.parle||E.ecoute){E.conversation=false;majMode();arreterEcoute();stopParole();E.parle=false;majEtat('Prête');return}
  E.conversation=true;majMode();demarrerEcoute()}
$('#bMicro').onclick=basculeConv;
$('#bClavier').onclick=()=>{$('#saisie').classList.toggle('on');if($('#saisie').classList.contains('on'))zone.focus()};
$('#bEnvoi').onclick=()=>demander(zone.value);
zone.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();demander(zone.value)}});
function ajuste(){zone.style.height='auto';zone.style.height=Math.min(zone.scrollHeight,120)+'px'}zone.addEventListener('input',ajuste);
const majMuet=()=>{$('#bMuet').textContent=E.voixActive?'🔊':'🔇'};
$('#bMuet').onclick=()=>{E.voixActive=!E.voixActive;sauver();majMuet();if(!E.voixActive)stopParole()};
$('#moteurAff').onclick=()=>changerVue('reglages');
$('#bHist').onclick=async()=>{const h=$('#hist');h.innerHTML='';if(!E.messages.length)h.innerHTML='<p class="aide">Rien pour l\'instant.</p>';for(const m of E.messages){const d=document.createElement('div');d.className='m '+(m.role==='user'?'moi':'elle');d.textContent=m.contenu;h.appendChild(d);for(const id of(m.cr||[]))h.appendChild(await carte(id))}ouvrir('#feuilleHist')};

/* application Android : voix du téléphone */
if(NATIF){
  window.__clipiaVoix={
    debut(){if(E.guet)return;E.ecoute=true;majMode();majEtat('Je t\'écoute…','att')},
    niveau(v){E.niveau=Math.max(0,Math.min(1,(v+2)/12))},
    partiel(t){if(E.guet){if(estStop(t)){E.guet=false;try{NATIF.annulerEcoute()}catch(e){}stopParole();E.parle=false;majEtat('Prête');if(E.conversation)relancerEcoute()}return}zone.value=t;afficher({moi:t})},
    final(t){const x=(t||'').trim();if(E.guet){E.guet=false;if(estStop(x)){stopParole();E.parle=false;majEtat('Prête');if(E.conversation)relancerEcoute()}else if(E.parle)setTimeout(guetter,300);return}
      E.ecoute=false;E.niveau=0;majMode();zone.value=x;if(x){if(!entendu(x))demander(x)}else if(E.conversation)relancerEcoute();else majEtat('Prête')},
    erreur(code){if(E.guet){E.guet=false;if(E.parle)setTimeout(guetter,600);return}E.ecoute=false;E.niveau=0;majMode();
      if(code==='not-allowed'){E.conversation=false;majMode();afficher({sys:'Le micro est refusé : autorise le microphone pour Clipia dans les réglages Android de l\'application.'});majEtat('Micro refusé','off')}
      else if(code==='indisponible'){E.conversation=false;majMode();afficher({sys:'La reconnaissance vocale n\'est pas installée : installe « Services vocaux Google » depuis le Play Store.'});majEtat('Prête')}
      else if(code==='reseau'){afficher({sys:'La dictée a besoin d\'Internet.'});majEtat('Prête')}
      else{majEtat('Prête');if(E.conversation)relancerEcoute()}},
    paroleDebut(){const deja=E.parle;E.parle=true;majEtat('Clipia parle…','att');if(!deja&&E.conversation)setTimeout(guetter,800)},paroleFin(){finParole()}
  };
  demarrerEcoute=()=>{if(E.ecoute)return;zone.value='';try{NATIF.stopParole();NATIF.ecouter()}catch(e){}};
  arreterEcoute=()=>{try{NATIF.stopEcoute()}catch(e){}E.ecoute=false;E.niveau=0;majMode()};
  parler=(t,vx)=>{vx=vx||{};if(!E.voixActive&&!vx.force){finParole();return}try{NATIF.reglerVitesse(vx.vitesse||E.vitesse);NATIF.reglerHauteur(vx.hauteur||1);NATIF.choisirVoix(vx.nom||E.voixNom||'');NATIF.parler(nettoyerParole(t))}catch(e){finParole()}};
  stopParole=()=>{try{NATIF.stopParole()}catch(e){}E.parle=false};
  chargerVoix=()=>{let l=[];try{l=JSON.parse(NATIF.listeVoix()||'[]')}catch(e){}remplirVoix(l)};
  if(synth){synth.onvoiceschanged=null;try{synth.cancel()}catch(e){}}
  addEventListener('clipia-voix-prete',()=>chargerVoix());
}
chargerVoix();

/* ═══ ONGLETS ═══════════════════════════════════════════════════════════════ */
function changerVue(v){
  $$('.vue').forEach(x=>x.classList.toggle('on',x.id==='v-'+v));$$('nav.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));fermerTout();
  if(v==='creer')majCreer();if(v==='agents')majAgents();if(v==='reglages')majReglages();if(window.VUES&&VUES[v])VUES[v]();
}
$$('nav.tabs button').forEach(b=>b.onclick=()=>changerVue(b.dataset.v));


/* ═══ OPTIONS DE VOIX (ateliers et agents) ══════════════════════════════════ */
function listeVoixNoms(){try{if(NATIF)return JSON.parse(NATIF.listeVoix()||'[]')}catch(e){}return voixDispo.map(v=>({nom:v.name,langue:v.lang}))}
function blocVoix(v={},{narration=false}={}){
  const l=listeVoixNoms(),vit=v.vitesse||E.vitesse||1,hau=v.hauteur||1;
  return `<div data-bv="bloc"><h3>🎙 Voix et façon de parler</h3>
  ${narration?`<div class="carte-m ${v.narration===false?'':'on'}" data-bv="narr"><span class="r"></span><div><b>Narration parlée dans la vidéo</b><span>La voix lit le texte de chaque scène (application Android).</span></div></div>`:''}
  <div class="champ"><label>Voix</label><select data-bv="nom"><option value="">Voix par défaut</option>${l.map(x=>`<option value="${esc(x.nom)}" ${x.nom===v.nom?'selected':''}>${esc(x.nom)}</option>`).join('')}</select></div>
  <div class="champ"><label>Vitesse <span data-bv="vv">${Number(vit).toFixed(2)}</span>×</label><input type="range" data-bv="vitesse" min="0.6" max="1.5" step="0.05" value="${vit}" style="width:100%;accent-color:#7c5cff"></div>
  <div class="champ"><label>Hauteur, grave ↔ aiguë <span data-bv="hv">${Number(hau).toFixed(2)}</span></label><input type="range" data-bv="hauteur" min="0.6" max="1.5" step="0.05" value="${hau}" style="width:100%;accent-color:#7c5cff"></div>
  <label>Façon de parler</label><div class="rang champ" data-bv="styles">${STYLES_VOIX.map(x=>`<span class="choix ${v.style===x?'on':''}" data-st="${esc(x)}">${esc(x)}</span>`).join('')}</div>
  <div class="champ"><input type="text" data-bv="style" placeholder="ou décris : « comme un présentateur radio »" value="${esc(v.style||'')}"></div>
  <button class="btn" data-bv="test" type="button">🔊 Écouter cette voix</button></div>`;
}
function lireBlocVoix(r){const q=k=>r.querySelector('[data-bv="'+k+'"]');const n=q('narr');return{nom:q('nom').value,vitesse:parseFloat(q('vitesse').value)||1,hauteur:parseFloat(q('hauteur').value)||1,style:q('style').value.trim(),narration:n?n.classList.contains('on'):false}}
function bindBlocVoix(r){
  const q=k=>r.querySelector('[data-bv="'+k+'"]');
  q('vitesse').oninput=e=>q('vv').textContent=Number(e.target.value).toFixed(2);q('hauteur').oninput=e=>q('hv').textContent=Number(e.target.value).toFixed(2);
  $$('[data-st]',r).forEach(c=>c.onclick=()=>{const on=!c.classList.contains('on');$$('[data-st]',r).forEach(x=>x.classList.remove('on'));if(on){c.classList.add('on');q('style').value=c.dataset.st}else q('style').value=''});
  const n=q('narr');if(n)n.onclick=()=>n.classList.toggle('on');
  q('test').onclick=()=>{const v=lireBlocVoix(r);v.force=true;parler('Bonjour ! Voici ma voix, ma vitesse et ma façon de parler.',v)};
}

/* ── Créer ── */
const POUVOIRS=[
  {i:'🖼',t:'Image',d:'Affiche, personnage, décor…',ph:'Un dragon en néon au-dessus d\'une ville la nuit',pre:'Crée une image : '},
  {i:'🎵',t:'Musique',d:'Compose un morceau original',ph:'Une musique lofi pour réviser, calme et douce',pre:'Compose une musique : '},
  {i:'🎬',t:'Clip vidéo',d:'Images + texte + musique + voix',ph:'Un clip de 5 scènes sur la conquête de l\'espace',pre:'Fais un clip vidéo : ',narr:true},
  {i:'📷',t:'Diaporama',d:'Tes photos + musique + voix',dia:true,narr:true},
  {i:'💻',t:'Code',d:'Appli, jeu, site, script',ph:'Un jeu de serpent avec score, adapté au téléphone',pre:'Écris le code de : '},
  {i:'🧩',t:'Agents',d:'Crée une équipe',ph:'Une équipe pour lancer ma boutique en ligne',pre:'Crée une équipe d\'agents et de sous-agents pour : '},
  {i:'🖥',t:'Mon PC',d:'Agir sur ton ordinateur',ph:'Range mon dossier Téléchargements',pre:'Sur mon PC : ',pc:true,sansVoix:true}
];
$('#pouvoirs').innerHTML=POUVOIRS.map((p,i)=>`<div class="pv" data-i="${i}"><i>${p.i}</i><b>${p.t}</b><span>${p.d}</span></div>`).join('');
const cleV=p=>'voixAtelier.'+p.t;
const cleM=p=>'pouvoir:'+p.t;                       // le moteur retenu pour cette catégorie
const motDe=p=>E.moteursPar[cleM(p)]||'auto';
/* Le bloc « quel cerveau pour cette catégorie ». Le choix est mémorisé :
   on ne le repose pas à chaque fois. */
function blocMoteur(p){
  return `<label>Cerveau pour « ${esc(p.t)} »</label><div class="champ">${menuMoteurs('pmot',motDe(p))}
    <p class="aide" style="margin:6px 0 0">Mémorisé pour cette catégorie. « Automatique » prend le plus rapide qui répond.</p></div>`;
}
$('#pouvoirs').onclick=e=>{const el=e.target.closest('.pv');if(!el)return;const p=POUVOIRS[+el.dataset.i];
  const vs=Object.assign({narration:true},M.lire(cleV(p),{}));
  const dia=p.dia?`<div class="champ"><label>Titre</label><input type="text" id="dt" placeholder="Mes vacances"></div><button class="btn" id="dp" type="button">📷 Choisir mes photos</button><input type="file" id="df" accept="image/*" multiple hidden><div class="aide" id="dn">Aucune photo choisie.</div>
  <div class="champ"><label>Légendes (une par ligne, dans l'ordre — facultatif)</label><textarea id="dl" rows="3" style="min-height:80px" placeholder="Arrivée à la plage&#10;Le coucher de soleil"></textarea></div>
  <label>Format</label><div class="rang champ" id="dfm"><span class="choix on" data-f="vertical">Vertical</span><span class="choix" data-f="horizontal">Horizontal</span></div>
  <label>Musique</label><div class="rang champ" id="dms">${['calme','lofi','pop','epique','dance','triste','jazz','aucune'].map((x,k)=>`<span class="choix ${k===0?'on':''}" data-m="${x}">${x}</span>`).join('')}</div>`:`<textarea id="lt" rows="4" placeholder="${esc(p.ph)}" style="min-height:100px;max-height:200px"></textarea>`;
  libre(`<h2>${p.i} ${p.t}</h2><p class="doux">${p.dia?'Choisis tes photos : Clipia en fait un diaporama.':'Décris ce que tu veux.'}</p>${dia}${blocMoteur(p)}${p.sansVoix?'':blocVoix(vs,{narration:!!p.narr})}<div style="height:12px"></div><button class="btn p" id="lgo">Lancer</button>${p.pc&&!E.pc.url?'<p class="aide">Relie d\'abord ton PC dans Réglages → Mon PC.</p>':''}`,r=>{
    if(!p.sansVoix)bindBlocVoix(r);let photos=[];
    if(p.dia){$('#dp',r).onclick=()=>$('#df',r).click();$('#df',r).onchange=ev=>{photos=[...ev.target.files].slice(0,20);$('#dn',r).textContent=photos.length?photos.length+' photo(s) choisie(s)':'Aucune photo choisie.'};
      $$('#dfm .choix',r).forEach(c=>c.onclick=()=>{$$('#dfm .choix',r).forEach(x=>x.classList.toggle('on',x===c))});$$('#dms .choix',r).forEach(c=>c.onclick=()=>{$$('#dms .choix',r).forEach(x=>x.classList.toggle('on',x===c))})}
    const selM=$('#pmot',r);if(selM)selM.onchange=()=>{E.moteursPar[cleM(p)]=selM.value;sauver()};
    $('#lgo',r).onclick=()=>{const v=p.sansVoix?null:lireBlocVoix(r);if(v)M.ecrire(cleV(p),v);
      const mo=selM?selM.value:'auto';E.moteursPar[cleM(p)]=mo;sauver();
      if(p.dia){if(!photos.length){$('#dn',r).innerHTML='<span class="ko">Choisis au moins une photo.</span>';return}
        const o={titre:$('#dt',r).value.trim()||'Diaporama',photos,legendes:$('#dl',r).value.split('\n').map(x=>x.trim()),format:$('#dfm .on',r).dataset.f,style:$('#dms .on',r).dataset.m,voix:Object.assign(v,{narration:v.narration})};fermerTout();changerVue('parler');faireDiaporama(o);return}
      const t=$('#lt',r).value.trim();if(!t)return;fermerTout();changerVue('parler');
      demander(p.pre+t+(p.narr&&v&&v.narration?' (avec narration parlée)':''),Object.assign({moteur:mo},v?{voix:v}:{}))}})};
async function faireDiaporama({titre,photos,legendes,format,style,voix}){
  if(E.occupe)return;stopParole();E.occupe=true;E.creation=true;const etape=m=>{afficher({etape:m});majEtat(m.slice(0,40),'att')};
  try{
    etape('Préparation du diaporama…');const scenes=photos.map((b,i)=>({blob:b,texte:legendes[i]||''}));
    let musique=null;if(style!=='aucune'){etape('Je compose la musique…');const S=STYLES[style]||STYLES.calme;musique=(await composerMusique({titre,style,mesures:Math.min(32,Math.max(8,Math.ceil(scenes.length*4.2/(240/S.tempo))))})).blob}
    let narr=null;if(voix&&voix.narration&&scenes.some(s=>s.texte)){narr=[];for(let i=0;i<scenes.length;i++){etape('Narration '+(i+1)+' / '+scenes.length+'…');narr.push(scenes[i].texte?await synthese(scenes[i].texte,voix):null)}if(!narr.some(Boolean)){narr=null;toast('Narration indisponible sur ce téléphone : diaporama sans voix.')}}
    const b=await fabriquerVideo({titre,scenes,format,musique,narrations:narr,info:etape});
    const c=await nouvelleCreation('video',titre,b,{scenes:scenes.length});await afficher({elle:'Ton diaporama est prêt.',creations:[c.id]});majEtat('Prête');
    if(M.lire('autoSave',!!NATIF)){await enregistrerSiBesoin(c);toast('✓ Enregistré dans <b>Téléchargements/Clipia</b>')}
  }catch(e){afficher({sys:e.message||'Échec du diaporama.'});majEtat('Erreur','off')}
  finally{E.occupe=false;E.creation=false}
}
async function majCreer(){const l=await BD.tous(),g=$('#galerie');g.innerHTML='';$('#galVide').style.display=l.length?'none':'block';
  for(const c of l.slice(0,60)){const d=document.createElement('div');d.className='cr';const ap=c.type==='image'?`<img src="${urlDe(c.blob)}" alt="">`:c.type==='video'?`<video src="${urlDe(c.blob)}#t=0.5" muted preload="metadata"></video>`:ICO[c.type]||'📄';d.innerHTML=`<div class="ap">${ap}</div><div class="tt">${esc(c.titre)}</div>`;d.onclick=()=>visualiser(c);
    d.oncontextmenu=e=>e.preventDefault();let lp;d.ontouchstart=()=>{lp=setTimeout(()=>{if(confirm('Supprimer « '+c.titre+' » ?'))BD.suppr(c.id).then(majCreer)},700)};d.ontouchend=d.ontouchmove=()=>clearTimeout(lp);g.appendChild(d)}}

/* ── Agents ── */
function majAgents(){
  const p=$('#pAgents');
  p.innerHTML=`<h1>Agents</h1><p class="doux">Des spécialistes que Clipia dirige. Un agent peut confier des tâches à ses sous-agents.</p>
  <div class="ag ${E.agentActif?'':'actif'}"><b>Clipia (générale)</b><div class="tags"><i>tous les outils</i></div><p class="aide" style="margin:0 0 8px">Elle choisit seule les agents à mobiliser.</p><button class="btn mini" data-a="actif" data-id="">${E.agentActif?'Parler à Clipia':'✓ Active'}</button></div>`+
  E.agents.map(a=>`<div class="ag ${E.agentActif===a.id?'actif':''}"><b>${esc(a.nom)}</b><p class="aide" style="margin:2px 0 0">${esc(a.role)}</p><div class="tags">${a.outils.map(o=>`<i>${esc(LIBELLE_OUTIL[o]||o)}</i>`).join('')}${a.sousAgents.length?`<i>↳ ${esc(a.sousAgents.join(', '))}</i>`:''}${a.moteur&&a.moteur!=='auto'&&MOTEURS[a.moteur]?`<i>🧠 ${esc(MOTEURS[a.moteur].court||MOTEURS[a.moteur].nom)}</i>`:''}</div><div class="rang"><button class="btn mini" data-a="actif" data-id="${a.id}">${E.agentActif===a.id?'✓ Actif':'Parler à lui'}</button><button class="btn mini" data-a="edit" data-id="${a.id}">Modifier</button></div></div>`).join('')+
  `<button class="btn p" data-a="nouveau" style="margin-top:6px">+ Nouvel agent</button><button class="btn" data-a="equipe">✨ Demander à Clipia de créer une équipe</button>`;
  p.onclick=e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;
    if(a==='actif'){E.agentActif=b.dataset.id;sauver();majMoteur();majAgents();toast((b.dataset.id?'Tu parles à <b>'+esc(E.agents.find(x=>x.id===b.dataset.id).nom)+'</b>.':'Tu parles à <b>Clipia</b>.'));changerVue('parler')}
    if(a==='edit')formAgent(E.agents.find(x=>x.id===b.dataset.id));
    if(a==='nouveau')formAgent(null);
    if(a==='equipe')libre(`<h2>✨ Créer une équipe</h2><p class="doux">Décris ton projet : Clipia crée les agents et sous-agents adaptés.</p><textarea id="lt" rows="4" placeholder="Lancer ma boutique de t-shirts en ligne" style="min-height:100px"></textarea><div style="height:12px"></div><button class="btn p" id="lgo">Créer l'équipe</button>`,r=>{$('#lgo',r).onclick=()=>{const t=$('#lt',r).value.trim();if(!t)return;fermerTout();changerVue('parler');demander('Crée une équipe d\'agents et de sous-agents pour : '+t)}})}
}
window.UI={majAgents};
function formAgent(a){
  const n=a||{id:'',nom:'',role:'',instructions:'',outils:['code'],sousAgents:[],moteur:'auto'};
  libre(`<h2>${a?'Modifier':'Nouvel'} agent</h2>
  <div class="champ"><label>Nom</label><input type="text" id="an" value="${esc(n.nom)}" placeholder="Ex : Community manager"></div>
  <div class="champ"><label>Rôle (une phrase)</label><input type="text" id="ar" value="${esc(n.role)}"></div>
  <div class="champ"><label>Instructions</label><textarea id="ai" rows="5" style="min-height:110px;max-height:240px">${esc(n.instructions)}</textarea></div>
  <label>Pouvoirs de cet agent</label><div class="rang champ" id="ao">${TOUS_OUTILS.filter(o=>o!=='pc').map(o=>`<span class="choix ${n.outils.includes(o)?'on':''}" data-o="${o}">${esc(LIBELLE_OUTIL[o])}</span>`).join('')}</div>
  <label>Cerveau de cet agent</label><div class="champ">${menuMoteurs('amo',n.moteur||'auto')}
  <p class="aide" style="margin:6px 0 0">Chaque agent peut avoir le sien : le codeur sur GLM, le reste sur Groq, ou tout sur ton FCML.</p></div>
  <label>Sous-agents qu'il peut mobiliser</label><div class="rang champ" id="as">${E.agents.filter(x=>x.id!==n.id).map(x=>`<span class="choix ${n.sousAgents.some(s=>norm(s)===norm(x.nom))?'on':''}" data-s="${esc(x.nom)}">${esc(x.nom)}</span>`).join('')||'<span class="aide">Aucun autre agent.</span>'}</div>
  ${blocVoix(voixAgent(a))}
  <button class="btn p" id="asv">Enregistrer</button>${a?'<button class="btn danger" id="asu">Supprimer</button>':''}`,r=>{
    bindBlocVoix(r);$$('#ao .choix,#as .choix',r).forEach(c=>c.onclick=()=>c.classList.toggle('on'));
    $('#asv',r).onclick=()=>{const nom=$('#an',r).value.trim();if(!nom)return;const outils=$$('#ao .choix.on',r).map(c=>c.dataset.o),sa=$$('#as .choix.on',r).map(c=>c.dataset.s);if(sa.length&&!outils.includes('deleguer'))outils.push('deleguer');
      const ag={id:a?a.id:norm(nom).replace(/[^a-z0-9]+/g,'-')||('a'+Date.now()),nom,role:$('#ar',r).value.trim()||'Agent personnalisé',instructions:$('#ai',r).value.trim(),outils:outils.length?outils:['memoire'],sousAgents:sa,moteur:($('#amo',r)||{}).value||'auto',voix:(()=>{const v=lireBlocVoix(r);return{nom:v.nom,vitesse:v.vitesse,hauteur:v.hauteur,style:v.style}})()};
      const k=E.agents.findIndex(x=>x.id===ag.id);if(k>=0)E.agents[k]=ag;else E.agents.push(ag);sauver();fermerTout();majAgents()};
    const su=$('#asu',r);if(su)su.onclick=()=>{E.agents=E.agents.filter(x=>x.id!==a.id);if(E.agentActif===a.id)E.agentActif='';sauver();fermerTout();majAgents();majMoteur()}});
}

/* ── Réglages ── */
function statutMoteur(id){if(id==='pc')return E.pc.url?'configuré':'à configurer';if(id==='libre')return 'toujours disponible';return aCle(id)?'clé enregistrée ✓':id==='zai'?'clé Z.ai, payant à l\'usage':'clé gratuite à créer'}
function majReglages(){
  const p=$('#pReglages'),P=E.profil;
  p.innerHTML=`<h1>Réglages</h1>
  <h3>Comment Clipia te parle</h3>
  <p class="aide" style="margin-top:0">${esc(P.prenom?P.prenom+' · ':'')}${P.tu?'tutoiement':'vouvoiement'} · ton ${esc(P.ton)} · réponses ${P.longueur==='detaillee'?'détaillées':'courtes'}</p>
  <button class="btn" id="rAssist">🪄 Refaire l'assistant de démarrage</button>
  <h3>Cerveau (texte, code, agents)</h3>
  ${['groq','gemini','zai','pollinations','openrouter','pc','libre'].map(id=>`<div class="carte-m ${E.moteur===id?'on':''}" data-m="${id}"><span class="r"></span><div><b>${esc(MOTEURS[id].nom)}</b><span>${esc(MOTEURS[id].desc)}<br><i style="color:${aCle(id)||id==='libre'||(id==='pc'&&E.pc.url)?'var(--ok)':'var(--doux)'}">${statutMoteur(id)}</i></span></div></div>`).join('')}
  <h3>Images</h3>
  <p class="aide" style="margin-top:0">Service actuel : ${esc(imagesPretes()?nomServiceImages():'aucun choisi (gratuit sans clé par défaut)')}. ${aCle('pollinations')?'<span class="ok">Pollinations actif ✓</span>':''} ${aCle('hf')?'<span class="ok">Hugging Face actif ✓</span>':''}</p>
  <button class="btn" id="rHf">🖼 Choisir mon service d'images</button>
  <button class="btn" id="rDiag">🩺 Tester mes connexions</button>
  <h3>Voix</h3>
  <div class="carte-m ${E.voixActive?'on':''}" id="rVoixOn"><span class="r"></span><div><b>Clipia répond à voix haute</b><span>Désactive pour lire seulement.</span></div></div>
  <div class="champ"><label>Voix</label><select id="voix"></select></div>
  <div class="champ"><label>Vitesse <span id="vv">${Number(E.vitesse).toFixed(1)}</span>×</label><input type="range" id="vit" min="0.6" max="1.6" step="0.05" value="${E.vitesse}" style="width:100%;accent-color:#7c5cff"></div><div class="aide" id="aideVoix"></div>
  <h3>Mon PC</h3><button class="btn" id="rPc">🖥 Relier Clipia sur mon ordinateur</button>
  <h3>Enregistrement</h3>
  <div class="carte-m ${M.lire('autoSave',!!NATIF)?'on':''}" id="rAuto"><span class="r"></span><div><b>Enregistrer automatiquement mes créations</b><span>Dans Téléchargements/Clipia du téléphone.</span></div></div>
  <h3>Données</h3><button class="btn danger" id="rEff">🗑 Effacer la conversation</button>
  <p class="aide" style="text-align:center">Clipia X10.1 ${VERSION} — CLENDAX · Clin Fabrice<br>Tes clés restent sur ce téléphone et ne sont envoyées qu'au service choisi.</p>`;
  chargerVoix();
  $('#rAssist').onclick=()=>assistant(0);
  $$('.carte-m[data-m]',p).forEach(c=>c.onclick=()=>configMoteur(c.dataset.m));
  $('#rDiag').onclick=lancerDiagnostic;$('#rHf').onclick=()=>configImages(()=>{fermerTout();majReglages()});$('#rPc').onclick=configPC;
  $('#rVoixOn').onclick=()=>{E.voixActive=!E.voixActive;sauver();majMuet();majReglages()};
  $('#voix').onchange=e=>{E.voixNom=e.target.value;sauver();parler('Voici ma voix.')};
  $('#vit').oninput=e=>{E.vitesse=parseFloat(e.target.value);$('#vv').textContent=E.vitesse.toFixed(1);sauver()};
  $('#rAuto').onclick=()=>{M.ecrire('autoSave',!M.lire('autoSave',!!NATIF));majReglages()};
  $('#rEff').onclick=()=>{if(!confirm('Effacer toute la conversation ?'))return;E.messages=[];sauver();afficher();toast('Conversation effacée.')};
}

/* configuration d'un moteur (réglages et assistant) */
async function testerMoteur(id,cle){
  const avant=E.cles[id],avantMod=E.modeles[id];E.cles[id]=cle;
  try{const t=await appelChat(id,[{role:'user',content:'Réponds uniquement : ok'}]);return{ok:true,texte:t}}
  catch(e){E.cles[id]=avant;if(avantMod===undefined)delete E.modeles[id];else E.modeles[id]=avantMod;return{ok:false,erreur:e.message}}
}
function formMoteur(id,r,apres){
  const m=MOTEURS[id];
  r.innerHTML=`<p class="doux">${esc(m.desc)}</p><ol class="aide" style="padding-left:18px;margin-top:0">${m.etapes.map(s=>`<li>${esc(s)}</li>`).join('')}</ol>
  <button class="btn" id="mLien">🌐 Ouvrir la page pour créer la clé</button>
  <div class="champ"><label>Colle ta clé ici</label><input type="password" id="mCle" placeholder="${esc(m.ph||'')}" value="${esc(E.cles[id]||'')}" autocomplete="off" spellcheck="false"></div>
  <button class="btn p" id="mOk">Tester et activer</button><div class="aide" id="mMsg">Ta clé reste sur ce téléphone.</div>`;
  $('#mLien',r).onclick=()=>ouvrirLien(m.lien);
  $('#mOk',r).onclick=async()=>{const v=nettoyerCle($('#mCle',r).value),msg=$('#mMsg',r);if(v.length<12){msg.innerHTML='<span class="ko">Ça ne ressemble pas à une clé.</span>';return}msg.textContent='Je teste…';
    const t=await testerMoteur(id,v);if(!t.ok){msg.innerHTML='<span class="ko">'+esc(t.erreur)+'</span>';return}
    E.moteur=id;sauver();majMoteur();msg.innerHTML='<span class="ok">✓ '+esc(m.nom)+' est activé.</span>';if(apres)apres()}
}
function configMoteur(id){
  if(id==='pc')return configPC();
  if(id==='libre'){E.moteur='libre';sauver();majMoteur();majReglages();toast('Moteur « Libre » activé : lent et limité. Une clé gratuite est bien plus fiable.');return}
  libre(`<h2>${esc(MOTEURS[id].nom)}</h2><div id="fm"></div>`,r=>(window.formCerveau||formMoteur)(id,$('#fm',r),()=>setTimeout(()=>{fermerTout();majReglages()},900)));
}
async function lancerDiagnostic(){
  libre('<h2>🩺 Test des connexions</h2><p class="doux">Chaque service est contacté pour montrer l\'erreur exacte, s\'il y en a une.</p><div id="dg"></div><button class="btn" id="dgc" style="margin-top:10px">📋 Copier le rapport</button>',async r=>{
    const aff=L=>{$('#dg',r).innerHTML=L.map(x=>`<div class="carte-m ${x.ok?'on':''}" style="cursor:default"><span class="r"></span><div><span style="color:${x.ok?'var(--ok)':'var(--alerte)'}">${x.ok?'✓':'✗'} ${esc(x.t)}</span></div></div>`).join('')+'<div class="aide">Test en cours…</div>'};
    aff([]);const L=await diagnostic(aff);aff(L);$('#dg',r).lastChild.remove();
    $('#dgc',r).onclick=()=>{const t=L.map(x=>(x.ok?'OK  ':'ERR ')+x.t).join('\n');try{navigator.clipboard.writeText(t);toast('Rapport copié.')}catch(e){toast('Copie impossible.')}}});
}
function imagesPretes(){return aCle('pollinations')||aCle('hf')||M.lire('imagesSansCle',false)}
function nomServiceImages(){return aCle('pollinations')?'Pollinations':aCle('hf')?'Hugging Face':'gratuit sans clé'}
function configImages(apres){
  const m=MOTEURS.pollinations;
  libre(`<h2>🖼 Images et clips vidéo</h2><p class="doux">Choisis comment Clipia crée tes images.</p>
  <div class="carte-m ${aCle('pollinations')?'on':''}" id="iPol"><span class="r"></span><div><b>🌸 Pollinations · recommandé</b><span>Clé gratuite, rapide et fiable. Elle sert seulement aux images : ton cerveau ne change pas.</span></div></div>
  <div id="iPolForm" style="display:none"><ol class="aide" style="padding-left:18px;margin-top:0">${m.etapes.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>
  <button class="btn" id="iLien">🌐 Ouvrir la page pour créer la clé</button>
  <div class="champ"><label>Colle ta clé ici</label><input type="password" id="iCle" placeholder="${esc(m.ph||'')}" value="${esc(E.cles.pollinations||'')}" autocomplete="off" spellcheck="false"></div>
  <button class="btn p" id="iOk">Tester et activer</button></div>
  <div class="carte-m ${!aCle('pollinations')&&!aCle('hf')&&M.lire('imagesSansCle',false)?'on':''}" id="iLibre"><span class="r"></span><div><b>⚡ Gratuit sans clé</b><span>Rien à créer, ça marche tout de suite. Plus lent, avec une attente entre deux images.</span></div></div>
  <div class="aide" id="iMsg">Ta clé reste sur ce téléphone.</div>
  <p class="aide">Tu as déjà un jeton Hugging Face ? <a href="#" id="iHf">L'utiliser à la place</a>.</p>`,r=>{
    $('#iPol',r).onclick=()=>{$('#iPolForm',r).style.display='';$('#iCle',r).focus()};
    $('#iLien',r).onclick=()=>ouvrirLien(m.lien);
    $('#iOk',r).onclick=async()=>{const v=nettoyerCle($('#iCle',r).value),msg=$('#iMsg',r);if(v.length<12){msg.innerHTML='<span class="ko">Ça ne ressemble pas à une clé.</span>';return}msg.textContent='Je teste…';
      const t=await testerMoteur('pollinations',v);if(!t.ok){msg.innerHTML='<span class="ko">'+esc(t.erreur)+'</span>';return}
      E.cles.pollinations=v;sauver();msg.innerHTML='<span class="ok">✓ Images activées avec Pollinations.</span>';toast('Images activées ✓');setTimeout(()=>{if(apres)apres()},700)};
    $('#iLibre',r).onclick=()=>{M.ecrire('imagesSansCle',true);$('#iLibre',r).classList.add('on');$('#iMsg',r).innerHTML='<span class="ok">✓ Images activées en mode gratuit sans clé.</span>';toast('Images activées ✓');setTimeout(()=>{if(apres)apres()},700)};
    $('#iHf',r).onclick=e=>{e.preventDefault();configHF()}})
}
function configHF(){
  libre(`<h2>🤗 Hugging Face</h2><p class="doux">Un jeton gratuit pour générer des images (FLUX).</p><ol class="aide" style="padding-left:18px;margin-top:0"><li>Ouvre la page et connecte-toi.</li><li>Crée un jeton de type « Read » (ou « Fine-grained » avec accès aux Inference Providers).</li><li>Colle-le ici.</li></ol><button class="btn" id="hl">🌐 Ouvrir la page</button><div class="champ"><input type="password" id="hk" placeholder="hf_…" value="${esc(E.cles.hf||'')}" autocomplete="off"></div><button class="btn p" id="hok">Tester et activer</button><div class="aide" id="hm"></div>`,r=>{
    $('#hl',r).onclick=()=>ouvrirLien('https://huggingface.co/settings/tokens');
    $('#hok',r).onclick=async()=>{const v=nettoyerCle($('#hk',r).value),m=$('#hm',r);if(v.length<10){m.innerHTML='<span class="ko">Jeton trop court.</span>';return}m.textContent='Je teste…';
      try{const x=await net('https://huggingface.co/api/whoami-v2',{headers:{Authorization:'Bearer '+v},delai:20000});if(!x.ok)throw new Error(messageHttp(x,'Hugging Face'));E.cles.hf=v;sauver();m.innerHTML='<span class="ok">✓ Jeton valide : les images passeront par Hugging Face.</span>'}catch(e){m.innerHTML='<span class="ko">'+esc(e.message)+'</span>'}}})
}
function formPC(r,apres){
  r.innerHTML=`<p class="doux">Sur ton ordinateur, ouvre Clipia X10 → « Téléphone & MCP », active le serveur, puis recopie l'adresse et le jeton.</p>
  <div class="champ"><label>Adresse de Clipia sur ton PC</label><input type="url" id="pu" placeholder="http://192.168.1.20:8787" value="${esc(E.pc.url||'')}" autocomplete="off"></div>
  <div class="champ"><label>Jeton</label><input type="password" id="pj" value="${esc(E.pc.jeton||'')}" autocomplete="off"></div>
  <button class="btn p" id="pt">Tester la connexion</button><div class="aide" id="pm">Même Wi-Fi que le PC, ou Tailscale / Cloudflare Tunnel pour sortir de chez toi. Les actions sensibles demandent ton accord <b>sur le PC</b>.</div>`;
  $('#pt',r).onclick=async()=>{E.pc={url:$('#pu',r).value.trim(),jeton:$('#pj',r).value.trim()};sauver();$('#pm',r).textContent='Je teste…';
    try{const t=await appelPC('Réponds simplement : connexion établie.');$('#pm',r).innerHTML='<span class="ok">✓ '+esc(t.slice(0,120))+'</span>';majMoteur();if(apres)apres()}catch(e){$('#pm',r).innerHTML='<span class="ko">'+esc(e.message)+'</span>'}}
}
function configPC(){libre('<h2>🖥 Mon PC</h2><div id="fp"></div>',r=>formPC($('#fp',r),()=>{}))}

/* ═══ ASSISTANT DE DÉMARRAGE ════════════════════════════════════════════════ */
const A=$('#assist');let etapeA=0;const NB=7;
function exemple(){const P=E.profil,n=P.prenom||'ami';const l={chaleureux:P.tu?`Salut ${n} ! Ravie de t'aider, dis-moi tout.`:`Bonjour ${n} ! Ravie de vous aider, dites-moi tout.`,pro:P.tu?`Bonjour ${n}. Je suis prête, quelle est ta demande ?`:`Bonjour ${n}. Je suis prête, quelle est votre demande ?`,direct:P.tu?`${n}, je t'écoute. Vas-y.`:`${n}, je vous écoute. Allez-y.`,decontracte:P.tu?`Hey ${n} ! On fait quoi aujourd'hui ?`:`Bonjour ${n} ! On fait quoi aujourd'hui ?`};return l[P.ton]||l.chaleureux}
function assistant(n){
  etapeA=n;A.classList.add('on');const P=E.profil;let corps='',titre='',peutPasser=false;
  if(n===0){titre='Bienvenue 👋';corps=`<p class="doux">Je suis <b>Clipia X10.1</b>. Je code, je crée des images, des musiques et des vidéos, et je dirige des agents — tout depuis ton téléphone. Quelques réglages et on commence.</p><div class="champ"><label>Comment dois-je t'appeler ?</label><input type="text" id="aPrenom" value="${esc(P.prenom)}" placeholder="Ton prénom ou surnom" autocomplete="off"></div>`}
  if(n===1){titre='Comment dois-je te parler ?';corps=`<label>Tutoiement ou vouvoiement</label><div class="rang champ" id="aTu"><span class="choix ${P.tu?'on':''}" data-v="1">Tu</span><span class="choix ${P.tu?'':'on'}" data-v="0">Vous</span></div>
  <label>Mon ton</label><div class="rang champ" id="aTon">${[['chaleureux','Chaleureux'],['pro','Professionnel'],['direct','Direct'],['decontracte','Décontracté']].map(([k,l])=>`<span class="choix ${P.ton===k?'on':''}" data-v="${k}">${l}</span>`).join('')}</div>
  <label>Longueur de mes réponses</label><div class="rang champ" id="aLg"><span class="choix ${P.longueur==='courte'?'on':''}" data-v="courte">Courtes (1 à 3 phrases)</span><span class="choix ${P.longueur==='detaillee'?'on':''}" data-v="detaillee">Détaillées</span></div>
  <div class="carte-m on" style="cursor:default"><span class="r"></span><div><b>Aperçu</b><span id="aEx">${esc(exemple())}</span></div></div>`}
  if(n===2){titre='Ma voix';corps=`<div class="carte-m ${E.voixActive?'on':''}" id="aVoixOn"><span class="r"></span><div><b>Je te réponds à voix haute</b><span>Tu peux le changer à tout moment avec le bouton 🔊.</span></div></div>
  <div class="champ"><label>Voix</label><select id="voix"></select></div><div class="champ"><label>Vitesse <span id="vv">${Number(E.vitesse).toFixed(1)}</span>×</label><input type="range" id="vit" min="0.6" max="1.6" step="0.05" value="${E.vitesse}" style="width:100%;accent-color:#7c5cff"></div><div class="aide" id="aideVoix"></div>
  <button class="btn" id="aEcoute">🔊 Écouter la voix</button><button class="btn" id="aMicro">🎙 Autoriser et tester le micro</button><div class="aide" id="aMic"></div>`}
  if(n===3){titre='Mon cerveau';peutPasser=true;corps=`<p class="doux">C'est lui qui réfléchit, écrit le code et dirige les agents. Choisis-en un : une clé gratuite se crée en 1 minute.</p><div id="aMot">${window.cerveauxAssistant?cerveauxAssistant():['groq','gemini','zai','pollinations','openrouter','pc'].map(id=>`<div class="carte-m ${E.moteur===id&&(aCle(id)||id==='pc')?'on':''}" data-m="${id}"><span class="r"></span><div><b>${esc(MOTEURS[id].nom)}${id==='groq'?' · recommandé':id==='zai'?' · facultatif · code':''}</b><span>${esc(MOTEURS[id].desc)}${aCle(id)?' — <i style="color:var(--ok)">clé enregistrée ✓</i>':''}</span></div></div>`).join('')}}</div><div id="aForm"></div><p class="aide">Sans clé, Clipia utilise le moteur « Libre » : il marche, mais très lentement et sans garantie.</p>`}
  if(n===4){titre='Mes pouvoirs';peutPasser=true;const img=imagesPretes();corps=`<p class="doux">Voici ce que je saurai faire une fois ton cerveau relié :</p>
  <div class="carte-m on" style="cursor:default"><span class="r"></span><div><b>💻 Code</b><span>Applis, jeux, sites — avec aperçu et enregistrement.</span></div></div>
  <div class="carte-m on" style="cursor:default"><span class="r"></span><div><b>🎵 Musique</b><span>Je compose sur le téléphone, sans service externe.</span></div></div>
  <div class="carte-m on" style="cursor:default"><span class="r"></span><div><b>🧩 Agents et sous-agents</b><span>5 agents prêts à l'emploi, et je peux en créer d'autres.</span></div></div>
  <div class="carte-m ${img?'on':''}" id="aImg"><span class="r"></span><div><b>🖼 Images et 🎬 clips vidéo</b><span>${img?'Activé ✓ ('+esc(nomServiceImages())+') — touche pour changer':'Touche ici pour choisir comment je crée les images.'}</span></div></div>
  ${img?'':'<button class="btn" id="aImgBtn">🖼 Activer les images</button>'}`}
  if(n===5){titre='Ton ordinateur (facultatif)';peutPasser=true;corps=`<p class="doux">Relie Clipia sur ton PC pour agir sur tes fichiers et tes programmes depuis ici.</p><div id="aPc"></div>`}
  if(n===6){titre='Tout est prêt ✨';corps=`<p class="doux">${esc(exemple())}</p><div class="carte-m on" style="cursor:default"><span class="r"></span><div><b>Cerveau</b><span>${esc(MOTEURS[moteursPrets()[0]].nom)}${moteursPrets()[0]==='libre'?' — limité : ajoute une clé gratuite dans Réglages quand tu veux':''}</span></div></div><p class="aide">Touche la sphère pour parler, ou ouvre l'onglet <b>Créer</b> pour lancer une image, une musique, un clip ou du code.</p>`}
  A.innerHTML=`<div class="prog">${Array.from({length:NB},(_,i)=>`<i class="${i<=n?'f':''}"></i>`).join('')}</div><h1>${titre}</h1><div class="corps">${corps}</div><div class="pied">${n>0?'<button class="btn" id="aRet">Retour</button>':''}${peutPasser?'<button class="btn" id="aPasse">Passer</button>':''}<button class="btn p" id="aSuiv">${n===NB-1?'Commencer':'Suivant'}</button></div>`;
  const suivant=()=>{if(n===0)E.profil.prenom=($('#aPrenom',A).value||'').trim();sauver();if(n===NB-1){E.profil.fait=true;sauver();A.classList.remove('on');majMoteur();changerVue('parler');if(!E.messages.length&&E.voixActive)setTimeout(()=>parler(exemple()),500);return}assistant(n+1)};
  $('#aSuiv',A).onclick=suivant;const ret=$('#aRet',A);if(ret)ret.onclick=()=>{if(n===0)E.profil.prenom=($('#aPrenom',A).value||'').trim();assistant(n-1)};const ps=$('#aPasse',A);if(ps)ps.onclick=suivant;
  if(n===1){const maj=()=>$('#aEx',A).textContent=exemple();
    $$('#aTu .choix',A).forEach(c=>c.onclick=()=>{E.profil.tu=c.dataset.v==='1';$$('#aTu .choix',A).forEach(x=>x.classList.toggle('on',x===c));maj()});
    $$('#aTon .choix',A).forEach(c=>c.onclick=()=>{E.profil.ton=c.dataset.v;$$('#aTon .choix',A).forEach(x=>x.classList.toggle('on',x===c));maj()});
    $$('#aLg .choix',A).forEach(c=>c.onclick=()=>{E.profil.longueur=c.dataset.v;$$('#aLg .choix',A).forEach(x=>x.classList.toggle('on',x===c))})}
  if(n===2){chargerVoix();$('#aVoixOn',A).onclick=e=>{E.voixActive=!E.voixActive;sauver();majMuet();e.currentTarget.classList.toggle('on',E.voixActive)};
    $('#voix',A).onchange=e=>{E.voixNom=e.target.value;sauver()};$('#vit',A).oninput=e=>{E.vitesse=parseFloat(e.target.value);$('#vv',A).textContent=E.vitesse.toFixed(1);sauver()};
    $('#aEcoute',A).onclick=()=>{const v=E.voixActive;E.voixActive=true;parler(exemple());E.voixActive=v};
    $('#aMicro',A).onclick=()=>{$('#aMic',A).textContent='Dis quelque chose…';const f=window.__clipiaVoix;
      if(NATIF){const o=f.final,oe=f.erreur;f.final=t=>{f.final=o;f.erreur=oe;E.ecoute=false;$('#aMic',A).innerHTML=t?'<span class="ok">✓ J\'ai entendu : « '+esc(t)+' »</span>':'<span class="ko">Je n\'ai rien entendu.</span>'};f.erreur=c=>{f.final=o;f.erreur=oe;E.ecoute=false;$('#aMic',A).innerHTML='<span class="ko">'+(c==='not-allowed'?'Micro refusé : autorise-le dans les réglages Android.':'Micro indisponible ('+esc(c)+').')+'</span>'};try{NATIF.ecouter()}catch(e){}}
      else if(Reco){const r=new Reco();r.lang='fr-FR';r.onresult=ev=>{$('#aMic',A).innerHTML='<span class="ok">✓ J\'ai entendu : « '+esc(ev.results[0][0].transcript)+' »</span>'};r.onerror=ev=>{$('#aMic',A).innerHTML='<span class="ko">Micro indisponible ('+esc(ev.error)+').</span>'};try{r.start()}catch(e){}}
      else $('#aMic',A).innerHTML='<span class="ko">Dictée non disponible ici.</span>'}}
  if(n===3){$$('#aMot .carte-m',A).forEach(c=>c.onclick=()=>{const id=c.dataset.m;$$('#aMot .carte-m',A).forEach(x=>x.classList.toggle('on',x===c));if(id==='pc')formPC($('#aForm',A),()=>{E.moteur='pc';sauver()});else (window.formCerveau||formMoteur)(id,$('#aForm',A),()=>{$('#aForm',A).scrollIntoView({behavior:'smooth'})});$('#aForm',A).scrollIntoView({behavior:'smooth'})})}
  if(n===4){const ouvre=()=>configImages(()=>{fermerTout();assistant(4)});$('#aImg',A).onclick=ouvre;const h=$('#aImgBtn',A);if(h)h.onclick=ouvre}
  if(n===5)formPC($('#aPc',A));
}
/* l'assistant masque les feuilles standard : on les remonte au-dessus */
$('#feuilleLibre').style.zIndex=60;$('#voile').style.zIndex=59;

/* ═══ INSTALLATION (navigateur) & DÉMARRAGE ═════════════════════════════════ */
let invite=null;const dejaInst=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,estIOS=/iphone|ipad|ipod/i.test(navigator.userAgent);
addEventListener('beforeinstallprompt',e=>{e.preventDefault();invite=e;if(!dejaInst&&!NATIF&&!M.lire('banniereFermee',false))$('#banniere').classList.add('on')});
$('#bInstaller').onclick=async()=>{if(invite){invite.prompt();await invite.userChoice;invite=null;$('#banniere').classList.remove('on')}else if(estIOS){$('#banniere').classList.remove('on');libre('<h2>Sur iPhone</h2><p class="doux">Safari → Partager → <b>« Sur l\'écran d\'accueil »</b>.</p>')}};
$('#bFermerBanniere').onclick=()=>{$('#banniere').classList.remove('on');M.ecrire('banniereFermee',true)};
if(estIOS&&!dejaInst&&!NATIF&&!M.lire('banniereFermee',false))setTimeout(()=>$('#banniere').classList.add('on'),3000);

majMoteur();majMuet();majMode();ajuste();
(async()=>{
  const dern=E.messages.slice().reverse();const a=dern.find(m=>m.role==='assistant'),u=dern.find(m=>m.role==='user');
  if(a)await afficher({moi:u?u.contenu:'',elle:a.contenu,creations:a.cr||[]});else afficher();
  if(!E.profil.fait)assistant(0);
  changerVue('accueil');
  const p=new URLSearchParams(location.search);
  if(p.get('action')==='nouveau'){E.messages=[];sauver();afficher()}
  if(p.get('action')==='voix')setTimeout(basculeConv,800);
})();
if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
