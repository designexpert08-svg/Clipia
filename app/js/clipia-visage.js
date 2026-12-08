'use strict';
/* Clipia X10 — Clipia en personne : son visage remplace la sphère.
   Le visage (img/clipia-face.jpg) est déformé en direct par un petit programme WebGL :
   mâchoire et lèvres qui suivent la voix, clignements des yeux, regard qui bouge,
   tête qui respire, et expressions (sourire, désolée, en colère, surprise).
   La bouche suit le vrai son quand la voix est un fichier (voix IA, voix enregistrée, intro) ;
   avec la voix du téléphone, elle suit le texte prononcé, syllabe par syllabe.
   Autour d'elle : des auréoles qui s'agitent quand elle parle, des sphères reliées entre elles
   et un fluide lumineux. Quand c'est à toi de parler, la sphère orange apparaît au milieu
   de son torse et elle dit « Je t'écoute ». */
(function(){
const TAU=Math.PI*2;
const lisse=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const borne=(x,a,b)=>x<a?a:x>b?b:x;
const norm=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
const E_=()=>{try{return E}catch(e){return null}};

/* ── images et repères du visage (en pixels de l'image 1080 × 606) ───────── */
const IMG={face:'img/clipia-face-hd.jpg',profil:'img/clipia-profil.jpg',tq:'img/clipia-troisquarts.jpg'};
const L={mc:[541,330],mw:37,el:[490,230],er:[591,230],es:[23,10],hc:[541,262],piv:[541,430],hr:150,chin:362,
  torse:[541,552],tete:[541,236],ancre:[541,280]};
/* repères pour la rotation de la tête : milieu des yeux et bouche de chaque image */
const ALIGNE={profil:{ancre:[725,298],d:185},tq:{ancre:[617,302],d:156},face:{ancre:[540.5,280.5],d:101}};
/* vidéo de l'intro (Clipia tourne la tête) : pixel (x,y) de la vidéo → repère du visage = VID.s*(x-VID.cx)+540.5, VID.s*(y-VID.cy)+230 */
const VID={src:'img/clipia-intro.mp4',s:101/124,cx:640,cy:272.2,w:1280,h:720};
const images={};
function charger(n){if(images[n])return images[n];const i=new Image();i.decoding='async';i.src=IMG[n];images[n]=i;return i}
const pret=n=>{const i=charger(n);return i.complete&&i.naturalWidth>0};

/* ── rendu WebGL du visage ─────────────────────────────────────────────── */
const VS='attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
const FS=`precision highp float;
uniform sampler2D T;uniform vec2 TS;uniform vec4 CROP;uniform float SC;
uniform float JAW,WIDE,ROUND,SMILE,SAD,ANGRY,SURP,BLL,BLR,GLOW,VIG;
uniform vec2 GAZE;uniform vec3 HEAD;
uniform vec2 MC,EL,ER,ES,HC,PIV;uniform float MW,HR,CHIN;
varying vec2 v;
float g(vec2 p,vec2 c,float s){vec2 d=p-c;return exp(-dot(d,d)/(2.*s*s));}
vec3 tx(vec2 p){return texture2D(T,clamp(p*SC,vec2(1.),TS-1.)/TS).rgb;}
void paupiere(inout vec3 col,vec2 q,vec2 c,float b){
  if(b<.02)return;vec2 r=(q-c)/ES;float ax=abs(r.x);if(ax>1.25)return;
  float m=min(ax,1.);float h=sqrt(max(0.,1.-m*m));
  float top=c.y-ES.y*(h*1.2+.2),bot=c.y+ES.y*(h*1.05+.15),lid=top+b*(bot-top);
  float wx=1.-smoothstep(1.,1.25,ax);float A=top-9.;
  /* la peau de la paupière (et ses cils) glisse vers le bas sur l'œil */
  if(q.y>A&&q.y<lid){float sy=A+(q.y-A)*(top-A)/max(lid-A,.5);vec3 pp=tx(vec2(q.x,sy))*mix(.45,1.,smoothstep(0.,2.2,lid-q.y)*(1.-step(lid,q.y))+(1.-smoothstep(.1,.3,b)));col=mix(col,pp,wx);}
}
void main(){
  vec2 p=CROP.xy+v*CROP.zw;
  float hw=1.-smoothstep(HR,HR*1.75,length((p-HC)*vec2(1.,.82)));
  float a=-HEAD.x*hw;vec2 d=p-PIV;p=PIV+vec2(cos(a)*d.x-sin(a)*d.y,sin(a)*d.x+cos(a)*d.y)-HEAD.yz*hw;
  vec2 q=p;vec2 D=vec2(0.);
  vec2 cl=MC+vec2(-MW,0.),cr=MC+vec2(MW,0.);
  D+=SMILE*(vec2(-4.5,-6.5)*g(q,cl,12.)+vec2(4.5,-6.5)*g(q,cr,12.)+vec2(0.,-3.)*(g(q,MC+vec2(-40.,-32.),16.)+g(q,MC+vec2(40.,-32.),16.))+vec2(0.,-1.6)*(g(q,EL+vec2(0.,10.),8.)+g(q,ER+vec2(0.,10.),8.)));
  D+=SAD*(vec2(0.,5.5)*(g(q,cl,11.)+g(q,cr,11.))+vec2(0.,-6.)*(g(q,EL+vec2(17.,-27.),12.)+g(q,ER+vec2(-17.,-27.),12.))+vec2(0.,2.5)*(g(q,EL+vec2(-17.,-25.),12.)+g(q,ER+vec2(17.,-25.),12.))+vec2(0.,1.5)*(g(q,EL+vec2(0.,-9.),8.)+g(q,ER+vec2(0.,-9.),8.)));
  D+=ANGRY*(vec2(3.5,7.5)*g(q,EL+vec2(16.,-25.),13.)+vec2(-3.5,7.5)*g(q,ER+vec2(-16.,-25.),13.)+vec2(0.,-2.)*(g(q,EL+vec2(-18.,-27.),12.)+g(q,ER+vec2(18.,-27.),12.))+vec2(0.,-2.4)*(g(q,EL+vec2(0.,10.),8.)+g(q,ER+vec2(0.,10.),8.))+vec2(3.,2.5)*g(q,cl,10.)+vec2(-3.,2.5)*g(q,cr,10.)+vec2(0.,-1.5)*g(q,MC+vec2(0.,-22.),9.));
  D+=SURP*(vec2(0.,-6.5)*(g(q,EL+vec2(0.,-26.),18.)+g(q,ER+vec2(0.,-26.),18.))+vec2(0.,-2.)*(g(q,EL+vec2(0.,-9.),7.)+g(q,ER+vec2(0.,-9.),7.)));
  D+=WIDE*(vec2(-3.,-1.)*g(q,cl,10.)+vec2(3.,-1.)*g(q,cr,10.));
  D+=ROUND*(vec2(5.,0.)*g(q,cl,11.)+vec2(-5.,0.)*g(q,cr,11.));
  q-=D;
  /* bouche : la mâchoire descend, la lèvre du haut se soulève, l'intérieur apparaît */
  float mw=MW*(1.+.08*WIDE-.15*ROUND+.04*SMILE);
  float dx=(q.x-MC.x)/mw;float lens=pow(max(0.,1.-dx*dx),.7);
  float jw=1.-smoothstep(52.,78.,abs(q.x-MC.x));
  float ly=MC.y+SMILE*1.2*(1.-lens)*-2.;
  vec2 s=q;float J=JAW;
  float up=J*.28*lens;
  if(q.y>=ly){float rel=q.y-ly;float wl=mix(lens,jw,smoothstep(0.,24.,rel));float fy=1.-smoothstep(CHIN-4.,CHIN+28.,q.y);s.y=q.y-J*wl*fy;}
  else{s.y=q.y+up*exp(-pow((ly-q.y)/14.,2.));}
  float yt=ly-up,yb=ly+J*lens;float gh=yb-yt;
  float dedans=clamp(min(q.y-yt,yb-q.y)/1.3,0.,1.)*step(.6,J*lens);
  /* regard */
  vec2 rl=(q-EL)/(ES*1.1),rr=(q-ER)/(ES*1.1);
  float wl2=pow(max(0.,1.-dot(rl,rl)),2.),wr2=pow(max(0.,1.-dot(rr,rr)),2.);
  s-=vec2(GAZE.x*3.2,GAZE.y*1.6)*(wl2+wr2);
  vec3 col=tx(s);
  if(dedans>0.){float tp=clamp((q.y-yt)/max(gh,1.),0.,1.);
    vec3 fond=mix(vec3(.07,.02,.06),vec3(.16,.04,.09),tp)*(.7+.3*lens);
    float dents=(1.-smoothstep(.12,.24,tp))*smoothstep(4.,8.,gh)*(1.-smoothstep(.45,.8,abs(dx)));
    fond=mix(fond,vec3(.66,.68,.80)*(.55+.45*lens)*(.8+.2*(1.-tp/.24)),dents*.9);
    float langue=smoothstep(.62,.9,tp)*smoothstep(9.,14.,gh)*(1.-smoothstep(.4,.8,abs(dx)));
    fond=mix(fond,vec3(.42,.13,.2),langue*.8);
    col=mix(col,fond,dedans);}
  paupiere(col,q,EL,BLL);paupiere(col,q,ER,BLR);
  if(GLOW>0.){vec2 il=q-EL-vec2(GAZE.x*3.,GAZE.y*1.5),ir=q-ER-vec2(GAZE.x*3.,GAZE.y*1.5);
    float ii=exp(-dot(il,il)/40.)*(1.-BLL)+exp(-dot(ir,ir)/40.)*(1.-BLR);col+=vec3(.1,.38,.7)*GLOW*ii;}
  float e=length((v-.5)*2.);float al=1.-smoothstep(VIG,1.,e);
  al*=smoothstep(0.,.06,v.y)*smoothstep(0.,.12,1.-v.y)*smoothstep(0.,.05,v.x)*smoothstep(0.,.05,1.-v.x);
  gl_FragColor=vec4(col*al,al);
}`;
let gl=null,glc=null,prog=null,U={},tex=null,texOk=false,glKo=false;
function initGL(){
  try{glc=document.createElement('canvas');glc.width=glc.height=4;
    gl=glc.getContext('webgl',{premultipliedAlpha:true,preserveDrawingBuffer:true,alpha:true,antialias:false})||glc.getContext('experimental-webgl');
    if(!gl){glKo=true;return false}
    const sh=(t,src)=>{const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s};
    prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,VS));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const loc=gl.getAttribLocation(prog,'a');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
    ['T','TS','SC','CROP','JAW','WIDE','ROUND','SMILE','SAD','ANGRY','SURP','BLL','BLR','GLOW','VIG','GAZE','HEAD','MC','EL','ER','ES','HC','PIV','MW','HR','CHIN'].forEach(n=>U[n]=gl.getUniformLocation(prog,n));
    glc.addEventListener('webglcontextlost',e=>{e.preventDefault();gl=null;texOk=false});
    return true}catch(e){console.warn('[visage]',e.message);glKo=true;gl=null;return false}}
function rendre(P,crop,w,h){
  if(glKo)return null;if(!gl&&!initGL())return null;
  if(!texOk){if(!pret('face'))return null;tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,images.face);
    [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T].forEach(k=>gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);texOk=true}
  w=Math.max(8,Math.round(w));h=Math.max(8,Math.round(h));if(glc.width!==w||glc.height!==h){glc.width=w;glc.height=h}
  gl.viewport(0,0,w,h);gl.useProgram(prog);gl.uniform1i(U.T,0);
  gl.uniform2f(U.TS,images.face.naturalWidth,images.face.naturalHeight);gl.uniform1f(U.SC,images.face.naturalWidth/1080);gl.uniform4f(U.CROP,crop[0],crop[1],crop[2],crop[3]);
  const f=(n,v)=>gl.uniform1f(U[n],v),f2=(n,a)=>gl.uniform2f(U[n],a[0],a[1]);
  f('JAW',P.jaw);f('WIDE',P.wide);f('ROUND',P.round);f('SMILE',P.smile);f('SAD',P.sad);f('ANGRY',P.angry);f('SURP',P.surp);
  f('BLL',P.blink);f('BLR',P.blink);f('GLOW',P.glow);f('VIG',P.vig==null?.72:P.vig);f2('GAZE',P.gaze);gl.uniform3f(U.HEAD,P.head[0],P.head[1],P.head[2]);
  f2('MC',L.mc);f2('EL',L.el);f2('ER',L.er);f2('ES',L.es);f2('HC',L.hc);f2('PIV',L.piv);f('MW',L.mw);f('HR',L.hr);f('CHIN',L.chin);
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);return glc}

/* ── la voix : enveloppe du son (fichier) ou syllabes du texte (voix du téléphone) ── */
const ENV=new Map();
function enveloppe(src){
  if(!src)return null;if(ENV.has(src))return ENV.get(src);const o={pret:false};ENV.set(src,o);if(ENV.size>40)ENV.delete(ENV.keys().next().value);
  const C=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!C){o.ko=true;return o}
  fetch(src).then(r=>r.arrayBuffer()).then(b=>new Promise((ok,ko)=>{const ac=new C(1,2,22050);const pr=ac.decodeAudioData(b,ok,ko);if(pr&&pr.then)pr.then(ok,ko)}))
    .then(buf=>{const sr=buf.sampleRate,n=buf.length,ch=buf.numberOfChannels,d=new Float32Array(n);
      for(let c=0;c<ch;c++){const x=buf.getChannelData(c);for(let i=0;i<n;i++)d[i]+=x[i]/ch}
      const fps=60,hop=Math.round(sr/fps),nf=Math.ceil(n/hop),rms=new Float32Array(nf),zcr=new Float32Array(nf);
      for(let f=0;f<nf;f++){const a=Math.max(0,f*hop-hop/2|0),b=Math.min(n,a+hop*2);let s=0,z=0;for(let i=a;i<b;i++){s+=d[i]*d[i];if(i>a&&(d[i]>=0)!==(d[i-1]>=0))z++}rms[f]=Math.sqrt(s/Math.max(1,b-a));zcr[f]=z/Math.max(1,b-a)}
      const tri=Array.from(rms).sort((x,y)=>x-y),p95=tri[Math.floor(tri.length*.95)]||1e-3;
      o.ouv=new Float32Array(nf);o.lar=new Float32Array(nf);
      for(let f=0;f<nf;f++){let v=Math.pow(rms[f]/p95,.75);v=v<.12?0:borne((v-.12)/.88*1.08,0,1);o.ouv[f]=v;o.lar[f]=v>.05?borne((zcr[f]-.06)/.18,0,1):0}
      o.fps=fps;o.pret=true})
    .catch(()=>{o.ko=true});
  return o}
const VOY={a:[.95,.2,0],e:[.6,.55,0],i:[.35,1,0],o:[.7,0,.85],u:[.35,0,1],y:[.35,1,0]};
function syllabes(t){const s=norm(t).replace(/ou/g,'u').replace(/[^a-z ,.;:!?'-]/g,' ');const out=[];
  for(const ch of s){
    if(VOY[ch])out.push([.085,...VOY[ch]]);
    else if('mbp'.includes(ch))out.push([.06,0,0,0]);
    else if('fv'.includes(ch))out.push([.05,.1,.3,0]);
    else if('szjcx'.includes(ch))out.push([.055,.2,.7,0]);
    else if(ch===' '||ch==='\''||ch==='-')out.push([.035,.05,0,0]);
    else if(',;:'.includes(ch))out.push([.22,0,0,0]);
    else if('.!?'.includes(ch))out.push([.32,0,0,0]);
    else out.push([.05,.3,.2,0])}
  let tt=0;out.forEach(x=>{x.push(tt);tt+=x[0]});return{l:out,duree:tt}}

/* ── humeur : devinée dans ce qu'elle dit ───────────────────────────────── */
const HUMEURS={neutre:{smile:.25},sourire:{smile:1},desole:{sad:1},colere:{angry:1},surprise:{surp:1,smile:.2},reflechit:{surp:.25,smile:.1},ecoute:{surp:.2,smile:.35}};
function humeurDe(t){const m=norm(t);
  if(/(desole|pardon|malheureusement|dommage|triste|navre|excuse|helas|je n'ai pas pu|impossible)/.test(m))return'desole';
  if(/(attention|interdit|danger|inacceptable|colere|enerve|pas question|grr|arrete|stop)/.test(m))return'colere';
  if(/(waouh|wow|incroyable|oh la la|ah bon|vraiment \?|surprise|oh !|eh bien)/.test(m))return'surprise';
  if(/(bonjour|bonsoir|salut|hello|super|genial|bravo|ravie|contente|merci|parfait|avec plaisir|j'ai hate|top|felicitations|j'adore|voila|bienvenue|enchantee)/.test(m)||/!/.test(t))return'sourire';
  return'neutre'}

/* ── état animé ─────────────────────────────────────────────────────────── */
const S={jaw:0,wide:0,round:0,smile:.25,sad:0,angry:0,surp:0,blink:0,bl0:-1,blNext:1800,gaze:[0,0],gazeC:[0,0],gazeNext:0,head:[0,0,0],
  niv:0,ag:0,audio:null,env:null,texte:'',syl:null,parleDepuis:0,etaitParle:false,humeur:'neutre',humeurFin:0,forceFin:0,ecouteVis:0,dernier:0,attendIA:0};
function audioJoue(){const a=S.audio;return !!(a&&!a.paused&&!a.ended&&a.currentTime>0)}
function parleActif(now){
  if(audioJoue())return true;if(S.forceFin>now)return true;
  try{if(window.speechSynthesis&&speechSynthesis.speaking)return true}catch(e){}
  const e=E_();if(e&&e.parle){if(!S.attendIA)S.attendIA=now;
    /* un son a déjà été joué pour cette phrase : la bouche s'arrête avec lui */
    if(S.audioT>=S.attendIA)return false;
    /* voix IA en préparation : la bouche attend le son (au plus 9 s) */
    if(window.VoixIA&&VoixIA.pret()&&now-S.attendIA<9000)return false;
    return true}
  S.attendIA=0;return false}
function mettreHumeur(h,ms){S.humeur=HUMEURS[h]?h:'neutre';S.humeurFin=performance.now()+(ms||4000)}
function maj(now,mode){
  const dt=Math.min(.05,(now-(S.dernier||now))/1000);S.dernier=now;
  const parle=parleActif(now);
  if(parle&&!S.etaitParle){S.parleDepuis=now}S.etaitParle=parle;
  /* bouche */
  let o=0,w=0,r=0;
  if(parle){
    const a=S.audio,env=a&&S.env;
    if(audioJoue()&&env&&env.pret){const i=Math.floor((a.currentTime+.05)*env.fps),n=env.ouv.length;const at=k=>env.ouv[borne(k,0,n-1)];
      o=(at(i-1)+at(i)*2+at(i+1))/4;w=env.lar[borne(i,0,n-1)];r=(1-w)*lisse((o-.35)/.45)*.55}
    else{if(!S.syl)S.syl=syllabes(S.texte||'bonjour je suis clipia');const e=E_(),vit=(e&&e.vitesse)||1;
      let t=((now-S.parleDepuis)/1000)*vit;if(S.syl.duree>0)t%=S.syl.duree+.4;
      const l=S.syl.l;let k=0;while(k<l.length-1&&l[k+1][4]<=t)k++;const c=l[k]||[0,0,0,0];o=c[1]*(.85+.15*Math.sin(now/53));w=c[2];r=c[3]}}
  const k=1-Math.pow(.0015,dt);S.jaw+=(o*15-S.jaw)*Math.min(1,k*1.6);S.wide+=(w-S.wide)*k;S.round+=(r-S.round)*k;
  S.niv+=((parle?.35+o*.65:0)-S.niv)*Math.min(1,k*1.2);S.ag+=((parle?1:0)-S.ag)*Math.min(1,dt*3);
  /* humeur */
  let h=S.humeur;if(now>S.humeurFin&&!parle)h='neutre';
  if(mode==='ecoute')h='ecoute';else if(mode==='travail')h='reflechit';
  const cible=Object.assign({smile:0,sad:0,angry:0,surp:0},HUMEURS[h]);const ke=Math.min(1,dt*4);
  ['smile','sad','angry','surp'].forEach(n=>S[n]+=(cible[n]-S[n])*ke);
  /* clignements */
  if(S.bl0<0&&now>S.blNext){S.bl0=now;S.blNext=now+1800+Math.random()*4200;if(Math.random()<.15)S.blNext=now+260}
  if(S.bl0>=0){const p=(now-S.bl0)/170;if(p>=1){S.bl0=-1;S.blink=0}else S.blink=p<.45?lisse(p/.45):1-lisse((p-.45)/.55)}
  /* regard : petits mouvements ; il se fixe sur toi quand elle écoute ; il monte quand elle réfléchit */
  if(now>S.gazeNext){S.gazeNext=now+900+Math.random()*2600;S.gazeC=mode==='ecoute'?[0,0]:mode==='travail'?[(Math.random()-.5)*1.2,-.8]:[(Math.random()-.5)*(parle?.8:1.4),(Math.random()-.5)*.6]}
  S.gaze[0]+=(S.gazeC[0]-S.gaze[0])*Math.min(1,dt*14);S.gaze[1]+=(S.gazeC[1]-S.gaze[1])*Math.min(1,dt*14);
  /* tête : respiration, petits hochements quand elle parle */
  const ts=now/1000,np=S.niv;
  S.head[0]=.012*Math.sin(ts*.7)+.006*Math.sin(ts*1.9)+np*.02*Math.sin(ts*3.1)+S.sad*.02-S.angry*.01;
  S.head[1]=1.2*Math.sin(ts*.5)+np*1.5*Math.sin(ts*2.3);
  S.head[2]=.8*Math.sin(ts*1.1)+np*2.2*Math.sin(ts*4.4+1)*Math.abs(Math.sin(ts*1.3))-S.angry*1.5+S.sad*2;
  /* sphère orange : elle apparaît quand c'est à toi de parler */
  const e=E_();const vis=!!(e&&(e.ecoute||(S.ecoutePret>now)));S.ecouteVis+=((vis?1:0)-S.ecouteVis)*Math.min(1,dt*(vis?5:7));
}
function params(){return{jaw:S.jaw,wide:S.wide,round:S.round,smile:S.smile,sad:S.sad,angry:S.angry,surp:S.surp,blink:S.blink,gaze:S.gaze,head:S.head,glow:S.niv*.55}}

/* ── décor : auréoles, sphères reliées, fluide, sphère orange ──────────── */
const ORBES=Array.from({length:14},(_,i)=>({r:215+Math.random()*150,inc:.25+Math.random()*.35,rot:(Math.random()-.5)*.9,v:(.12+Math.random()*.22)*(Math.random()<.5?-1:1),p:Math.random()*TAU,
  t:4+Math.random()*9,c:[[90,220,255],[150,110,255],[230,90,220],[70,170,255]][i%4],dy:(Math.random()-.5)*120}));
function posOrbe(o,ts,parle){const a=o.p+ts*o.v*(1+parle*.6),x=Math.cos(a)*o.r,z=Math.sin(a)*o.r,y=z*o.inc+o.dy;
  return[x*Math.cos(o.rot)-y*Math.sin(o.rot),x*Math.sin(o.rot)+y*Math.cos(o.rot),z]}
function orbe(c,x,y,r,col,a){const g=c.createRadialGradient(x-r*.3,y-r*.35,r*.05,x,y,r);g.addColorStop(0,`rgba(255,255,255,${a})`);g.addColorStop(.35,`rgba(${col},${a*.85})`);g.addColorStop(1,`rgba(${col},0)`);c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}
function decorOrbes(c,cx,cy,k,ts,arriere,n,parle){
  const P=ORBES.slice(0,n).map(o=>{const p=posOrbe(o,ts,parle);return{o,x:cx+p[0]*k,y:cy+p[1]*k,z:p[2]}});
  c.save();c.globalCompositeOperation='lighter';
  /* arborescence : chaque sphère est reliée à la tête et à ses voisines */
  c.lineWidth=Math.max(.6,k*.9);
  P.forEach((p,i)=>{if((p.z<0)!==arriere)return;const q=P[(i+3)%P.length],dz=(p.z/300+1)/2;
    const an=Math.atan2(p.y-cy,p.x-cx),sx=cx+Math.cos(an)*200*k,sy=cy+Math.sin(an)*190*k;if(Math.hypot(p.x-cx,p.y-cy)>205*k){c.strokeStyle=`rgba(${p.o.c},${.12+.14*dz})`;c.beginPath();c.moveTo(sx,sy);c.quadraticCurveTo((sx+p.x)/2,(sy+p.y)/2-20*k,p.x,p.y);c.stroke()}
    if(Math.hypot(q.x-p.x,q.y-p.y)<260*k){c.strokeStyle=`rgba(${p.o.c},${.16+.14*dz})`;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);c.stroke()}});
  P.forEach(p=>{if((p.z<0)!==arriere)return;const dz=(p.z/300+1)/2;orbe(c,p.x,p.y,p.o.t*k*(.6+.7*dz)*(1+parle*.25),p.o.c,.35+.55*dz)});
  c.restore()}
function fluide(c,cx,cy,k,ts,parle,n){
  c.save();c.globalCompositeOperation='lighter';c.lineCap='round';
  for(let j=0;j<n;j++){const ph=j*2.1,amp=(40+j*18)*k*(1+parle*.5),y0=cy+(150+j*45)*k,lg=(330+j*40)*k;
    const cols=[[66,215,255],[160,110,255],[230,100,230]][j%3];
    for(let pass=0;pass<2;pass++){c.strokeStyle=`rgba(${cols},${pass?.55:.14})`;c.lineWidth=(pass?2.2:12)*k*(1+j*.15);c.beginPath();
      for(let i=0;i<=40;i++){const u=i/40,x=cx+(u*2-1)*lg,ang=u*5+ts*(.9+j*.25)+ph,y=y0-Math.sin(u*Math.PI)*(220+j*30)*k+Math.sin(ang)*amp*Math.sin(u*Math.PI);i?c.lineTo(x,y):c.moveTo(x,y)}
      c.stroke()}}
  c.restore()}
function aureoles(c,cx,cy,k,ts,ag,niv,arriere){
  /* anneaux presque ronds autour de la tête (jamais devant le visage) ; ils s'agitent quand elle parle */
  if(arriere)return;c.save();c.globalCompositeOperation='lighter';
  const AN=[[196,.93,.18,[90,220,255]],[220,.86,-.25,[160,110,255]],[246,.97,.08,[230,100,230]]];
  AN.forEach(([R,inc,rot,col],j)=>{const sp=ts*(.25+j*.08)*(1+ag*2.5)*(j%2?-1:1);
    for(let pass=0;pass<2;pass++){c.strokeStyle=`rgba(${col},${pass?.4+.45*ag:.07+.12*ag})`;c.lineWidth=(pass?1.3+ag*1.5:7+ag*7)*Math.max(.5,k);c.beginPath();
      for(let i=0;i<=72;i++){const th=i/72*TAU,wob=1+ag*(.032*Math.sin(5*th+ts*7+j)+.02*Math.sin(9*th-ts*11+j*2))*(.5+niv)+.008*Math.sin(3*th+ts*1.3+j),
        x=Math.cos(th+sp)*R*wob,y=Math.sin(th+sp)*R*inc*wob,xr=x*Math.cos(rot)-y*Math.sin(rot),yr=x*Math.sin(rot)+y*Math.cos(rot);
        const X=cx+xr*k,Y=cy+yr*k+8*k;i?c.lineTo(X,Y):c.moveTo(X,Y)}c.stroke()}
    /* une perle lumineuse court sur chaque anneau */
    const th=ts*(.8+j*.3)*(j%2?-1:1)*(1+ag*2),x=Math.cos(th)*R,y=Math.sin(th)*R*inc;orbe(c,cx+(x*Math.cos(rot)-y*Math.sin(rot))*k,cy+(x*Math.sin(rot)+y*Math.cos(rot))*k+8*k,(5+ag*4)*k,col,.9)});
  /* ondes qui partent d'elle quand elle parle */
  if(ag>.05){for(let q=0;q<3;q++){const ph=((ts*.9)+q/3)%1;c.strokeStyle=`rgba(120,200,255,${(1-ph)*.3*ag})`;c.lineWidth=2*Math.max(.5,k);c.beginPath();c.ellipse(cx,cy+8*k,(205+ph*130)*k,(200+ph*130)*k,0,0,TAU);c.stroke()}}
  c.restore()}
/* sphère orange (l'ancienne sphère d'écoute) au milieu du torse */
const PO=[];{const g=Math.PI*(3-Math.sqrt(5));for(let i=0;i<240;i++){const y=1-2*(i+.5)/240,r=Math.sqrt(1-y*y),t=g*i;PO.push([Math.cos(t)*r,y,Math.sin(t)*r,Math.random()])}}
const LOB=Array.from({length:7},(_,i)=>({a:i*2.4,b:Math.acos(1-2*(i+.5)/7),v:.4+Math.random(),p:Math.random()*6}));
function sphereOrange(c,x,y,R,vis,ts,niv){
  if(vis<.01)return;const sc=lisse(vis);R*=.4+.6*sc;
  /* elle bouge dans tous les sens, sans quitter le torse */
  x+=(Math.sin(ts*2.3)*.18+Math.sin(ts*5.1)*.08)*R;y+=(Math.cos(ts*1.9)*.14+Math.sin(ts*4.3)*.07)*R;
  c.save();c.globalAlpha=sc;c.globalCompositeOperation='lighter';
  const g=c.createRadialGradient(x,y,R*.1,x,y,R*2.4);const pu=.5+.5*Math.sin(ts*3.1);g.addColorStop(0,`rgba(255,${120+pu*80|0},40,.6)`);g.addColorStop(.45,`rgba(255,${60+pu*50|0},30,.22)`);g.addColorStop(1,'rgba(230,30,20,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,R*2.4,0,TAU);c.fill();
  const ay=ts*1.6,ca=Math.cos(ay),sa=Math.sin(ay),cb=Math.cos(ts*.7),sb=Math.sin(ts*.7);
  const D=LOB.map((l,k)=>{const a=l.a+ts*l.v,b=l.b+.5*Math.sin(ts*1.3+l.p);return[Math.sin(b)*Math.cos(a),Math.cos(b),Math.sin(b)*Math.sin(a),Math.max(0,Math.sin(ts*(6+k)+l.p))*(.35+niv)]});
  const out=PO.map(p=>{let w=1+.05*Math.sin(ts*4+p[0]*5+p[1]*4);for(const d of D){const q=p[0]*d[0]+p[1]*d[1]+p[2]*d[2];if(q>0)w+=Math.pow(q,12)*d[3]*.9}
    const x0=p[0]*w,y0=p[1]*w,z0=p[2]*w,xx=x0*ca+z0*sa,zz=-x0*sa+z0*ca;return[xx,y0*cb-zz*sb,y0*sb+zz*cb,p[3]]}).sort((a,b)=>a[2]-b[2]);
  /* rouge → orange → un peu de jaune, qui ondule en permanence */
  for(const p of out){const l=(p[2]+1)/2,h=Math.max(0,Math.min(52,22+24*Math.sin(ts*2.2+p[3]*6.28+p[1]*2)+l*8));c.fillStyle=`hsla(${h|0},100%,${50+l*14|0}%,${.3+l*.7})`;c.beginPath();c.arc(x+p[0]*R,y+p[1]*R,Math.max(.6,(.8+p[3])*R*.035*(.6+l)),0,TAU);c.fill()}
  [[.35,.5],[.25,-.9]].forEach((q,k)=>{c.save();c.translate(x,y);c.rotate(ts*(k?-1.2:1)+q[1]);c.scale(1,q[0]);c.strokeStyle=k?'rgba(255,90,50,.55)':'rgba(255,200,80,.55)';c.lineWidth=1.4;c.beginPath();c.arc(0,0,R*(1.3+k*.12),0,TAU);c.stroke();c.restore()});
  c.restore()}

/* repli sans WebGL : l'image fixe, et une bouche qui s'ouvre par-dessus */
function repli(c,crop,x,y,w,h){const i=images.face;if(!pret('face'))return;const q=i.naturalWidth/1080;c.save();c.drawImage(i,crop[0]*q,crop[1]*q,crop[2]*q,crop[3]*q,x,y,w,h);
  const k=w/crop[2],mx=x+(L.mc[0]-crop[0])*k,my=y+(L.mc[1]-crop[1])*k;if(S.jaw>1){c.fillStyle='rgba(30,8,20,.85)';c.beginPath();c.ellipse(mx,my+S.jaw*k*.4,L.mw*k*.7,S.jaw*k*.5,0,0,TAU);c.fill()}c.restore()}

/* dessine Clipia dans un contexte 2D : (X,Y) = centre du visage à l'écran, k = échelle (px écran par px d'image) */
function dessiner(c,X,Y,k,now,o){
  o=o||{};charger('face');maj(now,o.mode);
  const ts=now/1000,crop=o.crop||[L.ancre[0]-260,0,520,606],ag=S.ag,niv=S.niv;
  const hx=X+(L.tete[0]-L.ancre[0])*k,hy=Y+(L.tete[1]-L.ancre[1])*k;
  const n=o.orbes==null?8:o.orbes;
  if(o.fluide)fluide(c,hx,hy,k,ts,ag,o.fluide);
  if(n)decorOrbes(c,hx,hy,k,ts,true,n,ag);
  if(o.aureoles!==false)aureoles(c,hx,hy,k,ts,ag,niv,true);
  const x=X+(crop[0]-L.ancre[0])*k,y=Y+(crop[1]-L.ancre[1])*k,w=crop[2]*k,h=crop[3]*k;
  const dpr=Math.min(2,window.devicePixelRatio||1),ech=Math.min(1,1100/(w*dpr));
  const P=params();if(o.vig!=null)P.vig=o.vig;
  const g=rendre(P,crop,w*dpr*ech,h*dpr*ech);
  if(o.alpha!=null){c.save();c.globalAlpha*=o.alpha}
  if(g)c.drawImage(g,x,y,w,h);else repli(c,crop,x,y,w,h);
  if(o.alpha!=null)c.restore();
  if(o.aureoles!==false)aureoles(c,hx,hy,k,ts,ag,niv,false);
  if(n)decorOrbes(c,hx,hy,k,ts,false,n,ag);
  const e=E_();sphereOrange(c,X+(L.torse[0]-L.ancre[0])*k,Y+(L.torse[1]-L.ancre[1])*k,36*k,S.ecouteVis,ts,(e&&e.niveau)||0);
  return !!g}

/* elle va parler : on note le texte (syllabes et humeur) */
function dire(t,o){S.texte=String(t||'');S.syl=null;S.attendIA=performance.now();const h=(o&&o.humeur)||humeurDe(S.texte);mettreHumeur(h,4000+S.texte.length*70)}
/* chaque son joué (hors lecteurs visibles de la page) est la voix de Clipia : sa bouche le suit */
function suivreAudio(a){S.audio=a;S.env=enveloppe(a.currentSrc||a.src);S.audioT=performance.now();if(!S.attendIA)S.attendIA=S.audioT-1}
try{const pl=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){try{if(this instanceof HTMLAudioElement&&!this.isConnected)suivreAudio(this)}catch(e){}return pl.apply(this,arguments)}}catch(e){}

window.ClipiaVisage={L,ALIGNE,IMG,VID,images,charger,pret,dessiner,rendre,params,maj,dire,humeur:mettreHumeur,humeurDe,suivreAudio,fluide,decorOrbes,aureoles,sphereOrange,
  /* pour l'intro : forcer « elle parle » pendant ms millisecondes */
  parlerPendant(ms){S.forceFin=performance.now()+ms;S.parleDepuis=performance.now()},
  utilisable:()=>!glKo||pret('face'),etat:S};
charger('face');

/* ── quand elle parle : on lit son texte (bouche et humeur) ─────────────── */
if(typeof parler==='function'){
  const ECOUTE="Je t'écoute.";let besoin=true,dit=0;
  const p0=parler;parler=function(t,vx){/* toujours la même vitesse : celle des réglages (1 par défaut), jamais celle d'un agent */
    try{vx=Object.assign({},vx||{});const e=E_();vx.vitesse=(e&&e.vitesse)||1;/* voix de femme adulte : un peu plus grave que la voix du téléphone par défaut */if(!(e&&e.agentActif))vx.hauteur=Math.min(vx.hauteur||1,.9)}catch(e){}
    try{dire(nettoyerParole?nettoyerParole(t):t);if(String(t)!==ECOUTE)besoin=true}catch(e){}return p0.call(this,t,vx)};
  /* c'est à toi : la sphère orange apparaît au milieu de son torse et elle dit « Je t'écoute » */
  if(typeof demarrerEcoute==='function'){const d0=demarrerEcoute;
    demarrerEcoute=function(){const e=E_();
      if(!e||!e.conversation)besoin=true;
      if(e&&!e.ecoute&&e.voixActive!==false&&besoin&&Date.now()-dit>2500){besoin=false;dit=Date.now();S.ecoutePret=performance.now()+6000;
        try{dire(ECOUTE,{humeur:'ecoute'});parler(ECOUTE,{force:true});return}catch(x){}}
      S.ecoutePret=performance.now()+1500;return d0.apply(this,arguments)}}
  window.ClipiaVisage.reveiller=()=>{besoin=true;dit=0};
}
})();

/* ── « Clipia ! » : quand l'appli est ouverte et au repos, elle guette son nom en silence ──
   Elle répond « Je t'écoute », la sphère orange apparaît sur son torse et la conversation
   commence. « Clipia, crée une image de chat » lance directement la demande.
   Il faut l'APK 11.3 ou plus (écoute sans bip) ; réglable avec la clé clipia.motReveil. */
(function(){
const N=(()=>{try{return NATIF}catch(e){return null}})();const V=window.__clipiaVoix;
if(!N||typeof N.veiller!=='function'||!V||typeof E==='undefined')return;
const MOT=/\b(?:ok |hey |he |eh |dis )?(?:c|k)l+i+p+(?:\s|-)?(?:i|y|e)?a\b/;
const motsN=t=>String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9' -]+/g,' ').replace(/\s+/g,' ').trim();
const actif=()=>M.lire('motReveil',true);
const visible=()=>{const v=document.querySelector('.vue.on');return !v||v.id==='v-accueil'||v.id==='v-parler'};
const libre=()=>actif()&&document.visibilityState==='visible'&&!E.conversation&&!E.parle&&!E.ecoute&&!E.occupe&&!E.creation&&!E.guet&&!E.veille&&
  !document.getElementById('intro')&&!document.querySelector('#assist.on')&&!document.getElementById('diapo')&&!window.__clipiaVerrou&&visible();
let pause=0;
function veiller(){if(!libre()||Date.now()<pause)return;E.veille=true;try{N.veiller()}catch(e){E.veille=false}}
function finVeille(){if(!E.veille)return;E.veille=false;try{N.annulerEcoute()}catch(e){}}
function reveil(t){const m=motsN(t),i=m.search(MOT);let reste=i>=0?m.slice(i).replace(MOT,'').trim():'';
  finVeille();try{if(typeof changerVue==='function'&&!document.getElementById('v-parler').classList.contains('on'))changerVue('parler')}catch(e){}
  if(reste.split(' ').length>=2){E.conversation=true;try{majMode();demander(reste)}catch(e){}}
  else{E.conversation=false;try{if(window.ClipiaVisage.reveiller)ClipiaVisage.reveiller();demarrerEcoute()}catch(e){}E.conversation=true;try{majMode()}catch(e){}}}
const o={debut:V.debut,partiel:V.partiel,final:V.final,erreur:V.erreur};
V.debut=function(){if(E.veille)return;return o.debut.apply(this,arguments)};
V.partiel=function(t){if(E.veille){if(MOT.test(motsN(t)))reveil(t);return}return o.partiel.apply(this,arguments)};
V.final=function(t){if(E.veille){E.veille=false;if(MOT.test(motsN(t)))reveil(t);return}return o.final.apply(this,arguments)};
V.erreur=function(c){if(E.veille){E.veille=false;if(c==='not-allowed'||c==='indisponible')pause=Date.now()+600000;else if(c==='occupe')pause=Date.now()+1500;return}return o.erreur.apply(this,arguments)};
/* toute autre action vocale passe avant la veille */
['demarrerEcoute','parler'].forEach(n=>{try{const f=n==='parler'?parler:demarrerEcoute,g=function(){finVeille();return f.apply(this,arguments)};if(n==='parler')parler=g;else demarrerEcoute=g}catch(e){}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')finVeille()});
setInterval(veiller,1200);
})();
