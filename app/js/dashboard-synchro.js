'use strict';
/* Clipia X10 — lien permanent avec le Dashboard Clipia X10.
   Quand l'appli est reliée au serveur Clipia (Réglages → Mon PC : adresse + jeton), elle envoie toutes les 30 s
   un instantané de ses données (projets et audit des agents, prospects, missions, agents, réglages) et reçoit
   les réglages validés dans le dashboard, qu'elle applique aussitôt puis confirme.
   Rien n'est envoyé si l'appli n'est pas reliée à un serveur. */
(()=>{
if(typeof E==='undefined'||typeof net!=='function')return;
const PERIODE=30000;
const base=()=>{const b=(E.pc&&E.pc.url||'').trim().replace(/\/+$/,'');return b&&E.pc.jeton?b:''};
const appareil=(()=>{let a=M.lire('dashAppareil','');if(!/^[\w-]{6,80}$/.test(a)){a='tel-'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);M.ecrire('dashAppareil',a)}return a})();
const nomAppareil=()=>{const u=navigator.userAgent||'';const m=/\(([^;)]+);\s*([^;)]+)/.exec(u);return (NATIF?'Appli Android':'Appli web')+(m?' · '+m[2].trim().slice(0,30):'')};
/* coupe les très longs textes (HTML des maquettes…) pour garder l'instantané léger */
const allege=(v,n=0)=>{if(n>8)return null;if(typeof v==='string')return v.length>8000?v.slice(0,8000)+'…':v;if(Array.isArray(v))return v.map(x=>allege(x,n+1));if(v&&typeof v==='object'){const o={};for(const k in v){if(k==='html'||k==='blob'||k==='photo'||k==='b64')continue;o[k]=allege(v[k],n+1)}return o}return v};

function reglagesActuels(){
  const P=E.profil||{},R=Object.assign({validation:true,signature:'',max:30,delaiRelance:4},M.lire('envoiReglages',{}));
  return{'profil.prenom':P.prenom||'','profil.tu':P.tu!==false,'profil.ton':P.ton||'chaleureux','profil.longueur':P.longueur||'courte',
    voixActive:!!E.voixActive,vitesse:+E.vitesse||1,moteur:E.moteur||'libre',
    'prospection.validation':R.validation!==false,'prospection.signature':R.signature||'','prospection.max':+R.max||30,'prospection.delaiRelance':+R.delaiRelance||4};
}
function instantane(){
  return allege({
    reglages:reglagesActuels(),
    agents:(E.agents||[]).map(a=>({id:a.id,nom:a.nom,role:a.role,instructions:a.instructions,outils:a.outils})),
    projets:M.lire('projets',[]),
    equipe:M.lire('equipe',{prospects:[]}),
    missions:M.lire('missions',[])
  });
}

/* ── appliquer un réglage venu du dashboard ─────────────────────────────── */
function appliquer(cle,v){
  let m;
  if((m=/^profil\.(prenom|tu|ton|longueur)$/.exec(cle))){E.profil[m[1]]=v;sauver();return}
  if(cle==='voixActive'||cle==='vitesse'){E[cle]=v;sauver();return}
  if(cle==='moteur'){if(typeof moteurDispo==='function'&&!moteurDispo(v))throw new Error('Le moteur '+v+' n\'est pas configuré sur ce téléphone (clé manquante).');E.moteur=v;sauver();return}
  if((m=/^prospection\.(validation|signature|max|delaiRelance)$/.exec(cle))){const R=M.lire('envoiReglages',{});R[m[1]]=v;M.ecrire('envoiReglages',R);return}
  if((m=/^agent\.([\w-]+)\.(nom|role|instructions)$/.exec(cle))){const a=(E.agents||[]).find(x=>x.id===m[1]);if(!a)throw new Error('Agent introuvable sur ce téléphone : '+m[1]);a[m[2]]=v;sauver();return}
  if((m=/^projet\.([\w-]+)\.actif$/.exec(cle))){const l=M.lire('projets',[]),p=l.find(x=>x.id===m[1]);if(!p)throw new Error('Projet introuvable sur ce téléphone : '+m[1]);p.actif=!!v;M.ecrire('projets',l);return}
  throw new Error('Réglage inconnu de cette version de l\'appli : '+cle);
}

const appel=(chemin,corps)=>net(base()+'/api/telephone/dashboard'+chemin,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+E.pc.jeton},body:JSON.stringify(corps),delai:45000});

async function envoyerCreation(id){
  const c=await BD.lire(id);if(!c||!c.blob)return;
  let html='';const mime=(c.mime||c.blob.type||'').toLowerCase();
  if(mime.includes('html')||c.type==='code'||c.type==='app')html=await c.blob.text();
  else if(/^(image|video|audio)\//.test(mime)&&c.blob.size<1.4e6){
    const src='data:'+mime.split(';')[0]+';base64,'+await blobB64(c.blob),t=(c.titre||'').replace(/[<>&"]/g,'');
    const balise=mime.startsWith('image/')?`<img src="${src}" alt="${t}">`:mime.startsWith('video/')?`<video src="${src}" controls playsinline></video>`:`<audio src="${src}" controls></audio>`;
    html=`<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t}</title><body style="margin:0;background:#0b0f1c;display:grid;place-items:center;min-height:100vh"><style>img,video{max-width:100%;max-height:100vh}</style>${balise}</body></html>`;
  }else return;
  if(html.length>2e6)return;
  await appel('/creation',{appareil,id,titre:c.titre||'',genre:c.type||'',html});
}

let enCours=false,derniere=0;
async function synchro(){
  if(enCours||!base())return;enCours=true;
  try{
    const r=await appel('/synchro',{appareil,nom:nomAppareil(),version:(typeof VERSION_APP!=='undefined'?VERSION_APP:''),donnees:instantane()});
    if(!r.ok)return;
    const j=JSON.parse(r.texte||'{}');derniere=Date.now();
    let change=false;
    for(const c of j.consignes||[]){
      let ok=true,erreur='';
      try{appliquer(c.cle,c.valeur);change=true}catch(e){ok=false;erreur=e.message||String(e)}
      try{await appel('/consignes/'+encodeURIComponent(c.id)+'/fait',{appareil,ok,erreur})}catch(e){}
    }
    if(change){if(typeof toast==='function')toast('⚙️ Réglages mis à jour depuis le Dashboard Clipia X10.');setTimeout(()=>{derniere=0;synchro()},1500)}   // le dashboard voit aussitôt les nouvelles valeurs
    for(const id of j.besoinCreations||[]){try{await envoyerCreation(id)}catch(e){}}
  }catch(e){}finally{enCours=false}
}
window.DashboardX10={synchro,derniere:()=>derniere,appareil};
setTimeout(synchro,4000);
setInterval(()=>{if(!document.hidden)synchro()},PERIODE);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-derniere>10000)synchro()});
})();
