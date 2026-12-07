'use strict';
/* Clipia X10 — barre latérale gauche : Clipia et tous les agents, animés en permanence
   (ils respirent, clignent des yeux, parlent quand c'est leur tour). Toucher = parler à l'agent,
   appui long = voir sa machine Linux. */
(()=>{
if(!window.Avatars||typeof E==='undefined')return;
const L=62;
const css=document.createElement('style');
css.textContent=`#barreAg{position:fixed;left:0;top:0;bottom:calc(var(--tab) + var(--bas));width:${L}px;z-index:11;padding:calc(var(--haut) + 8px) 0 10px;
 background:linear-gradient(180deg,#0b0e2af7,#080a1cf2);border-right:1px solid var(--bord);overflow-y:auto;overflow-x:hidden;scrollbar-width:none;
 display:flex;flex-direction:column;align-items:center;gap:4px;-webkit-overflow-scrolling:touch}
#barreAg::-webkit-scrollbar{display:none}
#barreAg .ba{position:relative;width:54px;display:flex;flex-direction:column;align-items:center;gap:1px;padding:5px 0 4px;border-radius:14px;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:background .2s}
#barreAg .ba canvas{width:42px;height:42px;display:block;transition:transform .2s}
#barreAg .ba b{font-size:9.5px;font-weight:600;color:var(--doux);max-width:54px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:1.2}
#barreAg .ba.on{background:#7c5cff26}#barreAg .ba.on b{color:#fff}
#barreAg .ba.on canvas{transform:scale(1.08)}
#barreAg .ba.on::before{content:"";position:absolute;left:-4px;top:12px;bottom:18px;width:3px;border-radius:3px;background:var(--grad)}
#barreAg .ba.parle canvas{filter:drop-shadow(0 0 8px var(--c,#7c5cff))}
#barreAg .sep{width:30px;height:1px;background:var(--bord);margin:4px 0;flex:none}
body.avec-barre-ag .vue{left:${L}px}
body.avec-barre-ag #toast{margin-left:${L/2}px}`;
document.head.append(css);
document.body.classList.add('avec-barre-ag');
const b=document.createElement('nav');b.id='barreAg';b.setAttribute('aria-label','Agents');document.body.append(b);
const d=Math.min(2,window.devicePixelRatio||1);
let signature='';
function liste(){const eq=E.agents.filter(a=>a.equipe==='startup'),autres=E.agents.filter(a=>a.equipe!=='startup');return {eq,autres}}
function construire(){const {eq,autres}=liste(),sig=JSON.stringify([E.agentActif,eq.map(a=>a.id+a.nom),autres.map(a=>a.id+a.nom)]);if(sig===signature)return;signature=sig;
  const item=(id,nom,titre)=>`<div class="ba ${(E.agentActif||'')===(id==='clipia'?'':id)?'on':''}" data-id="${esc(id)}" title="${esc(titre||nom)}" style="--c:${esc((Avatars.COULEURS||{})[id]||'#7c5cff')}"><canvas data-av="${esc(id)}"></canvas><b>${esc(nom)}</b></div>`;
  b.innerHTML=item('clipia','Clipia','Clipia : elle dirige tout')+'<div class="sep"></div>'+eq.map(a=>item(a.id,a.nom,a.role)).join('')+(autres.length?'<div class="sep"></div>'+autres.map(a=>item(a.id,a.nom,a.role)).join(''):'');
  b.querySelectorAll('canvas[data-av]').forEach(c=>{c.width=c.height=Math.round(42*d);Avatars.attacher(c,c.dataset.av)})}
/* qui parle : la lueur suit l'agent qui a la parole */
setInterval(()=>{const id=E.parle?(E.agentActif||'clipia'):'';b.querySelectorAll('.ba').forEach(x=>x.classList.toggle('parle',x.dataset.id===id))},250);
let appui=null,long=false;
b.addEventListener('pointerdown',e=>{const x=e.target.closest('.ba');if(!x)return;long=false;clearTimeout(appui);appui=setTimeout(()=>{long=true;if(window.MACHINES&&x.dataset.id!=='clipia')MACHINES.voir(x.dataset.id)},600)});
['pointerup','pointercancel','pointerleave'].forEach(t=>b.addEventListener(t,()=>clearTimeout(appui)));
b.addEventListener('scroll',()=>clearTimeout(appui),{passive:true});
b.addEventListener('click',e=>{const x=e.target.closest('.ba');if(!x||long)return;const id=x.dataset.id==='clipia'?'':x.dataset.id;
  E.agentActif=id;sauver();try{majMoteur()}catch(er){}try{if(typeof fermerTout==='function')fermerTout()}catch(er){}
  construire();try{changerVue('parler')}catch(er){}
  const nom=id?(E.agents.find(a=>a.id===id)||{}).nom:'Clipia';try{toast('Tu parles à <b>'+esc(nom)+'</b>')}catch(er){}});
construire();setInterval(construire,1500);
window.BarreAgents={maj:()=>{signature='';construire()}};
})();
