'use strict';
/* Clipia X10 — la liste complète des cerveaux, rangés par famille, pour l'assistant de démarrage et les réglages :
   ✦ embarqués (dans le téléphone) · gratuits · payants · sur ma machine ou mon ordinateur. Aucun n'est omis :
   tout moteur ajouté à MOTEURS apparaît tout seul (famille « gratuit » par défaut si on ne le range pas ailleurs). */
(()=>{
if(typeof MOTEURS==='undefined')return;
const FAMILLES=[
  {k:'gratuit',t:'🆓 Gratuits ou avec offre gratuite (une clé)'},
  {k:'embarque',t:'📱 Embarqués : dans ton téléphone, sans internet'},
  {k:'payant',t:'💳 Payants, les plus utilisés (ta propre clé)'},
  {k:'machine',t:'🖥 Sur ma machine, mon ordinateur ou mon serveur'}
];
const RANGEMENT={groq:'gratuit',gemini:'gratuit',openrouter:'gratuit',pollinations:'gratuit',cerebras:'gratuit',nvidia:'gratuit',sambanova:'gratuit',huggingface:'gratuit',libre:'gratuit',
  anthropic:'payant',openai:'payant',mistral:'payant',deepseek:'payant',xai:'payant',kimi:'payant',qwen:'payant',perplexity:'payant',zai:'payant',together:'payant',fireworks:'payant',
  fcml:'machine',serveurlibre:'machine',cerveau:'machine',pc:'machine'};
const famille=id=>MOTEURS[id].famille==='embarque'||MOTEURS[id].local?'embarque':(RANGEMENT[id]||'gratuit');
const ordre={groq:0};   // Groq en tête : le plus simple pour commencer
const tous=()=>Object.keys(MOTEURS).sort((a,b)=>((ordre[a]??9)-(ordre[b]??9)));
const prêt=id=>id==='pc'?!!E.pc.url:id==='libre'?true:id==='cerveau'?!!(M.lire('cerveau',{}).url):aCle(id);

function statut(id){return prêt(id)?'<i style="color:var(--ok)">prêt ✓</i>':'<i style="color:var(--doux)">'+(MOTEURS[id].local?'à télécharger':MOTEURS[id].adresse||id==='pc'||id==='cerveau'?'à relier':'clé à ajouter')+'</i>'}

/* HTML des cartes pour l'assistant : toutes les familles, tous les moteurs */
window.cerveauxAssistant=function(){
  return FAMILLES.map(f=>{const l=tous().filter(id=>famille(id)===f.k);if(!l.length)return'';
    return `<h4 style="margin:14px 0 6px;font-size:13px;color:var(--doux)">${esc(f.t)}</h4>`+l.map(id=>`<div class="carte-m ${E.moteur===id&&prêt(id)?'on':''}" data-m="${esc(id)}"><span class="r"></span><div><b>${esc(MOTEURS[id].nom)}${id==='groq'?' · recommandé pour commencer':id==='lfm'?' · recommandé hors ligne':''}</b><span>${esc(MOTEURS[id].desc||'')} ${statut(id)}</span></div></div>`).join('')}).join('')};

/* le formulaire propre à chaque moteur */
window.formCerveau=function(id,r,apres){
  const m=MOTEURS[id];
  if(m.local&&window.MoteurEmbarque)return MoteurEmbarque.formulaire(id,r,apres);
  if(id==='pc')return formPC(r,apres);
  if(id==='libre'){E.moteur='libre';sauver();majMoteur();r.innerHTML='<p class="doux">Moteur « Libre » choisi : sans compte ni clé, mais lent et limité. Une clé gratuite est bien plus fiable.</p>';return}
  if(id==='cerveau'){r.innerHTML=`<p class="doux">${esc(m.desc||'Les modèles libres de la machine de Clipia (Ollama).')}</p><button class="btn p" id="cvOuvre">⚙ Régler la machine de Clipia</button>`;
    r.querySelector('#cvOuvre').onclick=()=>{try{MACHINES.reglages()}catch(e){toast('Réglages → Agents → Machines.')}};return}
  if(m.adresse){   // serveur sur le réseau : on demande son adresse
    r.innerHTML=`<p class="doux">${esc(m.desc)}</p><ol class="aide" style="padding-left:18px;margin-top:0">${(m.etapes||[]).map(s=>`<li>${esc(s)}</li>`).join('')}</ol>
     <div class="champ"><label>Adresse du serveur</label><input type="url" id="svA" placeholder="${esc(m.ph||'http://192.168.1.20:11434')}" value="${esc(E.cles[id]||'')}" autocomplete="off" spellcheck="false"></div>
     <button class="btn p" id="svT">Tester et activer</button><div class="aide" id="svM">Le téléphone et le serveur doivent être sur le même Wi-Fi (ou reliés par Tailscale).</div>`;
    r.querySelector('#svT').onclick=async()=>{let a=r.querySelector('#svA').value.trim().replace(/\/+$/,'').replace(/\/v1$/,'');if(a&&!/^https?:\/\//.test(a))a='http://'+a;
      const msg=r.querySelector('#svM');if(a.length<8){msg.innerHTML='<span class="ko">Écris l\'adresse du serveur.</span>';return}msg.textContent='Je teste…';
      const t=await testerMoteur(id,a);if(!t.ok){msg.innerHTML='<span class="ko">'+esc(t.erreur)+'</span>';return}
      E.cles[id]=a;E.moteur=id;sauver();majMoteur();msg.innerHTML='<span class="ok">✓ '+esc(m.nom)+' est activé.</span>';if(apres)apres()};return}
  return formMoteur(id,r,apres)};

/* réglages : les moteurs qui n'avaient pas encore de carte (ma machine, mon ordinateur) */
if(typeof majReglages==='function'){const _mr=majReglages;majReglages=function(){const r=_mr.apply(this,arguments);try{
  const p=document.getElementById('pReglages');if(!p||p.querySelector('#cvMachines'))return r;
  const h=[...p.querySelectorAll('h3')].find(x=>x.textContent.trim().startsWith('Images'));
  const l=tous().filter(id=>famille(id)==='machine'&&id!=='pc'&&!p.querySelector('[data-mp="'+id+'"]'));if(!l.length)return r;
  const d=document.createElement('div');d.id='cvMachines';
  d.innerHTML='<h3>Sur ma machine, mon ordinateur ou mon serveur</h3>'+l.map(id=>`<div class="carte-m ${E.moteur===id?'on':''}" data-cm="${esc(id)}"><span class="r"></span><div><b>${esc(MOTEURS[id].nom)}</b><span>${esc(MOTEURS[id].desc||'')}<br>${statut(id)}</span></div></div>`).join('');
  p.insertBefore(d,h||null);
  d.querySelectorAll('[data-cm]').forEach(c=>c.onclick=()=>{const id=c.dataset.cm;libre(`<h2>${esc(MOTEURS[id].nom)}</h2><div id="fc"></div>`,rr=>formCerveau(id,rr.querySelector('#fc'),()=>{try{majReglages()}catch(e){}}))})}catch(e){}return r}}
})();
