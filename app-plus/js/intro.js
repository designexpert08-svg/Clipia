'use strict';
/* Clipia X10 — sphère animée (logo vivant) et présentation à l'ouverture.
   Tout est dessiné en direct : aucun fichier vidéo à télécharger. */
(function(){
const TAU=Math.PI*2;
/* points répartis régulièrement sur une sphère (spirale de Fibonacci) */
const NB=900,PTS=[];let _g=7;const alea=()=>(_g=(_g*16807)%2147483647)/2147483647;
for(let i=0;i<NB;i++){const y=1-2*(i+.5)/NB,r=Math.sqrt(1-y*y),a=i*2.399963+alea()*.9,k=.72+.28*Math.sqrt(alea()),yy=y+(alea()-.5)*.04;PTS.push([Math.cos(a)*r*k,yy*k,Math.sin(a)*r*k,alea()])}
const ETOILES=[[-.27,-.44,1],[-.06,-.40,.8],[-.36,-.10,.9],[.45,-.03,.8],[-.29,.02,.7],[-.10,.19,1],[.13,.25,.9],[.02,.34,.8],[-.10,.42,.9]];
const BULLES=Array.from({length:16},(_,i)=>({x:Math.random(),y:Math.random(),r:.012+Math.random()*.035,v:.008+Math.random()*.02,p:Math.random()*TAU}));

function etoile(c,x,y,s,a){c.save();c.globalAlpha=a;c.strokeStyle='#f4fff0';c.lineWidth=Math.max(1,s*.12);c.beginPath();c.moveTo(x-s,y);c.lineTo(x+s,y);c.moveTo(x,y-s);c.lineTo(x,y+s);c.stroke();
  const g=c.createRadialGradient(x,y,0,x,y,s*.5);g.addColorStop(0,'#ffffff');g.addColorStop(1,'rgba(200,255,170,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,s*.5,0,TAU);c.fill();c.restore()}
function noeud(c,x,y,s){const g=c.createRadialGradient(x,y,0,x,y,s);g.addColorStop(0,'rgba(220,255,230,.95)');g.addColorStop(.25,'rgba(90,240,160,.55)');g.addColorStop(1,'rgba(60,220,140,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,s,0,TAU);c.fill()}
function anneau(c,cx,cy,rx,ry,rot,coul,larg,alpha){c.save();c.globalAlpha=alpha;c.translate(cx,cy);c.rotate(rot);c.strokeStyle=coul;c.lineWidth=larg;c.shadowColor=typeof coul==='string'?coul:'#3ddc97';c.shadowBlur=larg*3;c.beginPath();c.ellipse(0,0,rx,ry,0,0,TAU);c.stroke();c.restore()}
function surAnneau(cx,cy,rx,ry,rot,a){const x=Math.cos(a)*rx,y=Math.sin(a)*ry;return[cx+x*Math.cos(rot)-y*Math.sin(rot),cy+x*Math.sin(rot)+y*Math.cos(rot)]}

/* dessine la sphère centrée en (cx,cy), de rayon de référence R, à l'instant t (secondes) */
function dessiner(c,cx,cy,R,t,o){
  o=o||{};const parle=o.parle||0;const puls=1+parle*.045*Math.sin(t*11)+.012*Math.sin(t*1.7);
  // halo
  let g=c.createRadialGradient(cx,cy,0,cx,cy,R*1.05);g.addColorStop(0,'rgba(225,80,190,'+(.75+parle*.25)+')');g.addColorStop(.3,'rgba(160,50,170,.5)');g.addColorStop(.55,'rgba(90,30,130,.3)');g.addColorStop(1,'rgba(40,20,90,0)');
  c.fillStyle=g;c.beginPath();c.arc(cx,cy,R*1.05,0,TAU);c.fill();
  // anneau extérieur (cyan)
  const ge=c.createLinearGradient(cx-R,cy-R,cx+R,cy+R);ge.addColorStop(0,'#2bb3a8');ge.addColorStop(.5,'#5fe6e0');ge.addColorStop(1,'#2a9fc0');
  anneau(c,cx,cy+R*.02,R*1.0,R*1.02,0,ge,Math.max(1.2,R*.007),.9);
  // anneau vert
  anneau(c,cx+R*.03,cy+R*.05,R*.81,R*.74,.05,'#36d98f',Math.max(1.5,R*.011),.95);
  // particules de la sphère
  const ay=t*.35,ax=.35,ca=Math.cos(ay),sa=Math.sin(ay),cb=Math.cos(ax),sb=Math.sin(ax),rs=R*.6*puls,L=[];
  for(const p of PTS){let x=p[0]*ca+p[2]*sa,z=-p[0]*sa+p[2]*ca,y=p[1]*cb-z*sb;z=p[1]*sb+z*cb;
    const j=1+parle*.06*Math.sin(t*9+p[3]*TAU);L.push([cx+x*rs*j,cy+y*rs*j,z,p[3]])}
  L.sort((a,b)=>a[2]-b[2]);
  for(const q of L){const d=(q[2]+1)/2,s=Math.max(.6,R*(.006+.011*d)),a=.25+.75*d,tw=.8+.2*Math.sin(t*3+q[3]*20);
    c.fillStyle=`rgba(${235+20*d|0},${90+60*d|0},${210+20*d|0},${(a*tw).toFixed(3)})`;c.beginPath();c.arc(q[0],q[1],s,0,TAU);c.fill()}
  // anneau incliné qui traverse la sphère
  const rot=-.55+.04*Math.sin(t*.6);
  anneau(c,cx+R*.02,cy,R*.84,R*.42,rot,'#3ec9a0',Math.max(1.2,R*.008),.85);
  // noeuds lumineux qui tournent sur les anneaux
  if(!o.fixe){const n1=surAnneau(cx+R*.03,cy+R*.05,R*.81,R*.74,.05,t*.5+2.6),n2=surAnneau(cx+R*.02,cy,R*.84,R*.42,rot,-t*.7+.4),n3=surAnneau(cx,cy+R*.02,R*1.0,R*1.02,0,t*.25-.3);
    noeud(c,n1[0],n1[1],R*.09);noeud(c,n2[0],n2[1],R*.08);noeud(c,n3[0],n3[1],R*.08)}
  else{noeud(c,cx-R*.72,cy-R*.32,R*.09);noeud(c,cx+R*.9,cy-R*.32,R*.08);noeud(c,cx-R*.41,cy+R*.62,R*.08)}
  // étoiles scintillantes
  ETOILES.forEach(([x,y,k],i)=>etoile(c,cx+x*R*1.5,cy+y*R*1.5,R*.05*k,o.fixe?.9:.45+.55*Math.abs(Math.sin(t*1.3+i*1.7))));
}

/* bulles qui flottent en fond */
function bulles(c,w,h,t){for(const b of BULLES){const y=((b.y-t*b.v)%1+1)%1,x=b.x+.015*Math.sin(t*.5+b.p),r=b.r*Math.min(w,h);
  const g=c.createRadialGradient(x*w-r*.3,y*h-r*.3,r*.1,x*w,y*h,r);g.addColorStop(0,'rgba(120,110,200,.35)');g.addColorStop(1,'rgba(40,35,100,.15)');
  c.fillStyle=g;c.strokeStyle='rgba(140,130,230,.25)';c.lineWidth=1;c.beginPath();c.arc(x*w,y*h,r,0,TAU);c.fill();c.stroke()}}

function fond(c,w,h){const g=c.createRadialGradient(w/2,h*.42,0,w/2,h*.42,Math.max(w,h)*.75);g.addColorStop(0,'#1a1450');g.addColorStop(.55,'#0c0b2c');g.addColorStop(1,'#05061a');c.fillStyle=g;c.fillRect(0,0,w,h)}

/* titre « CLIPIA X10 » sous la sphère */
function titre(c,cx,y,taille){c.save();c.textAlign='left';c.textBaseline='alphabetic';c.font=`800 ${taille}px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif`;
  const esp=taille*.22,m1='CLIPIA',m2='X10',lg=s=>[...s].reduce((a,ch)=>a+c.measureText(ch).width+esp,0)-esp,w1=lg(m1),w2=lg(m2),blanc=taille*.55,tot=w1+blanc+w2;
  let x=cx-tot/2;c.fillStyle='#f2f3ff';for(const ch of m1){c.fillText(ch,x,y);x+=c.measureText(ch).width+esp}
  x+=blanc-esp+esp;const x0=x,gr=c.createLinearGradient(x0,0,x0+w2,0);gr.addColorStop(0,'#3d6bff');gr.addColorStop(.5,'#7a5cff');gr.addColorStop(1,'#b44dff');c.fillStyle=gr;
  for(const ch of m2){c.fillText(ch,x,y);x+=c.measureText(ch).width+esp}c.restore()}

/* image fixe du logo (pour les icônes) */
function logo(c,taille,{texte=true,fondPlein=true}={}){const w=taille,h=taille;if(fondPlein)fond(c,w,h);
  if(texte){dessiner(c,w/2,h*.43,w*.34,1.2,{fixe:true});titre(c,w/2,h*.92,w*.105)}else dessiner(c,w/2,h/2,w*.44,1.2,{fixe:true})}

window.ClipiaSphere={dessiner,logo,titre,fond};

/* ── présentation à l'ouverture ───────────────────────────────────────── */
const etat=()=>{try{return E}catch(e){return null}};
const PHRASE="Bonjour, je suis Clipia, ton assistant personnel. Je suis là pour t'aider à créer toutes tes idées.";
const MORCEAUX=["Bonjour, je suis Clipia,","ton assistant personnel.","Je suis là pour t'aider","à créer toutes tes idées."];
function intro(){
  if(window.__clipiaSansIntro||/[?&]intro=0/.test(location.search))return;
  try{if(sessionStorage.getItem('clipia.intro'))return;sessionStorage.setItem('clipia.intro','1')}catch(e){}
  const d=document.createElement('div');d.id='intro';
  d.style.cssText='position:fixed;inset:0;z-index:100;background:#05061a;transition:opacity .6s;cursor:pointer;touch-action:manipulation';
  d.innerHTML='<canvas style="position:absolute;inset:0;width:100%;height:100%"></canvas><div id="introSous" style="position:absolute;left:24px;right:24px;text-align:center;color:#eef0ff;font:500 clamp(17px,4.6vw,24px)/1.45 system-ui,sans-serif;min-height:3em"></div><div id="introAide" style="position:absolute;left:0;right:0;bottom:calc(env(safe-area-inset-bottom) + 26px);text-align:center;color:#a9afd6;letter-spacing:3px;font:400 14px system-ui,sans-serif">Touchez pour passer</div>';
  document.body.appendChild(d);
  const cv=d.querySelector('canvas'),c=cv.getContext('2d'),sous=d.querySelector('#introSous'),aide=d.querySelector('#introAide');
  let W=0,H=0,dpr=1,fini=false,debut=performance.now(),parleDepuis=0,aParle=false,niveau=0;
  const taille=()=>{dpr=Math.min(2,window.devicePixelRatio||1);W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr};taille();addEventListener('resize',taille);
  const parleMaintenant=()=>{try{if(window.speechSynthesis&&speechSynthesis.speaking)return true}catch(e){}return !!(etat()&&etat().parle)};
  const boucle=now=>{if(fini)return;const t=(now-debut)/1000;c.setTransform(dpr,0,0,dpr,0,0);fond(c,W,H);bulles(c,W,H,t);
    const vise=parleMaintenant()?1:0;niveau+=(vise-niveau)*.12;
    const R=Math.min(W*.42,H*.24),cy=H*.40,apparition=Math.min(1,t/1.2);c.globalAlpha=apparition;
    dessiner(c,W/2,cy,R*(.85+.15*apparition),t,{parle:niveau});titre(c,W/2,cy+R*1.38,Math.min(W*.11,52));c.globalAlpha=1;
    sous.style.top=(cy+R*1.62)+'px';
    // sous-titres au rythme de la voix (ou d'une lecture normale sans voix)
    if(parleDepuis){const s=(now-parleDepuis)/1000,i=Math.min(MORCEAUX.length-1,Math.floor(s/1.55));
      const txt=MORCEAUX.slice(0,i+1).join(' ').replace(/^(.*?[.]) /,'');if(sous.textContent!==txt)sous.textContent=txt;
      if(s>MORCEAUX.length*1.55+1.6&&!parleMaintenant())fermer()}
    requestAnimationFrame(boucle)};
  requestAnimationFrame(boucle);
  function dire(){if(aParle)return;aParle=true;parleDepuis=performance.now();
    try{if(etat()&&etat().voixActive===false)return;if(typeof parler==='function')parler(PHRASE,{force:true});else if(window.speechSynthesis){const u=new SpeechSynthesisUtterance(PHRASE);u.lang='fr-FR';speechSynthesis.speak(u)}}catch(e){}}
  function fermer(){if(fini)return;fini=true;try{if(typeof stopParole==='function')stopParole();else if(window.speechSynthesis)speechSynthesis.cancel()}catch(e){}
    d.style.opacity='0';setTimeout(()=>d.remove(),650)}
  // dans l'appli Android la voix part toute seule ; dans un navigateur elle peut demander un premier toucher
  setTimeout(()=>{dire();setTimeout(()=>{if(!fini&&!parleMaintenant()&&!(etat()&&etat().voixActive===false)&&!window.ClipiaAndroid){aParle=false;parleDepuis=0;sous.textContent='';aide.textContent='Touchez pour m’écouter'}},1500)},900);
  d.addEventListener('click',()=>{if(!aParle&&aide.textContent!=='Touchez pour passer'){aide.textContent='Touchez pour passer';dire();return}fermer()});
  setTimeout(fermer,20000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',intro);else intro();
})();
