/* CLIPIA — Facturation et abonnements (côté téléphone).
   Le serveur Clipia (Réglages → Mon PC) tient les clients, numérote les factures, rédige le contrat
   et les envoie par e-mail. Ici : prix des formules, identité du vendeur, TVA, liste des clients
   et des factures, ouverture des documents, et paiement de test tant qu'aucun moyen réel n'est branché. */
(function(){
const $q=(s,r=document)=>r.querySelector(s),$$q=(s,r=document)=>[...r.querySelectorAll(s)];
const ec=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const eur=n=>(Math.round((+n||0)*100)/100).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' €';
const jour=d=>d?new Date(d).toLocaleDateString('fr-FR',{day:'2-digit',month:'short',year:'numeric'}):'—';
const etat=()=>{try{return E}catch(e){return null}};
const srv=()=>{const e=etat();const b=((e&&e.pc&&e.pc.url)||'').trim().replace(/\/+$/,'');return b&&e.pc.jeton?b:''};
async function api(chemin,opt={}){const b=srv();if(!b)throw new Error('Relie d\'abord le serveur Clipia : Réglages → Mon PC.');
  const r=await net(b+'/api/telephone/facturation/'+chemin,{method:opt.method||'GET',headers:{'content-type':'application/json',authorization:'Bearer '+etat().pc.jeton},body:opt.body?JSON.stringify(opt.body):null,delai:opt.delai||60000});
  if(opt.brut){if(!r.ok)throw new Error('Document introuvable.');return r.texte}
  let j={};try{j=JSON.parse(r.texte||'{}')}catch(e){}if(!r.ok)throw new Error(j.erreur||('Serveur Clipia : '+r.status));return j}
const dire=t=>{try{toast(t)}catch(e){}};

const css=document.createElement('style');css.textContent=`
#facApp{position:fixed;inset:0;z-index:62;background:var(--bg,#0d0f24);color:var(--texte,#eef);display:none;flex-direction:column}#facApp.on{display:flex}
#facApp header{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid #ffffff14}
#facApp header h2{margin:0;font-size:17px;flex:1}#facApp .x{background:none;border:0;color:inherit;font-size:22px;cursor:pointer}
#facApp nav{display:flex;gap:6px;padding:8px 12px;overflow-x:auto;border-bottom:1px solid #ffffff10}
#facApp nav button{flex:none;border:1px solid #ffffff22;background:#ffffff08;color:inherit;border-radius:20px;padding:7px 13px;font-size:13.5px;cursor:pointer}
#facApp nav button.on{background:#7c5cff;border-color:#7c5cff;color:#fff}
#facCorps{flex:1;overflow:auto;padding:14px;max-width:820px;width:100%;margin:0 auto;box-sizing:border-box}
#facApp .tuiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-bottom:14px}
#facApp .tuile{background:#141633;border-radius:14px;padding:12px}#facApp .tuile b{display:block;font-size:22px}#facApp .tuile span{font-size:12.5px;opacity:.75}
#facApp .bloc{background:#141633;border-radius:14px;padding:13px;margin-bottom:12px}
#facApp .bloc h3{margin:0 0 8px;font-size:15px}#facApp .aide{font-size:12.5px;opacity:.75;margin:4px 0 8px}
#facApp label{display:block;font-size:12.5px;opacity:.8;margin:8px 0 3px}
#facApp input,#facApp textarea,#facApp select{width:100%;box-sizing:border-box;background:#0b0d22;border:1px solid #ffffff22;color:inherit;border-radius:10px;padding:9px;font:inherit;font-size:14px}
#facApp .deux{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#facApp .form{display:grid;grid-template-columns:1fr 110px;gap:8px;align-items:end;border-top:1px solid #ffffff10;padding-top:8px;margin-top:8px}
#facApp .b{border:0;border-radius:11px;padding:10px 14px;font-weight:600;cursor:pointer;background:#7c5cff;color:#fff;font-size:14px}
#facApp .b.l{background:#ffffff12;color:inherit}#facApp .b.r{background:#ff4d6d22;color:#ff8da1}
#facApp .ligne{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #ffffff10}
#facApp .ligne:last-child{border:0}#facApp .ligne .t{flex:1;min-width:0}#facApp .ligne small{opacity:.7;display:block}
#facApp .pastille{font-size:11.5px;padding:3px 8px;border-radius:20px;background:#3ddc9722;color:#3ddc97}
#facApp .pastille.off{background:#ffffff14;color:#aab}#facApp .pastille.test{background:#ffb70322;color:#ffb703}
#facApp .lien{background:none;border:0;color:#9d8bff;cursor:pointer;font:inherit;font-size:13px;padding:2px 4px;text-decoration:underline}
#facDoc{position:fixed;inset:0;z-index:63;background:#000c;display:none;flex-direction:column}#facDoc.on{display:flex}
#facDoc .barre{display:flex;gap:8px;padding:10px;background:#141633;align-items:center}#facDoc .barre b{flex:1}
#facDoc iframe{flex:1;border:0;background:#fff}`;
document.head.appendChild(css);

const app=document.createElement('div');app.id='facApp';
app.innerHTML=`<header><h2>💶 Facturation et abonnements</h2><button class="x" data-f="fermer" aria-label="Fermer">✕</button></header>
<nav><button data-v="apercu" class="on">Vue d'ensemble</button><button data-v="formules">Formules et prix</button><button data-v="vendeur">Mon entreprise</button><button data-v="clients">Clients</button><button data-v="factures">Factures</button><button data-v="test">Paiement de test</button></nav>
<div id="facCorps"></div>`;
const doc=document.createElement('div');doc.id='facDoc';
doc.innerHTML=`<div class="barre"><b id="facDocT"></b><button class="b l" id="facImp">🖨 Imprimer / PDF</button><button class="b l" id="facFerme">✕</button></div><iframe sandbox="allow-modals" title="Document"></iframe>`;
document.body.append(app,doc);

let D=null,vue='apercu';
async function charger(){const c=$q('#facCorps');
  if(!srv()){c.innerHTML=`<div class="bloc"><h3>Serveur Clipia nécessaire</h3><p class="aide">Les factures, les contrats et les envois de mails sont gérés par le serveur Clipia, pour que les numéros se suivent sans trou et que rien ne se perde si le téléphone change.</p><button class="b" data-f="pc">🖥 Relier le serveur (Mon PC)</button></div>`;return}
  c.innerHTML='<p class="aide">Chargement…</p>';
  try{D=await api('etat');rendre()}catch(e){c.innerHTML=`<div class="bloc"><h3>Impossible de joindre le serveur</h3><p class="aide">${ec(e.message)}</p><button class="b" data-f="recharger">Réessayer</button></div>`}}
function rendre(){$$q('#facApp nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===vue));const c=$q('#facCorps'),C=D.config,S=D.stats;
  const nomCl=id=>{const x=D.clients.find(k=>k.id===id);return x?(x.societe||x.nom):'—'};
  const sansPrix=C.formules.every(f=>!f.prixHT),sansVendeur=!C.vendeur.raison;
  const V={
  apercu:()=>`${C.mode==='test'?`<div class="bloc" style="border:1px solid #ffb70355"><h3>🧪 Mode test</h3><p class="aide" style="margin:0">Aucun moyen de paiement réel n'est encore branché. Les paiements de test créent de vraies factures marquées « [TEST] » dans le mail, pour tout vérifier avant de vendre.</p></div>`:''}
    ${sansPrix||sansVendeur?`<div class="bloc"><h3>À faire avant de facturer</h3>${sansVendeur?`<p class="aide">• Renseigner votre entreprise (nom, adresse, SIRET) : c'est obligatoire sur une facture. <button class="lien" data-v="vendeur">Le faire</button></p>`:''}${sansPrix?`<p class="aide">• Fixer le prix de vos formules. <button class="lien" data-v="formules">Le faire</button></p>`:''}</div>`:''}
    <div class="tuiles"><div class="tuile"><b>${S.actifs}</b><span>abonnés actifs</span></div><div class="tuile"><b>${eur(S.mrr)}</b><span>revenu mensuel HT</span></div><div class="tuile"><b>${eur(S.caMois)}</b><span>facturé ce mois-ci HT</span></div><div class="tuile"><b>${D.factures.length}</b><span>factures émises</span></div></div>
    <div class="bloc"><h3>Dernières factures</h3>${D.factures.slice(0,5).map(ligneF).join('')||'<p class="aide">Aucune facture pour l\'instant.</p>'}</div>`,
  formules:()=>`<div class="bloc"><h3>Vos formules mensuelles</h3><p class="aide">Prix hors taxes, par mois. Une formule à 0 € ne peut pas être payée.</p>
    ${C.formules.map((f,i)=>`<div class="form" data-i="${i}"><div><label>Nom</label><input data-k="nom" value="${ec(f.nom)}" maxlength="40"></div><div><label>Prix HT / mois</label><input data-k="prixHT" inputmode="decimal" value="${f.prixHT||''}" placeholder="0,00"></div><div style="grid-column:1/-1"><label>Ce qui est inclus</label><input data-k="description" value="${ec(f.description)}" maxlength="200"></div><input type="hidden" data-k="id" value="${ec(f.id)}"></div>`).join('')}
    <p><button class="b l" data-f="ajFormule">＋ Ajouter une formule</button></p></div>
    <div class="bloc"><h3>TVA</h3><div class="deux"><div><label>Taux de TVA (%)</label><input id="fTva" inputmode="decimal" value="${C.tva}"></div><div><label>Préfixe des factures</label><input id="fPre" value="${ec(C.prefixe)}" maxlength="6"></div></div>
    <label style="display:flex;gap:8px;align-items:center;opacity:1;margin-top:12px"><input type="checkbox" id="fFranchise" style="width:auto" ${C.mentionTva?'checked':''}> Je suis en franchise de TVA (micro-entreprise) : « TVA non applicable, art. 293 B du CGI »</label></div>
    <button class="b" data-f="sauver">Enregistrer</button>`,
  vendeur:()=>{const v=C.vendeur;const ch=(k,l,ph='')=>`<div><label>${l}</label><input data-v2="${k}" value="${ec(v[k])}" placeholder="${ec(ph)}"></div>`;
    return`<div class="bloc"><h3>Mon entreprise</h3><p class="aide">Ces informations apparaissent sur chaque facture et chaque contrat.</p>
    <div class="deux">${ch('raison','Nom de l\'entreprise','Clendax')}${ch('forme','Forme juridique','EI, SAS, SARL…')}</div>
    <label>Adresse</label><textarea data-v2="adresse" rows="2" placeholder="1 rue …, 51100 Reims">${ec(v.adresse)}</textarea>
    <div class="deux">${ch('siret','SIRET','123 456 789 00012')}${ch('tvaIntra','N° TVA intracommunautaire','FR…')}${ch('email','E-mail de contact')}${ch('tel','Téléphone')}${ch('site','Site web')}</div>
    <label>Recevoir une copie de chaque facture à</label><input id="fCopie" value="${ec(C.copieA)}" placeholder="vous@exemple.fr"></div>
    <button class="b" data-f="sauver">Enregistrer</button>`},
  clients:()=>`<div class="bloc"><h3>Clients · ${D.clients.length}</h3>${D.clients.map(k=>{const a=k.abonnement||{};const act=a.statut==='actif';
    return`<div class="ligne"><div class="t"><b>${ec(k.societe||k.nom)}</b><small>${ec(k.societe?k.nom+' · ':'')}<a href="mailto:${ec(k.email)}" style="color:inherit">${ec(k.email)}</a></small><small>${ec(a.formule||'')}${a.prixHT?' · '+eur(a.prixHT)+' HT/mois':''} · ${act?'prochaine échéance '+jour(a.prochaine):'fin le '+jour(a.finLe)}</small></div>
    <span class="pastille ${act?'':'off'}">${act?'actif':'résilié'}</span>${a.contrat?`<button class="lien" data-doc="${ec(a.contrat)}">contrat</button>`:''}${act?`<button class="lien" data-resilier="${ec(k.id)}" data-nom="${ec(k.societe||k.nom)}">résilier</button>`:''}</div>`}).join('')||'<p class="aide">Aucun client pour l\'instant.</p>'}</div>`,
  factures:()=>`<div class="bloc"><h3>Factures · ${D.factures.length}</h3>${D.factures.map(ligneF).join('')||'<p class="aide">Aucune facture pour l\'instant.</p>'}</div>`,
  test:()=>`<div class="bloc"><h3>Simuler un paiement</h3><p class="aide">Comme si un client venait de payer : Clipia crée le client, émet la facture acquittée, joint le contrat au premier paiement et envoie le tout par mail${D.gmail===false?'':' (Gmail relié au serveur)'}. Mettez votre propre adresse pour voir ce que le client reçoit.</p>
    ${C.mode!=='test'?'<p class="aide">Le mode test est désactivé : un vrai moyen de paiement est branché.</p>':`
    <label>Formule</label><select id="tFo">${C.formules.map(f=>`<option value="${ec(f.id)}" ${f.prixHT?'':'disabled'}>${ec(f.nom)} — ${f.prixHT?eur(f.prixHT)+' HT/mois':'prix à définir'}</option>`).join('')}</select>
    <div class="deux"><div><label>Nom du client</label><input id="tNom" placeholder="Jean Dupont"></div><div><label>Société (facultatif)</label><input id="tSoc"></div></div>
    <label>E-mail du client</label><input id="tMail" type="email" placeholder="vous@exemple.fr">
    <label>Adresse (facultatif)</label><input id="tAdr">
    <p><button class="b" data-f="simuler" ${sansPrix?'disabled style="opacity:.5"':''}>💳 Simuler le paiement</button></p>${sansPrix?'<p class="aide">Fixez d\'abord un prix dans « Formules et prix ».</p>':''}<div id="tRes"></div>`}</div>`};
  function ligneF(f){return`<div class="ligne"><div class="t"><b>${ec(f.numero)}</b> · ${ec(nomCl(f.client))}<small>${jour(f.date)} · ${ec(f.formule)} · ${eur(f.ttc)} TTC${f.envoi?' · '+ec(f.envoi):''}</small></div>${f.mode==='test'?'<span class="pastille test">test</span>':''}<button class="lien" data-doc="${ec(f.numero)}">ouvrir</button></div>`}
  c.innerHTML=V[vue]();
}
function lireFormulaire(){const C=D.config,out={};
  const fo=$$q('#facCorps .form');if(fo.length){out.formules=fo.map(b=>{const o={};$$q('[data-k]',b).forEach(i=>o[i.dataset.k]=i.dataset.k==='prixHT'?parseFloat(String(i.value).replace(',','.'))||0:i.value.trim());return o});
    out.tva=parseFloat(String($q("#fTva").value).replace(",","."))||0;out.prefixe=$q('#fPre').value;out.mentionTva=$q('#fFranchise').checked?'TVA non applicable, art. 293 B du CGI':''}
  const vs=$$q('#facCorps [data-v2]');if(vs.length){out.vendeur={...C.vendeur};vs.forEach(i=>out.vendeur[i.dataset.v2]=i.value.trim());out.copieA=$q('#fCopie').value.trim()}
  return out}
async function action(f,el){
  if(f==='fermer'){app.classList.remove('on');return}
  if(f==='recharger')return charger();
  if(f==='pc'){app.classList.remove('on');try{configPC()}catch(e){}return}
  if(f==='ajFormule'){D.config.formules.push({id:'f'+Date.now().toString(36),nom:'Nouvelle formule',prixHT:0,description:''});const keep=lireFormulaire();Object.assign(D.config,keep);rendre();return}
  if(f==='sauver'){el.disabled=true;try{const j=await api('config',{method:'POST',body:lireFormulaire()});D.config=j.config;dire('✅ Enregistré');rendre()}catch(e){dire('⚠️ '+e.message)}el.disabled=false;return}
  if(f==='simuler'){const r=$q('#tRes'),cl={nom:$q('#tNom').value.trim(),societe:$q('#tSoc').value.trim(),email:$q('#tMail').value.trim(),adresse:$q('#tAdr').value.trim()};
    if(!cl.nom||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cl.email)){r.innerHTML='<p class="aide">Indiquez au moins un nom et une adresse e-mail valide.</p>';return}
    el.disabled=true;r.innerHTML='<p class="aide">Paiement simulé, facture en cours…</p>';
    try{const j=await api('simuler',{method:'POST',body:{formule:$q('#tFo').value,client:cl},delai:120000});
      r.innerHTML=`<div class="bloc" style="background:#3ddc9714;margin-top:10px"><b>✅ Facture ${ec(j.facture)} émise (${eur(j.ttc)} TTC)</b><p class="aide">${j.contrat?'Contrat '+ec(j.contrat)+' créé. ':''}Mail : ${ec(j.envoi)}. Prochaine échéance le ${jour(j.prochaine)}.</p><button class="lien" data-doc="${ec(j.facture)}">Voir la facture</button>${j.contrat?`<button class="lien" data-doc="${ec(j.contrat)}">Voir le contrat</button>`:''}</div>`;
      const n=await api('etat');D=n}catch(e){r.innerHTML=`<p class="aide">⚠️ ${ec(e.message)}</p>`}el.disabled=false;return}
}
async function ouvrirDoc(id){$q('#facDocT').textContent=id;doc.classList.add('on');const fr=$q('#facDoc iframe');fr.srcdoc='<p style="font-family:sans-serif;padding:20px">Chargement…</p>';
  try{fr.srcdoc=await api('document/'+encodeURIComponent(id),{brut:true})}catch(e){fr.srcdoc='<p style="font-family:sans-serif;padding:20px">'+ec(e.message)+'</p>'}}
async function resilier(id,nom){if(!confirm('Résilier l\'abonnement de '+nom+' ? Il reste actif jusqu\'à la fin du mois payé.'))return;
  try{const j=await api('resilier',{method:'POST',body:{client:id}});dire('Abonnement résilié, fin le '+jour(j.finLe));D=await api('etat');rendre()}catch(e){dire('⚠️ '+e.message)}}

app.addEventListener('click',e=>{const t=e.target.closest('[data-v],[data-f],[data-doc],[data-resilier]');if(!t||!app.contains(t))return;
  if(t.dataset.v){vue=t.dataset.v;if(D)rendre();return}
  if(t.dataset.doc)return ouvrirDoc(t.dataset.doc);
  if(t.dataset.resilier)return resilier(t.dataset.resilier,t.dataset.nom);
  action(t.dataset.f,t)});
$q('#facFerme').onclick=()=>doc.classList.remove('on');
$q('#facImp').onclick=()=>{const h=$q('#facDoc iframe').srcdoc,w=document.createElement('iframe');w.style.cssText='position:fixed;width:0;height:0;border:0';document.body.appendChild(w);
  w.contentDocument.open();w.contentDocument.write(h);w.contentDocument.close();setTimeout(()=>{try{w.contentWindow.print()}catch(e){}setTimeout(()=>w.remove(),3000)},300)};

function ouvrir(v){vue=v||'apercu';app.classList.add('on');charger()}
window.Facturation={ouvrir};

/* bouton dans les Réglages */
if(typeof majReglages==='function'){const avant=majReglages;majReglages=function(){const r=avant.apply(this,arguments);try{const p=$q('#pReglages');
  if(p&&!$q('#rFact',p)){const pc=$q('#rPc',p);const h=document.createElement('div');h.innerHTML=`<h3>Ventes</h3><button class="btn" id="rFact">💶 Facturation et abonnements</button>`;
    (pc?pc.parentNode:p).insertBefore(h,pc?pc.nextSibling:null);$q('#rFact',p).onclick=()=>ouvrir()}}catch(e){}return r}}
})();
