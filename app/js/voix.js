'use strict';
/* Clipia X10 — voix naturelles (IA) : Gemini, ElevenLabs, Grok, Qwen, ou la voix du téléphone.
   On choisit le moteur (classés du plus naturel au plus simple), homme ou femme, l'ambiance
   (stricte, calme, délicate, amicale, enjouée) et la langue. Si le moteur choisi échoue,
   Clipia reprend aussitôt la voix du téléphone. */
(()=>{
const LANGUES=[['fr','Français','fr-FR','French'],['en','English','en-US','English'],['es','Español','es-ES','Spanish'],['de','Deutsch','de-DE','German'],['it','Italiano','it-IT','Italian'],['pt','Português','pt-PT','Portuguese'],['nl','Nederlands','nl-NL','Dutch'],['ar','العربية','ar','Arabic'],['tr','Türkçe','tr-TR','Turkish'],['pl','Polski','pl-PL','Polish'],['ru','Русский','ru-RU','Russian'],['zh','中文','zh-CN','Chinese'],['ja','日本語','ja-JP','Japanese'],['ko','한국어','ko-KR','Korean'],['hi','हिन्दी','hi-IN','Hindi']];
const AMBIANCES=[
  ['stricte','Stricte','firm, precise and serious, like a demanding professional'],
  ['calme','Calme','calm, slow and soothing, with a peaceful rhythm'],
  ['delicate','Délicate','soft, delicate and tender, almost intimate'],
  ['amie','Comme un(e) ami(e)','warm, natural and friendly, like a close friend chatting, with real surprise and smiles in the voice'],
  ['enjouee','Enjouée','lively, playful and enthusiastic, with laughter and wonder in the voice']];
/* voix par moteur, genre et ambiance */
const GEMINI={femme:{stricte:'Kore',calme:'Vindemiatrix',delicate:'Achernar',amie:'Sulafat',enjouee:'Laomedeia'},homme:{stricte:'Orus',calme:'Schedar',delicate:'Algieba',amie:'Achird',enjouee:'Puck'}};
const ELEVEN={femme:'21m00Tcm4TlvDq8ikWAM',homme:'pNInz6obpgDQGcFmaJgB'};
const STAB={stricte:.85,calme:.75,delicate:.65,amie:.45,enjouee:.3};
const GROK={femme:{stricte:'eve',calme:'ara',delicate:'ara',amie:'eve',enjouee:'eve'},homme:{stricte:'rex',calme:'leo',delicate:'leo',amie:'leo',enjouee:'rex'}};
const QWEN={femme:'Cherry',homme:'Ethan'};
/* moteurs classés du plus naturel au plus simple */
const MOTEURS_VOIX=[
  {id:'gemini',nom:'Google Gemini 3.8',note:'Très naturelle, intonations et émotions. Offre gratuite avec ta clé Gemini (dans les limites de Google).',cle:'gemini',reco:true,lien:'https://aistudio.google.com/apikey',ph:'AIza…'},
  {id:'elevenlabs',nom:'ElevenLabs v3',note:'La plus expressive (rires, soupirs, chuchotements). Petite offre gratuite chaque mois.',cle:'elevenlabs',lien:'https://elevenlabs.io/app/settings/api-keys',ph:'sk_…'},
  {id:'grok',nom:'Grok (xAI)',note:'Vivante et chaleureuse, rires et soupirs. Payante.',cle:'xai',lien:'https://console.x.ai',ph:'xai-…'},
  {id:'qwen',nom:'Qwen3-TTS (Alibaba)',note:'Naturelle et peu chère. 10 langues.',cle:'qwen',lien:'https://modelstudio.console.alibabacloud.com/',ph:'sk-…'},
  {id:'cerveau',nom:'Voix Qwen de ta machine Clipia',note:'Naturelle et gratuite, sans clé : tourne sur ton serveur (machine de Clipia). Un peu plus lente.',cle:null,serveur:true},
  {id:'telephone',nom:'Voix du téléphone',note:'Gratuite et hors ligne, mais plus robotique.',cle:null}];
const DEF={moteur:'',genre:'femme',ambiance:'amie',langue:'fr',eleven:''};
const cfg=()=>{const c=Object.assign({},DEF,M.lire('voixIA',{}));if(!c.moteur)c.moteur=aCle('gemini')?'gemini':'telephone';return c};
const ecrireCfg=c=>M.ecrire('voixIA',c);
const moteurDe=id=>MOTEURS_VOIX.find(m=>m.id===id)||MOTEURS_VOIX[MOTEURS_VOIX.length-1];
/* machine de Clipia (cerveau) : adresse et jeton réglés dans Agents → 🖥 Machines */
const CERV=()=>{const c=M.lire('cerveau',{});return{url:String(c.url||'').replace(/\/+$/,''),jeton:c.jeton||''}};
const pret=c=>{const m=moteurDe(c.moteur);return m.id!=='telephone'&&(!m.cle||aCle(m.cle))&&(!m.serveur||!!(CERV().url&&CERV().jeton))};
const langue=c=>LANGUES.find(l=>l[0]===c.langue)||LANGUES[0];

/* ── synthèse ─────────────────────────────────────────────────────────── */
const b64blob=(b64,type)=>{const s=atob(b64),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return new Blob([u],{type})};
function enWav(b64){/* Gemini renvoie un WAV complet ; par sécurité, on emballe du PCM brut s'il en arrive */
  const s=atob(b64.slice(0,8));if(s.startsWith('RIFF'))return b64blob(b64,'audio/wav');
  const pcm=b64blob(b64,'').size,h=new DataView(new ArrayBuffer(44)),w=(o,t)=>{for(let i=0;i<t.length;i++)h.setUint8(o+i,t.charCodeAt(i))};
  w(0,'RIFF');h.setUint32(4,36+pcm,true);w(8,'WAVE');w(12,'fmt ');h.setUint32(16,16,true);h.setUint16(20,1,true);h.setUint16(22,1,true);h.setUint32(24,24000,true);h.setUint32(28,48000,true);h.setUint16(32,2,true);h.setUint16(34,16,true);w(36,'data');h.setUint32(40,pcm,true);
  return new Blob([h.buffer,b64blob(b64,'')],{type:'audio/wav'})}
const erreur=(r,nom)=>{let m='';try{const j=JSON.parse(r.texte||'{}');m=(j.error&&(j.error.message||j.error))||j.message||j.detail&&(j.detail.message||j.detail)||''}catch(e){}return new Error(nom+' : '+(typeof m==='string'&&m?m.slice(0,160):'erreur '+r.status))};
const CACHE=new Map();
async function synthIA(texte,c,style){
  c=c||cfg();texte=String(texte||'').trim();if(!texte)throw new Error('Texte vide.');
  const L=langue(c),amb=(AMBIANCES.find(a=>a[0]===c.ambiance)||AMBIANCES[3]),genre=c.genre==='homme'?'homme':'femme';
  const cleC=[c.moteur,genre,c.ambiance,c.langue,style||'',texte].join('|');if(CACHE.has(cleC))return CACHE.get(cleC);
  let blob;
  if(c.moteur==='gemini'){
    const corps=v=>JSON.stringify({contents:[{role:'user',parts:[{text:texte,speech_metadata:{style:amb[2]+(style?', '+style:'')+'. Speak in '+L[3]+' with natural human intonation, at a steady, moderate pace from start to finish: never speed up or rush.'}}]}],generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{voice:v}}}});
    let r=null;for(const mod of ['gemini-3.8-flash-tts','gemini-3.8-flash-lite-tts']){
      r=await net(`https://generativelanguage.googleapis.com/v1beta/models/${mod}:generateContent`,{method:'POST',headers:{'x-goog-api-key':E.cles.gemini,'Content-Type':'application/json'},body:corps(GEMINI[genre][c.ambiance]||'Sulafat'),delai:60000});
      if(r.ok||r.status===401||r.status===403)break}
    if(!r.ok)throw erreur(r,'Gemini');let j;try{j=JSON.parse(r.texte)}catch(e){throw new Error('Gemini : réponse illisible.')}
    const p=(((j.candidates||[])[0]||{}).content||{}).parts||[],d=(p.find(x=>x.inlineData)||{}).inlineData;if(!d)throw new Error('Gemini : pas d\'audio dans la réponse.');
    blob=/wav|riff/i.test(d.mimeType||'')?b64blob(d.data,'audio/wav'):enWav(d.data)}
  else if(c.moteur==='elevenlabs'){
    const v=c.eleven||ELEVEN[genre];
    const r=await net(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(v)}?output_format=mp3_44100_128`,{method:'POST',headers:{'xi-api-key':E.cles.elevenlabs,'Content-Type':'application/json',Accept:'audio/mpeg'},body:JSON.stringify({text:texte.slice(0,4900),model_id:'eleven_v3',language_code:L[0],voice_settings:{stability:STAB[c.ambiance]||.5,similarity_boost:.75,speed:1}}),binaire:true,delai:60000});
    if(!r.ok)throw erreur(r,'ElevenLabs');blob=r.blob}
  else if(c.moteur==='grok'){
    const r=await net('https://api.x.ai/v1/tts',{method:'POST',headers:{Authorization:'Bearer '+E.cles.xai,'Content-Type':'application/json'},body:JSON.stringify({text:texte,language:L[0],voice_id:GROK[genre][c.ambiance]||'eve',output_format:{codec:'mp3',sample_rate:24000}}),delai:60000});
    if(!r.ok)throw erreur(r,'Grok');let j;try{j=JSON.parse(r.texte)}catch(e){throw new Error('Grok : réponse illisible.')}if(!j.audio)throw new Error('Grok : pas d\'audio.');
    blob=b64blob(j.audio,j.content_type||'audio/mpeg')}
  else if(c.moteur==='qwen'){
    const lt=['French','English','Spanish','German','Italian','Portuguese','Russian','Chinese','Japanese','Korean'].includes(L[3])?L[3]:'Auto';
    const r=await net('https://dashscope-intl.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',{method:'POST',headers:{Authorization:'Bearer '+E.cles.qwen,'Content-Type':'application/json'},body:JSON.stringify({model:'qwen3-tts-flash',input:{text:texte.slice(0,590),voice:QWEN[genre],language_type:lt}}),delai:60000});
    if(!r.ok)throw erreur(r,'Qwen');let j;try{j=JSON.parse(r.texte)}catch(e){throw new Error('Qwen : réponse illisible.')}
    const a=(j.output||{}).audio||{};if(a.data)blob=b64blob(a.data,'audio/wav');else if(a.url){const f=await net(a.url,{binaire:true,delai:60000});if(!f.ok)throw new Error('Qwen : audio introuvable.');blob=f.blob}else throw new Error('Qwen : pas d\'audio.')}
  else if(c.moteur==='cerveau'){const v=CERV();
    const r=await net(v.url+'/voix/parler',{method:'POST',headers:{Authorization:'Bearer '+v.jeton,'Content-Type':'application/json'},body:JSON.stringify({texte:texte.slice(0,1200),langue:L[3]}),binaire:true,delai:120000});
    if(r.status===503)throw new Error('La voix de ta machine Clipia démarre encore (première fois : plusieurs minutes).');
    if(!r.ok)throw new Error('Voix de ta machine Clipia : erreur '+r.status);blob=r.blob}
  else throw new Error('Voix du téléphone choisie.');
  if(!blob||!blob.size)throw new Error('Audio vide.');
  CACHE.set(cleC,blob);if(CACHE.size>30)CACHE.delete(CACHE.keys().next().value);
  return blob}

/* ── lecture : remplace la voix du téléphone quand une voix IA est prête ── */
let audioEnCours=null,tour=0;
const _parler=parler,_stop=stopParole;
parler=(t,vx)=>{
  vx=vx||{};const c=cfg();
  if(!pret(c))return _parler(t,vx);
  if(!E.voixActive&&!vx.force){finParole();return}
  const n=++tour;if(audioEnCours){audioEnCours.pause();audioEnCours=null}try{_stop()}catch(e){}
  try{if(typeof arreterEcoute==='function')arreterEcoute()}catch(e){}
  E.parle=true;majEtat('Clipia parle…','att');
  synthIA(nettoyerParole(t),c,vx.style||'').then(b=>{if(n!==tour)return;const u=URL.createObjectURL(b),a=new Audio(u);audioEnCours=a;
    const fin=()=>{URL.revokeObjectURL(u);if(audioEnCours===a)audioEnCours=null;if(n===tour)finParole()};
    a.onended=fin;a.onerror=()=>{fin();};a.play().catch(()=>{audioEnCours=null;if(n===tour)_parler(t,vx)})})
  .catch(e=>{if(n!==tour)return;console.warn('[voix IA]',e.message);E.voixErreur=e.message;_parler(t,vx)})};
stopParole=()=>{tour++;if(audioEnCours){try{audioEnCours.pause()}catch(e){}audioEnCours=null}_stop()};

/* langue des réponses */
const _sys=systeme;
systeme=function(){let s=_sys.apply(this,arguments);const L=langue(cfg());
  if(L[0]!=='fr')s=s.replace('Langue : français.','Langue : '+L[1]+' ('+L[3]+'). Tu réponds toujours dans cette langue.');
  if(pret(cfg())&&!/STYLE ORAL/.test(s))s+='\nTA VOIX EST NATURELLE : parle comme une vraie personne, avec des intonations, des petites interjections (« oh ! », « ah bon ? », « hmm… », « voilà ! »), de l\'étonnement quand c\'est surprenant et un sourire dans la voix.';
  return s};

/* ── panneau de choix (assistant de démarrage et réglages) ─────────────── */
const EXEMPLE={fr:g=>`Oh, bonjour ! Je suis tellement ${g==='homme'?'content':'contente'} de te rencontrer. Je suis Clipia, et j'ai hâte de créer plein de choses avec toi.`,en:()=>'Oh, hello! I am so happy to meet you. I am Clipia, and I can\'t wait to create lots of things with you.',es:()=>'¡Oh, hola! Qué alegría conocerte. Soy Clipia y tengo muchas ganas de crear cosas contigo.',de:()=>'Oh, hallo! Wie schön, dich kennenzulernen. Ich bin Clipia und freue mich darauf, mit dir viel zu erschaffen.',it:()=>'Oh, ciao! Che piacere conoscerti. Sono Clipia e non vedo l\'ora di creare tante cose con te.',pt:()=>'Oh, olá! Que bom conhecer-te. Sou a Clipia e mal posso esperar para criar muitas coisas contigo.'};
function panneauVoix(el){
  const c=cfg();
  el.innerHTML=`<label>Langue</label><div class="champ"><select id="vxL">${LANGUES.map(l=>`<option value="${l[0]}" ${l[0]===c.langue?'selected':''}>${esc(l[1])}</option>`).join('')}</select></div>
  <label>Voix (de la plus naturelle à la plus simple)</label><div id="vxM">${MOTEURS_VOIX.map((m,i)=>`<div class="carte-m ${c.moteur===m.id?'on':''}" data-m="${m.id}"><span class="r"></span><div><b>${i+1}. ${esc(m.nom)}${m.reco?' · recommandée':''}</b><span>${esc(m.note)}${m.cle&&aCle(m.cle)?' — <i style="color:var(--ok)">clé enregistrée ✓</i>':''}</span></div></div>`).join('')}</div>
  <div id="vxK"></div>
  <label>Homme ou femme</label><div class="rang champ" id="vxG"><span class="choix ${c.genre==='femme'?'on':''}" data-v="femme">Femme</span><span class="choix ${c.genre==='homme'?'on':''}" data-v="homme">Homme</span></div>
  <label>Façon de parler</label><div class="rang champ" id="vxA" style="flex-wrap:wrap">${AMBIANCES.map(a=>`<span class="choix ${c.ambiance===a[0]?'on':''}" data-v="${a[0]}">${esc(a[1])}</span>`).join('')}</div>
  <button class="btn p" id="vxT">🔊 Écouter cette voix</button><div class="aide" id="vxR"></div>`;
  const maj=f=>{const x=cfg();f(x);ecrireCfg(x);return x};
  const formCle=()=>{const x=cfg(),m=moteurDe(x.moteur),k=el.querySelector('#vxK');
    if(!m.cle){k.innerHTML='';return}
    k.innerHTML=`<div class="champ"><label>Clé ${esc(m.nom)}${aCle(m.cle)?' (enregistrée)':''}</label><input type="password" id="vxC" placeholder="${esc(m.ph)}" value="${esc(E.cles[m.cle]||'')}" autocomplete="off" spellcheck="false"></div><button class="btn mini" id="vxO">🌐 Créer une clé</button>${m.id==='elevenlabs'?`<div class="champ"><label>Voix ElevenLabs personnelle (facultatif : identifiant de voix)</label><input type="text" id="vxE" value="${esc(x.eleven||'')}" placeholder="laisser vide = voix par défaut"></div>`:''}<p class="aide">La clé reste sur ce téléphone.${m.id==='gemini'?' C\'est la même clé que pour le cerveau Gemini.':''}</p>`;
    k.querySelector('#vxO').onclick=()=>ouvrirLien(m.lien);
    k.querySelector('#vxC').onchange=e=>{const v=nettoyerCle(e.target.value);if(v){E.cles[m.cle]=v;sauver()}};
    const ev=k.querySelector('#vxE');if(ev)ev.onchange=e=>maj(x=>{x.eleven=e.target.value.trim()})};
  formCle();
  el.querySelector('#vxL').onchange=e=>maj(x=>{x.langue=e.target.value});
  el.querySelectorAll('#vxM .carte-m').forEach(d=>d.onclick=()=>{maj(x=>{x.moteur=d.dataset.m});el.querySelectorAll('#vxM .carte-m').forEach(y=>y.classList.toggle('on',y===d));formCle()});
  el.querySelectorAll('#vxG .choix').forEach(d=>d.onclick=()=>{maj(x=>{x.genre=d.dataset.v});el.querySelectorAll('#vxG .choix').forEach(y=>y.classList.toggle('on',y===d))});
  el.querySelectorAll('#vxA .choix').forEach(d=>d.onclick=()=>{maj(x=>{x.ambiance=d.dataset.v});el.querySelectorAll('#vxA .choix').forEach(y=>y.classList.toggle('on',y===d))});
  el.querySelector('#vxT').onclick=async()=>{const x=cfg(),R=el.querySelector('#vxR'),cv=el.querySelector('#vxC');if(cv){const v=nettoyerCle(cv.value);if(v){E.cles[moteurDe(x.moteur).cle]=v;sauver()}}
    const ex=(EXEMPLE[x.langue]||EXEMPLE.en)(x.genre);
    if(!pret(x)){R.innerHTML=x.moteur==='telephone'?'Voix du téléphone.':'<span class="ko">Ajoute d\'abord la clé.</span>';const va=E.voixActive;E.voixActive=true;_parler(ex,{force:true});E.voixActive=va;return}
    R.textContent='Je prépare la voix…';try{const b=await synthIA(ex,x);const a=new Audio(URL.createObjectURL(b));await a.play();R.innerHTML='<span class="ok">✓ '+esc(moteurDe(x.moteur).nom)+' fonctionne.</span>'}catch(e){R.innerHTML='<span class="ko">'+esc(e.message)+'</span>'}}}
function configVoix(){libre('<h2>🎙 Voix naturelle</h2><div id="vxP"></div>',r=>panneauVoix(r.querySelector('#vxP')))}

/* dans l'assistant de démarrage : en haut de l'étape « Ma voix » */
if(typeof assistant==='function'){const _as=assistant;assistant=function(n){_as.apply(this,arguments);if(n!==2)return;const A=document.getElementById('assist'),co=A&&A.querySelector('.corps');if(!co)return;
  const d=document.createElement('div');d.className='voix-ia';co.prepend(d);panneauVoix(d);const h=document.createElement('p');h.className='aide';h.style.marginTop='14px';h.textContent='Voix du téléphone (utilisée si la voix choisie ne répond pas) :';d.after(h)}}
/* dans les réglages : bouton au-dessus de la section Voix */
if(typeof majReglages==='function'){const _mr=majReglages;majReglages=function(){_mr.apply(this,arguments);const h=[...document.querySelectorAll('h3')].find(x=>x.textContent.trim()==='Voix');if(!h||document.getElementById('rVoixIA'))return;
  const b=document.createElement('button');b.className='btn p';b.id='rVoixIA';b.textContent='🎙 Voix naturelle : '+moteurDe(cfg().moteur).nom;b.onclick=configVoix;h.after(b)}}

/* voix de l'intro : la même voix IA, gardée en mémoire après la première fois */
async function voixIntro(texte){const c=cfg();if(!pret(c))return null;const k='voixIntro:'+[c.moteur,c.genre,c.ambiance,c.langue].join('|');
  try{const m=M.lire(k,null);if(m&&m.t===texte)return b64blob(m.d,m.y)}catch(e){}
  const b=await synthIA(texte,c);try{if(b.size<1500000)M.ecrire(k,{t:texte,d:await blobB64(b),y:b.type})}catch(e){}return b}
window.VoixIA={synth:synthIA,cfg,pret:()=>pret(cfg()),configVoix,panneauVoix,voixIntro,MOTEURS_VOIX,LANGUES,AMBIANCES};
})();
