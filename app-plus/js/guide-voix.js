'use strict';
/* Clipia X10 — installation guidée à la voix.
   À chaque étape, Clipia dit exactement quoi faire, montre l'endroit à toucher,
   et passe toute seule à l'étape suivante dès que l'action est faite. */
(()=>{
if(typeof assistant!=='function')return;
const A=document.getElementById('assist');
const actif=()=>M.lire('guideVoix',true);
const tu=()=>E.profil.tu!==false;
const prenom=()=>(E.profil.prenom||'').trim();
const salut=()=>new Date().getHours()>=18||new Date().getHours()<5?'Bonsoir':'Bonjour';
const VOUS=[['Choisis','Choisissez'],['choisis','choisissez'],['Touche','Touchez'],['touche','touchez'],['dis-moi','dites-moi'],['crée ta','créez votre'],['copie-la','copiez-la'],['reviens','revenez'],['colle-la','collez-la'],['ton ordinateur','votre ordinateur'],['Ton ordinateur','Votre ordinateur'],["tu n'en as","vous n'en avez"],['te plaisent','vous plaisent'],["t'entends","vous entends"],['tu préfères','vous préférez'],['te parle','vous parle'],['écris ton','écrivez votre'],['Écris ton','Écrivez votre'],["t'installer",'vous installer']];
const forme=t=>tu()?t:VOUS.reduce((a,[x,y])=>a.split(x).join(y),t);
const css=document.createElement('style');
css.textContent=`.guide-cible{position:relative;animation:guideP 1.4s ease-in-out infinite;border-color:#7c5cff!important;box-shadow:0 0 0 2px #7c5cff,0 0 22px #7c5cff99!important;border-radius:14px}
@keyframes guideP{50%{box-shadow:0 0 0 4px #7c5cff,0 0 34px #7c5cffcc}}
#guideBarre{display:flex;align-items:center;gap:10px;margin:-4px 0 12px;padding:10px 12px;border-radius:14px;background:#7c5cff1f;border:1px solid #7c5cff55;font-size:14px;line-height:1.35}
#guideBarre .g-txt{flex:1}#guideBarre button{flex:none;border:0;background:#ffffff14;color:inherit;border-radius:10px;padding:7px 9px;font-size:15px;cursor:pointer}
#guideBarre .ok{color:#43e6a8;font-weight:700}`;
document.head.append(css);

/* ce que Clipia dit, étape par étape (texte à l'écran + voix) */
const T={
  /* pas de second « bonjour » : Clipia s'est déjà présentée dans l'intro */
  0:()=>`On commence l'installation, pas à pas. Écris ton prénom dans la case, puis touche Suivant.`,
  1:()=>`Enchantée ! Choisis maintenant comment je te parle : touche « Tu » ou « Vous », puis le ton que tu préfères, puis la longueur de mes réponses.`,
  2:()=>`Maintenant, ma voix. Choisis la langue, la voix et le style qui te plaisent, puis touche « Écouter » pour l'essayer. Ensuite, touche « Autoriser et tester le micro » et dis-moi bonjour.`,
  3:()=>`Il me faut un cerveau pour réfléchir. Le plus simple : touche « Groq », crée ta clé gratuite sur le site qui s'ouvre, copie-la, reviens ici, colle-la dans la case et touche « Tester ». Dès qu'elle marche, je passe à la suite.`,
  4:()=>imagesPretes()?`Les images sont déjà activées. Touche Suivant.`:`Pour que je crée des images et des clips, touche « Activer les images » et choisis le service gratuit.`,
  5:()=>`Dernière étape, facultative : relier ton ordinateur. Si tu n'en as pas besoin maintenant, touche simplement « Passer ».`,
  6:()=>`Tout est prêt ! Touche « Commencer », puis touche la sphère pour me parler.`};
const BRAVO={0:'Parfait !',1:'C\'est noté !',2:'Je t\'entends bien !',3:'Mon cerveau fonctionne !',4:'Les images sont prêtes !',5:'Ton ordinateur est relié !'};
/* l'élément à montrer du doigt */
const CIBLE={0:'#aPrenom',1:'#aTu',2:'#aEcoute',3:'#aMot [data-m="groq"]',4:'#aImgBtn,#aImg',5:'#aPasse',6:'#aSuiv'};
/* l'action est-elle faite ? */
let touches=new Set();const etatInit={};
const FAIT={
  1:()=>touches.has('aTu')&&touches.has('aTon')&&touches.has('aLg'),
  2:()=>!!A.querySelector('#aMic .ok'),
  3:()=>moteursPrets()[0]!=='libre',
  4:()=>imagesPretes(),
  5:()=>!!(E.pc&&E.pc.url&&E.pc.jeton)};

let minuteur=null,etape=-1,dejaDit={};
let attenteDire=null;const chargeA=Date.now();
/* la sphère se présente d'abord : écran de verrouillage, intro puis diaporama ; le guide parle après */
function presentationEnCours(){if(['intro','diapo','verrou'].some(id=>document.getElementById(id)))return true;
  if(Date.now()-chargeA>90000)return false;   // garde-fou : jamais muet plus d'une minute et demie
  let introVue=true;try{introVue=!!sessionStorage.getItem('clipia.intro')}catch(e){}
  if(!introVue&&!window.__clipiaSansIntro&&!/[?&]intro=0/.test(location.search))return true;
  return !!(window.Diaporama&&Diaporama.aVenir&&Diaporama.aVenir())}
function dire(t){if(!actif())return;clearTimeout(attenteDire);
  /* on attend la fin de l'intro et du diaporama de présentation (la sphère se présente d'abord) */
  if(presentationEnCours()){attenteDire=setTimeout(()=>dire(t),500);return}
  try{stopParole()}catch(e){}attenteDire=setTimeout(()=>{try{parler(t)}catch(e){}},350)}
function suivante(n){const b=A.querySelector('#aSuiv');if(etape===n&&A.classList.contains('on')&&b)b.click()}
function barre(n,texte){const co=A.querySelector('.corps');if(!co)return;let d=A.querySelector('#guideBarre');
  if(!d){d=document.createElement('div');d.id='guideBarre';co.before(d)}
  d.innerHTML=`<span style="font-size:20px">🎙</span><span class="g-txt">${esc(texte)}</span><button id="guideRe" title="Répéter">🔁</button><button id="guideOnOff" title="Guide vocal">${actif()?'🔊':'🔇'}</button>`;
  d.querySelector('#guideRe').onclick=()=>{const a=actif();M.ecrire('guideVoix',true);dire(texte);if(!a)M.ecrire('guideVoix',false)};
  d.querySelector('#guideOnOff').onclick=()=>{M.ecrire('guideVoix',!actif());if(!actif())try{stopParole()}catch(e){}barre(n,texte)}}
function montrer(n){A.querySelectorAll('.guide-cible').forEach(x=>x.classList.remove('guide-cible'));const s=CIBLE[n];if(!s)return;
  const el=s.split(',').map(x=>A.querySelector(x)).find(Boolean);if(el){el.classList.add('guide-cible');if(n!==0)el.scrollIntoView({block:'nearest',behavior:'smooth'})}}
const bravoFait={};function bravo(n){if(bravoFait[n]&&Date.now()-bravoFait[n]<4000)return;bravoFait[n]=Date.now();const d=A.querySelector('#guideBarre .g-txt');if(d)d.innerHTML='<span class="ok">✓ '+esc(forme(BRAVO[n]||'Bien !'))+'</span> On passe à la suite…';
  if(actif()){try{stopParole()}catch(e){}try{parler(forme(BRAVO[n]||'Bien !'))}catch(e){}}
  setTimeout(()=>suivante(n),1500)}

const _as=assistant;
assistant=function(n){
  _as.apply(this,arguments);
  clearInterval(minuteur);etape=n;touches=new Set();
  const texte=T[n]?forme(T[n]()):'';barre(n,texte);montrer(n);
  /* on ne répète pas une étape déjà dite si on revient en arrière */
  if(!dejaDit[n]||dejaDit[n]<Date.now()-60000){dejaDit[n]=Date.now();dire(texte)}
  /* étape 0 : le prénom → Entrée, ou 2,5 s sans taper */
  if(n===0){const i=A.querySelector('#aPrenom');if(i){let t=null;i.addEventListener('input',()=>{clearTimeout(t);if(i.value.trim().length>=2)t=setTimeout(()=>{if(etape===0&&document.activeElement===i)i.blur();E.profil.prenom=i.value.trim();bravo(0)},2500)});
    i.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(t);E.profil.prenom=i.value.trim();if(E.profil.prenom)bravo(0)}})}}
  if(n===1)['aTu','aTon','aLg'].forEach(id=>{const g=A.querySelector('#'+id);if(g)g.addEventListener('click',()=>{touches.add(id);const next={aTu:'#aTon',aTon:'#aLg'}[id];A.querySelectorAll('.guide-cible').forEach(x=>x.classList.remove('guide-cible'));const el=next&&A.querySelector(next);if(el&&!touches.has(el.id))el.classList.add('guide-cible')})});
  if(n===2){const ec=A.querySelector('#aEcoute');if(ec)ec.addEventListener('click',()=>{A.querySelectorAll('.guide-cible').forEach(x=>x.classList.remove('guide-cible'));const mi=A.querySelector('#aMicro');if(mi)mi.classList.add('guide-cible')})}
  if(FAIT[n]&&etatInit[n]===false&&FAIT[n]()){bravo(n);return}   // fait dans une fenêtre qui vient de se fermer
  if(FAIT[n]&&etatInit[n]===undefined)etatInit[n]=FAIT[n]();
  if(FAIT[n]){const dejaOk=n>=3&&FAIT[n]();   // déjà fait avant d'arriver : on le dit, sans sauter l'étape d'office
    if(dejaOk){const d=A.querySelector('#guideBarre .g-txt');if(d)d.innerHTML='<span class="ok">✓ Déjà fait.</span> Touche Suivant pour continuer, ou change ton choix.';const b=A.querySelector('#aSuiv');A.querySelectorAll('.guide-cible').forEach(x=>x.classList.remove('guide-cible'));if(b)b.classList.add('guide-cible')}
    else minuteur=setInterval(()=>{if(!A.classList.contains('on')||etape!==n){clearInterval(minuteur);return}if(FAIT[n]()){clearInterval(minuteur);bravo(n)}},700)}
};
window.GuideVoix={T,FAIT,actif};
/* l'assistant a pu s'ouvrir avant le chargement de ce fichier : on reprend l'étape en cours */
if(A&&A.classList.contains('on'))assistant(typeof etapeA==='number'?etapeA:0);
})();
