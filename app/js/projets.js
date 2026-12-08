'use strict';
/* Clipia X10 — Projets avec équipes d'agents.
   · Sortes de projets (entreprise, musique, contenu, TikTok…) : Projets.types, affichées sous le visage de Clipia à l'accueil.
   · Onglet « Projets » : une case Prompt → Clipia monte une équipe d'agents spécialisés,
     puis demande le cycle de création (de telle heure à telle heure, tous les jours ou 1 à 6 jours par semaine).
   · Bouton « Résultat » : l'audit de chaque agent, les contacts (téléphone, e-mail, site cliquables,
     case « payé », à relancer), les mails, réponses et discussions, et les créations (sites, cartes de visite,
     flyers…) affichées en HTML, cliquables et opérationnelles.
   Les cycles tournent quand l'application est ouverte, comme les automatisations. */
(()=>{
if(typeof E==='undefined'||typeof boucle!=='function')return;
const nrm=t=>String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const quand=t=>new Date(t).toLocaleString('fr-FR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const jourISO=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');

/* ═══ LES SORTES DE PROJETS ════════════════════════════════════════════════ */
const T=(nom,emoji,role,outils)=>({nom,emoji,role,outils});
const TYPES=[
  {id:'entreprise',e:'🏢',nom:'Projet d\'entreprise',desc:'Créer ou développer une activité : clients, offre, site, ventes.',ex:'Trouve des clients pour mon activité de plombier à Reims, prépare mon offre et mon site.',
   equipe:[T('Stratège','🧭','Définit l\'offre, les prix, la cible et le plan d\'action.',['recherche_web','code']),T('Prospecteur','🦊','Trouve des clients potentiels avec leurs coordonnées professionnelles.',['prospecter','recherche_web']),T('Développeur web','🦫','Crée le site et les outils en HTML, prêts à ouvrir.',['code','image']),T('Rédacteur','🐦','Écrit les mails, propositions et textes commerciaux.',['code']),T('Commercial','🐻','Suit les contacts, les réponses, les relances et les paiements.',['recherche_web'])]},
  {id:'musique',e:'🎵',nom:'Musique',desc:'Composer, sortir et promouvoir des morceaux.',ex:'Lance mon projet de musique lofi : morceaux, pochettes et publications.',
   equipe:[T('Compositeur','🎹','Compose les morceaux originaux.',['musique']),T('Parolier','✍️','Écrit les paroles, titres et descriptions.',['code']),T('Graphiste','🎨','Crée les pochettes et visuels.',['image','code']),T('Promoteur','📣','Prépare les publications, contacte radios, playlists et blogs.',['recherche_web','code'])]},
  {id:'contenu',e:'✍️',nom:'Création de contenu',desc:'Articles, vidéos, visuels : un calendrier de publication.',ex:'Crée un calendrier de contenu sur la cuisine facile, avec textes et visuels.',
   equipe:[T('Idéateur','💡','Trouve les sujets et le calendrier.',['recherche_web']),T('Rédacteur','🐦','Écrit les textes et scripts.',['code']),T('Graphiste','🎨','Crée les visuels.',['image']),T('Monteur vidéo','🎬','Monte les vidéos courtes.',['video'])]},
  {id:'tiktok',e:'🎶',nom:'TikTok',desc:'Vidéos courtes, tendances et abonnés.',ex:'Fais grandir mon compte TikTok sur le sport à la maison.',
   equipe:[T('Veilleur tendances','🔭','Repère les tendances, sons et formats qui marchent.',['recherche_web']),T('Scénariste','📝','Écrit les accroches et scripts de 15 à 60 s.',['code']),T('Monteur vidéo','🎬','Fabrique les vidéos verticales.',['video','musique']),T('Community manager','💬','Légendes, hashtags, réponses aux commentaires.',['code'])]},
  {id:'instagram',e:'📸',nom:'Instagram',desc:'Publications, stories, reels et collaborations.',ex:'Anime le compte Instagram de mon salon de coiffure.',
   equipe:[T('Directeur artistique','🎨','Crée les visuels et la ligne graphique.',['image']),T('Rédacteur','🐦','Écrit légendes et hashtags.',['code']),T('Monteur reels','🎬','Fabrique les reels.',['video']),T('Community manager','💬','Collaborations, messages et suivi.',['recherche_web','code'])]},
  {id:'facebook',e:'👍',nom:'Facebook',desc:'Page, groupe, publications et publicités.',ex:'Fais connaître ma boulangerie sur Facebook.',
   equipe:[T('Animateur','📣','Plan de publications et animation de la page.',['code']),T('Rédacteur','🐦','Écrit les publications.',['code']),T('Graphiste','🎨','Crée les visuels.',['image']),T('Spécialiste pub','🎯','Prépare le ciblage et les annonces.',['recherche_web','code'])]},
  {id:'reseaux',e:'🌐',nom:'Autres réseaux',desc:'YouTube, LinkedIn, X, Snapchat, Pinterest…',ex:'Lance ma chaîne YouTube sur le bricolage.',
   equipe:[T('Stratège réseaux','🧭','Choisit les réseaux et le rythme.',['recherche_web']),T('Scénariste','📝','Écrit scripts et titres.',['code']),T('Monteur vidéo','🎬','Monte les vidéos.',['video','musique']),T('Graphiste','🎨','Miniatures et visuels.',['image'])]},
  {id:'sites',e:'💻',nom:'Création de sites',desc:'Trouver des clients et leur créer un site HTML prêt à voir.',ex:'Trouve des restaurants sans site à Lille et crée-leur une maquette de site.',
   equipe:[T('Prospecteur','🦊','Trouve les entreprises sans site ou avec un site dépassé.',['prospecter','recherche_web']),T('Auditeur','🦉','Audite les sites existants.',['auditer_site','recherche_web']),T('Développeur web','🦫','Crée les sites complets en HTML.',['code','image']),T('Rédacteur','🐦','Écrit les mails de présentation.',['code']),T('Commercial','🐻','Suit les réponses, relances et paiements.',['recherche_web'])]},
  {id:'print',e:'🪪',nom:'Cartes de visite et flyers',desc:'Cartes, flyers, affiches, prêts à imprimer.',ex:'Crée les cartes de visite et un flyer pour mon entreprise de jardinage.',
   equipe:[T('Designer cartes','🪪','Crée les cartes de visite en HTML prêtes à imprimer.',['code','image']),T('Designer flyers','📄','Crée les flyers et affiches en HTML.',['code','image']),T('Rédacteur','🐦','Écrit slogans et textes.',['code']),T('Conseil impression','🖨','Compare les imprimeurs, formats et prix.',['recherche_web'])]},
  {id:'ecommerce',e:'🛒',nom:'Boutique en ligne',desc:'Produits, boutique, fiches et ventes.',ex:'Crée une boutique en ligne de bijoux faits main.',
   equipe:[T('Sourcing','📦','Trouve produits et fournisseurs.',['recherche_web']),T('Développeur boutique','🦫','Crée la boutique en HTML.',['code','image']),T('Rédacteur fiches','🐦','Écrit les fiches produits.',['code']),T('Marketeur','📣','Lancement, réseaux et promotions.',['recherche_web','image'])]},
  {id:'autre',e:'✨',nom:'Autre projet',desc:'Tu décris, Clipia s\'organise.',ex:'',
   equipe:[T('Chef de projet','🧭','Découpe le projet et coordonne.',['recherche_web']),T('Chercheur','🔎','Cherche les informations utiles.',['recherche_web']),T('Créateur','🎨','Fabrique les créations (HTML, images).',['code','image']),T('Rédacteur','🐦','Écrit les textes.',['code'])]}
];
const typeDe=id=>TYPES.find(t=>t.id===id)||TYPES[TYPES.length-1];
const JOURS=['Dim','Lun','Mar','Mer','Jeu','Ven','Sam'];
const JOURS_DEFAUT=n=>n>=7?[0,1,2,3,4,5,6]:[1,2,3,4,5,6].slice(0,n);

/* ═══ STOCKAGE ═════════════════════════════════════════════════════════════ */
const PL=()=>M.lire('projets',[]);
const sauverPL=l=>M.ecrire('projets',l);
const lireP=id=>PL().find(p=>p.id===id);
function majP(id,f){const l=PL(),p=l.find(x=>x.id===id);if(!p)return null;f(p);sauverPL(l);return p}

/* ═══ OUTIL « projet » : les agents y rangent ce qu'ils récupèrent ════════ */
let COURANT=null; // {id, cycle, agent}
const OUTILS_SANS_ENVOI=['code','image','musique','video','recherche_web','prospecter','auditer_site','memoire'];
if(!TOUS_OUTILS.includes('projet'))TOUS_OUTILS.push('projet');
LIBELLE_OUTIL.projet='Dossier du projet';
DOC_OUTILS.projet='<outil nom="projet" action="contact|echange|creation|note" personne="Nom de la personne" entreprise="…" tel="…" email="…" site="https://…" statut="nouveau|contacte|a_relancer|client|perdu" genre="mail|reponse|discussion|brouillon" a="destinataire" sujet="…" type="site|carte|flyer|affiche|logo|document" titre="…">texte</outil> — range dans le dossier du projet : un contact trouvé (action="contact", coordonnées RÉELLES uniquement), un mail, une réponse ou une discussion (action="echange", le texte dans le corps ; genre="brouillon" pour un mail à faire valider), une création (action="creation", type et titre, et dans le corps le fichier HTML COMPLET, autonome, adapté au téléphone ; carte de visite 85×55 mm, flyer A5, avec @media print) ou une note d\'avancement.';
window.OUTILS_SYS=window.OUTILS_SYS||{};
OUTILS_SYS.projet=async(a,ctx)=>{
  const at=a.at||{},act=nrm(at.action||'note'),corps=String(a.corps||'').trim();
  const id=COURANT?COURANT.id:(PL()[0]||{}).id;if(!id)return 'Aucun projet ouvert.';
  const de=(ctx&&ctx.agent&&ctx.agent.nom)||'Clipia',cyc=COURANT?COURANT.cycle:0;
  if(act==='contact'){
    const qui=at.personne||at.contact||'';if(!qui&&!at.entreprise)return 'Il faut au moins une personne ou une entreprise.';
    let rep='';majP(id,p=>{const cle=nrm(at.entreprise||'')+'|'+nrm(qui);
      let c=p.contacts.find(x=>nrm(x.entreprise||'')+'|'+nrm(x.nom||'')===cle);
      if(!c){c={id:uid('k'),nom:qui,entreprise:at.entreprise||'',tel:'',email:'',site:'',statut:'nouveau',paye:false,relancer:false,notes:[],de,cree:Date.now()};p.contacts.push(c);rep='Contact ajouté'}else rep='Contact mis à jour';
      ['tel','email','site'].forEach(k=>{if(at[k])c[k]=String(at[k]).trim()});
      if(at.statut){c.statut=nrm(at.statut);c.relancer=c.statut==='a_relancer'||c.relancer}
      if(corps)c.notes.push({de,quand:Date.now(),texte:corps.slice(0,600)})});
    return rep+' : '+(at.entreprise||qui)+'.';
  }
  if(act==='echange'){
    if(!corps)return 'Texte de l\'échange manquant.';
    majP(id,p=>p.echanges.unshift({id:uid('m'),genre:nrm(at.genre||'mail'),de,a:at.a||at.email||'',sujet:at.sujet||'',texte:corps.slice(0,6000),quand:Date.now(),relancer:nrm(at.statut)==='a_relancer',cycle:cyc}));
    return 'Échange rangé dans le dossier'+(nrm(at.genre)==='brouillon'?' (à valider par la personne avant tout envoi)':'')+'.';
  }
  if(act==='creation'){
    if(!corps)return 'Contenu manquant : mets le HTML complet dans le corps.';
    const type=nrm(at.type||'document'),titre=at.titre||(type+' '+(lireP(id)||{}).nom);
    const html=/^\s*<(!doctype|html)/i.test(corps)?corps:'<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(titre)+'</title></head><body>'+corps+'</body></html>';
    const f=(titre.replace(/[^\p{L}\p{N}_-]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,40)||type)+'.html';
    const c=await nouvelleCreation('code',titre,new Blob([html],{type:'text/html;charset=utf-8'}),{fichier:f,ext:'html',icone:ICONES[type]||'📄'});
    if(ctx&&ctx.creations)ctx.creations.push(c.id);
    majP(id,p=>p.creations.unshift({id:c.id,genre:type,titre,de,quand:Date.now(),cycle:cyc}));
    return 'Création « '+titre+' » rangée : elle s\'ouvre en HTML depuis le bouton Résultat.';
  }
  majP(id,p=>p.notes.unshift({de,quand:Date.now(),texte:(corps||at.titre||'').slice(0,1500),cycle:cyc}));
  return 'Note ajoutée au dossier.';
};
const ICONES={site:'🌐',carte:'🪪',flyer:'📄',affiche:'🖼',logo:'🔷',document:'📝',boutique:'🛒',image:'🖼',musique:'🎵',video:'🎬'};
const LIB_GENRE={site:'Site',carte:'Carte de visite',flyer:'Flyer',affiche:'Affiche',logo:'Logo',document:'Document',boutique:'Boutique',image:'Image',musique:'Musique',video:'Vidéo'};
function genreDe(c){const t=nrm((c.titre||'')+' '+((c.meta&&c.meta.fichier)||''));
  if(c.type==='image'||c.type==='musique'||c.type==='video')return c.type;
  if(/carte|visite/.test(t))return 'carte';if(/flyer|prospectus/.test(t))return 'flyer';if(/affiche/.test(t))return 'affiche';if(/boutique|shop/.test(t))return 'boutique';
  if(/\.html?$/.test(t)||/site|web|accueil|index/.test(t))return 'site';return 'document'}

/* ═══ MONTER L'ÉQUIPE À PARTIR DU PROMPT ══════════════════════════════════ */
const OUTILS_OK=()=>OUTILS_SANS_ENVOI.filter(o=>TOUS_OUTILS.includes(o));
function lireJSON(t){const d=t.indexOf('{'),f=t.lastIndexOf('}');if(d<0||f<d)return null;try{return JSON.parse(t.slice(d,f+1))}catch(e){return null}}
async function monterEquipe(type,prompt){
  const ty=typeDe(type),ok=OUTILS_OK();
  const q=`Tu es Clipia, cheffe de projet. La personne lance un projet de type « ${ty.nom} ». Sa demande : « ${prompt} ».
Compose l'équipe d'agents spécialisés la plus utile (3 à 6 agents). Outils possibles : ${ok.join(', ')} (code = fichiers HTML : sites, cartes de visite, flyers ; prospecter = entreprises d'une ville ; auditer_site = audit d'un site).
Réponds UNIQUEMENT par un JSON : {"nom":"nom court du projet","resume":"objectif en une phrase","equipe":[{"nom":"Prénom ou métier","emoji":"un emoji","role":"ce qu'il fait, une phrase","mission":"ce qu'il fait à chaque cycle, concret","outils":["…"]}]}`;
  let j=null;try{const r=await llm([{role:'user',content:q}]);j=lireJSON(r.texte)}catch(e){}
  let eq=(j&&Array.isArray(j.equipe)?j.equipe:[]).filter(a=>a&&a.nom).slice(0,6).map(a=>({nom:String(a.nom).slice(0,30),emoji:String(a.emoji||'🤖').slice(0,4),role:String(a.role||'').slice(0,200),mission:String(a.mission||a.role||'').slice(0,500),outils:(Array.isArray(a.outils)?a.outils:[]).map(nrm).filter(o=>ok.includes(o))}));
  if(eq.length<2)eq=ty.equipe.map(a=>({nom:a.nom,emoji:a.emoji,role:a.role,mission:a.role,outils:a.outils.filter(o=>ok.includes(o))}));
  eq.forEach(a=>{a.id=uid('g');if(!a.outils.length)a.outils=['code']});
  return{nom:(j&&j.nom)||prompt.split(/[.,!?\n]/)[0].slice(0,40)||ty.nom,resume:(j&&j.resume)||prompt.slice(0,200),equipe:eq};
}

/* ═══ UN CYCLE : chaque agent fait sa part, tout est audité ════════════════ */
let _cycle=null; // id du projet en cours
function agentDe(p,g){
  return{id:'projet-'+g.id,nom:g.nom,role:g.role,outils:[...new Set([...g.outils,'projet'])],sousAgents:[],
    instructions:`Tu es ${g.nom}, agent spécialisé du projet « ${p.nom} » (${typeDe(p.type).nom}). Objectif de la personne : « ${p.prompt} ». Ton rôle : ${g.role}. Ta mission à chaque cycle : ${g.mission}.
RÈGLES : tu fais une étape concrète et utile à chaque cycle, sans refaire ce qui est déjà fait. Tout ce que tu récupères ou produis va dans le dossier avec l'outil projet : chaque contact (nom, entreprise, téléphone, e-mail, site : uniquement des coordonnées réelles trouvées, jamais inventées), chaque mail, réponse ou discussion (un mail que tu proposes d'envoyer = genre="brouillon", la personne le valide), et chaque création (site, carte de visite, flyer… = action="creation" avec le HTML complet). Tu n'envoies rien toi-même. Tu restes honnête : ce qui n'est pas vérifié est marqué « à vérifier ». Termine par un compte rendu de 3 à 6 lignes : ce que tu as fait, ce que tu as trouvé, la suite.`,
    voix:{nom:'',vitesse:1,hauteur:1,style:''}};
}
function resumeDossier(p){
  const L=[];const k=p.contacts.slice(-15);if(k.length)L.push('Contacts : '+k.map(c=>(c.entreprise||c.nom)+(c.statut?' ['+c.statut+']':'')+(c.paye?' payé':'')).join(' ; '));
  if(p.creations.length)L.push('Créations : '+p.creations.slice(0,10).map(c=>(LIB_GENRE[c.genre]||c.genre)+' « '+c.titre+' »').join(' ; '));
  const der=p.cycles[0];if(der)L.push('Dernier cycle :\n'+der.rapports.map(r=>'- '+r.agent+' : '+String(r.texte||r.erreur||'').slice(0,300)).join('\n'));
  return L.join('\n')||'Rien pour l\'instant : c\'est le premier cycle.';
}
async function lancerCycle(id,{info}={}){
  if(_cycle)return toast('Un cycle est déjà en cours.');
  let p=lireP(id);if(!p)return;
  _cycle=id;const n=(p.cycles[0]?p.cycles[0].n:0)+1;
  const cyc={n,debut:Date.now(),fin:0,rapports:[]};
  majP(id,x=>{x.cycles.unshift(cyc);x.cycles=x.cycles.slice(0,30);x.dernierCycle=jourISO();x.dernierCycleT=Date.now()});
  const dire=t=>{_info=t;if(info)info(t);const d=document.getElementById('pjInfo-'+id);if(d)d.textContent=t||'Cycle en cours…'};
  try{
    for(const g of p.equipe){
      p=lireP(id);if(!p)break;
      dire(g.emoji+' '+g.nom+' travaille…');
      COURANT={id,cycle:n,agent:g.nom};
      const rap={agent:g.nom,emoji:g.emoji,debut:Date.now(),fin:0,texte:'',erreur:'',creations:[],actions:0};
      try{
        const compteur={n:0};const consigne=`CYCLE n°${n} du projet « ${p.nom} ».\nÉTAT DU DOSSIER :\n${resumeDossier(p)}\n\nFais maintenant ta part pour ce cycle.`;
        const r=await boucle({agent:agentDe(p,g),entree:consigne,profondeur:1,compteur,etape:t=>dire(g.emoji+' '+g.nom+' : '+t)});
        rap.texte=(r.texte||'(terminé sans compte rendu)').slice(0,3000);rap.creations=[...new Set(r.creations||[])];rap.actions=compteur.n;
      }catch(e){rap.erreur=e.message||'échec'}
      rap.fin=Date.now();
      /* les créations faites avec les outils code, image, vidéo… entrent aussi au dossier */
      const deja=new Set(lireP(id).creations.map(c=>c.id));
      for(const cid of rap.creations){if(deja.has(cid))continue;const c=await BD.lire(cid);if(!c)continue;
        majP(id,x=>x.creations.unshift({id:cid,genre:genreDe(c),titre:c.titre,de:g.nom,quand:Date.now(),cycle:n}))}
      majP(id,x=>{const c=x.cycles.find(y=>y.n===n);if(c)c.rapports.push(rap)});
      rafraichir();
    }
  }finally{
    COURANT=null;_cycle=null;
    majP(id,x=>{const c=x.cycles.find(y=>y.n===n);if(c)c.fin=Date.now()});
    dire('');rafraichir();
  }
  const f=lireP(id);if(f&&!document.hidden){toast('✓ Cycle '+n+' de « '+esc(f.nom)+' » terminé. Touche <b>Résultat</b> pour tout voir.',7000)}
  try{if('Notification'in window&&Notification.permission==='granted'&&document.hidden)new Notification('Clipia — '+f.nom,{body:'Cycle '+n+' terminé : résultats disponibles.',icon:'icones/clipia-192.png',tag:'clipia-projet'})}catch(e){}
}

/* ═══ PLANNING ═════════════════════════════════════════════════════════════ */
const minutes=h=>{const m=/^(\d{1,2}):(\d{2})$/.exec(h||'');return m?(+m[1])*60+(+m[2]):0};
function estDu(p){
  const pl=p.planning;if(!p.actif||!pl)return false;const d=new Date(),m=d.getHours()*60+d.getMinutes();
  if(!pl.jours.includes(d.getDay()))return false;
  const a=minutes(pl.debut),b=minutes(pl.fin);const dans=a<=b?(m>=a&&m<b):(m>=a||m<b);if(!dans)return false;
  if(p.dernierCycle!==jourISO())return true;
  return pl.toutes>0&&Date.now()-(p.dernierCycleT||0)>=pl.toutes*3600e3;
}
async function verifierPlanning(){if(_cycle)return;const p=PL().find(estDu);if(p)await lancerCycle(p.id)}
const resumePlanning=pl=>pl?`${pl.jours.length>=7?'Tous les jours':pl.jours.length+' j/sem ('+pl.jours.map(j=>JOURS[j]).join(', ')+')'} · ${pl.debut} → ${pl.fin}${pl.toutes>0?' · toutes les '+pl.toutes+' h':' · 1 cycle par jour'}`:'Pas de planning';

/* ═══ STYLES ═══════════════════════════════════════════════════════════════ */
const css=document.createElement('style');css.textContent=`
.pj-types{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:8px 0 14px}
.pj-t{border:1px solid var(--bord);background:var(--carte);border-radius:14px;padding:10px 6px;text-align:center;cursor:pointer;font-size:12px;line-height:1.25}
.pj-t i{display:block;font-style:normal;font-size:24px;margin-bottom:4px}.pj-t.on{border-color:var(--violet);background:#7c5cff30}
.pj-eq{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border:1px solid var(--bord);border-radius:14px;background:var(--carte);margin-bottom:8px}
.pj-eq .e{font-size:24px}.pj-eq div{flex:1;min-width:0}.pj-eq b{display:block}.pj-eq span{font-size:12.5px;color:var(--doux)}.pj-eq button{background:none;border:0;color:var(--alerte);font-size:18px}
.pj-onglets{display:flex;gap:6px;overflow-x:auto;margin:10px 0 12px;padding-bottom:2px}.pj-onglets .choix{white-space:nowrap;font-size:13px;padding:8px 12px}
.pj-k{border:1px solid var(--bord);border-radius:14px;background:var(--carte);padding:12px;margin-bottom:10px}
.pj-k b{font-size:15px}.pj-k .l{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}
.pj-k a,.pj-a{display:inline-flex;align-items:center;gap:5px;padding:7px 11px;border-radius:10px;border:1px solid var(--bord);background:var(--carte2);color:#fff;text-decoration:none;font-size:13px;cursor:pointer;word-break:break-all}
.pj-k label.c{display:inline-flex;align-items:center;gap:6px;margin:0 12px 0 0;font-size:13.5px;color:var(--texte)}.pj-k label.c input{width:20px;height:20px;accent-color:#43e6a8}
.pj-k.paye{border-color:#43e6a8}.pj-k.rel{border-color:#ffb84d}
.pj-k .txt{white-space:pre-wrap;font-size:13.5px;line-height:1.45;color:#dfe3ff;margin-top:6px;max-height:260px;overflow:auto}
.pj-badge{display:inline-block;font-size:11px;padding:2px 8px;border-radius:99px;background:#1a1f4d;border:1px solid var(--bord);color:#cdbfff;margin-left:6px;vertical-align:middle}.pj-badge.n{background:#43e6a830;border-color:#43e6a8;color:#43e6a8}
.pj-cr{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}
.pj-cr .cr .ap{aspect-ratio:4/3;background:#fff;position:relative;display:block;text-align:center;line-height:3}.pj-cr .cr .ap img{position:absolute;inset:0}.pj-cr .cr .ap iframe{position:absolute;left:0;top:0;width:400%;height:400%;border:0;transform:scale(.25);transform-origin:0 0;pointer-events:none}
.pj-prog{font-size:13px;color:var(--cyan);margin:6px 0}
#pProjets input[type=time]{width:100%;padding:12px 13px;border-radius:13px;border:1px solid var(--bord);background:var(--carte);color:var(--texte);font:inherit;font-size:16px;color-scheme:dark}
.pj-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:8px 0}.pj-stats div{background:var(--carte);border:1px solid var(--bord);border-radius:12px;padding:8px 4px;text-align:center}.pj-stats b{display:block;font-size:18px}.pj-stats span{font-size:11px;color:var(--doux)}
`;document.head.appendChild(css);

/* ═══ ÉCRAN PROJETS ════════════════════════════════════════════════════════ */
const vue=document.createElement('section');vue.className='vue';vue.id='v-projets';vue.innerHTML='<div class="plein" id="pProjets"></div>';
document.body.insertBefore(vue,document.querySelector('nav.tabs'));
let ECRAN={nom:'liste'};let _info='';
const P=()=>$('#pProjets');
/* on ne redessine pas sous les doigts de la personne pendant qu'elle écrit */
function rafraichir(){if($('#v-projets').classList.contains('on')&&!(document.activeElement&&P().contains(document.activeElement)&&/TEXTAREA|INPUT/.test(document.activeElement.tagName)))rendre()}
function aller(e){ECRAN=e;rendre();P().scrollTop=0}

function rendre(){
  const el=P();if(!el)return;
  if(ECRAN.nom==='equipe')return rendreEquipe(el);
  if(ECRAN.nom==='planning')return rendrePlanning(el);
  if(ECRAN.nom==='resultat')return rendreResultat(el);
  const l=PL(),t=ECRAN.type||'';
  el.innerHTML=`<h1>Nouveau projet</h1><p class="doux">Choisis la sorte de projet, écris ce que tu veux dans la case Prompt : Clipia monte une équipe d'agents spécialisés, puis te demande quand ils travaillent.</p>
  <div class="pj-types" id="pjTypes">${TYPES.map(x=>`<div class="pj-t ${x.id===t?'on':''}" data-t="${x.id}"><i>${x.e}</i>${esc(x.nom)}</div>`).join('')}</div>
  <div class="champ"><label>Prompt</label><textarea id="pjPrompt" rows="4" style="min-height:110px;max-height:220px" placeholder="${esc((typeDe(t).ex)||'Décris ton projet : objectif, ville, public, style…')}">${esc(ECRAN.prompt||'')}</textarea></div>
  <button class="btn p" id="pjMonter">🧩 Monter l'équipe d'agents</button><div class="pj-prog" id="pjProg"></div>
  ${l.length?'<h3>Mes projets</h3>':''}${l.map(p=>{const ty=typeDe(p.type),en=_cycle===p.id;
    return `<div class="ag ${en?'actif':''}"><b>${ty.e} ${esc(p.nom)}</b><span class="pj-badge">${esc(ty.nom)}</span>
    <p class="aide" style="margin:4px 0 6px">${esc(resumePlanning(p.planning))}${p.actif?'':' · en pause'}</p>
    <div style="font-size:20px;letter-spacing:2px">${p.equipe.map(g=>esc(g.emoji)).join(' ')}</div>
    ${en?`<div class="pj-prog" id="pjInfo-${p.id}">${esc(_info||'Cycle en cours…')}</div>`:''}
    <div class="pj-stats"><div><b>${p.cycles.length}</b><span>cycles</span></div><div><b>${p.contacts.length}</b><span>contacts</span></div><div><b>${p.echanges.length}</b><span>échanges</span></div><div><b>${p.creations.length}</b><span>créations</span></div></div>
    <div class="rang"><button class="btn mini p" data-a="res" data-id="${p.id}">📊 Résultat</button><button class="btn mini" data-a="go" data-id="${p.id}" ${_cycle?'disabled':''}>▶ Cycle maintenant</button><button class="btn mini" data-a="plan" data-id="${p.id}">🕘 Planning</button><button class="btn mini" data-a="pause" data-id="${p.id}">${p.actif?'⏸ Pause':'▶ Réactiver'}</button><button class="btn mini" data-a="eq" data-id="${p.id}">👥 Équipe</button></div></div>`}).join('')}
  <p class="aide" style="margin-top:14px">Les cycles se lancent tout seuls pendant la plage horaire choisie, quand Clipia est ouverte sur le téléphone. Les agents n'envoient rien eux-mêmes : les mails qu'ils préparent t'attendent dans Résultat → Échanges.</p>`;
  $('#pjPrompt',el).oninput=e=>{ECRAN.prompt=e.target.value};
  $$('#pjTypes .pj-t',el).forEach(c=>c.onclick=()=>{ECRAN.type=c.dataset.t;ECRAN.prompt=$('#pjPrompt',el).value;rendre()});
  $('#pjMonter',el).onclick=async()=>{
    const pr=$('#pjPrompt',el).value.trim()||typeDe(t).ex;if(!pr){toast('Écris ton projet dans la case Prompt.');return}
    const b=$('#pjMonter',el);b.disabled=true;b.textContent='Clipia compose l\'équipe…';$('#pjProg',el).textContent='Clipia lit ta demande et choisit les bons spécialistes…';
    const ty=t||'autre';const r=await monterEquipe(ty,pr);
    aller({nom:'equipe',brouillon:{id:uid('p'),type:ty,prompt:pr,nom:r.nom,resume:r.resume,equipe:r.equipe}});
  };
  el.onclick=async e=>{const b=e.target.closest('button[data-a]');if(!b)return;const id=b.dataset.id,a=b.dataset.a;
    if(a==='res')aller({nom:'resultat',id,onglet:'audit'});
    if(a==='go'){lancerCycle(id);rendre()}
    if(a==='plan')aller({nom:'planning',id});
    if(a==='eq')aller({nom:'equipe',id});
    if(a==='pause'){majP(id,p=>p.actif=!p.actif);rendre()}};
}

function rendreEquipe(el){
  const existant=ECRAN.id?lireP(ECRAN.id):null,p=existant||ECRAN.brouillon;if(!p)return aller({nom:'liste'});
  el.innerHTML=`<div style="display:flex;justify-content:flex-end"><button class="btn mini" id="pjRet">← Retour</button></div><h1 style="margin-top:10px">${typeDe(p.type).e} ${esc(p.nom)}</h1>
  <p class="doux">${existant?'L\'équipe du projet.':'Voici l\'équipe que Clipia propose pour ton projet. Retire un agent ou ajoute-en un, puis choisis le planning.'}</p>
  <div class="champ"><label>Nom du projet</label><input type="text" id="pjNom" value="${esc(p.nom)}"></div>
  ${p.equipe.map((g,i)=>`<div class="pj-eq"><span class="e">${esc(g.emoji)}</span><div><b>${esc(g.nom)}</b><span>${esc(g.role)}</span><span style="display:block;margin-top:3px;color:#8a91bd">Outils : ${g.outils.map(o=>esc(LIBELLE_OUTIL[o]||o)).join(', ')}</span></div>${p.equipe.length>1?`<button data-i="${i}" aria-label="Retirer">✕</button>`:''}</div>`).join('')}
  <details style="margin:6px 0 14px"><summary style="cursor:pointer;color:var(--cyan);font-size:14px">+ Ajouter un agent</summary><div style="margin-top:10px">
  <div class="champ"><input type="text" id="pjANom" placeholder="Nom ou métier (ex : Vidéaste)"></div><div class="champ"><input type="text" id="pjARole" placeholder="Ce qu'il fait"></div>
  <div class="rang champ" id="pjAOut">${OUTILS_OK().map(o=>`<span class="choix" data-o="${o}">${esc(LIBELLE_OUTIL[o]||o)}</span>`).join('')}</div><button class="btn" id="pjAjout">Ajouter</button></div></details>
  <button class="btn p" id="pjSuite">${existant?'Enregistrer':'Suivant : le planning →'}</button>`;
  const garderNom=()=>{p.nom=$('#pjNom',el).value.trim()||p.nom};
  const sauverEq=()=>{garderNom();if(existant)majP(p.id,x=>{x.nom=p.nom;x.equipe=p.equipe})};
  $('#pjRet',el).onclick=()=>aller({nom:'liste'});
  $$('.pj-eq button',el).forEach(b=>b.onclick=()=>{p.equipe.splice(+b.dataset.i,1);sauverEq();rendre()});
  $$('#pjAOut .choix',el).forEach(c=>c.onclick=()=>c.classList.toggle('on'));
  $('#pjAjout',el).onclick=()=>{const n=$('#pjANom',el).value.trim();if(!n)return toast('Donne un nom à l\'agent.');
    const r=$('#pjARole',el).value.trim()||n;p.equipe.push({id:uid('g'),nom:n,emoji:'🤖',role:r,mission:r,outils:(o=>o.length?o:['code'])($$('#pjAOut .choix.on',el).map(c=>c.dataset.o))});sauverEq();rendre()};
  $('#pjSuite',el).onclick=()=>{garderNom();if(existant){sauverEq();toast('✓ Équipe enregistrée.');aller({nom:'liste'})}else aller({nom:'planning',brouillon:p})};
}

function rendrePlanning(el){
  const existant=ECRAN.id?lireP(ECRAN.id):null,p=existant||ECRAN.brouillon;if(!p)return aller({nom:'liste'});
  const pl=ECRAN.pl||(ECRAN.pl=JSON.parse(JSON.stringify(p.planning||{debut:'09:00',fin:'18:00',jours:[0,1,2,3,4,5,6],toutes:0})));
  const freq=pl.jours.length;
  el.innerHTML=`<div style="display:flex;justify-content:flex-end"><button class="btn mini" id="pjRet">← Retour</button></div><h1 style="margin-top:10px">Cycle de création</h1>
  <p class="doux">Quand l'équipe de « ${esc(p.nom)} » doit-elle travailler ?</p>
  <div class="grille champ"><div><label>De</label><input type="time" id="pjDe" value="${esc(pl.debut)}"></div><div><label>À</label><input type="time" id="pjA" value="${esc(pl.fin)}"></div></div>
  <label>Combien de jours</label><div class="rang champ" id="pjFreq"><span class="choix ${freq>=7?'on':''}" data-n="7">Tous les jours</span>${[1,2,3,4,5,6].map(n=>`<span class="choix ${freq===n?'on':''}" data-n="${n}">${n} j/sem</span>`).join('')}</div>
  <label>Quels jours</label><div class="rang champ" id="pjJours">${[1,2,3,4,5,6,0].map(j=>`<span class="choix ${pl.jours.includes(j)?'on':''}" data-j="${j}">${JOURS[j]}</span>`).join('')}</div>
  <label>Pendant la plage horaire</label><div class="rang champ" id="pjToutes">${[[0,'1 cycle par jour'],[1,'Toutes les heures'],[2,'Toutes les 2 h'],[3,'Toutes les 3 h']].map(([v,l])=>`<span class="choix ${pl.toutes===v?'on':''}" data-v="${v}">${l}</span>`).join('')}</div>
  <div class="carte-m on" style="cursor:default"><span class="r"></span><div><b>Résumé</b><span>${esc(resumePlanning(pl))}</span></div></div>
  <button class="btn p" id="pjOk">${existant?'Enregistrer le planning':'🚀 Lancer le projet'}</button>${existant?'':'<button class="btn" id="pjOkSans">Lancer sans attendre : un premier cycle tout de suite</button>'}
  ${existant?'<button class="btn danger" id="pjSuppr">Supprimer le projet</button>':''}`;
  const lire=()=>{pl.debut=$('#pjDe',el).value||'09:00';pl.fin=$('#pjA',el).value||'18:00'};
  $('#pjRet',el).onclick=()=>aller(existant?{nom:'liste'}:{nom:'equipe',brouillon:p});
  $$('#pjFreq .choix',el).forEach(c=>c.onclick=()=>{lire();pl.jours=JOURS_DEFAUT(+c.dataset.n);rendre()});
  $$('#pjJours .choix',el).forEach(c=>c.onclick=()=>{lire();const j=+c.dataset.j;pl.jours=pl.jours.includes(j)?pl.jours.filter(x=>x!==j):pl.jours.concat(j);if(!pl.jours.length)pl.jours=[j];pl.jours.sort();rendre()});
  $$('#pjToutes .choix',el).forEach(c=>c.onclick=()=>{lire();pl.toutes=+c.dataset.v;rendre()});
  const finir=async tout=>{lire();
    if(existant){majP(p.id,x=>x.planning=pl);toast('✓ Planning enregistré.');aller({nom:'liste'});return}
    /* sans « tout de suite », le premier cycle part dès qu'on est dans la plage horaire */
    const n={id:p.id,type:p.type,nom:p.nom,prompt:p.prompt,resume:p.resume,equipe:p.equipe,planning:pl,actif:true,cree:Date.now(),cycles:[],contacts:[],echanges:[],creations:[],notes:[],dernierCycle:''};
    const l=PL();l.unshift(n);sauverPL(l);aller({nom:'liste'});
    toast('🚀 Projet « '+esc(n.nom)+' » lancé avec '+n.equipe.length+' agents.');
    try{if('Notification'in window&&Notification.permission==='default')Notification.requestPermission()}catch(e){}
    if(tout)lancerCycle(n.id);else verifierPlanning();
  };
  $('#pjOk',el).onclick=()=>finir(false);const s=$('#pjOkSans',el);if(s)s.onclick=()=>finir(true);
  const su=$('#pjSuppr',el);if(su)su.onclick=()=>{if(_cycle===p.id)return toast('Attends la fin du cycle en cours.');sauverPL(PL().filter(x=>x.id!==p.id));toast('Projet supprimé.');aller({nom:'liste'})};
}

/* ═══ RÉSULTAT ═════════════════════════════════════════════════════════════ */
const lienTel=t=>'tel:'+String(t).replace(/[^\d+]/g,'');
const lienSite=u=>/^https?:\/\//i.test(u)?u:'https://'+String(u).replace(/^\/+/,'');
function liens(c){const L=[];
  if(c.tel)L.push(`<span class="pj-a" data-l="${esc(lienTel(c.tel))}">📞 ${esc(c.tel)}</span>`);
  if(c.email)L.push(`<span class="pj-a" data-l="mailto:${esc(c.email)}">✉️ ${esc(c.email)}</span>`);
  if(c.site)L.push(`<span class="pj-a" data-l="${esc(lienSite(c.site))}">🌐 ${esc(c.site.replace(/^https?:\/\//,''))}</span>`);
  return L.join('')}
function rendreResultat(el){
  const p=lireP(ECRAN.id);if(!p)return aller({nom:'liste'});const o=ECRAN.onglet||'audit';
  const relancer=p.contacts.filter(c=>c.relancer||c.statut==='a_relancer').length+p.echanges.filter(m=>m.relancer).length;
  const ongl=[['audit','🧾 Audit des agents'],['contacts','👥 Contacts ('+p.contacts.length+')'],['echanges','✉️ Échanges ('+p.echanges.length+')'],['relancer','🔁 À relancer ('+relancer+')'],['creations','🎨 Créations ('+p.creations.length+')']];
  let corps='';
  if(o==='audit'){
    const parAgent=p.equipe.map(g=>{const raps=p.cycles.flatMap(c=>c.rapports.filter(r=>r.agent===g.nom).map(r=>Object.assign({n:c.n},r)));
      const k=p.contacts.filter(c=>c.de===g.nom).length,m=p.echanges.filter(x=>x.de===g.nom).length,cr=p.creations.filter(x=>x.de===g.nom).length,act=raps.reduce((s,r)=>s+(r.actions||0),0);
      return `<div class="pj-k"><b>${esc(g.emoji)} ${esc(g.nom)}</b><span class="pj-badge">${raps.length} cycle(s)</span><div class="aide" style="margin:4px 0">${esc(g.role)}</div>
      <div class="pj-stats"><div><b>${act}</b><span>actions</span></div><div><b>${k}</b><span>contacts</span></div><div><b>${m}</b><span>échanges</span></div><div><b>${cr}</b><span>créations</span></div></div>
      ${raps.slice(0,5).map(r=>`<details ${r===raps[0]?'open':''}><summary style="cursor:pointer;font-size:13px;color:var(--cyan)">Cycle ${r.n} · ${quand(r.debut)}${r.fin?' · '+Math.max(1,Math.round((r.fin-r.debut)/1000))+' s':''}</summary><div class="txt">${r.erreur?'<span class="ko">⚠ '+esc(r.erreur)+'</span>':esc(r.texte)}</div></details>`).join('')||'<p class="aide">Pas encore de cycle.</p>'}</div>`}).join('');
    corps=(p.cycles.length?'':`<p class="doux">Aucun cycle pour l'instant. Le prochain : ${esc(resumePlanning(p.planning))}.</p>`)+parAgent+(p.notes.length?'<h3>Notes d\'avancement</h3>'+p.notes.slice(0,20).map(n=>`<div class="pj-k"><b>${esc(n.de)}</b> <span class="aide">${quand(n.quand)}</span><div class="txt">${esc(n.texte)}</div></div>`).join(''):'');
  }
  if(o==='contacts'||o==='relancer'){
    const ks=o==='relancer'?p.contacts.filter(c=>c.relancer||c.statut==='a_relancer'):p.contacts;
    corps=(o==='contacts'?'<button class="btn" data-a="ajk">+ Ajouter un contact</button>':'')+(ks.map(c=>`<div class="pj-k ${c.paye?'paye':c.relancer?'rel':''}"><b>${esc(c.entreprise||c.nom)}</b>${c.entreprise&&c.nom?' <span class="aide">'+esc(c.nom)+'</span>':''}<span class="pj-badge">${esc(c.statut||'nouveau')}</span>
      <div class="l">${liens(c)||'<span class="aide">Pas de coordonnées.</span>'}</div>
      <label class="c"><input type="checkbox" data-k="${c.id}" data-f="paye" ${c.paye?'checked':''}> Payé</label><label class="c"><input type="checkbox" data-k="${c.id}" data-f="relancer" ${c.relancer?'checked':''}> À relancer</label>
      ${c.notes.length?`<div class="txt">${c.notes.slice(-3).map(n=>'• '+esc(n.de)+' : '+esc(n.texte)).join('\n')}</div>`:''}<div class="aide" style="margin:6px 0 0">Trouvé par ${esc(c.de)} · ${quand(c.cree)}</div></div>`).join('')||'<p class="doux">Aucun contact pour l\'instant.</p>');
    if(o==='relancer'){const ms=p.echanges.filter(m=>m.relancer);if(ms.length)corps+='<h3>Échanges à relancer</h3>'+ms.map(carteEchange).join('')}
  }
  if(o==='echanges')corps=p.echanges.map(carteEchange).join('')||'<p class="doux">Aucun mail, réponse ou discussion pour l\'instant.</p>';
  if(o==='creations')corps=p.creations.length?'<div class="pj-cr" id="pjCr">'+p.creations.map((c,i)=>`<div class="cr" data-c="${c.id}"><div class="ap" data-v="${c.id}">${ICONES[c.genre]||'📄'}</div><div class="tt">${i===0?'<span class="pj-badge n" style="margin:0 4px 0 0">Nouveau</span>':''}${esc(LIB_GENRE[c.genre]||c.genre)} · ${esc(c.titre)}</div><div class="rang" style="padding:0 8px 8px"><button class="btn mini p" data-a="voir" data-c="${c.id}">${c.genre==='site'?'🌐 Voir le site':'👁 Voir'}</button><button class="btn mini" data-a="dl" data-c="${c.id}">⬇</button></div></div>`).join('')+'</div>':'<p class="doux">Aucune création pour l\'instant : sites, cartes de visite et flyers apparaîtront ici.</p>';
  el.innerHTML=`<div style="display:flex;justify-content:flex-end"><button class="btn mini" id="pjRet">← Projets</button></div><h1 style="margin-top:10px">${typeDe(p.type).e} ${esc(p.nom)}</h1><p class="aide" style="margin:2px 0">${esc(p.resume||p.prompt)}</p>
  <div class="pj-onglets">${ongl.map(([k,l])=>`<span class="choix ${o===k?'on':''}" data-o="${k}">${l}</span>`).join('')}</div>${corps}`;
  $('#pjRet',el).onclick=()=>aller({nom:'liste'});
  $$('.pj-onglets .choix',el).forEach(c=>c.onclick=()=>{ECRAN.onglet=c.dataset.o;rendre()});
  $$('.pj-a',el).forEach(a=>a.onclick=()=>ouvrirLien(a.dataset.l));
  $$('input[data-k]',el).forEach(i=>i.onchange=()=>{majP(p.id,x=>{const c=x.contacts.find(y=>y.id===i.dataset.k);if(c){c[i.dataset.f]=i.checked;if(i.dataset.f==='paye'&&i.checked){c.statut='client';c.relancer=false}}});rendre()});
  $$('input[data-m]',el).forEach(i=>i.onchange=()=>{majP(p.id,x=>{const m=x.echanges.find(y=>y.id===i.dataset.m);if(m)m.relancer=i.checked});rendre()});
  $$('[data-copie]',el).forEach(b=>b.onclick=()=>{const m=p.echanges.find(y=>y.id===b.dataset.copie);if(m&&navigator.clipboard)navigator.clipboard.writeText(m.texte).then(()=>toast('✓ Texte copié.'),()=>{})});
  /* aperçus des créations HTML, puis ouverture plein écran, cliquable et opérationnelle */
  $$('.pj-cr .ap',el).forEach(async d=>{const c=await BD.lire(d.dataset.v);if(!c)return;
    if(c.type==='image'){d.innerHTML=`<img src="${urlDe(c.blob)}" alt="">`;return}
    if((c.type==='code'||c.type==='app')&&/html?$/.test((c.meta&&c.meta.ext)||'html')){const f=document.createElement('iframe');f.setAttribute('sandbox','');f.srcdoc=await c.blob.text();d.innerHTML='';d.appendChild(f)}});
  el.onclick=async e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
    if(a==='voir'||a==='dl'){const c=await BD.lire(b.dataset.c);if(!c)return toast('Création introuvable sur ce téléphone.');if(a==='voir')visualiser(c);else sauverCreation(c)}
    if(a==='ajk')ajouterContact(p.id)};
}
function carteEchange(m){
  const G={mail:'✉️ Mail',reponse:'↩️ Réponse',discussion:'💬 Discussion',brouillon:'📝 Mail à valider'};
  const mail=/@/.test(m.a)?`mailto:${encodeURIComponent(m.a)}?subject=${encodeURIComponent(m.sujet||'')}&body=${encodeURIComponent(m.texte.slice(0,1800))}`:'';
  return `<div class="pj-k ${m.relancer?'rel':''}"><b>${G[m.genre]||'✉️ '+esc(m.genre)}</b>${m.sujet?' · '+esc(m.sujet):''}<div class="aide" style="margin:3px 0">${esc(m.de)}${m.a?' → '+esc(m.a):''} · ${quand(m.quand)}</div>
  <div class="txt">${esc(m.texte)}</div><div class="l">${mail?`<span class="pj-a" data-l="${esc(mail)}">${m.genre==='brouillon'?'✉️ Relire et envoyer':'✉️ Répondre'}</span>`:''}<span class="pj-a" data-copie="${m.id}">📋 Copier</span></div>
  <label class="c"><input type="checkbox" data-m="${m.id}" ${m.relancer?'checked':''}> À relancer</label></div>`;
}
function ajouterContact(id){
  libre(`<h2>Nouveau contact</h2>${['entreprise:Entreprise','nom:Nom','tel:Téléphone','email:E-mail','site:Site internet'].map(x=>{const[k,l]=x.split(':');return `<div class="champ"><label>${l}</label><input type="text" data-k="${k}"></div>`}).join('')}<button class="btn p" id="pjKok">Ajouter</button>`,r=>{
    $('#pjKok',r).onclick=()=>{const v={};$$('input[data-k]',r).forEach(i=>v[i.dataset.k]=i.value.trim());if(!v.nom&&!v.entreprise)return toast('Un nom ou une entreprise, au moins.');
      majP(id,p=>p.contacts.unshift(Object.assign({id:uid('k'),statut:'nouveau',paye:false,relancer:false,notes:[],de:'Moi',cree:Date.now()},v)));fermerTout();rendre()}});
}

/* ═══ ONGLET + DÉMARRAGE ═══════════════════════════════════════════════════ */
const nav=document.querySelector('nav.tabs');
if(nav&&!nav.querySelector('[data-v="projets"]')){const b=document.createElement('button');b.dataset.v='projets';b.innerHTML='<span>📁</span>Projets';
  const ref=nav.querySelector('[data-v="agents"]');nav.insertBefore(b,ref||null);b.onclick=()=>changerVue('projets')}
window.VUES=window.VUES||{};window.VUES.projets=()=>{if(ECRAN.nom==='liste'||!ECRAN.nom)ECRAN={nom:'liste',type:ECRAN.type,prompt:ECRAN.prompt};rendre()};

/* Au démarrage : Clipia propose les sortes de projets. */
function proposerTypes(){
  libre(`<h2>Quel projet lançons-nous ?</h2><p class="doux">Choisis une sorte de projet : Clipia monte l'équipe d'agents qui va avec.</p>
  <div class="pj-types">${TYPES.map(x=>`<div class="pj-t" data-t="${x.id}"><i>${x.e}</i>${esc(x.nom)}</div>`).join('')}</div>
  <button class="btn" id="pjPlusTard">Plus tard</button>`,r=>{
    $$('.pj-t',r).forEach(c=>c.onclick=()=>{fermerTout();ouvrirType(c.dataset.t)});
    $('#pjPlusTard',r).onclick=()=>fermerTout()});
}
/* Plus de feuille par-dessus le visage de Clipia au démarrage : l'écran d'accueil affiche lui-même
   les sortes de projets sous le visage (Projets.types) et ouvre le bon formulaire avec Projets.ouvrir(id). */
function ouvrirType(t,prompt){ECRAN={nom:'liste',type:typeDe(t).id,prompt:prompt!=null?prompt:typeDe(t).ex};changerVue('projets');setTimeout(()=>{const z=$('#pjPrompt');if(z){z.focus();z.select()}},300)}
/* Accueil : les sortes de projets en bandeau SOUS le visage de Clipia, au-dessus de la discussion
   (la discussion avec import de fichiers est ajoutée ensuite par fenetres.js, à la suite). */
css.textContent+=`
#accProjets{flex:none;pointer-events:auto;display:flex;gap:8px;overflow-x:auto;padding:6px 12px 10px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
#accProjets::-webkit-scrollbar{display:none}
#accProjets .pjx{flex:none;display:flex;align-items:center;gap:6px;padding:8px 13px;border-radius:99px;border:1px solid var(--bord);background:#0b0e2ae6;color:#fff;font:inherit;font-size:13px;cursor:pointer;white-space:nowrap}
#accProjets .pjx i{font-style:normal;font-size:16px}
#accProjets .pjx.p{background:var(--grad);border-color:transparent}`;
(()=>{const acc=document.getElementById('v-accueil');if(!acc||document.getElementById('accProjets'))return;
  const d=document.createElement('div');d.id='accProjets';d.setAttribute('aria-label','Lancer un projet');
  d.innerHTML='<button class="pjx p" data-t=""><i>📁</i>Nouveau projet</button>'+TYPES.map(x=>`<button class="pjx" data-t="${x.id}"><i>${x.e}</i>${esc(x.nom)}</button>`).join('');
  const haut=acc.querySelector('.haut');if(haut)haut.after(d);else acc.prepend(d);
  d.onclick=e=>{const b=e.target.closest('.pjx');if(!b)return;if(b.dataset.t)ouvrirType(b.dataset.t);else{ECRAN={nom:'liste'};changerVue('projets')}}})();
window.Projets={types:TYPES.map(({id,e,nom,desc,ex})=>({id,emoji:e,nom,desc,exemple:ex})),ouvrir:ouvrirType,proposerTypes,lancerCycle,liste:PL};
setTimeout(()=>{try{verifierPlanning()}catch(e){}},6000);
setInterval(()=>{if(!document.hidden)try{verifierPlanning()}catch(e){}},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(()=>{try{verifierPlanning()}catch(e){}},2000)});
})();
