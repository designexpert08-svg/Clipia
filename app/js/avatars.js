'use strict';
/* Clipia X10 — avatars des agents : un petit robot-sphère à particules, avec ses anneaux
   qui tournent autour, ses yeux qui clignent et sa bouche ; une couleur par agent. */
(()=>{
const TAU=Math.PI*2;
const etat=()=>{try{return E}catch(e){return null}};   // E est un const global : pas sur window
const COULEURS={leo:'#ffb703',filou:'#ff7b2c',hulotte:'#9b7dff',mimi:'#3ddc97',bricole:'#d08a4f',pixel:'#ff5fa2',turbo:'#29c7ff',plume:'#5b8cff',caramel:'#ff4d6d',pompon:'#b8f03c',pilou:'#dfe6ff',zen:'#2ec4b6',
  codeur:'#42d7ff',illustrateur:'#ff6ba8',compositeur:'#ffd34d',realisateur:'#ff9a5c',chef:'#43e6a8',psychologue:'#c9a0ff',coach:'#ff5a5a',conteur:'#ffcf5a',professeur:'#6aa8ff',conseil:'#5fe0d0',clipia:'#9682ff'};
const hash=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))>>>0;return h};
function hsl2rgb(h,s,l){s/=100;l/=100;const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)));return[f(0)*255|0,f(8)*255|0,f(4)*255|0]}
const hex2rgb=h=>{h=h.replace('#','');return[parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)]};
function rgb(a){const id=typeof a==='string'?a:(a&&a.id)||'';const ag=typeof a==='object'&&a?a:((etat()||{}).agents||[]).find(x=>x.id===id);
  const c=(ag&&ag.couleur)||COULEURS[id];return c?hex2rgb(c):hsl2rgb(hash(id)%360,85,62)}
const mix=(c,k,w)=>c.map((v,i)=>Math.round(v+(k[i]-v)*w));
const css=(c,a)=>`rgba(${c[0]},${c[1]},${c[2]},${a})`;

/* points de la petite sphère */
const NP=150,PTS=[];for(let i=0;i<NP;i++){const y=1-2*(i+.5)/NP,r=Math.sqrt(1-y*y),t=i*2.399963;PTS.push([Math.cos(t)*r,y,Math.sin(t)*r])}

/* un anneau incliné : on dessine la moitié arrière avant la sphère et la moitié avant après */
function anneau(x,cx,cy,R,inc,rot,col,larg,moitie){x.save();x.translate(cx,cy);x.rotate(rot);x.strokeStyle=col;x.lineWidth=larg;x.beginPath();
  if(moitie==='arriere')x.ellipse(0,0,R,R*inc,0,Math.PI,TAU);else x.ellipse(0,0,R,R*inc,0,0,Math.PI);x.stroke();x.restore()}
function point(x,cx,cy,R,inc,rot,a,col,s){const px=Math.cos(a)*R,py=Math.sin(a)*R*inc,c=Math.cos(rot),si=Math.sin(rot);
  const X=cx+px*c-py*si,Y=cy+px*si+py*c,g=x.createRadialGradient(X,Y,0,X,Y,s);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.35,col);g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.beginPath();x.arc(X,Y,s,0,TAU);x.fill()}

/* dessine un avatar dans un carré S×S ; o : {t, cligne, parle, yeux:false pour Clipia} */
function dessiner(x,S,ag,o){
  const t=o.t/1000,C=rgb(ag),clair=mix(C,[255,255,255],.45),fonce=mix(C,[10,8,40],.55),cx=S/2,cy=S/2,R=S*.27;
  x.clearRect(0,0,S,S);
  let g=x.createRadialGradient(cx,cy,R*.1,cx,cy,R*1.9);g.addColorStop(0,css(C,.42));g.addColorStop(.55,css(C,.12));g.addColorStop(1,css(C,0));x.fillStyle=g;x.fillRect(0,0,S,S);
  const ann=[[R*1.55,.32,.35+t*.0,'#fff',1],[R*1.38,.42,-.6,'',2]],h=hash(ag&&ag.id||'x');
  const r1=.35+Math.sin(t*.4+h)*.15,r2=-.7+Math.sin(t*.3+h*.7)*.15,lw=Math.max(1,S/70);
  // moitiés arrière des anneaux
  anneau(x,cx,cy,R*1.55,.3,r1,css(clair,.55),lw,'arriere');anneau(x,cx,cy,R*1.36,.42,r2,css(C,.7),lw*1.3,'arriere');
  const a1=t*1.3+h,a2=-t*.9+h*.3;if(Math.sin(a1)<0)point(x,cx,cy,R*1.55,.3,r1,a1,css(clair,.9),S*.05);if(Math.sin(a2)<0)point(x,cx,cy,R*1.36,.42,r2,a2,css(C,.9),S*.045);
  // sphère de particules qui tourne
  const ay=t*.6+h,ca=Math.cos(ay),sa=Math.sin(ay),rs=R*(1+(o.parle?.05*Math.abs(Math.sin(t*9)):0)+.015*Math.sin(t*2));
  const L=PTS.map(p=>{const X=p[0]*ca+p[2]*sa,Z=-p[0]*sa+p[2]*ca,Y=p[1]*.94-Z*.34;return[cx+X*rs,cy+Y*rs,p[1]*.34+Z*.94]}).sort((a,b)=>a[2]-b[2]);
  const gi=x.createRadialGradient(cx-R*.3,cy-R*.3,R*.1,cx,cy,R*1.05);gi.addColorStop(0,css(clair,.55));gi.addColorStop(1,css(fonce,.5));x.fillStyle=gi;x.beginPath();x.arc(cx,cy,R*1.02,0,TAU);x.fill();
  for(const p of L){const l=(p[2]+1)/2;x.fillStyle=css(mix(C,[255,255,255],l*.5),.3+l*.7);x.beginPath();x.arc(p[0],p[1],Math.max(.6,S/95*(.6+l)),0,TAU);x.fill()}
  // visage
  if(o.yeux!==false){const lid=o.cligne||1,ex=R*.36,ey=cy-R*.12,ew=R*.2,eh=R*.26*lid,dx=Math.sin(t*.7+h)*ew*.25;
    [-1,1].forEach(sg=>{x.fillStyle='#fff';x.beginPath();x.ellipse(cx+sg*ex,ey,ew,Math.max(1,eh),0,0,TAU);x.fill();
      if(lid>.35){x.fillStyle='#120d2e';x.beginPath();x.ellipse(cx+sg*ex+dx,ey+eh*.08,ew*.55,eh*.6,0,0,TAU);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(cx+sg*ex+dx-ew*.2,ey-eh*.22,ew*.18,0,TAU);x.fill()}});
    x.fillStyle=css([255,130,180],.45);[-1,1].forEach(sg=>{x.beginPath();x.ellipse(cx+sg*R*.6,cy+R*.18,R*.13,R*.075,0,0,TAU);x.fill()});
    const my=cy+R*.38;if(o.parle){const ou=.3+.7*Math.abs(Math.sin(t*10))*Math.abs(Math.sin(t*4+1));x.fillStyle='#3b0d33';x.beginPath();x.ellipse(cx,my,R*.15,R*(.05+.12*ou),0,0,TAU);x.fill()}
    else{x.strokeStyle='#2a0b2b';x.lineWidth=Math.max(1.2,S/45);x.lineCap='round';x.beginPath();x.arc(cx,my-R*.1,R*.15,.22*Math.PI,.78*Math.PI);x.stroke()}}
  // moitiés avant des anneaux
  anneau(x,cx,cy,R*1.55,.3,r1,css(clair,.85),lw,'avant');anneau(x,cx,cy,R*1.36,.42,r2,css(C,.95),lw*1.3,'avant');
  if(Math.sin(a1)>=0)point(x,cx,cy,R*1.55,.3,r1,a1,css(clair,.9),S*.05);if(Math.sin(a2)>=0)point(x,cx,cy,R*1.36,.42,r2,a2,css(C,.9),S*.045);
}

/* toile animée : un canvas = un agent ; une seule boucle pour tous */
const LISTE=new Set();
function attacher(cv,id,opts){const o=Object.assign({id,yeux:id!=='clipia',t0:Math.random()*4000,proch:800+Math.random()*3000,cl:-1},opts||{});cv.__av=o;LISTE.add(cv);return cv}
function toile(id,taille,opts){const cv=document.createElement('canvas'),d=Math.min(2,window.devicePixelRatio||1);cv.width=cv.height=Math.round(taille*d);cv.style.width=cv.style.height=taille+'px';cv.className='avatar-agent';return attacher(cv,id,opts)}
let dern=0;
function boucle(now){requestAnimationFrame(boucle);if(now-dern<33)return;dern=now;
  for(const cv of LISTE){if(!cv.isConnected){LISTE.delete(cv);continue}if(!cv.offsetParent&&cv.getClientRects().length===0)continue;
    const o=cv.__av,ag=((etat()||{}).agents||[]).find(a=>a.id===o.id)||{id:o.id},t=now+o.t0;
    if(o.cl<0&&t>o.proch){o.cl=t;o.proch=t+1800+Math.random()*3800}let cl=1;if(o.cl>=0){const p=(t-o.cl)/180;if(p>=1)o.cl=-1;else cl=Math.max(.08,Math.abs(1-2*p))}
    const st=etat(),parle=!!(st&&st.parle&&(st.agentActif||'clipia')===o.id);
    dessiner(cv.getContext('2d'),cv.width,ag,{t,cligne:cl,parle,yeux:o.yeux})}}
requestAnimationFrame(boucle);

/* couleur de chaque agent enregistrée avec lui */
if(etat()&&E.agents){let m=false;E.agents.forEach(a=>{if(!a.couleur){const c=COULEURS[a.id];if(c){a.couleur=c;m=true}}});if(m&&typeof sauver==='function')sauver()}
{const st=document.createElement('style');st.textContent='.agent-on #idees{display:none!important}';document.head.append(st)}
window.Avatars={toile,attacher,dessiner,rgb,COULEURS};

/* onglet Agents : un avatar animé devant chaque agent ; le toucher ouvre la discussion avec lui */
if(typeof majAgents==='function'){const _maj=majAgents;majAgents=function(){_maj.apply(this,arguments);const p=document.getElementById('pAgents');if(!p)return;
  p.querySelectorAll('.ag').forEach(card=>{if(card.querySelector('.avatar-agent'))return;const b=card.querySelector(':scope > b'),bt=card.querySelector('[data-a="actif"]');if(!b||!bt)return;
    const id=bt.dataset.id||'clipia';const ligne=document.createElement('div');ligne.style.cssText='display:flex;align-items:center;gap:10px;margin-bottom:2px';
    const cv=toile(id,56);cv.style.cursor='pointer';cv.title='Parler à '+b.textContent;cv.onclick=()=>bt.click();b.before(ligne);ligne.append(cv,b)})};
  try{majAgents()}catch(e){}}
})();
