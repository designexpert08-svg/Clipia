'use strict';
/* Clipia X10 — la discussion, comme un chatbot classique : tout le fil de la conversation,
   et chaque création (image, application, vidéo, musique, document) s'affiche dans la bulle de réponse.
   + outil « document » : rapports, devis, lettres, CV… en PDF ou Word. */
(()=>{
const $d=(s,r=document)=>r.querySelector(s);

/* ═══ OUTIL DOCUMENT ════════════════════════════════════════════════════════ */
function mdVersHtml(t){
  const e=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
  const enLigne=s=>e(s).replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/(^|[^*])\*([^*]+)\*/g,'$1<i>$2</i>').replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g,'<a href="$2">$1</a>');
  const L=String(t||'').replace(/\r/g,'').split('\n'),o=[];let liste=null,tab=null;
  const fermer=()=>{if(liste){o.push(`</${liste}>`);liste=null}if(tab){o.push('</tbody></table>');tab=null}};
  for(const l of L){
    if(/^\s*\|.*\|\s*$/.test(l)){if(/^\s*\|[\s:|-]+\|\s*$/.test(l))continue;const cs=l.trim().slice(1,-1).split('|').map(x=>enLigne(x.trim()));
      if(!tab){fermer();tab=1;o.push('<table><thead><tr>'+cs.map(c=>`<th>${c}</th>`).join('')+'</tr></thead><tbody>');continue}o.push('<tr>'+cs.map(c=>`<td>${c}</td>`).join('')+'</tr>');continue}
    let m;
    if((m=/^(#{1,4})\s+(.*)$/.exec(l))){fermer();o.push(`<h${m[1].length}>${enLigne(m[2])}</h${m[1].length}>`);continue}
    if((m=/^\s*[-*•]\s+(.*)$/.exec(l))){if(liste!=='ul'){fermer();liste='ul';o.push('<ul>')}o.push(`<li>${enLigne(m[1])}</li>`);continue}
    if((m=/^\s*\d+[.)]\s+(.*)$/.exec(l))){if(liste!=='ol'){fermer();liste='ol';o.push('<ol>')}o.push(`<li>${enLigne(m[1])}</li>`);continue}
    if(/^\s*(---|___)\s*$/.test(l)){fermer();o.push('<hr>');continue}
    if(!l.trim()){fermer();continue}
    fermer();o.push(`<p>${enLigne(l)}</p>`)}
  fermer();return o.join('\n')}
const STYLE_DOC=`@page{size:A4;margin:18mm}body{font:11.5pt/1.55 "Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#1c1d2b;max-width:780px;margin:0 auto;padding:28px}
h1{font-size:22pt;margin:0 0 6px;color:#2d1f8f}h2{font-size:15pt;margin:22px 0 6px;color:#2d1f8f;border-bottom:2px solid #e6e2ff;padding-bottom:4px}h3{font-size:12.5pt;margin:16px 0 4px}
table{border-collapse:collapse;width:100%;margin:10px 0}th,td{border:1px solid #d8d6ea;padding:7px 9px;text-align:left;vertical-align:top}th{background:#f2f0ff}
code{background:#f2f2f7;padding:1px 4px;border-radius:4px}hr{border:0;border-top:1px solid #ddd;margin:18px 0}.pied{margin-top:30px;font-size:9pt;color:#888;text-align:center}`;
const pageDoc=(titre,corps)=>`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titre.replace(/</g,'&lt;')}</title><style>${STYLE_DOC}</style></head><body>${corps}</body></html>`;
if(!TOUS_OUTILS.includes('document'))TOUS_OUTILS.push('document');
LIBELLE_OUTIL.document='Documents (PDF, Word)';
DOC_OUTILS.document='<outil nom="document" titre="Titre du document">contenu en Markdown : # titres, listes, **gras**, tableaux | a | b |</outil> — crée un vrai document (rapport, devis, lettre, CV, compte rendu, contrat…) affiché dans la discussion, à télécharger en PDF ou en Word.';
OUTILS_SYS.document=async(a,ctx)=>{const titre=(a.at&&a.at.titre)||'Document',c=(a.corps||'').trim();if(!c)return 'Contenu du document vide.';
  (ctx.etape||(()=>{}))('Je rédige le document…');
  const corps=/^\s*</.test(c)&&/<(p|h1|h2|table|div)\b/i.test(c)?c:(/^#\s/.test(c)?'':`<h1>${titre.replace(/</g,'&lt;')}</h1>`)+mdVersHtml(c);
  const cr=await nouvelleCreation('document',titre,new Blob([pageDoc(titre,corps)],{type:'text/html;charset=utf-8'}),{fichier:titre.replace(/[^\p{L}\p{N}_-]+/gu,'-').slice(0,50)+'.html',ext:'html'});
  if(ctx.creations)ctx.creations.push(cr.id);return `Document « ${titre} » créé : il s'affiche dans la discussion, avec PDF et Word.`};
if(typeof EXT==='object')EXT.document='html';
/* télécharger en Word (.doc lu par Word, LibreOffice, Google Docs) ou en PDF (impression) */
async function versWord(c){const h=await c.blob.text();const w=h.replace('<html lang="fr">','<html lang="fr" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">');
  const b=new Blob(['\ufeff'+w],{type:'application/msword'});const nom=(c.titre||'document').replace(/[^\p{L}\p{N}_-]+/gu,'-')+'.doc';
  if(typeof enregistrerSiBesoin==='function'){const r=await enregistrerSiBesoin({id:c.id+'w',type:'document',titre:c.titre,blob:b,mime:b.type,meta:{fichier:nom}});if(r&&r.ok){toast('✓ Word enregistré : <b>'+esc(r.chemin||nom)+'</b>');return}}
  const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=nom;a.click()}
async function versPdf(c){const h=await c.blob.text();const f=document.createElement('iframe');f.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0';document.body.append(f);
  f.srcdoc=h;f.onload=()=>{try{f.contentWindow.focus();f.contentWindow.print();toast('Choisis « Enregistrer en PDF » dans la fenêtre d\'impression.',6000)}catch(e){toast('Impression indisponible ici : utilise « Word » ou « Ouvrir ».')}setTimeout(()=>f.remove(),60000)}}
{const _v=visualiser;visualiser=async function(c){if(c&&c.type==='document'){_visu=c;$('#visuTitre').textContent=c.titre;const corps=$('#visuCorps');corps.innerHTML='';const f=document.createElement('iframe');f.setAttribute('sandbox','allow-modals');f.srcdoc=await c.blob.text();f.style.background='#fff';corps.appendChild(f);$('#visu').classList.add('on');return}return _v.apply(this,arguments)}}

/* ═══ LA FENÊTRE DE DISCUSSION ══════════════════════════════════════════════ */
const css=document.createElement('style');css.textContent=`
#discu{position:fixed;inset:0;z-index:55;background:var(--bg);display:none;flex-direction:column}#discu.on{display:flex}
#discu .dh{display:flex;align-items:center;gap:10px;padding:calc(10px + var(--haut)) 12px 10px;border-bottom:1px solid var(--bord);background:var(--bg2)}
#discu .dh img{width:34px;height:34px;border-radius:50%}#discu .dh div{flex:1;min-width:0}#discu .dh b{display:block}#discu .dh small{color:var(--doux);font-size:12px}
#discu .db{width:38px;height:38px;border-radius:12px;border:1px solid var(--bord);background:var(--carte);color:var(--texte);font-size:17px;cursor:pointer}
#dFil{flex:1;overflow-y:auto;padding:14px 12px 6px;display:flex;flex-direction:column;gap:10px;-webkit-overflow-scrolling:touch}
.dm{max-width:88%;padding:10px 13px;border-radius:18px;line-height:1.5;font-size:15.5px;white-space:normal;word-wrap:break-word;user-select:text;-webkit-user-select:text}
.dm.moi{align-self:flex-end;background:linear-gradient(135deg,#7c5cff,#2f8cff);color:#fff;border-bottom-right-radius:5px;white-space:pre-wrap}
.dm.elle{align-self:flex-start;background:var(--carte);border:1px solid var(--bord);border-bottom-left-radius:5px;width:88%}
.dm.elle p{margin:0 0 8px}.dm.elle p:last-child{margin:0}.dm.elle pre{background:#0006;padding:10px;border-radius:10px;overflow:auto;font-size:13px;white-space:pre}.dm.elle code{background:#ffffff14;padding:1px 5px;border-radius:5px;font-size:13.5px}
.dm.elle ul,.dm.elle ol{margin:4px 0 8px 18px;padding:0}.dm.elle h1,.dm.elle h2,.dm.elle h3{font-size:16px;margin:8px 0 4px}.dm.elle table{border-collapse:collapse;margin:6px 0;font-size:13.5px}.dm.elle td,.dm.elle th{border:1px solid var(--bord);padding:4px 7px}
.dm.etape{align-self:flex-start;color:var(--doux);font-size:14px;background:none;border:0;display:flex;gap:8px;align-items:center}
.dm.etape i{width:8px;height:8px;border-radius:50%;background:#7c5cff;animation:dP 1s infinite}.dm.etape i:nth-child(2){animation-delay:.15s}.dm.etape i:nth-child(3){animation-delay:.3s}@keyframes dP{50%{opacity:.25;transform:translateY(-3px)}}
.dm.sys{align-self:center;color:var(--alerte);font-size:13.5px;background:none}
.dcr{margin-top:10px;display:flex;flex-direction:column;gap:8px}.dcr .cc{margin:0}.dcr .cc img,.dcr .cc video{max-height:56vh;object-fit:contain;background:#000}
.ddoc{border:1px solid var(--bord);border-radius:14px;overflow:hidden;background:#fff}.ddoc iframe{width:100%;height:300px;border:0;display:block;pointer-events:none}
.ddoc .pied,.dapp .pied{display:flex;gap:6px;flex-wrap:wrap;padding:8px;background:var(--carte2)}.ddoc .pied b,.dapp .pied b{flex:1 1 100%;font-size:14px;color:var(--texte)}
.ddoc button,.dapp button{flex:1;min-width:84px;padding:8px;border-radius:10px;border:1px solid var(--bord);background:#ffffff10;color:var(--texte);font:inherit;font-size:13.5px;cursor:pointer}
.dapp{border:1px solid var(--bord);border-radius:14px;overflow:hidden}.dapp iframe{width:100%;height:340px;border:0;display:block;background:#fff}
.dact{display:flex;gap:4px;margin-top:6px}.dact button{background:none;border:0;color:var(--doux);font-size:13px;padding:4px 6px;border-radius:8px;cursor:pointer}
#dBas{display:flex;gap:8px;align-items:flex-end;padding:8px 10px calc(10px + var(--bas));border-top:1px solid var(--bord);background:var(--bg2)}
#dZone{flex:1;max-height:140px;min-height:44px;resize:none;border-radius:22px;padding:11px 15px}
#dBas .r{width:44px;height:44px;border-radius:50%;border:0;flex:none;font-size:18px;cursor:pointer;color:#fff;background:var(--grad)}#dBas .r.m{background:var(--carte);border:1px solid var(--bord)}
#dSug{display:flex;gap:6px;overflow-x:auto;padding:0 10px 6px;scrollbar-width:none}#dSug span{flex:none;font-size:13px;padding:7px 11px;border-radius:99px;border:1px solid var(--bord);background:var(--carte);cursor:pointer}`;
document.head.append(css);
const D=document.createElement('div');D.id='discu';
D.innerHTML=`<div class="dh"><img src="icones/clipia-64.png" alt=""><div><b id="dNom">Clipia</b><small id="dEtat">En ligne</small></div><button class="db" id="dNouv" title="Nouvelle conversation">＋</button><button class="db" id="dVoix" title="Parler à la sphère">🎙</button><button class="db" id="dX" title="Fermer">✕</button></div>
<div id="dFil"></div><div id="dSug"></div><div id="dBas"><textarea id="dZone" rows="1" placeholder="Écris à Clipia…" enterkeyhint="send"></textarea><button class="r" id="dEnv" aria-label="Envoyer">➤</button></div>`;
document.body.append(D);
const fil=$d('#dFil',D),zoneD=$d('#dZone',D);
const SUG=['🎨 Crée une image d\'un chalet sous la neige','🧩 Crée une appli de liste de courses','🎬 Fais un clip sur l\'océan','🎵 Compose une musique douce','📄 Rédige un devis pour un site web','💡 Explique-moi la blockchain simplement'];
$d('#dSug',D).innerHTML=SUG.map(s=>`<span>${esc(s)}</span>`).join('');
$d('#dSug',D).onclick=e=>{const s=e.target.closest('span');if(s)envoyer(s.textContent.replace(/^\S+\s/,''))};

function md(t){let s=esc(t||'');
  s=s.replace(/```(\w*)\n?([\s\S]*?)```/g,(_,l,c)=>`<pre>${c.replace(/\n$/,'')}</pre>`);
  s=s.replace(/`([^`\n]+)`/g,'<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g,'<b>$1</b>').replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g,'$1<a href="$2" target="_blank" rel="noopener" style="color:var(--cyan)">$2</a>');
  return s.split(/\n{2,}/).map(b=>/^<pre>/.test(b)?b:/^(\s*[-*•] .*\n?)+$/.test(b)?'<ul>'+b.trim().split('\n').map(l=>'<li>'+l.replace(/^\s*[-*•]\s/,'')+'</li>').join('')+'</ul>':/^(\s*\d+[.)] .*\n?)+$/.test(b)?'<ol>'+b.trim().split('\n').map(l=>'<li>'+l.replace(/^\s*\d+[.)]\s/,'')+'</li>').join('')+'</ol>':'<p>'+b.replace(/\n/g,'<br>')+'</p>').join('')}

/* une création dans la bulle */
async function carteDiscu(id){
  const c=await BD.lire(id);if(!c)return document.createElement('span');
  if(c.type==='document'){const d=document.createElement('div');d.className='ddoc';const f=document.createElement('iframe');f.setAttribute('sandbox','');f.srcdoc=await c.blob.text();d.append(f);
    const p=document.createElement('div');p.className='pied';p.innerHTML=`<b>📄 ${esc(c.titre)}</b><button data-a="o">Ouvrir</button><button data-a="pdf">PDF</button><button data-a="word">Word</button><button data-a="s">⬇</button>`;d.append(p);
    p.onclick=e=>{const a=e.target.dataset.a;if(a==='o')visualiser(c);if(a==='pdf')versPdf(c);if(a==='word')versWord(c);if(a==='s')sauverCreation(c)};return d}
  if((c.type==='app'||c.type==='code')&&/html?$/.test((c.meta&&c.meta.ext)||'')){const d=document.createElement('div');d.className='dapp';const f=document.createElement('iframe');f.setAttribute('sandbox','allow-scripts allow-forms allow-modals');f.srcdoc=await c.blob.text();d.append(f);
    const p=document.createElement('div');p.className='pied';p.innerHTML=`<b>${c.type==='app'?esc((c.meta&&c.meta.icone)||'🧩')+' Application':'💻'} · ${esc(c.titre)}</b><button data-a="o">⛶ Plein écran</button><button data-a="s">⬇ Enregistrer</button><button data-a="p">↗ Partager</button>`;d.append(p);
    p.onclick=async e=>{const a=e.target.dataset.a;if(a==='o')visualiser(c);if(a==='s')sauverCreation(c);if(a==='p'){const r=await enregistrerSiBesoin(c);partager(c,r&&r.id)}};return d}
  return carte(c)}

let enCours=null;   // { moi, etape, sys }
async function rendre(){
  if(!D.classList.contains('on'))return;
  const bas=fil.scrollHeight-fil.scrollTop-fil.clientHeight<140;
  const ag=E.agentActif?E.agents.find(a=>a.id===E.agentActif):null;$d('#dNom',D).textContent=ag?ag.nom:'Clipia';
  fil.innerHTML='';$d('#dSug',D).style.display=E.messages.length||enCours?'none':'flex';
  if(!E.messages.length&&!enCours)fil.innerHTML=`<div style="margin:auto;text-align:center;color:var(--doux);max-width:320px"><img src="icones/clipia-192.png" style="width:86px;height:86px;border-radius:50%;margin-bottom:10px"><br><b style="color:var(--texte);font-size:18px">Que veux-tu créer ?</b><br>Pose une question, ou demande une image, une application, une vidéo, une musique ou un document : tout s'affiche ici.</div>`;
  for(let i=0;i<E.messages.length;i++){const m=E.messages[i];const b=document.createElement('div');
    if(m.role==='user'){b.className='dm moi';b.textContent=m.contenu}
    else{b.className='dm elle';b.innerHTML=md(m.contenu);if(m.cr&&m.cr.length){const z=document.createElement('div');z.className='dcr';for(const id of m.cr)z.append(await carteDiscu(id));b.append(z)}
      const ac=document.createElement('div');ac.className='dact';ac.innerHTML='<button data-a="copier">📋 Copier</button><button data-a="lire">🔊 Lire</button>'+(i===E.messages.length-1?'<button data-a="refaire">↻ Refaire</button>':'');
      ac.onclick=async e=>{const a=e.target.dataset.a;if(a==='copier'){try{await navigator.clipboard.writeText(m.contenu);toast('Copié.')}catch(er){}}if(a==='lire')parler(m.contenu);
        if(a==='refaire'){const q=E.messages[i-1];if(q&&q.role==='user'){E.messages.splice(i-1,2);sauver();envoyer(q.contenu)}}};b.append(ac)}
    fil.append(b)}
  if(enCours){if(enCours.moi&&!(E.messages.length&&E.messages[E.messages.length-1].contenu===enCours.moi&&E.messages[E.messages.length-1].role==='user')){const b=document.createElement('div');b.className='dm moi';b.textContent=enCours.moi;fil.append(b)}
    if(enCours.etape){const b=document.createElement('div');b.className='dm etape';b.innerHTML='<i></i><i></i><i></i> '+esc(enCours.etape);fil.append(b)}
    if(enCours.sys){const b=document.createElement('div');b.className='dm sys';b.textContent=enCours.sys;fil.append(b)}}
  if(bas||enCours)fil.scrollTop=fil.scrollHeight;
  $d('#dEtat',D).textContent=E.occupe?(enCours&&enCours.etape||'écrit…'):'En ligne'}
/* on suit l'affichage de la sphère : chaque étape et chaque réponse arrivent ici aussi */
{const _a=afficher;afficher=async function(o){const r=await _a.apply(this,arguments);o=o||{};
  if(o.etape||o.sys&&!o.elle)enCours={moi:o.moi,etape:o.etape||'',sys:o.etape?'':o.sys};else enCours=null;
  if(o.elle&&o.moi)enCours=null;rendre();return r}}
function envoyer(t){t=(t||zoneD.value).trim();if(!t||E.occupe)return;zoneD.value='';taille();enCours={moi:t,etape:'Clipia réfléchit…'};rendre();demander(t)}
const taille=()=>{zoneD.style.height='auto';zoneD.style.height=Math.min(140,zoneD.scrollHeight)+'px'};
zoneD.oninput=taille;zoneD.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!('ontouchstart' in window)){e.preventDefault();envoyer()}};
$d('#dEnv',D).onclick=()=>envoyer();
$d('#dX',D).onclick=()=>fermerD();
$d('#dVoix',D).onclick=()=>{fermerD();changerVue('parler');setTimeout(()=>{if(!E.conversation)basculeConv()},250)};
$d('#dNouv',D).onclick=()=>{if(!E.messages.length)return;if(!$d('#dNouv',D).dataset.ok){$d('#dNouv',D).dataset.ok=1;toast('Touche encore ＋ pour effacer la conversation et repartir à zéro.');setTimeout(()=>delete $d('#dNouv',D).dataset.ok,3000);return}E.messages=[];sauver();afficher();rendre()};
function ouvrirD(){D.classList.add('on');rendre();setTimeout(()=>{fil.scrollTop=fil.scrollHeight},50)}
function fermerD(){D.classList.remove('on')}
window.Discussion={ouvrir:ouvrirD,fermer:fermerD,mdVersHtml};
/* le bouton 🗨 de Parler ouvre la discussion complète */
const bh=document.getElementById('bHist');if(bh){bh.onclick=ouvrirD;bh.setAttribute('aria-label','Discussion')}
/* le clavier de Parler aussi : écrire, c'est discuter */
const bc=document.getElementById('bClavier');if(bc){bc.addEventListener('click',e=>{if(M.lire('clavierDiscussion',true)){e.stopImmediatePropagation();ouvrirD();setTimeout(()=>zoneD.focus(),120)}},true)}
})();
