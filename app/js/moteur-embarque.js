'use strict';
/* Clipia X10 — moteur embarqué : LFM2.5 1.2B (Liquid AI) tourne DANS le téléphone, sans internet, sans clé.
   Le modèle (~700 Mo, quantifié Q4_0, version entraînée pour cela) est téléchargé une fois depuis Hugging Face puis gardé dans la mémoire de l'app.
   Le calcul est fait par llama.cpp compilé en WebAssembly (bibliothèque wllama, licence MIT, fournie avec l'app).
   Licence du modèle : LFM Open License v1.0 (usage libre sous 10 M$ de chiffre d'affaires annuel). */
(()=>{
if(typeof MOTEURS==='undefined')return;
const HF='https://huggingface.co/LiquidAI/LFM2.5-1.2B-Instruct-GGUF/resolve/main/';
const FICHIERS=['LFM2.5-1.2B-Instruct-QAD-Q4_0.gguf','LFM2.5-1.2B-Instruct-Q4_0.gguf','LFM2.5-1.2B-Instruct-Q4_K_M.gguf'];   // le premier qui existe est pris
const TAILLE='≈ 700 Mo';
const CTX=4096,MAX_CAR=9000;   // fenêtre de lecture et garde-fou sur la taille de la conversation envoyée

MOTEURS.lfm={nom:'LFM2.5 1.2B — embarqué (hors ligne)',court:'📱 LFM2.5',base:'',lien:'',ph:'',defaut:'',local:true,
  desc:'Un petit modèle libre de Liquid AI qui tourne dans ton téléphone, sans internet ni clé. Plus lent et moins savant qu\'un modèle en ligne.',etapes:[]};
if(!ORDRE_SECOURS.includes('lfm'))ORDRE_SECOURS.push('lfm');

const ST=()=>M.lire('lfm',{pret:false,fichier:''});
const marquer=pret=>{const s=ST();s.pret=pret;M.ecrire('lfm',s);if(pret)E.cles.lfm='embarque';else delete E.cles.lfm;try{sauver()}catch(e){}};
if(ST().pret)E.cles.lfm='embarque';else delete E.cles.lfm;

let lib=null,moteur=null,charge=false,enCours=null;
const chemin=f=>new URL('vendor/wllama/'+f,document.baseURI).href;
async function wllama(){
  if(moteur)return moteur;
  lib=lib||await import(chemin('wllama.min.js'));
  moteur=new lib.Wllama({default:chemin('wllama.wasm')},{suppressNativeLog:true});
  return moteur}

async function existe(url){try{const r=await fetch(url,{method:'HEAD'});return r.ok}catch(e){return false}}
async function choisirFichier(){for(const f of FICHIERS)if(await existe(HF+f))return f;return FICHIERS[0]}   // si la vérification échoue (réseau, CORS), on tente quand même le premier

/* télécharge (reprise possible) et charge le modèle */
async function telecharger(prog){
  if(enCours)return enCours;
  enCours=(async()=>{
    const w=await wllama();
    const f=ST().fichier||await choisirFichier();
    try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
    await w.loadModelFromUrl(HF+f,{n_ctx:CTX,progressCallback:o=>{if(prog&&o.total)prog(o.loaded/o.total,o.loaded,o.total)}});
    charge=true;const s=ST();s.fichier=f;s.pret=true;M.ecrire('lfm',s);marquer(true);return true})();
  try{return await enCours}finally{enCours=null}}

async function charger(){
  if(charge)return;
  if(!ST().pret)throw new Error('Le moteur embarqué n\'est pas encore téléchargé (Réglages → Cerveau).');
  await telecharger()}   // déjà en mémoire de l'app : repart de là sans retélécharger

async function supprimer(){
  try{const w=await wllama();try{await w.exit()}catch(e){}await w.cacheManager.clear()}catch(e){}
  moteur=null;charge=false;M.ecrire('lfm',{pret:false,fichier:''});marquer(false);
  if(E.moteur==='lfm'){E.moteur=Object.keys(E.cles).find(k=>k!=='lfm'&&MOTEURS[k]&&!MOTEURS[k].local)||'libre';sauver()}}

/* un petit modèle : on resserre la conversation pour tenir dans sa mémoire de lecture */
function resserrer(msgs){
  const sys=msgs.filter(m=>m.role==='system').map(m=>m.content).join('\n\n');
  const fil=msgs.filter(m=>m.role!=='system').map(m=>({role:m.role==='assistant'?'assistant':'user',content:String(m.content||'')}));
  let reste=MAX_CAR-Math.min(sys.length,6000);const garde=[];
  for(let i=fil.length-1;i>=0;i--){if(reste<=0&&garde.length)break;const c=fil[i].content.length>6000?fil[i].content.slice(0,6000)+'…':fil[i].content;garde.unshift({role:fil[i].role,content:c});reste-=c.length}
  const S=sys.length>6000?sys.slice(0,6000)+'\n…':sys;
  return (S?[{role:'system',content:S}]:[]).concat(garde)}

async function appelLfm(msgs,progression){
  await charger();const w=await wllama();
  const r=await w.createChatCompletion({messages:resserrer(msgs),max_tokens:900,temperature:.3,top_k:50,repeat_penalty:1.05});
  let t=(r.choices&&r.choices[0]&&r.choices[0].message&&r.choices[0].message.content)||'';
  t=String(t).replace(/<think>[\s\S]*?<\/think>/g,'').trim();
  if(!t)throw new Error('LFM2.5 : réponse vide.');return t}

const _appel=appelChat;
appelChat=async function(id,msgs){if(id==='lfm')return appelLfm(msgs);return _appel(id,msgs)};

/* ── réglages : la carte du moteur embarqué, tout en haut des cerveaux ── */
const fmt=n=>(n/1e6).toFixed(0)+' Mo';
function carte(){
  const s=ST(),actif=E.moteur==='lfm';
  return `<h3>Moteur embarqué (sans internet)</h3>
  <div class="carte-m ${actif?'on':''}" id="lfCarte"><span class="r"></span><div><b>${esc(MOTEURS.lfm.nom)}</b>
   <span>${esc(MOTEURS.lfm.desc)}<br><i style="color:${s.pret?'var(--ok)':'var(--doux)'}">${s.pret?'✓ téléchargé'+(actif?' · choisi comme cerveau':''):'non téléchargé ('+TAILLE+')'}</i></span></div></div>
  <div id="lfBtns" style="margin:8px 0">${s.pret
    ?`<button class="btn p" id="lfChoisir">${actif?'✓ Choisi comme cerveau':'Choisir ce moteur'}</button> <button class="btn" id="lfSup">🗑 Supprimer le modèle</button>`
    :`<button class="btn p" id="lfDl">⬇ Télécharger le modèle (${TAILLE}, Wi-Fi conseillé)</button>`}</div>
  <div id="lfBarre" style="display:none"><div style="height:8px;border-radius:5px;background:#ffffff1c;overflow:hidden"><div id="lfFait" style="height:100%;width:0;background:var(--grad)"></div></div><p class="aide" id="lfTxt"></p></div>
  <p class="aide">Modèle LFM2.5-1.2B-Instruct de Liquid AI (licence LFM Open License v1.0). Il sert aussi de secours quand tu n'as plus de réseau.</p>`}

if(typeof majReglages==='function'){const _mr=majReglages;majReglages=function(){const r=_mr.apply(this,arguments);try{
  const p=document.getElementById('pReglages');if(!p||p.querySelector('#lfCarte'))return r;
  const h=[...p.querySelectorAll('h3')].find(x=>x.textContent.trim().startsWith('Cerveau (texte'));
  const d=document.createElement('div');d.innerHTML=carte();h&&h.parentNode?h.parentNode.insertBefore(d,h):p.appendChild(d);
  const q=s=>d.querySelector(s),barre=q('#lfBarre');
  const dl=q('#lfDl');if(dl)dl.onclick=async()=>{dl.disabled=true;barre.style.display='block';q('#lfTxt').textContent='Je prépare le téléchargement…';
    try{await telecharger((x,a,b)=>{q('#lfFait').style.width=(x*100).toFixed(1)+'%';q('#lfTxt').textContent='Téléchargement : '+fmt(a)+' sur '+fmt(b)+' ('+(x*100).toFixed(0)+' %). Garde l\'app ouverte.'});
      q('#lfTxt').textContent='Test du moteur…';const t=await appelLfm([{role:'user',content:'Réponds uniquement : ok'}]);
      E.moteur='lfm';sauver();majMoteur();toast('✓ LFM2.5 est installé et choisi. Il répond : '+String(t).slice(0,40));majReglages()}
    catch(e){dl.disabled=false;q('#lfTxt').innerHTML='<span class="ko">'+esc(e.message||String(e))+'</span>'}};
  const ch=q('#lfChoisir');if(ch)ch.onclick=()=>{E.moteur='lfm';sauver();majMoteur();toast('LFM2.5 est ton cerveau.');majReglages()};
  const sp=q('#lfSup');if(sp)sp.onclick=async()=>{await supprimer();majMoteur();toast('Modèle supprimé.');majReglages()};
  const cc=q('#lfCarte');cc.onclick=()=>{if(ST().pret){E.moteur='lfm';sauver();majMoteur();majReglages()}else if(dl)dl.scrollIntoView({block:'center'})}}catch(e){}return r}}

window.MoteurEmbarque={telecharger,supprimer,pret:()=>ST().pret,appel:appelLfm};
})();
