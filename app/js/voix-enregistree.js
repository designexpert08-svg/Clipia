'use strict';
/* Clipia X10 — voix humaine enregistrée pour la présentation et l'installation.
   Les phrases fixes (intro, diaporama, guide pas à pas) sont enregistrées à l'avance avec une
   voix IA naturelle (Qwen3-TTS, voir le workflow « Voix de la présentation ») : aucune clé,
   aucun délai, la même voix partout. Toute autre phrase garde la voix choisie dans les réglages. */
(()=>{
if(typeof parler!=='function')return;
const norm=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'');
let CARTE=null;
Promise.all([fetch('sons/voix/phrases.json').then(r=>r.ok?r.json():[]),fetch('sons/voix/pretes.json').then(r=>r.ok?r.json():[])])
  .then(([ph,pr])=>{const ok=new Set(pr),m=new Map();ph.forEach(x=>{if(ok.has(x.id))m.set(norm(x.texte),'sons/voix/'+x.id+'.mp3')});CARTE=m;
    /* on charge d'avance les premières phrases entendues */
    ['diapo1','guide0-tu'].forEach(id=>{if(ok.has(id)){const a=new Audio();a.preload='auto';a.src='sons/voix/'+id+'.mp3'}})})
  .catch(()=>{CARTE=new Map()});
let audio=null,tour=0;
const _parler=parler,_stop=stopParole;
parler=(t,vx)=>{vx=vx||{};const f=CARTE&&CARTE.get(norm(t));if(!f)return _parler(t,vx);
  if(!E.voixActive&&!vx.force){try{finParole()}catch(e){}return}
  const n=++tour;try{_stop()}catch(e){}if(audio){try{audio.pause()}catch(e){}audio=null}
  try{if(typeof arreterEcoute==='function')arreterEcoute()}catch(e){}
  const a=new Audio(f);audio=a;E.parle=true;try{majEtat('Clipia parle…','att')}catch(e){}
  const fin=()=>{if(audio===a)audio=null;if(n===tour){try{finParole()}catch(e){E.parle=false}}};
  a.onended=fin;a.onerror=()=>{if(n!==tour)return;audio=null;_parler(t,vx)};
  a.play().catch(()=>{if(n!==tour)return;audio=null;_parler(t,vx)})};
stopParole=()=>{tour++;if(audio){try{audio.pause()}catch(e){}audio=null}_stop()};
window.VoixEnregistree={pret:()=>!!(CARTE&&CARTE.size),nombre:()=>CARTE?CARTE.size:0};
})();
