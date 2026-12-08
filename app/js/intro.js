'use strict';
/* Clipia X10 — sphère animée (logo vivant) et présentation à l'ouverture.
   Tout est dessiné en direct : aucun fichier vidéo à télécharger.
   Déroulé : la sphère apparaît, tourne lentement au milieu de bulles qui flottent,
   et bat doucement, comme un cœur, pendant qu'elle se présente. */
(function(){
const TAU=Math.PI*2;
let _g=7;const alea=()=>(_g=(_g*16807)%2147483647)/2147483647;
const lisse=x=>x<=0?0:x>=1?1:x*x*(3-2*x);

/* points de la sphère (spirale de Fibonacci légèrement désordonnée, en volume) */
const NB=900,PTS=[];
for(let i=0;i<NB;i++){const y=1-2*(i+.5)/NB,r=Math.sqrt(1-y*y),a=i*2.399963+alea()*.9,k=.72+.28*Math.sqrt(alea()),yy=y+(alea()-.5)*.04;PTS.push([Math.cos(a)*r*k,yy*k,Math.sin(a)*r*k,alea()])}
const ETOILES=[[-.27,-.44,1],[-.06,-.40,.8],[-.36,-.10,.9],[.45,-.03,.8],[-.29,.02,.7],[-.10,.19,1],[.13,.25,.9],[.02,.34,.8],[-.10,.42,.9]];

function etoile(c,x,y,s,a){c.save();c.globalAlpha=a;c.strokeStyle='#f4fff0';c.lineWidth=Math.max(1,s*.12);c.beginPath();c.moveTo(x-s,y);c.lineTo(x+s,y);c.moveTo(x,y-s);c.lineTo(x,y+s);c.stroke();
  const g=c.createRadialGradient(x,y,0,x,y,s*.5);g.addColorStop(0,'#ffffff');g.addColorStop(1,'rgba(200,255,170,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,s*.5,0,TAU);c.fill();c.restore()}
function noeud(c,x,y,s){const g=c.createRadialGradient(x,y,0,x,y,s);g.addColorStop(0,'rgba(220,255,230,.95)');g.addColorStop(.25,'rgba(90,240,160,.55)');g.addColorStop(1,'rgba(60,220,140,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,s,0,TAU);c.fill()}
function anneau(c,cx,cy,rx,ry,rot,coul,larg,alpha){c.save();c.globalAlpha*=alpha;c.translate(cx,cy);c.rotate(rot);c.strokeStyle=coul;c.lineWidth=larg;c.shadowColor='#3ddc97';c.shadowBlur=larg*3;c.beginPath();c.ellipse(0,0,rx,ry,0,0,TAU);c.stroke();c.restore()}
function surAnneau(cx,cy,rx,ry,rot,a){const x=Math.cos(a)*rx,y=Math.sin(a)*ry;return[cx+x*Math.cos(rot)-y*Math.sin(rot),cy+x*Math.sin(rot)+y*Math.cos(rot)]}

/* dessine la sphère centrée en (cx,cy), de rayon de référence R, à l'instant t (secondes).
   o.angle : rotation de la sphère ; o.bat : battement 0→1 (gonfle et illumine) */
function dessiner(c,cx,cy,R,t,o){
  o=o||{};const bat=o.bat||0,pa=Math.max(0,Math.min(1,o.parle||0)),fixe=!!o.fixe;
  /* couleur : rose-violet au repos, bleu-cyan lumineux quand elle parle, puis retour en douceur */
  const mix=(a,b)=>a.map((v,i)=>Math.round(v+(b[i]-v)*pa));
  const hc=mix([225,80,190],[70,170,255]),hc2=mix([160,50,170],[60,90,220]);
  // halo
  let g=c.createRadialGradient(cx,cy,0,cx,cy,R*1.05);g.addColorStop(0,`rgba(${hc},${.72+bat*.28})`);g.addColorStop(.3,`rgba(${hc2},.5)`);g.addColorStop(.55,'rgba(90,30,130,.3)');g.addColorStop(1,'rgba(40,20,90,0)');
  c.fillStyle=g;c.beginPath();c.arc(cx,cy,R*1.05,0,TAU);c.fill();
  // anneau extérieur (cyan) et anneau vert
  const ge=c.createLinearGradient(cx-R,cy-R,cx+R,cy+R);ge.addColorStop(0,'#2bb3a8');ge.addColorStop(.5,'#5fe6e0');ge.addColorStop(1,'#2a9fc0');
  /* les anneaux tournent autour d'elle (plus vite quand elle parle) */
  const va=fixe?0:t*(1+pa*1.2),r1=fixe?0:va*.22,r2=fixe?.05:.05-va*.17,ry2=fixe?R*.74:R*(.74+.1*Math.sin(va*.45)),ry1=fixe?R*1.02:R*(1.02-.1*Math.abs(Math.sin(va*.3)));
  anneau(c,cx,cy+R*.02,R*1.0,ry1,r1,ge,Math.max(1.2,R*.007),.9);
  anneau(c,cx+R*.03,cy+R*.05,R*.81,ry2,r2,'#36d98f',Math.max(1.5,R*.011),.95);
  // particules de la sphère
  const ay=o.angle===undefined?t*.35:o.angle,ca=Math.cos(ay),sa=Math.sin(ay),cb=Math.cos(.35),sb=Math.sin(.35),rs=R*.6*(1+bat*.07),L=[];
  /* quand elle parle, la sphère se déforme comme dans l'appli (vagues qui suivent la voix) */
  const amp=pa*(.05+.06*Math.abs(Math.sin(t*7.1))*Math.abs(Math.sin(t*3.0+1)));
  for(const p of PTS){const w=1+amp*1.4*Math.sin(t*3.8+p[0]*5+p[1]*4+p[2]*6);let x=p[0]*w*ca+p[2]*w*sa,z=-p[0]*w*sa+p[2]*w*ca,y=p[1]*w*cb-z*sb;z=p[1]*w*sb+z*cb;L.push([cx+x*rs,cy+y*rs,z,p[3]])}
  const pc0=mix([235,90,210],[80,190,255]),pc1=mix([20,60,20],[60,50,0]);
  L.sort((a,b)=>a[2]-b[2]);
  for(const q of L){const d=(q[2]+1)/2,s=Math.max(.6,R*(.006+.011*d)),a=.25+.75*d,tw=.8+.2*Math.sin(t*3+q[3]*20);
    c.fillStyle=`rgba(${Math.min(255,pc0[0]+pc1[0]*d)|0},${Math.min(255,pc0[1]+pc1[1]*d+bat*30)|0},${Math.min(255,pc0[2]+pc1[2]*d)|0},${Math.min(1,a*tw+bat*.15).toFixed(3)})`;c.beginPath();c.arc(q[0],q[1],s,0,TAU);c.fill()}
  // anneau incliné qui traverse la sphère
  const rot=fixe?-.55+.04*Math.sin(t*.6):-.55+va*.28;
  anneau(c,cx+R*.02,cy,R*.84,R*.42,rot,'#3ec9a0',Math.max(1.2,R*.008),.85);
  // noeuds lumineux qui tournent sur les anneaux
  if(!o.fixe){const n1=surAnneau(cx+R*.03,cy+R*.05,R*.81,ry2,r2,t*.5+2.6),n2=surAnneau(cx+R*.02,cy,R*.84,R*.42,rot,-t*.7+.4),n3=surAnneau(cx,cy+R*.02,R*1.0,ry1,r1,t*.25-.3);
    noeud(c,n1[0],n1[1],R*.09);noeud(c,n2[0],n2[1],R*.08);noeud(c,n3[0],n3[1],R*.08)}
  else{noeud(c,cx-R*.72,cy-R*.32,R*.09);noeud(c,cx+R*.9,cy-R*.32,R*.08);noeud(c,cx-R*.41,cy+R*.62,R*.08)}
  // étoiles scintillantes
  ETOILES.forEach(([x,y,k],i)=>etoile(c,cx+x*R*1.5,cy+y*R*1.5,R*.05*k,o.fixe?.9:.45+.55*Math.abs(Math.sin(t*1.3+i*1.7))));
}

function fond(c,w,h){const g=c.createRadialGradient(w/2,h*.42,0,w/2,h*.42,Math.max(w,h)*.75);g.addColorStop(0,'#1a1450');g.addColorStop(.55,'#0c0b2c');g.addColorStop(1,'#05061a');c.fillStyle=g;c.fillRect(0,0,w,h)}

/* titre « CLIPIA X10 » sous la sphère */
function titre(c,cx,y,taille){c.save();c.textAlign='left';c.textBaseline='alphabetic';c.font=`800 ${taille}px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif`;
  const esp=taille*.22,m1='CLIPIA',m2='X10',lg=s=>[...s].reduce((a,ch)=>a+c.measureText(ch).width+esp,0)-esp,w1=lg(m1),w2=lg(m2),blanc=taille*.55,tot=w1+blanc+w2;
  let x=cx-tot/2;c.fillStyle='#f2f3ff';for(const ch of m1){c.fillText(ch,x,y);x+=c.measureText(ch).width+esp}
  x+=blanc;const x0=x,gr=c.createLinearGradient(x0,0,x0+w2,0);gr.addColorStop(0,'#3d6bff');gr.addColorStop(.5,'#7a5cff');gr.addColorStop(1,'#b44dff');c.fillStyle=gr;
  for(const ch of m2){c.fillText(ch,x,y);x+=c.measureText(ch).width+esp}c.restore()}

/* image fixe du logo (pour les icônes) */
function logo(c,taille,{texte=true,fondPlein=true}={}){const w=taille,h=taille;if(fondPlein)fond(c,w,h);
  if(texte){dessiner(c,w/2,h*.43,w*.34,1.2,{fixe:true});titre(c,w/2,h*.92,w*.105)}else dessiner(c,w/2,h/2,w*.44,1.2,{fixe:true})}

window.ClipiaSphere={dessiner,logo,titre,fond};

/* ── présentation à l'ouverture ───────────────────────────────────────── */
const etat=()=>{try{return E}catch(e){return null}};
const PHRASE="Bonjour, je suis Clipia, ton assistant personnel. Je suis là pour t'aider à créer toutes tes idées.";
/* voix de l'intro, dans l'ordre : la voix naturelle choisie (gardée en mémoire), puis le fichier
   enregistré avec une voix IA (sons/intro.mp3, voir le workflow « Voix de l'intro »), puis la voix du téléphone */
const SON='sons/intro.mp3';
const MORCEAUX=["Bonjour, je suis Clipia,","ton assistant personnel.","Je suis là pour t'aider","à créer toutes tes idées."],PAS=1.55;
/* battement de cœur : « poum-poum » toutes les 0,85 s */
const battement=s=>{const p=(s%.85)/.85;return Math.exp(-Math.pow((p-.08)/.05,2))+.6*Math.exp(-Math.pow((p-.3)/.05,2))};
function intro(force){
  if(force!==true){if(window.__clipiaVerrou)return;   // l'appli est verrouillée : l'intro viendra après le déverrouillage
    if(window.__clipiaSansIntro||/[?&]intro=0/.test(location.search))return;
  try{if(sessionStorage.getItem('clipia.intro'))return;sessionStorage.setItem('clipia.intro','1')}catch(e){}}
  if(document.getElementById('intro'))return;
  const d=document.createElement('div');d.id='intro';
  d.style.cssText='position:fixed;inset:0;z-index:100;background:#05061a;transition:opacity .7s;cursor:pointer;touch-action:manipulation';
  d.innerHTML='<canvas style="position:absolute;inset:0;width:100%;height:100%"></canvas><div id="introSous" style="position:absolute;left:24px;right:24px;text-align:center;color:#eef0ff;font:500 clamp(17px,4.6vw,24px)/1.45 system-ui,sans-serif;min-height:3em"></div><div id="introAide" style="position:absolute;left:0;right:0;bottom:calc(env(safe-area-inset-bottom) + 26px);text-align:center;color:#a9afd6;letter-spacing:3px;font:400 14px system-ui,sans-serif">Touchez pour passer</div>';
  document.body.appendChild(d);
  const cv=d.querySelector('canvas'),c=cv.getContext('2d'),sous=d.querySelector('#introSous'),aide=d.querySelector('#introAide');
  let W=0,H=0,dpr=1,fini=false,debut=performance.now(),parleDepuis=0,aParle=false,niv=0,dern=0,audio=null,enAttente=false;
  const taille=()=>{dpr=Math.min(2,window.devicePixelRatio||1);W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr};taille();addEventListener('resize',taille);
  /* bulles qui flottent dans tous les sens ; certaines passent devant la sphère */
  const BUL=Array.from({length:34},()=>{const a=Math.random()*TAU,v=.006+Math.random()*.018;return{x:Math.random(),y:Math.random(),vx:Math.cos(a)*v,vy:Math.sin(a)*v-.006,r:.01+Math.pow(Math.random(),2)*.05,z:Math.random(),p:Math.random()*TAU}});
  function bulle(b,t){const m=Math.min(W,H),r=b.r*m,x=b.x*W+Math.sin(t*.6+b.p)*m*.012,y=b.y*H+Math.cos(t*.5+b.p)*m*.01;
    c.save();c.globalAlpha=.55+.45*b.z;const g=c.createRadialGradient(x-r*.35,y-r*.4,r*.05,x,y,r);g.addColorStop(0,'rgba(150,140,230,.55)');g.addColorStop(.6,'rgba(55,50,130,.35)');g.addColorStop(1,'rgba(30,28,85,.25)');
    c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();c.strokeStyle='rgba(150,140,240,.35)';c.lineWidth=1;c.stroke();c.restore()}
  function bouger(dt){for(const b of BUL){b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.x<-.12)b.x=1.12;if(b.x>1.12)b.x=-.12;if(b.y<-.12)b.y=1.12;if(b.y>1.12)b.y=-.12}}
  /* Clipia tourne la tête : de profil, puis de trois quarts, puis de face ; elle parle ensuite.
     Autour d'elle, des sphères reliées entre elles tournent et un fluide lumineux ondule. */
  const V=window.ClipiaVisage,MASQ={};
  function masque(n){if(MASQ[n])return MASQ[n];if(!V||!V.pret(n))return null;const i=V.images[n],w=i.naturalWidth,h=i.naturalHeight,cv=document.createElement('canvas');cv.width=w;cv.height=h;
    const x=cv.getContext('2d');x.drawImage(i,0,0);const im=x.getImageData(0,0,w,h),d=im.data;
    for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++){const u=(xx/w-.5)*2,v=(yy/h-.5)*2,e=Math.hypot(u,v),a=(1-lisse((e-.72)/.28))*lisse(yy/h/.06)*lisse((1-yy/h)/.12)*lisse(xx/w/.05)*lisse((1-xx/w)/.05),k=(yy*w+xx)*4;d[k+3]=Math.round(a*255)}
    x.putImageData(im,0,0);return MASQ[n]=cv}
  if(V){V.charger('profil');V.charger('tq')}
  /* la vraie vidéo de Clipia qui tourne la tête (sans son) ; repli : fondu entre les trois photos */
  let vid=null,vidEtat='ko',vidCv=null,vidMasque=null;
  if(V&&V.VID){vidEtat='attente';vid=document.createElement('video');vid.muted=true;vid.playsInline=true;vid.setAttribute('playsinline','');vid.preload='auto';vid.src=V.VID.src;
    vid.addEventListener('playing',()=>{if(vidEtat==='attente')vidEtat='joue'});vid.addEventListener('ended',()=>{vidEtat='fini'});vid.addEventListener('error',()=>{if(vidEtat!=='fini')vidEtat='ko'});
    setTimeout(()=>{if(vidEtat==='attente'){vidEtat='ko';try{vid.pause()}catch(e){}}},2500);
    setTimeout(()=>{try{const p=vid.play();if(p&&p.catch)p.catch(()=>{vidEtat='ko'})}catch(e){vidEtat='ko'}},250)}
  function masqueVideo(){if(vidMasque)return vidMasque;const Q=V.VID,w=Q.w,h=Q.h,cv=document.createElement('canvas');cv.width=w;cv.height=h;const x=cv.getContext('2d'),im=x.createImageData(w,h),d=im.data;
    for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++){const ox=(Q.s*(xx-Q.cx)+540.5)/1080,oy=(Q.s*(yy-Q.cy)+230)/606,e=Math.hypot((ox-.5)*2,(oy-.5)*2);
      const a=ox<0||ox>1||oy<0||oy>1?0:(1-lisse((e-.72)/.28))*lisse(oy/.06)*lisse((1-oy)/.12)*lisse(ox/.05)*lisse((1-ox)/.05),k=(yy*w+xx)*4;d[k]=d[k+1]=d[k+2]=255;d[k+3]=Math.round(a*255)}
    x.putImageData(im,0,0);return vidMasque=cv}
  function clipia(t,now,app){const k=Math.min(W/430,H*.6/606),X=W/2,Y=H*.38,rot=lisse((t-1.5)/3.2),A=V.ALIGNE;
    if(vidEtat==='joue'||vidEtat==='fini'){const Q=V.VID,an=V.L.ancre;
      if(vidEtat==='joue'&&vid.readyState>=2){if(!vidCv){vidCv=document.createElement('canvas');vidCv.width=Q.w;vidCv.height=Q.h}const vx=vidCv.getContext('2d');
        vx.globalCompositeOperation='source-over';vx.clearRect(0,0,Q.w,Q.h);vx.drawImage(vid,0,0,Q.w,Q.h);vx.globalCompositeOperation='destination-in';vx.drawImage(masqueVideo(),0,0);
        c.save();c.globalAlpha=app;c.drawImage(vidCv,X+(Q.s*(0-Q.cx)+540.5-an[0])*k,Y+(Q.s*(0-Q.cy)+230-an[1])*k,Q.w*Q.s*k,Q.h*Q.s*k);c.restore();
        /* pendant le gros plan, rien ne passe devant son visage ; les sphères et les auréoles arrivent avec le plan large */
        const large=vid.currentTime>=3.9;V.dessiner(c,X,Y,k,now,{crop:[0,0,1080,606],orbes:large?14:0,aureoles:large,fluide:3,alpha:0,vig:.72})}
      else V.dessiner(c,X,Y,k,now,{crop:[0,0,1080,606],orbes:14,fluide:3,alpha:app,vig:.72});
      return Y+330*k}
    const couche=(n,al,dx,sx)=>{if(al<=.01)return;const m=masque(n);if(!m)return;const s=k*A.face.d/A[n].d,a=A[n].ancre;
      c.save();c.globalAlpha=al*app;c.translate(X+dx*k,Y);c.scale(sx,1);c.drawImage(m,-a[0]*s,-a[1]*s,m.width*s,m.height*s);c.restore()};
    const a1=1-lisse(rot/.5),a2=rot<.5?lisse(rot/.5):1-lisse((rot-.5)/.5),a3=lisse((rot-.5)/.5);
    couche('profil',a1,40*(1-rot),1-.06*lisse(rot/.5));
    couche('tq',a2,40*(1-rot),.94+.06*lisse(rot));
    V.dessiner(c,X+40*(1-rot)*k,Y,k,now,{crop:[0,0,1080,606],orbes:14,fluide:3,alpha:a3*app,vig:.72});
    return Y+330*k}
  const audioJoue=()=>!!(audio&&!audio.paused&&!audio.ended);
  const parleMaintenant=()=>{if(audioJoue())return true;try{if(window.speechSynthesis&&speechSynthesis.speaking)return true}catch(e){}return !!(etat()&&etat().parle)};
  const boucle=now=>{if(fini)return;const t=(now-debut)/1000,dt=Math.min(.05,(now-(dern||now))/1000);dern=now;bouger(dt);
    c.setTransform(dpr,0,0,dpr,0,0);fond(c,W,H);
    const R=Math.min(W*.42,H*.24),cy=H*.40,app=lisse(t/1.6);
    let s=-1;if(parleDepuis)s=(now-parleDepuis)/1000;
    const enParole=audio?audioJoue():(parleMaintenant()||(s>=0&&s<MORCEAUX.length*PAS));niv+=((enParole?1:0)-niv)*.08;
    const bat=niv*battement(Math.max(0,s));
    BUL.filter(b=>b.z<.7).forEach(b=>bulle(b,t));
    if(window.ClipiaVisage){const ty=clipia(t,now,app);c.globalAlpha=app;titre(c,W/2,ty,Math.min(W*.11,52));c.globalAlpha=1;BUL.filter(b=>b.z>=.7).forEach(b=>bulle(b,t));sous.style.top=(ty+Math.min(W*.11,52)*.7)+'px'}
    else{c.globalAlpha=app;dessiner(c,W/2,cy,R*(.7+.3*app)*(1+bat*.035),t,{angle:t*.3,bat,parle:niv});
    titre(c,W/2,cy+R*1.38,Math.min(W*.11,52));c.globalAlpha=1;
    BUL.filter(b=>b.z>=.7).forEach(b=>bulle(b,t));
    sous.style.top=(cy+R*1.62)+'px'}
    // sous-titres au rythme de la voix
    if(s>=0){const i=Math.min(MORCEAUX.length-1,audio&&audio.duration?Math.floor(audio.currentTime/audio.duration*MORCEAUX.length):Math.floor(s/PAS));
      const txt=MORCEAUX.slice(0,i+1).join(' ').replace(/^(.*?[.]) /,'');if(sous.textContent!==txt)sous.textContent=txt;
      if(audio?(audio.ended&&s>2):(s>MORCEAUX.length*PAS+1.6&&!parleMaintenant()))fermer()}
    requestAnimationFrame(boucle)};
  requestAnimationFrame(boucle);
  function voixTelephone(){parleDepuis=performance.now();try{if(typeof parler==='function')parler(PHRASE,{force:true});else if(window.speechSynthesis){const u=new SpeechSynthesisUtterance(PHRASE);u.lang='fr-FR';speechSynthesis.speak(u)}}catch(e){}}
  function dire(){if(aParle)return;aParle=true;parleDepuis=performance.now();try{if(window.ClipiaVisage)ClipiaVisage.dire(PHRASE,{humeur:'sourire'})}catch(e){}
    if(etat()&&etat().voixActive===false)return;
    let repli=false;const versTel=()=>{if(repli||fini)return;repli=true;audio=null;voixTelephone()};
    const jouer=src=>{const a=new Audio(src);enAttente=true;a.onerror=()=>{enAttente=false;versTel()};
      a.play().then(()=>{enAttente=false;if(repli||fini){a.pause();return}audio=a;parleDepuis=performance.now()}).catch(e=>{enAttente=false;
        if(e&&e.name==='NotAllowedError'&&!repli){repli=true;aParle=false;parleDepuis=0;sous.textContent='';aide.textContent='Touchez pour m\u2019écouter'}else versTel()})};
    const ia=window.VoixIA&&VoixIA.pret()?Promise.race([VoixIA.voixIntro(PHRASE),new Promise(r=>setTimeout(()=>r(null),6000))]).catch(()=>null):Promise.resolve(null);
    enAttente=true;ia.then(b=>{enAttente=false;if(fini||repli)return;jouer(b?URL.createObjectURL(b):SON)})}
  function fermer(){if(fini)return;fini=true;try{if(audio)audio.pause()}catch(e){}try{if(typeof stopParole==='function')stopParole();else if(window.speechSynthesis)speechSynthesis.cancel()}catch(e){}
    d.style.opacity='0';setTimeout(()=>d.remove(),750)}
  // elle se présente une fois apparue ; dans un navigateur la voix peut demander un premier toucher
  const go=()=>{dire();setTimeout(()=>{if(!fini&&!enAttente&&!audio&&!parleMaintenant()&&!(etat()&&etat().voixActive===false)&&!window.ClipiaAndroid){aParle=false;parleDepuis=0;sous.textContent='';aide.textContent='Touchez pour m’écouter'}},1500)};
  /* elle parle en même temps que la vidéo (sa bouche bouge dès 0,45 s) ; sans vidéo, après le fondu des photos */
  if(window.ClipiaVisage){let parti=false;const att=setInterval(()=>{if(fini||parti){clearInterval(att);return}const t=(performance.now()-debut)/1000;
    if((vidEtat==='joue'&&vid.currentTime>=.45)||vidEtat==='fini'||(vidEtat==='ko'&&t>=4.9)){parti=true;clearInterval(att);go()}},80)}
  else setTimeout(go,1800);
  d.addEventListener('click',()=>{if(!aParle&&aide.textContent!=='Touchez pour passer'){aide.textContent='Touchez pour passer';dire();return}fermer()});
  setTimeout(fermer,22000);
}
window.ClipiaSphere.intro=()=>intro(true);
window.ClipiaSphere.introAuto=()=>intro();
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',intro);else intro();
})();
