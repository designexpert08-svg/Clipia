'use strict';
/* Clipia X10 — diaporama de présentation, après l'intro et avant l'installation.
   6 pages animées façon cinéma (photo de fond en lent travelling, profondeur de champ, grain,
   vignettage, bandes) avec les agents animés au premier plan. Points en bas, glisser de droite
   à gauche pour avancer ; Clipia lit chaque page à voix haute. La dernière présente les formules
   d'abonnement (voir abonnement.js) puis mène à l'installation. */
(()=>{
const TAU=Math.PI*2;
const etat=()=>{try{return E}catch(e){return null}};
const memo={lire:(k,d)=>{try{return M.lire(k,d)}catch(e){return d}},ecrire:(k,v)=>{try{M.ecrire(k,v)}catch(e){}}};
const lisse=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const sortie=x=>{x=Math.max(0,Math.min(1,x));return 1-Math.pow(1-x,3)};
const rebond=x=>{x=Math.max(0,Math.min(1,x));const c=1.70158;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};

const PAGES=[
 {k:'1 / 4 · Votre société',t:'Créez votre équipe comme une entreprise',p:'Un chef d\'équipe, des experts, des missions : Clipia organise vos agents en services qui travaillent ensemble, comme une vraie société.',
  dit:'Créez votre équipe comme une entreprise. Un chef d\'équipe, des experts et des missions : vos agents travaillent ensemble, comme une vraie société.',
  photo:'cinematic film still, modern startup office at night, glass meeting room, city lights through large windows, warm desk lamps and violet neon, shallow depth of field, anamorphic bokeh, 35mm, no text, no people',teinte:[124,92,255]},
 {k:'2 / 4 · Production musicale',t:'Votre studio de musique',p:'Compositeur, parolier, mixeur, graphiste de pochette : une équipe qui écrit, compose et produit vos morceaux.',
  dit:'Votre studio de musique. Un compositeur, un parolier, un mixeur et un graphiste : une équipe qui écrit, compose et produit vos morceaux.',
  photo:'cinematic film still, professional music recording studio at night, large mixing console with glowing faders, studio monitors, microphone, magenta and amber neon, shallow depth of field, bokeh, 35mm, no text, no people',teinte:[255,95,162]},
 {k:'3 / 4 · Production vidéo',t:'Vos contenus TikTok et Instagram',p:'Idées, scripts, tournage guidé, montage et sous-titres : une équipe qui fabrique vos vidéos courtes et les programme.',
  dit:'Vos contenus TikTok et Instagram. Idées, scripts, montage et sous-titres : une équipe qui fabrique vos vidéos courtes et les programme.',
  photo:'cinematic film still, content creator studio, ring light glowing, camera on tripod, smartphone on gimbal, pink and cyan neon lights, shallow depth of field, bokeh, 35mm, no text, no people',teinte:[41,199,255]},
 {k:'4 / 4 · Gestion',t:'Devis, factures et comptabilité',p:'Devis en un clic, factures envoyées automatiquement, suivi des paiements et tableau de bord : tout est réuni dans un même outil.',
  dit:'Devis, factures et comptabilité. Les devis en un clic, les factures envoyées automatiquement et le suivi des paiements : tout est réuni dans un même outil.',
  photo:'cinematic film still, elegant wooden desk at golden hour, laptop showing financial charts, paper invoices, fountain pen, coffee cup, soft sunlight through window, shallow depth of field, 35mm, no text, no people',teinte:[46,196,182]},
 {k:'',t:'Une équipe d\'agents à votre service qui agissent à vos idées et à vos convictions',p:'',fin:true,
  dit:'Une équipe d\'agents à votre service, qui agissent à vos idées et à vos convictions.',
  photo:'cinematic film still, futuristic city skyline at blue hour, violet and gold sky, glowing skyscrapers, light haze, anamorphic lens flare, 35mm, no text',teinte:[150,130,255]},
 {k:'Abonnement',t:'Choisissez votre formule',p:'',offres:true,
  dit:'Choisissez votre formule : sept jours offerts, puis neuf euros quatre-vingt-dix par mois. Ou cinq euros quatre-vingt-dix par mois, tout de suite, sans période d\'essai.',
  photo:'cinematic film still, luxurious modern lounge at night, warm golden light, violet neon accents, city view through glass, shallow depth of field, bokeh, 35mm, no text, no people',teinte:[255,183,3]}
];
const urlPhoto=(p,i)=>`https://image.pollinations.ai/prompt/${encodeURIComponent(p)}?width=768&height=1344&model=flux&nologo=true&seed=${4100+i}`;

/* ── avatars des agents en sprites ─────────────────────────────── */
const SPR=new Map();let image=0;
function sprite(id,parle){let s=SPR.get(id);const T=128;
  if(!s){const cv=document.createElement('canvas');cv.width=cv.height=T;s={cv,x:cv.getContext('2d'),f:-1};SPR.set(id,s)}
  if(s.f!==image){s.f=image;const now=performance.now();
    if(window.Avatars)Avatars.dessiner(s.x,T,{id},{t:now+id.length*913,parle,yeux:id!=='clipia',cligne:((now/1000+id.length)%4.2)<.12?.15:1});
    else{s.x.clearRect(0,0,T,T);s.x.fillStyle='#7c5cff';s.x.beginPath();s.x.arc(T/2,T/2,T*.3,0,TAU);s.x.fill()}}
  return s.cv}
function av(c,id,x,y,d,o={}){const cv=sprite(id,!!o.parle);c.save();c.globalAlpha*=o.a==null?1:o.a;c.drawImage(cv,x-d/2,y-d/2,d,d);
  if(o.nom){c.font=`600 ${Math.max(10,d*.17)}px system-ui,sans-serif`;c.textAlign='center';c.fillStyle='rgba(235,238,255,.92)';c.shadowColor='rgba(0,0,0,.7)';c.shadowBlur=6;c.fillText(o.nom,x,y+d*.56);
    if(o.role){c.font=`400 ${Math.max(9,d*.13)}px system-ui,sans-serif`;c.fillStyle='rgba(190,196,235,.8)';c.fillText(o.role,x,y+d*.56+Math.max(11,d*.17))}}
  c.restore()}
const verre=(c,x,y,w,h,r,a=.10)=>{c.save();c.fillStyle=`rgba(255,255,255,${a})`;c.strokeStyle='rgba(255,255,255,.18)';c.lineWidth=1;c.beginPath();c.roundRect?c.roundRect(x,y,w,h,r):c.rect(x,y,w,h);c.fill();c.stroke();c.restore()};

/* ── les scènes ; e = secondes depuis l'arrivée sur la page ─────── */
function scSociete(c,W,H,t,e){const cx=W/2,y0=H*.1,A=H*.48,m=Math.min(W,H*.62);
  const n1=[cx,y0+A*.1],L2=[['leo','Léo','Direction'],['hulotte','Hulotte','Analyse'],['caramel','Caramel','Ventes']],
    L3=['filou','bricole','pixel','plume','zen'];
  const p2=L2.map((a,i)=>[cx+(i-1)*m*.32,y0+A*.48]),p3=L3.map((a,i)=>[cx+(i-2)*m*.2,y0+A*.86+(i%2?A*.1:0)]);
  const ligne=(a,b,k,col)=>{if(k<=0)return;const my=(a[1]+b[1])/2;c.strokeStyle=col;c.lineWidth=1.6;c.beginPath();c.moveTo(a[0],a[1]);
    const pts=[[a[0],my],[b[0],my],[b[0],b[1]]];let tot=Math.abs(my-a[1])+Math.abs(b[0]-a[0])+Math.abs(b[1]-my),reste=tot*k,px=a[0],py=a[1];
    for(const q of pts){const d=Math.hypot(q[0]-px,q[1]-py);if(reste>=d){c.lineTo(q[0],q[1]);reste-=d;px=q[0];py=q[1]}else{c.lineTo(px+(q[0]-px)*reste/d,py+(q[1]-py)*reste/d);break}}c.stroke();
    if(k>=1){const u=(t*.45+a[0]*.001+b[0]*.002)%1;let r=tot*u;px=a[0];py=a[1];for(const q of pts){const d=Math.hypot(q[0]-px,q[1]-py);if(r>d){r-=d;px=q[0];py=q[1]}else{px+= (q[0]-px)*r/d;py+=(q[1]-py)*r/d;break}}
      const g=c.createRadialGradient(px,py,0,px,py,7);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(1,'rgba(160,140,255,0)');c.fillStyle=g;c.beginPath();c.arc(px,py,7,0,TAU);c.fill()}};
  p2.forEach((p,i)=>ligne([n1[0],n1[1]+m*.2],[p[0],p[1]-m*.11],sortie((e-.5-i*.15)/.9),'rgba(190,175,255,.55)'));
  p3.forEach((p,i)=>ligne([p2[Math.min(2,Math.floor(i*3/5))][0],p2[0][1]+m*.19],[p[0],p[1]-m*.06],sortie((e-1.5-i*.08)/.8),'rgba(190,175,255,.35)'));
  p2.forEach((p,i)=>{const k=rebond((e-.9-i*.15)/.6);if(k>0)verre(c,p[0]-m*.14,p[1]-m*.11,m*.28,m*.3,16,.07*k)});
  const k0=rebond(e/.7);av(c,'clipia',n1[0],n1[1]+Math.sin(t*1.3)*3,m*.24*k0,{nom:k0>.9?'Clipia':'',role:'Votre bras droit',parle:true});
  L2.forEach((a,i)=>{const k=rebond((e-.9-i*.15)/.6);if(k>0)av(c,a[0],p2[i][0],p2[i][1]+Math.sin(t*1.5+i)*2.5,m*.16*k,{nom:a[1],role:a[2]})});
  L3.forEach((a,i)=>{const k=rebond((e-2-i*.08)/.5);if(k>0)av(c,a,p3[i][0],p3[i][1]+Math.sin(t*1.7+i)*2,m*.11*k,{a:Math.min(1,k)})})}

function scMusique(c,W,H,t,e){const cx=W/2,cy=H*.3,m=Math.min(W,H*.62),R=m*.2,k=sortie(e/1.2);
  // anneau d'égaliseur autour du compositeur
  const N=72;for(let i=0;i<N;i++){const a=i/N*TAU-Math.PI/2,v=(.35+.65*Math.abs(Math.sin(t*3.1+i*.55)*Math.sin(t*1.7+i*.21)))*k,r1=R*1.12,r2=r1+R*.75*v;
    c.strokeStyle=`hsla(${320+60*Math.sin(i/N*TAU+t*.4)},95%,${60+15*v}%,${.35+.55*v})`;c.lineWidth=Math.max(2,R*.06);c.lineCap='round';c.beginPath();c.moveTo(cx+Math.cos(a)*r1,cy+Math.sin(a)*r1);c.lineTo(cx+Math.cos(a)*r2,cy+Math.sin(a)*r2);c.stroke()}
  av(c,'compositeur',cx,cy,R*2.1*rebond(e/.7),{parle:true});
  // forme d'onde
  c.save();c.globalAlpha=k*.9;for(let l=0;l<3;l++){c.strokeStyle=['rgba(255,95,162,.8)','rgba(255,183,3,.55)','rgba(155,125,255,.5)'][l];c.lineWidth=2-l*.4;c.beginPath();
    for(let x=0;x<=W;x+=4){const u=x/W,y=H*.62+Math.sin(u*22+t*(3+l)+l)*Math.sin(u*Math.PI)*H*.03*(1+l*.4)*(.6+.4*Math.sin(t*2+l));x?c.lineTo(x,y):c.moveTo(x,y)}c.stroke()}c.restore();
  // l'équipe du studio
  const eq=[['plume','Paroles'],['bricole','Mixage'],['pixel','Pochette'],['caramel','Sortie']];
  eq.forEach((a,i)=>{const kk=rebond((e-.8-i*.18)/.6);if(kk<=0)return;const x=W*(.14+i*.24),y=H*.5+Math.sin(t*1.6+i)*3;av(c,a[0],x,y,m*.15*kk,{nom:a[1]})});
  // notes qui montent
  c.font=`${m*.07}px serif`;c.textAlign='center';for(let i=0;i<9;i++){const u=((t*.18+i*.37)%1),x=W*(.08+((i*.137)%1)*.84)+Math.sin(t+i)*12,y=H*.58-u*H*.5;
    c.fillStyle=`rgba(255,${190+i*6},${220-i*10},${Math.sin(u*Math.PI)*.75*k})`;c.fillText(i%2?'♪':'♫',x,y)}}

function telephone(c,x,y,w,h,ang,t,e,i){c.save();c.translate(x,y);c.rotate(ang);
  c.shadowColor='rgba(0,0,0,.6)';c.shadowBlur=30;c.fillStyle='#0b0b14';c.beginPath();c.roundRect?c.roundRect(-w/2,-h/2,w,h,w*.13):c.rect(-w/2,-h/2,w,h);c.fill();c.shadowBlur=0;
  const iw=w*.9,ih=h*.94;c.save();c.beginPath();c.roundRect?c.roundRect(-iw/2,-ih/2,iw,ih,w*.1):c.rect(-iw/2,-ih/2,iw,ih);c.clip();
  const pal=[[255,95,162],[41,199,255],[255,183,3]][i],p2=[[124,92,255],[46,196,182],[255,77,109]][i];
  const g=c.createLinearGradient(-iw/2,-ih/2+Math.sin(t*.7+i)*ih*.2,iw/2,ih/2);g.addColorStop(0,`rgb(${pal})`);g.addColorStop(1,`rgb(${p2})`);c.fillStyle=g;c.fillRect(-iw/2,-ih/2,iw,ih);
  for(let j=0;j<5;j++){const a=t*(.5+j*.13)+j*1.7+i;c.fillStyle=`rgba(255,255,255,${.12+.06*j})`;c.beginPath();c.arc(Math.cos(a)*iw*.32,Math.sin(a*1.3)*ih*.25,iw*(.1+j*.05),0,TAU);c.fill()}
  av(c,['realisateur','pixel','plume'][i],0,-ih*.05,iw*.62,{parle:(t+i)%3<1.6});
  c.fillStyle='rgba(255,255,255,.92)';c.fillRect(-iw*.42,ih*.28,iw*.6,ih*.025);c.fillStyle='rgba(255,255,255,.6)';c.fillRect(-iw*.42,ih*.33,iw*.42,ih*.022);
  c.fillStyle='rgba(255,255,255,.3)';c.fillRect(-iw*.45,ih*.44,iw*.9,3);c.fillStyle='#fff';c.fillRect(-iw*.45,ih*.44,iw*.9*((t*.12+i*.3)%1),3);
  c.font=`${iw*.13}px system-ui`;c.textAlign='center';for(let j=0;j<4;j++){const u=(t*.5+j*.25+i*.1)%1;c.globalAlpha=Math.sin(u*Math.PI);c.fillText('❤',iw*.36+Math.sin(u*9+j)*iw*.05,ih*.2-u*ih*.45)}c.globalAlpha=1;
  c.font=`700 ${iw*.085}px system-ui`;c.fillStyle='#fff';c.textAlign='right';c.fillText(((Math.min(1,e/4)*(12+i*7.4))+.1).toFixed(1).replace('.',',')+' k',iw*.44,ih*.27);
  c.restore();c.restore()}
function scVideo(c,W,H,t,e){const m=Math.min(W,H*.62),w=m*.36,h=w*1.95,y=H*.3;
  [[W/2-m*.33,-.16,0],[W/2+m*.33,.16,2],[W/2,0,1]].forEach(([x,a,i],n)=>{const k=sortie((e-n*.2)/1);if(k<=0)return;c.save();c.globalAlpha=k;
    telephone(c,x,y+(1-k)*H*.2+Math.sin(t*1.1+n)*4,w*(i===1?1.12:.92),h*(i===1?1.12:.92),a*(i===1?0:1),t,e,i);c.restore()});
  // banc de montage
  const ty=H*.555,k=sortie((e-.8)/1);if(k>0){c.save();c.globalAlpha=k;verre(c,W*.06,ty,W*.88,H*.05,10,.08);
    const cols=['#ff5fa2','#29c7ff','#ffb703','#9b7dff','#3ddc97'];let x=W*.08;for(let i=0;i<9;i++){const l=W*(.06+((i*37)%5)*.02);c.fillStyle=cols[i%5]+'cc';c.fillRect(x,ty+H*.012,Math.min(l,W*.92-x),H*.026);x+=l+4;if(x>W*.92)break}
    const ph=W*.08+((t*.15)%1)*W*.84;c.fillStyle='#fff';c.fillRect(ph,ty-4,2,H*.05+8);c.restore()}}

function scGestion(c,W,H,t,e){const m=Math.min(W,H*.62),cx=W/2;
  const doc=(x,y,w,h,ang,titre,num,lignes,k,tampon)=>{c.save();c.translate(x,y);c.rotate(ang);c.globalAlpha=Math.min(1,k);c.shadowColor='rgba(0,0,0,.45)';c.shadowBlur=24;c.fillStyle='#fbfaff';c.fillRect(-w/2,-h/2,w,h);c.shadowBlur=0;
    c.fillStyle='#2d1f8f';c.font=`800 ${w*.075}px system-ui`;c.textAlign='left';c.fillText(titre,-w*.42,-h*.38);c.fillStyle='#555';c.font=`${w*.045}px system-ui`;c.fillText(num,-w*.42,-h*.32);
    lignes.forEach((l,i)=>{const kk=sortie((e-1-i*.35)/.4);if(kk<=0)return;c.globalAlpha=Math.min(1,k)*kk;c.fillStyle='#e8e5fb';c.fillRect(-w*.42,-h*.2+i*h*.11,w*.84,h*.075);c.fillStyle='#333';c.font=`${w*.045}px system-ui`;c.fillText(l[0],-w*.39,-h*.15+i*h*.11);c.textAlign='right';c.fillText((+l[1]).toFixed(2).replace('.',',')+' €',w*.39,-h*.15+i*h*.11);c.textAlign='left'});
    const tot=lignes.reduce((s,l)=>s+parseFloat(l[1]),0)*1.2,kk=sortie((e-1-lignes.length*.35)/1.2);c.globalAlpha=Math.min(1,k);
    c.fillStyle='#1c1d2b';c.font=`800 ${w*.06}px system-ui`;c.textAlign='right';c.fillText('Total TTC  '+(tot*kk).toFixed(2).replace('.',',')+' €',w*.42,h*.36);
    if(tampon){const ks=(e-tampon);if(ks>0){const s=1+2.2*(1-sortie(ks/.35));c.save();c.translate(-w*.1,h*.18);c.rotate(-.18);c.scale(s,s);c.globalAlpha=Math.min(1,ks/.2);
      c.strokeStyle='#17a673';c.lineWidth=w*.012;c.strokeRect(-w*.2,-w*.065,w*.4,w*.13);c.fillStyle='#17a673';c.font=`900 ${w*.08}px system-ui`;c.textAlign='center';c.fillText('PAYÉE',0,w*.028);c.restore()}}
    c.restore()};
  const w=m*.5,h=w*1.3;
  doc(cx-m*.17,H*.27+(1-sortie(e/.9))*H*.15,w*.9,h*.9,-.12,'DEVIS','D-2026-014',[['Site vitrine','890'],['Maintenance','49']],sortie(e/.9),0);
  doc(cx+m*.12,H*.3+(1-sortie((e-.3)/.9))*H*.15,w,h,.07,'FACTURE','F-2026-0042',[['Abonnement Pro','49.9'],['Séance photo','250'],['Montage vidéo','180']],sortie((e-.3)/.9),3.4);
  // tableau de bord qui monte
  const k=sortie((e-.6)/1.2),gx=W*.07,gy=H*.5,gw=W*.86,gh=H*.08;if(k>0){c.save();c.globalAlpha=k;verre(c,gx,gy-gh*.2,gw,gh*1.35,12,.08);
    const v=[.3,.42,.38,.55,.5,.68,.74,.9];const bw=gw/v.length;v.forEach((y,i)=>{const kk=sortie((e-.8-i*.1)/.6);c.fillStyle=i===v.length-1?'#2ec4b6':'rgba(46,196,182,.55)';const hh=gh*.9*y*kk;c.fillRect(gx+i*bw+bw*.22,gy+gh-hh,bw*.56,hh)});
    c.fillStyle='#fff';c.font=`800 ${gh*.32}px system-ui`;c.textAlign='left';c.fillText('+'+Math.round(38*sortie((e-1)/2))+' %',gx+12,gy+gh*.25);c.restore()}
  [['zen','Compta'],['caramel','Devis']].forEach((a,i)=>{const kk=rebond((e-1.6-i*.2)/.6);if(kk>0)av(c,a[0],i?W*.86:W*.14,H*.09+Math.sin(t*1.4+i)*3,m*.15*kk,{nom:a[1]})})}

const TOUS=['leo','filou','hulotte','bricole','pixel','plume','caramel','zen','compositeur','realisateur'];
function scFinale(c,W,H,t,e){const cx=W/2,cy=H*.2,m=Math.min(W,H*.62);
  // rayons de lumière
  c.save();c.globalCompositeOperation='lighter';for(let i=0;i<12;i++){const a=i/12*TAU+t*.05;c.fillStyle=`rgba(150,130,255,${.035*sortie(e/1.5)})`;c.beginPath();c.moveTo(cx,cy);c.arc(cx,cy,Math.max(W,H),a,a+.13);c.closePath();c.fill()}c.restore();
  // les agents en deux arcs sous Clipia, comme une équipe réunie
  const rangs=[TOUS.slice(0,5),TOUS.slice(5)];
  rangs.forEach((ids,r)=>ids.forEach((id,j)=>{const n=ids.length,u=(j+.5)/n-.5,x=cx+u*W*(r?.92:.74),y=cy+m*(r?.58:.4)+Math.abs(u)*u*0+u*u*m*(r?-.35:-.3)+Math.sin(t*1.5+j+r)*3;
    const kk=rebond((e-.5-(r*6+j)*.07)/.6);if(kk>0)av(c,id,x,y,m*(r?.15:.17)*kk,{parle:((t*.8+(r*6+j)*.37)%3)<.9})}));
  av(c,'clipia',cx,cy+Math.sin(t*1.2)*4,m*.4*rebond(e/.8),{parle:true})}
function scOffres(c,W,H,t,e){const cx=W/2,cy=H*.16,m=Math.min(W,H*.62);
  // halo doré qui tourne lentement derrière Clipia
  c.save();c.globalCompositeOperation='lighter';for(let i=0;i<10;i++){const a=i/10*TAU-t*.06;c.fillStyle=`rgba(255,190,90,${.04*sortie(e/1.2)})`;c.beginPath();c.moveTo(cx,cy);c.arc(cx,cy,Math.max(W,H)*.7,a,a+.16);c.closePath();c.fill()}
  const g=c.createRadialGradient(cx,cy,0,cx,cy,m*.32);g.addColorStop(0,'rgba(255,200,120,.35)');g.addColorStop(1,'rgba(255,200,120,0)');c.fillStyle=g;c.beginPath();c.arc(cx,cy,m*.32,0,TAU);c.fill();c.restore();
  // petites étoiles qui montent
  for(let i=0;i<14;i++){const u=(t*.12+i*.071)%1,x=W*(.06+((i*.37)%1)*.88)+Math.sin(t+i)*8,y=H*.36-u*H*.3;c.fillStyle=`rgba(255,${200+i*3},140,${Math.sin(u*Math.PI)*.7*sortie(e/1)})`;c.beginPath();c.arc(x,y,1.5+(i%3),0,TAU);c.fill()}
  av(c,'clipia',cx,cy+Math.sin(t*1.2)*4,m*.3*rebond(e/.8),{parle:true})}
const SCENES=[scSociete,scMusique,scVideo,scGestion,scFinale,scOffres];

/* ── l'écran ─────────────────────────────────────────────────────── */
/* la page des formules : cartes cliquables, le paiement s'ouvre par-dessus (abonnement.js) */
const offresHtml=()=>{const A=window.Abonnement;const h=A&&A.cartes?A.cartes():'';
  return `<div class="aboOffres">${h}</div><div class="note">Paiement sécurisé par carte bancaire · sans engagement</div>`};
let ouvert=false;
function lancer(){if(ouvert||document.getElementById('diapo'))return;ouvert=true;window.__clipiaDiapo=true;
  const d=document.createElement('div');d.id='diapo';
  d.innerHTML=`<style>
#diapo{position:fixed;inset:0;z-index:99;background:#05061a;overflow:hidden;touch-action:pan-y;user-select:none;-webkit-user-select:none;opacity:0;transition:opacity .8s}
#diapo canvas{position:absolute;inset:0;width:100%;height:100%}
#diapo .piste{position:absolute;left:0;right:0;bottom:calc(env(safe-area-inset-bottom) + 118px);display:flex;will-change:transform}
#diapo .pg{flex:0 0 100%;box-sizing:border-box;padding:0 26px;color:#eef0ff;text-align:center;opacity:.0;transition:opacity .5s}
#diapo .pg.on{opacity:1}
#diapo .pg .k{font:600 12px/1 system-ui,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#b9b2ff;margin-bottom:10px}
#diapo .pg h2{font:800 clamp(24px,6.6vw,38px)/1.15 system-ui,sans-serif;margin:0 0 10px;text-shadow:0 2px 18px rgba(0,0,0,.6)}
#diapo .pg.fin h2{font-size:clamp(23px,6.2vw,36px);background:linear-gradient(90deg,#fff,#cfc4ff,#ffd9a8,#fff);background-size:250% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:dpBrille 6s linear infinite}
@keyframes dpBrille{to{background-position:-250% 0}}
#diapo .pg p{font:400 clamp(15px,4vw,18px)/1.5 system-ui,sans-serif;margin:0 auto;max-width:560px;color:#d6d9f5;text-shadow:0 1px 10px rgba(0,0,0,.7)}
#diapo .bas{position:absolute;left:0;right:0;bottom:calc(env(safe-area-inset-bottom) + 22px);display:flex;align-items:center;justify-content:space-between;padding:0 18px}
#diapo .points{display:flex;gap:8px;position:absolute;left:50%;top:-30px;transform:translateX(-50%)}
#diapo .points button{width:8px;height:8px;border-radius:8px;border:0;padding:0;background:rgba(255,255,255,.35);transition:all .35s;cursor:pointer}
#diapo .points button.on{width:24px;background:#fff}
#diapo .b{border:0;border-radius:24px;font:600 15px system-ui,sans-serif;cursor:pointer;padding:12px 18px;color:#fff;background:rgba(255,255,255,.12);backdrop-filter:blur(8px)}
#diapo .b.go{background:linear-gradient(135deg,#7c5cff,#b05cff);box-shadow:0 8px 30px rgba(124,92,255,.5)}
#diapo .passer{position:absolute;top:calc(env(safe-area-inset-top) + 14px);right:16px;padding:8px 14px;font-size:13.5px}
#diapo .son{position:absolute;top:calc(env(safe-area-inset-top) + 14px);left:16px;padding:8px 12px;font-size:13.5px}
#diapo .pg.offres h2{font-size:clamp(22px,5.8vw,32px)}
#diapo .pg.offres .aboOffres{max-width:440px;margin:4px auto 0;gap:10px}
#diapo .pg.offres .aboOffre{background:rgba(10,12,40,.62);backdrop-filter:blur(8px);padding:12px 14px}
#diapo .pg.offres .aboOffre .p{font-size:21px}
#diapo .pg.offres .note{font:400 12px/1.4 system-ui,sans-serif;color:#a9afd6;margin-top:8px}
#diapo .glisse{position:absolute;left:20px;bottom:calc(env(safe-area-inset-bottom) + 36px);font:400 12px system-ui;color:#a9afd6;letter-spacing:.12em;transition:opacity .6s}
</style><canvas></canvas><div class="piste">${PAGES.map((p,i)=>`<div class="pg ${p.fin?'fin':''}${p.offres?' offres':''}" data-i="${i}">${p.k?`<div class="k">${p.k}</div>`:''}<h2>${p.t}</h2>${p.p?`<p>${p.p}</p>`:''}${p.offres?offresHtml():''}</div>`).join('')}</div>
<div class="glisse">← Glissez</div>
<button class="b son" aria-label="Voix">🔊</button><button class="b passer">Passer</button>
<div class="bas"><button class="b prec" aria-label="Page précédente">‹</button><div class="points">${PAGES.map((_,i)=>`<button data-i="${i}" aria-label="Page ${i+1}"></button>`).join('')}</div><button class="b go suiv">Suivant ›</button></div>`;
  document.body.appendChild(d);requestAnimationFrame(()=>d.style.opacity='1');
  const cv=d.querySelector('canvas'),c=cv.getContext('2d'),piste=d.querySelector('.piste'),pts=[...d.querySelectorAll('.points button')],pgs=[...d.querySelectorAll('.pg')],
    suiv=d.querySelector('.suiv'),prec=d.querySelector('.prec'),son=d.querySelector('.son'),glisse=d.querySelector('.glisse');
  let W=0,H=0,dpr=1,cible=0,pos=0,depuis=performance.now(),fini=false,dern=0,glisseX=null,glisseT=0,decal=0,voix=memo.lire('diapoVoix',true);
  const taille=()=>{dpr=Math.min(2,window.devicePixelRatio||1);W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr};taille();addEventListener('resize',taille);
  // photos de fond (générées une fois puis gardées en cache par le navigateur)
  const PH=PAGES.map((p,i)=>{const o={ok:false,a:0,img:new Image()};o.img.decoding='async';o.img.onload=()=>o.ok=true;if(navigator.onLine!==false)setTimeout(()=>o.img.src=urlPhoto(p.photo,i),i*250);return o});
  // grain de pellicule
  const grain=document.createElement('canvas');grain.width=grain.height=160;{const g=grain.getContext('2d'),im=g.createImageData(160,160);for(let i=0;i<im.data.length;i+=4){const v=Math.random()*255;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=26}g.putImageData(im,0,0)}
  const BOK=Array.from({length:26},()=>({x:Math.random(),y:Math.random()*.7,r:.02+Math.random()*.07,v:.004+Math.random()*.01,p:Math.random()*TAU}));

  function fond(i,t,e,dx){const p=PAGES[i],ph=PH[i],tc=p.teinte;c.save();c.translate(dx,0);
    // base : dégradé teinté + bokeh flou
    const g=c.createLinearGradient(0,0,W*.3,H);g.addColorStop(0,`rgb(${tc.map(v=>v*.16|0)})`);g.addColorStop(.6,'#07081c');g.addColorStop(1,'#030411');c.fillStyle=g;c.fillRect(-2,0,W+4,H);
    c.globalCompositeOperation='lighter';for(const b of BOK){const x=((b.x+t*b.v)%1.2-.1)*W,y=b.y*H+Math.sin(t*.4+b.p)*14,r=b.r*Math.min(W,H)*1.4;
      const bg=c.createRadialGradient(x,y,0,x,y,r);bg.addColorStop(0,`rgba(${tc},${.18})`);bg.addColorStop(.7,`rgba(${tc},.05)`);bg.addColorStop(1,`rgba(${tc},0)`);c.fillStyle=bg;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}
    c.globalCompositeOperation='source-over';
    // photo en lent travelling (effet Ken Burns)
    if(ph.ok){ph.a=Math.min(1,ph.a+.02);const im=ph.img,z=1.06+.08*Math.min(1,e/14),r=Math.max(W/im.width,H/im.height)*z,iw=im.width*r,ih=im.height*r;
      c.globalAlpha=ph.a*.62;c.drawImage(im,(W-iw)/2+Math.sin(e*.05+i)*W*.02,(H-ih)/2-H*.02*Math.min(1,e/14),iw,ih);c.globalAlpha=1;
      c.fillStyle=`rgba(${tc.map(v=>v*.2|0)},.28)`;c.fillRect(0,0,W,H)}
    // assombrir le bas pour le texte
    const gb=c.createLinearGradient(0,H*.52,0,H);gb.addColorStop(0,'rgba(3,4,17,0)');gb.addColorStop(.45,'rgba(3,4,17,.82)');gb.addColorStop(1,'rgba(3,4,17,.96)');c.fillStyle=gb;c.fillRect(0,H*.52,W,H*.48);
    c.restore()}
  function scene(i,t,e,dx,a){if(i<0||i>=PAGES.length||a<=0)return;c.save();c.globalAlpha=a;fond(i,t,e,dx*.35);c.globalAlpha=a;c.translate(dx,0);
    const z=1+.03*Math.min(1,e/10);c.translate(W/2,H*.3);c.scale(z,z);c.translate(-W/2,-H*.3);SCENES[i](c,W,H,t,e);c.restore()}
  function post(t){// halo de lumière qui passe, vignettage, grain, bandes cinéma
    c.save();c.globalCompositeOperation='lighter';const lx=W*(.5+.6*Math.sin(t*.13)),lg=c.createRadialGradient(lx,-H*.05,0,lx,-H*.05,H*.6);lg.addColorStop(0,'rgba(255,190,140,.10)');lg.addColorStop(1,'rgba(255,190,140,0)');c.fillStyle=lg;c.fillRect(0,0,W,H);c.restore();
    const v=c.createRadialGradient(W/2,H*.42,Math.min(W,H)*.35,W/2,H*.5,Math.max(W,H)*.78);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.6)');c.fillStyle=v;c.fillRect(0,0,W,H);
    c.save();c.globalAlpha=.55;const ox=Math.random()*160,oy=Math.random()*160;c.fillStyle=c.createPattern(grain,'repeat');c.translate(-ox,-oy);c.fillRect(0,0,W+160,H+160);c.restore();
    const bh=Math.round(H*.028);c.fillStyle='#000';c.fillRect(0,0,W,bh);c.fillRect(0,H-bh,W,bh)}

  function boucle(now){if(fini)return;const dt=Math.min(.05,(now-(dern||now))/1000);dern=now;image++;const t=now/1000;
    if(glisseX===null)pos+=(cible-pos)*Math.min(1,dt*6.5);const p=glisseX===null?pos:Math.max(-.15,Math.min(PAGES.length-.85,cible-decal/W));
    c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#05061a';c.fillRect(0,0,W,H);
    const i=Math.floor(p),f=p-i,e=(now-depuis)/1000;
    scene(i,t,Math.round(p)===i?e:2.5+e,-f*W,1-f*.85);if(f>.001)scene(i+1,t,Math.round(p)===i+1?e:2.5,(1-f)*W,.15+f*.85);
    post(t);
    piste.style.transform=`translateX(${-p*100}%)`;
    requestAnimationFrame(boucle)}
  requestAnimationFrame(boucle);

  const parle=txt=>{try{if(typeof stopParole==='function')stopParole();else if(window.speechSynthesis)speechSynthesis.cancel()}catch(e){}
    if(!voix||!txt||(etat()&&etat().voixActive===false))return;setTimeout(()=>{if(fini)return;try{if(typeof parler==='function')parler(txt,{force:true});else if(window.speechSynthesis){const u=new SpeechSynthesisUtterance(txt);u.lang='fr-FR';speechSynthesis.speak(u)}}catch(e){}},450)};
  function aller(n){n=Math.max(0,Math.min(PAGES.length-1,n));const chg=n!==cible;cible=n;if(chg)depuis=performance.now();
    pts.forEach((b,i)=>b.classList.toggle('on',i===n));pgs.forEach((b,i)=>b.classList.toggle('on',i===n));
    const der=n===PAGES.length-1;suiv.textContent=der?'Commencer l\'installation':'Suivant ›';prec.style.visibility=n?'visible':'hidden';
    if(n>0)glisse.style.opacity='0';if(chg||n===0)parle(PAGES[n].dit)}
  function fermer(){if(fini)return;fini=true;memo.ecrire('diapoVu',true);try{if(typeof stopParole==='function')stopParole();else if(window.speechSynthesis)speechSynthesis.cancel()}catch(e){}
    d.style.opacity='0';setTimeout(()=>{d.remove();removeEventListener('resize',taille);removeEventListener('keydown',clavier);ouvert=false;window.__clipiaDiapo=false;
      try{window.dispatchEvent(new Event('clipia:diaporama-fin'))}catch(e){}
      try{const E2=etat();if(E2&&!E2.profil.fait&&typeof assistant==='function'&&!document.querySelector('#assist.on'))assistant(0)}catch(e){}},800)}
  suiv.onclick=()=>cible>=PAGES.length-1?fermer():aller(cible+1);prec.onclick=()=>aller(cible-1);d.querySelector('.passer').onclick=fermer;
  pts.forEach(b=>b.onclick=()=>aller(+b.dataset.i));
  d.querySelectorAll('[data-abo]').forEach(b=>b.onclick=()=>{try{window.Abonnement&&Abonnement.ouvrir(b.dataset.abo)}catch(e){}});
  const majSon=()=>son.textContent=voix?'🔊':'🔇';majSon();son.onclick=()=>{voix=!voix;memo.ecrire('diapoVoix',voix);majSon();if(voix)parle(PAGES[cible].dit);else parle('')};
  // glisser de droite à gauche (et retour)
  d.addEventListener('pointerdown',ev=>{if(ev.target.closest('button'))return;glisseX=ev.clientX;glisseT=performance.now();decal=0;cible=Math.round(pos);try{d.setPointerCapture(ev.pointerId)}catch(e){}});
  d.addEventListener('pointermove',ev=>{if(glisseX!==null)decal=ev.clientX-glisseX});
  const lacher=()=>{if(glisseX===null)return;const v=decal/Math.max(1,performance.now()-glisseT);pos=cible-decal/W;glisseX=null;
    if(decal<-W*.18||v<-.45)aller(cible+1);else if(decal>W*.18||v>.45)aller(cible-1);decal=0};
  d.addEventListener('pointerup',lacher);d.addEventListener('pointercancel',lacher);
  const clavier=ev=>{if(ev.key==='ArrowRight')aller(cible+1);else if(ev.key==='ArrowLeft')aller(cible-1);else if(ev.key==='Escape')fermer()};addEventListener('keydown',clavier);
  aller(0);
}
window.Diaporama={ouvrir:lancer,aVenir:()=>{try{return doitMontrer()}catch(e){return false}}};

/* ── quand le montrer : après l'intro, au premier lancement, avant l'installation ── */
function doitMontrer(){const q=location.search;if(/[?&]diapo=0/.test(q))return false;if(/[?&]diapo=1/.test(q))return true;
  const e=etat();return !!(e&&e.profil&&!e.profil.fait&&!memo.lire('diapoVu',false))}
function demarrer(){if(!doitMontrer())return;const intro=document.getElementById('intro');
  if(!intro){lancer();return}
  const ob=new MutationObserver(()=>{if(!document.getElementById('intro')){ob.disconnect();lancer()}});ob.observe(document.body,{childList:true})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(demarrer,60));else setTimeout(demarrer,60);

/* bouton « Revoir la présentation » dans les Réglages */
if(typeof majReglages==='function'){const avant=majReglages;majReglages=function(){const r=avant.apply(this,arguments);try{const b=document.getElementById('rAssist');
  if(b&&!document.getElementById('rDiapo')){const n=document.createElement('button');n.className='btn';n.id='rDiapo';n.textContent='🎬 Revoir la présentation';n.onclick=lancer;b.after(n)}}catch(e){}return r}}
})();
