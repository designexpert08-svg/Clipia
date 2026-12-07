'use strict';
/* Clipia X10 — moteurs embarqués : de petits modèles libres qui tournent DANS le téléphone, sans internet ni clé.
   Chacun est téléchargé une fois depuis Hugging Face (GitHub n'héberge pas les poids), puis gardé dans la mémoire de l'app.
   Le calcul est fait par llama.cpp compilé en WebAssembly (bibliothèque wllama, licence MIT, fournie avec l'app).
   Un seul modèle est chargé à la fois ; les autres restent téléchargés et se rechargent en quelques secondes. */
(()=>{
if(typeof MOTEURS==='undefined')return;
const HF='https://huggingface.co/';
/* catalogue : taille indicative du fichier, licence du modèle. Le premier fichier qui existe est pris. */
const CAT={
  lfm:{nom:'LFM2.5 1.2B (Liquid AI)',court:'📱 LFM2.5',depot:'LiquidAI/LFM2.5-1.2B-Instruct-GGUF',
    fichiers:['LFM2.5-1.2B-Instruct-QAD-Q4_0.gguf','LFM2.5-1.2B-Instruct-Q4_0.gguf','LFM2.5-1.2B-Instruct-Q4_K_M.gguf'],taille:'≈ 700 Mo',ram:'1 Go',
    licence:'LFM Open License v1.0 (libre sous 10 M$ de chiffre d\'affaires par an)',desc:'Conçu pour les téléphones : rapide, bon en français. Recommandé.'},
  qwen06:{nom:'Qwen3 0.6B (Alibaba)',court:'📱 Qwen3 0.6B',depot:'unsloth/Qwen3-0.6B-GGUF',fichiers:['Qwen3-0.6B-Q4_K_M.gguf','Qwen3-0.6B-Q4_0.gguf'],taille:'≈ 400 Mo',ram:'1 Go',
    licence:'Apache 2.0',desc:'Minuscule et très rapide, pour les téléphones modestes.'},
  qwen17:{nom:'Qwen3 1.7B (Alibaba)',court:'📱 Qwen3 1.7B',depot:'unsloth/Qwen3-1.7B-GGUF',fichiers:['Qwen3-1.7B-Q4_K_M.gguf','Qwen3-1.7B-Q4_0.gguf'],taille:'≈ 1,1 Go',ram:'2 Go',
    licence:'Apache 2.0',desc:'Plus savant, bon en code et en raisonnement.'},
  llama1:{nom:'Llama 3.2 1B (Meta)',court:'📱 Llama 1B',depot:'bartowski/Llama-3.2-1B-Instruct-GGUF',fichiers:['Llama-3.2-1B-Instruct-Q4_K_M.gguf','Llama-3.2-1B-Instruct-Q4_0.gguf'],taille:'≈ 810 Mo',ram:'1,5 Go',
    licence:'Llama 3.2 Community License',desc:'Le petit Llama de Meta, polyvalent.'},
  llama3:{nom:'Llama 3.2 3B (Meta)',court:'📱 Llama 3B',depot:'bartowski/Llama-3.2-3B-Instruct-GGUF',fichiers:['Llama-3.2-3B-Instruct-Q4_K_M.gguf','Llama-3.2-3B-Instruct-Q4_0.gguf'],taille:'≈ 2 Go',ram:'3 Go',
    licence:'Llama 3.2 Community License',desc:'Le plus capable de la liste, mais lourd : pour les téléphones de 6 Go et plus.'},
  gemma1:{nom:'Gemma 3 1B (Google)',court:'📱 Gemma 1B',depot:'ggml-org/gemma-3-1b-it-GGUF',fichiers:['gemma-3-1b-it-Q4_K_M.gguf','gemma-3-1b-it-Q8_0.gguf'],taille:'≈ 800 Mo',ram:'1,5 Go',
    licence:'Gemma Terms of Use',desc:'Le petit modèle de Google, bon en langues.'},
  smol:{nom:'SmolLM2 1.7B (Hugging Face)',court:'📱 SmolLM2',depot:'bartowski/SmolLM2-1.7B-Instruct-GGUF',fichiers:['SmolLM2-1.7B-Instruct-Q4_K_M.gguf','SmolLM2-1.7B-Instruct-Q4_0.gguf'],taille:'≈ 1,1 Go',ram:'2 Go',
    licence:'Apache 2.0',desc:'Un modèle entièrement ouvert, pensé pour tourner sur l\'appareil.'}
};
const CTX=4096,MAX_CAR=9000;   // fenêtre de lecture et garde-fou sur la taille de la conversation envoyée

for(const id in CAT){const c=CAT[id];
  MOTEURS[id]={nom:c.nom+' — embarqué',court:c.court,base:'',lien:'',ph:'',defaut:'',local:true,famille:'embarque',
    desc:c.desc+' Tourne dans ton téléphone, sans internet ni clé.',etapes:[]};
  if(!ORDRE_SECOURS.includes(id))ORDRE_SECOURS.push(id)}
const IDS=Object.keys(CAT);

/* état : un petit dossier par modèle (le premier, « lfm », garde son ancien nom de stockage) */
const LIRE=()=>{const o=M.lire('emb',null);if(o)return o;const v=M.lire('lfm',null);return v?{lfm:v}:{}};
const ST=id=>LIRE()[id]||{pret:false,fichier:''};
function ecrire(id,s){const o=LIRE();o[id]=s;M.ecrire('emb',o)}
const marquer=(id,pret)=>{const s=ST(id);s.pret=pret;ecrire(id,s);if(pret)E.cles[id]='embarque';else delete E.cles[id];try{sauver()}catch(e){}};
IDS.forEach(id=>{if(ST(id).pret)E.cles[id]='embarque';else delete E.cles[id]});

let lib=null,moteur=null,chargeId=null,enCours=null;
const chemin=f=>new URL('vendor/wllama/'+f,document.baseURI).href;
async function wllama(){
  if(moteur)return moteur;
  lib=lib||await import(chemin('wllama.min.js'));
  moteur=new lib.Wllama({default:chemin('wllama.wasm')},{suppressNativeLog:true});
  return moteur}
async function existe(url){try{const r=await fetch(url,{method:'HEAD'});return r.ok}catch(e){return false}}
const urlDe=(id,f)=>HF+CAT[id].depot+'/resolve/main/'+f;
async function choisirFichier(id){for(const f of CAT[id].fichiers)if(await existe(urlDe(id,f)))return f;return CAT[id].fichiers[0]}   // si la vérification échoue (réseau, CORS), on tente quand même le premier

/* télécharge (reprise possible) et charge le modèle ; décharge celui qui était en mémoire */
async function telecharger(id,prog){
  if(enCours)throw new Error('Un téléchargement est déjà en cours.');
  enCours=(async()=>{
    if(moteur&&chargeId&&chargeId!==id){try{await moteur.exit()}catch(e){}moteur=null;chargeId=null}
    const w=await wllama();
    const f=ST(id).fichier||await choisirFichier(id);
    try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
    await w.loadModelFromUrl(urlDe(id,f),{n_ctx:CTX,progressCallback:o=>{if(prog&&o.total)prog(o.loaded/o.total,o.loaded,o.total)}});
    chargeId=id;const s=ST(id);s.fichier=f;s.pret=true;ecrire(id,s);marquer(id,true);return true})();
  try{return await enCours}finally{enCours=null}}

async function charger(id){
  if(chargeId===id&&moteur)return;
  if(!ST(id).pret)throw new Error('Le moteur « '+CAT[id].nom+' » n\'est pas encore téléchargé (Réglages → Cerveau).');
  await telecharger(id)}   // déjà dans la mémoire de l'app : repart de là sans retélécharger

async function supprimer(id){
  try{const w=await wllama();if(chargeId===id){try{await w.exit()}catch(e){}moteur=null;chargeId=null}
    const w2=await wllama();const f=ST(id).fichier;if(f){try{await w2.cacheManager.delete(urlDe(id,f))}catch(e){try{await w2.cacheManager.clear()}catch(er){}}}}catch(e){}
  ecrire(id,{pret:false,fichier:''});marquer(id,false);
  if(E.moteur===id){E.moteur=Object.keys(E.cles).find(k=>MOTEURS[k]&&!MOTEURS[k].local)||'libre';sauver()}}

/* un petit modèle : on resserre la conversation pour tenir dans sa mémoire de lecture */
function resserrer(msgs){
  const sys=msgs.filter(m=>m.role==='system').map(m=>m.content).join('\n\n');
  const fil=msgs.filter(m=>m.role!=='system').map(m=>({role:m.role==='assistant'?'assistant':'user',content:String(m.content||'')}));
  let reste=MAX_CAR-Math.min(sys.length,6000);const garde=[];
  for(let i=fil.length-1;i>=0;i--){if(reste<=0&&garde.length)break;const c=fil[i].content.length>6000?fil[i].content.slice(0,6000)+'…':fil[i].content;garde.unshift({role:fil[i].role,content:c});reste-=c.length}
  const S=sys.length>6000?sys.slice(0,6000)+'\n…':sys;
  return (S?[{role:'system',content:S}]:[]).concat(garde)}

async function appel(id,msgs){
  await charger(id);const w=await wllama();
  const r=await w.createChatCompletion({messages:resserrer(msgs),max_tokens:900,temperature:.3,top_k:50,repeat_penalty:1.05});
  let t=(r.choices&&r.choices[0]&&r.choices[0].message&&r.choices[0].message.content)||'';
  t=String(t).replace(/<think>[\s\S]*?<\/think>/g,'').trim();
  if(!t)throw new Error(CAT[id].nom+' : réponse vide.');return t}

const _appel=appelChat;
appelChat=async function(id,msgs){if(CAT[id])return appel(id,msgs);return _appel(id,msgs)};

/* ── interface : le formulaire d'un modèle (réglages et assistant de démarrage) ── */
const fmt=n=>(n/1e6).toFixed(0)+' Mo';
function formulaire(id,r,apres){
  const c=CAT[id],s=ST(id),actif=E.moteur===id;
  r.innerHTML=`<p class="doux">${esc(MOTEURS[id].desc)}</p>
   <p class="aide" style="margin-top:0">Taille ${esc(c.taille)} · mémoire conseillée ${esc(c.ram)} · licence : ${esc(c.licence)}.<br><i style="color:${s.pret?'var(--ok)':'var(--doux)'}">${s.pret?'✓ téléchargé'+(actif?' · choisi comme cerveau':''):'non téléchargé'}</i></p>
   <div style="margin:8px 0">${s.pret
     ?`<button class="btn p" data-a="choisir">${actif?'✓ Choisi comme cerveau':'Choisir ce moteur'}</button> <button class="btn" data-a="sup">🗑 Supprimer le modèle</button>`
     :`<button class="btn p" data-a="dl">⬇ Télécharger (${esc(c.taille)}, Wi-Fi conseillé)</button>`}</div>
   <div data-r="barre" style="display:none"><div style="height:8px;border-radius:5px;background:#ffffff1c;overflow:hidden"><div data-r="fait" style="height:100%;width:0;background:var(--grad)"></div></div><p class="aide" data-r="txt"></p></div>`;
  const q=s=>r.querySelector(s);
  const dl=q('[data-a=dl]');if(dl)dl.onclick=async()=>{dl.disabled=true;q('[data-r=barre]').style.display='block';q('[data-r=txt]').textContent='Je prépare le téléchargement…';
    try{await telecharger(id,(x,a,b)=>{q('[data-r=fait]').style.width=(x*100).toFixed(1)+'%';q('[data-r=txt]').textContent='Téléchargement : '+fmt(a)+' sur '+fmt(b)+' ('+(x*100).toFixed(0)+' %). Garde l\'app ouverte.'});
      q('[data-r=txt]').textContent='Test du moteur…';const t=await appel(id,[{role:'user',content:'Réponds uniquement : ok'}]);
      E.moteur=id;sauver();majMoteur();toast('✓ '+c.nom+' est installé et choisi. Il répond : '+String(t).slice(0,40));formulaire(id,r,apres);if(apres)apres()}
    catch(e){dl.disabled=false;q('[data-r=txt]').innerHTML='<span class="ko">'+esc(e.message||String(e))+'</span>'}};
  const ch=q('[data-a=choisir]');if(ch)ch.onclick=()=>{E.moteur=id;sauver();majMoteur();toast(c.nom+' est ton cerveau.');formulaire(id,r,apres);if(apres)apres()};
  const sp=q('[data-a=sup]');if(sp)sp.onclick=async()=>{await supprimer(id);majMoteur();toast('Modèle supprimé.');formulaire(id,r,apres)}}

/* ── réglages : tous les moteurs embarqués, tout en haut des cerveaux ── */
if(typeof majReglages==='function'){const _mr=majReglages;majReglages=function(){const r=_mr.apply(this,arguments);try{
  const p=document.getElementById('pReglages');if(!p||p.querySelector('#embSect'))return r;
  const h=[...p.querySelectorAll('h3')].find(x=>x.textContent.trim().startsWith('Cerveau (texte'));
  const d=document.createElement('div');d.id='embSect';
  d.innerHTML='<h3>Moteurs embarqués (sans internet, dans le téléphone)</h3><p class="aide" style="margin-top:0">Modèles libres téléchargés une fois, qui tournent sans réseau ni clé. Plus lents et moins savants qu\'un cerveau en ligne. Touche-en un pour le télécharger ou le choisir.</p>'
   +IDS.map(id=>`<div class="carte-m ${E.moteur===id?'on':''}" data-emb="${id}"><span class="r"></span><div><b>${esc(CAT[id].nom)}</b><span>${esc(CAT[id].desc)}<br><i style="color:${ST(id).pret?'var(--ok)':'var(--doux)'}">${ST(id).pret?'✓ téléchargé':'non téléchargé · '+esc(CAT[id].taille)}</i></span></div></div>`).join('');
  h&&h.parentNode?h.parentNode.insertBefore(d,h):p.appendChild(d);
  d.querySelectorAll('[data-emb]').forEach(c=>c.onclick=()=>{const id=c.dataset.emb;libre(`<h2>${esc(CAT[id].nom)}</h2><div id="fe"></div>`,rr=>formulaire(id,rr.querySelector('#fe'),()=>{try{majReglages()}catch(e){}}))})}catch(e){}return r}}

window.MoteurEmbarque={telecharger,supprimer,pret:id=>ST(id||'lfm').pret,appel,formulaire,catalogue:CAT,ids:IDS};
})();
