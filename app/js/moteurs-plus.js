'use strict';
/* Clipia X10 — tous les cerveaux : les plus en vogue (payants, ta propre clé) et les libres (open source,
   sur ta machine ou ton ordinateur). Chaque cerveau ajouté sert aussi de secours aux autres.
   Les modèles marqués « auto » sont choisis tout seuls dans la liste du fournisseur (le plus récent). */
(()=>{
if(typeof MOTEURS==='undefined')return;
const E3=(s,l)=>[`Ouvre le lien et crée un compte ${s}.`,'Crée une clé API (API keys).','Colle-la ici'+(l?' : '+l:'')+'.'];
const PLUS={
  /* ── payants, les plus utilisés ── */
  anthropic:{nom:'Claude (Anthropic)',court:'🟠 Claude',base:'https://api.anthropic.com/v1',lien:'https://console.anthropic.com/settings/keys',ph:'sk-ant-…',defaut:'claude-opus-5-5',
    desc:'Claude Opus 5.5 : excellent en code, en écriture et pour diriger des agents. Payant à l\'usage.',etapes:E3('sur la console Anthropic'),famille:'payant'},
  openai:{nom:'ChatGPT (OpenAI)',court:'🟢 OpenAI',base:'https://api.openai.com/v1',lien:'https://platform.openai.com/api-keys',ph:'sk-…',defaut:'',auto:/^(gpt-\d|o\d)/i,sauf:/mini|nano|audio|realtime|image|tts|transcribe|search|instruct|embedding|moderation/i,
    desc:'Les modèles GPT les plus récents d\'OpenAI. Payant à l\'usage.',etapes:E3('OpenAI'),famille:'payant'},
  mistral:{nom:'Mistral AI (français)',court:'🇫🇷 Mistral',base:'https://api.mistral.ai/v1',lien:'https://console.mistral.ai/api-keys',ph:'clé Mistral',defaut:'mistral-large-latest',
    desc:'Le cerveau français. Offre gratuite pour essayer, puis payant à l\'usage.',etapes:E3('Mistral'),famille:'payant'},
  deepseek:{nom:'DeepSeek',court:'🐋 DeepSeek',base:'https://api.deepseek.com/v1',lien:'https://platform.deepseek.com/api_keys',ph:'sk-…',defaut:'deepseek-chat',
    desc:'Très bon en code et en raisonnement, très peu cher.',etapes:E3('DeepSeek'),famille:'payant'},
  xai:{nom:'Grok (xAI)',court:'✖️ Grok',base:'https://api.x.ai/v1',lien:'https://console.x.ai',ph:'xai-…',defaut:'',auto:/^grok/i,sauf:/image|vision|imagine|video/i,
    desc:'Les modèles Grok de xAI. Payant à l\'usage.',etapes:E3('xAI'),famille:'payant'},
  kimi:{nom:'Kimi (Moonshot AI)',court:'🌙 Kimi',base:'https://api.moonshot.ai/v1',lien:'https://platform.moonshot.ai/console/api-keys',ph:'sk-…',defaut:'',auto:/kimi|moonshot/i,sauf:/vision|embedding/i,
    desc:'Très bon pour les longues tâches d\'agent et le code.',etapes:E3('Moonshot'),famille:'payant'},
  qwen:{nom:'Qwen (Alibaba Cloud)',court:'🐉 Qwen',base:'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',lien:'https://modelstudio.console.alibabacloud.com/?tab=playground#/api-key',ph:'sk-…',defaut:'qwen-max',
    desc:'Les modèles Qwen dans le cloud d\'Alibaba.',etapes:E3('Alibaba Cloud Model Studio'),famille:'payant'},
  perplexity:{nom:'Perplexity (recherche web)',court:'🔎 Perplexity',base:'https://api.perplexity.ai',lien:'https://www.perplexity.ai/account/api/keys',ph:'pplx-…',defaut:'sonar-pro',
    desc:'Répond en cherchant sur internet, avec des sources récentes.',etapes:E3('Perplexity'),famille:'payant'},
  /* ── modèles libres hébergés (open source, souvent avec une offre gratuite) ── */
  cerebras:{nom:'Cerebras (modèles libres)',court:'⚡ Cerebras',base:'https://api.cerebras.ai/v1',lien:'https://cloud.cerebras.ai/platform',ph:'csk-…',defaut:'',auto:/./,
    desc:'Modèles libres (Llama, Qwen, GPT-OSS…) ultra-rapides. Offre gratuite.',etapes:E3('Cerebras'),famille:'libre'},
  nvidia:{nom:'NVIDIA NIM (modèles libres)',court:'🟩 NVIDIA',base:'https://integrate.api.nvidia.com/v1',lien:'https://build.nvidia.com/settings/api-keys',ph:'nvapi-…',defaut:'',auto:/instruct|chat|deepseek|qwen|llama|nemotron|kimi|glm/i,sauf:/embed|rerank|vision|guard|reward|parse|vl\b/i,
    desc:'Des dizaines de modèles libres gratuits pour essayer.',etapes:E3('NVIDIA'),famille:'libre'},
  huggingface:{nom:'Hugging Face (tous les modèles libres)',court:'🤗 Hugging Face',base:'https://router.huggingface.co/v1',lien:'https://huggingface.co/settings/tokens',ph:'hf_…',defaut:'',auto:/instruct|chat|qwen|llama|deepseek|gpt-oss|glm|kimi/i,sauf:/vl|vision|embed/i,
    desc:'Accès aux modèles libres publiés sur Hugging Face et GitHub. Crédit gratuit chaque mois.',etapes:E3('Hugging Face','jeton « Read » avec « Make calls to Inference Providers »'),famille:'libre'},
  together:{nom:'Together AI (modèles libres)',court:'🤝 Together',base:'https://api.together.xyz/v1',lien:'https://api.together.ai/settings/api-keys',ph:'clé Together',defaut:'',auto:/instruct|chat|deepseek|qwen|gpt-oss|kimi|glm/i,sauf:/vision|embed|guard|image|flux/i,
    desc:'Tous les grands modèles libres, payant à l\'usage.',etapes:E3('Together'),famille:'libre'},
  fireworks:{nom:'Fireworks AI (modèles libres)',court:'🎆 Fireworks',base:'https://api.fireworks.ai/inference/v1',lien:'https://fireworks.ai/account/api-keys',ph:'fw_…',defaut:'',auto:/instruct|deepseek|qwen|gpt-oss|kimi|glm|llama/i,sauf:/vision|embed|flux|image/i,
    desc:'Modèles libres rapides, payant à l\'usage.',etapes:E3('Fireworks'),famille:'libre'},
  sambanova:{nom:'SambaNova (modèles libres)',court:'🔶 SambaNova',base:'https://api.sambanova.ai/v1',lien:'https://cloud.sambanova.ai/apis',ph:'clé SambaNova',defaut:'',auto:/./,sauf:/vision|embed|whisper/i,
    desc:'Modèles libres très rapides. Offre gratuite.',etapes:E3('SambaNova'),famille:'libre'},
  serveurlibre:{nom:'Mon serveur libre (Ollama, LM Studio, llama.cpp, vLLM, LocalAI, Jan)',court:'🏠 Serveur libre',base:'',adresse:true,lien:'https://ollama.com/download',ph:'http://192.168.1.20:11434',defaut:'',auto:/./,sauf:/embed/i,
    desc:'N\'importe quel modèle open source qui tourne chez toi. Rien ne sort de ton réseau.',
    etapes:['Installe Ollama, LM Studio ou un autre serveur compatible OpenAI sur ton ordinateur.','Télécharge un modèle (ex : « ollama pull qwen3 ») et ouvre le serveur au réseau.','Colle ici l\'adresse du serveur (sans /v1).'],famille:'libre'}
};
for(const k in PLUS)if(!MOTEURS[k])MOTEURS[k]=PLUS[k];
Object.keys(PLUS).forEach(k=>{if(!ORDRE_SECOURS.includes(k))ORDRE_SECOURS.push(k)});

/* modèle automatique : le plus récent qui correspond, gardé en mémoire */
async function modeleAuto(id){const m=MOTEURS[id];if(!m.auto||E.modeles[id])return;
  try{const l=(await modelesDe(id)).filter(x=>m.auto.test(x)&&!(m.sauf&&m.sauf.test(x)));if(!l.length)return;
    l.sort((a,b)=>b.localeCompare(a,undefined,{numeric:true}));E.modeles[id]=l[0];sauver()}catch(e){}}

/* Claude : API Messages d'Anthropic (requête HTTP directe, depuis le téléphone) */
async function appelClaude(msgs){
  const sys=msgs.filter(m=>m.role==='system').map(m=>m.content).join('\n\n');
  const fil=[];for(const m of msgs){if(m.role==='system')continue;const r=m.role==='assistant'?'assistant':'user';
    if(fil.length&&fil[fil.length-1].role===r)fil[fil.length-1].content+='\n\n'+m.content;else fil.push({role:r,content:String(m.content||'')})}
  if(!fil.length||fil[0].role!=='user')fil.unshift({role:'user',content:'Bonjour.'});
  const corps={model:modeleDe('anthropic'),max_tokens:16000,messages:fil,fallbacks:'default'};if(sys)corps.system=sys;
  const r=await net('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':E.cles.anthropic,
    'anthropic-version':'2026-10-21','anthropic-beta':'server-side-fallback-2026-07-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify(corps),delai:180000});
  if(!r.ok)throw new Error(messageHttp(r,'Claude'));
  const j=JSON.parse(r.texte);if(j.stop_reason==='refusal')throw new Error('Claude a décliné cette demande.');
  const t=(j.content||[]).filter(b=>b.type==='text').map(b=>b.text).join('').trim();if(!t)throw new Error('Claude : réponse vide.');return t}

const _appel=appelChat;
appelChat=async function(id,msgs){
  if(id==='anthropic')return appelClaude(msgs);
  if(MOTEURS[id]&&MOTEURS[id].auto&&!modeleDe(id))await modeleAuto(id);
  return _appel(id,msgs)};

/* réglages : deux familles de cerveaux en plus */
if(typeof majReglages==='function'){const _mr=majReglages;majReglages=function(){const r=_mr.apply(this,arguments);try{
  const p=document.getElementById('pReglages');if(!p||p.querySelector('#rPlusCerveaux'))return r;
  const h=[...p.querySelectorAll('h3')].find(x=>x.textContent.trim().startsWith('Images'));
  const carte=id=>`<div class="carte-m ${E.moteur===id?'on':''}" data-mp="${id}"><span class="r"></span><div><b>${esc(MOTEURS[id].nom)}</b><span>${esc(MOTEURS[id].desc)}<br><i style="color:${aCle(id)?'var(--ok)':'var(--doux)'}">${aCle(id)?'✓ prêt'+(E.modeles[id]||MOTEURS[id].defaut?' · '+esc(E.modeles[id]||MOTEURS[id].defaut):''):'à configurer'}</i></span></div></div>`;
  const d=document.createElement('div');d.id='rPlusCerveaux';
  d.innerHTML=`<h3>Cerveaux payants les plus utilisés</h3><p class="aide" style="margin-top:0">Avec ta propre clé. Chaque cerveau activé sert aussi de secours aux autres.</p>${Object.keys(PLUS).filter(k=>PLUS[k].famille==='payant').map(carte).join('')}
   <h3>Cerveaux libres (open source)</h3><p class="aide" style="margin-top:0">Les modèles libres publiés sur GitHub et Hugging Face : hébergés (offres gratuites) ou sur ta propre machine.</p>${Object.keys(PLUS).filter(k=>PLUS[k].famille==='libre').map(carte).join('')}`;
  p.insertBefore(d,h||null);d.querySelectorAll('[data-mp]').forEach(c=>c.onclick=()=>configMoteur(c.dataset.mp))}catch(e){}return r}}
})();
