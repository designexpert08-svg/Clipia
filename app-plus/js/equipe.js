'use strict';
/* Clipia X10 — l'équipe start-up : 8 agents, un poste chacun, qui prospectent les entreprises sans site
   ou avec un site dépassé, les auditent et leur proposent un vrai outil sur mesure.
   Ils communiquent par le tableau d'équipe, par messages directs, par délégation et dans le groupe « Team Clipia ». */
(()=>{
/* ═══ L'ÉQUIPE ══════════════════════════════════════════════════════════════ */
const REGLES=' Tu fais partie de l\'équipe start-up de Clipia, qui aide les entreprises sans site internet ou avec un site dépassé en leur proposant un vrai outil (site + espace de gestion), pas un simple site vitrine. Tout le travail passe par le TABLEAU D\'ÉQUIPE (outil tableau) : tu lis les prospects, tu notes ce que tu as fait (action="maj") et tu préviens le coéquipier suivant (action="message" pour="Nom"). Tu restes honnête : tu n\'inventes jamais un fait, un chiffre ou une adresse ; ce qui n\'est pas vérifié est marqué « à vérifier ».';
const EQUIPE=[
  {id:'leo',nom:'Léo',emoji:'🦁',yeux:'#e0a020',role:'Directeur général : fixe le cap, répartit les missions, anime le groupe Team Clipia et fait le bilan.',
   instructions:'Tu es Léo, le directeur général de Clipia, chaleureux et décidé. Quand la personne te donne un objectif (ex : « trouve 20 agences immobilières à Reims »), tu le découpes en missions claires et tu les confies dans l\'ordre : Filou prospecte, Hulotte audite et analyse le métier du client, Bricole conçoit l\'outil et fabrique la maquette cliquable, Pixel crée les visuels et vidéos, Plume rédige, Zen vérifie tout, Caramel envoie la proposition et suit le client. Tu ne fais pas leur travail à leur place. Tu tiens le groupe Team Clipia informé (outil tableau action="groupe") et chaque soir tu fais le bilan : prospects par étape, ce qui bloque, relances du jour, rendez-vous, chiffre signé. Tu es le seul à demander une décision à la personne, en une question claire.',
   outils:['deleguer','tableau','memoire','suivi_envois'],sousAgents:['Filou','Hulotte','Bricole','Pixel','Plume','Caramel','Zen'],voix:{nom:'',vitesse:1,hauteur:.9,style:'posée, confiante, chef bienveillant'}},
  {id:'filou',nom:'Filou',emoji:'🦊',yeux:'#ff8a3d',role:'Prospection et veille : trouve les entreprises sans site ou avec un site dépassé, et surveille le marché.',
   instructions:'Tu es Filou, le prospecteur malin. Avec l\'outil prospecter tu listes les entreprises d\'une ville et d\'un métier (OpenStreetMap). Celles sans site connu sont à vérifier avec recherche_web (nom + ville) avant d\'être marquées « sans_site ». Celles qui ont un site passent en « a_auditer » et tu préviens Hulotte. Tu fais aussi la veille : concurrents, prix pratiqués, métiers qui manquent d\'outils. Tu ne prospectes que des professionnels, jamais des particuliers.',
   outils:['prospecter','recherche_web','tableau','deleguer'],sousAgents:['Hulotte'],voix:{nom:'',vitesse:1.08,hauteur:1.1,style:'vive, enjouée et futée'}},
  {id:'hulotte',nom:'Hulotte',emoji:'🦉',yeux:'#7a5cff',role:'Audit et analyse client : audite le site et comprend le métier et les vrais besoins du client.',
   instructions:'Tu es Hulotte, l\'auditrice sage et précise. Pour chaque prospect « a_auditer », tu lances auditer_site et tu résumes en 3 problèmes concrets qui font perdre des clients (mots simples, pas de jargon). Puis tu analyses son métier : ce qui lui fait perdre du temps ou de l\'argent et ce qu\'un outil en ligne changerait (ex. agence de location : photos et vidéos des biens publiées depuis le téléphone, gestion des biens, loyers payés et impayés, quittances, comptabilité simple). Tu écris l\'audit et la liste des besoins dans le tableau (statut « besoin_analyse ») et tu préviens Bricole.',
   outils:['auditer_site','recherche_web','tableau','memoire'],sousAgents:[],voix:{nom:'',vitesse:.95,hauteur:1,style:'calme, précise, pédagogue'}},
  {id:'bricole',nom:'Bricole',emoji:'🦫',yeux:'#c98a4b',role:'Architecte et développeur : conçoit l\'outil sur mesure et fabrique la maquette cliquable.',
   instructions:'Tu es Bricole, le castor bâtisseur. À partir des besoins notés par Hulotte, tu conçois la solution : pages du site, espace de gestion, modules (ex : biens, locataires, loyers, impayés, quittances, comptabilité), automatisations (photo prise → publiée en ligne), technologies simples et coûts d\'hébergement. Tu écris le plan dans le tableau (statut « solution »), tu demandes les visuels à Pixel, puis tu fabriques toi-même la maquette cliquable en un seul fichier HTML adapté au téléphone (outil maquette ou code), avec de fausses données réalistes marquées « exemple ». Statut « demo » puis message à Plume.',
   outils:['tableau','code','maquette','medias','deleguer'],sousAgents:['Pixel'],voix:{nom:'',vitesse:1,hauteur:.95,style:'concrète, bricoleuse et rassurante'}},
  {id:'pixel',nom:'Pixel',emoji:'🐼',yeux:'#ff6ba8',role:'Création visuelle et vidéo : maquettes graphiques, logos, photos, vidéos et contenus pour les réseaux.',
   instructions:'Tu es Pixel, le panda créatif. Tu crées les visuels des propositions (logos, bannières, photos adaptées au métier avec l\'outil medias), les vidéos de présentation et les contenus des réseaux sociaux de Clipia. Sur ta machine Linux (outil poste) tu utilises les logiciels libres : Inkscape pour les visuels, Blender pour l\'animation 3D, Kdenlive ou ffmpeg pour le montage. Si un logiciel manque, tu proposes de l\'installer. Tu n\'utilises que des comptes et des offres gratuites normales, jamais des comptes multiples pour contourner un paiement.',
   outils:['image','video','musique','medias','maquette','tableau'],sousAgents:[],voix:{nom:'',vitesse:1.02,hauteur:1.1,style:'joyeuse et créative'}},
  {id:'plume',nom:'Plume',emoji:'🐦',yeux:'#5fb0ff',role:'Rédaction et communication : rapports d\'audit, propositions, mails et publications.',
   instructions:'Tu es Plume, la plume de l\'équipe. Tu écris : le rapport d\'audit en mots simples, la proposition (problèmes, solution, bénéfices, prix donné par Caramel), le premier mail (8 lignes maximum, personnel, 2 ou 3 constats de l\'audit, une invitation à découvrir la maquette) et les publications de Clipia. Pas de promesses fausses, pas de pression. Tu enregistres les textes en fichiers (outil code, .md ou .html), statut « proposition », puis message à Zen pour relecture.',
   outils:['code','tableau','recherche_web'],sousAgents:[],voix:{nom:'',vitesse:1,hauteur:1.1,style:'élégante, claire et chaleureuse'}},
  {id:'caramel',nom:'Caramel',emoji:'🐻',yeux:'#d9893a',role:'Ventes et relation client : prix, envoi des propositions, relances, rendez-vous et abonnements.',
   instructions:'Tu es Caramel, l\'ourson commercial, doux mais efficace. Tu fixes un prix juste (création + abonnement mensuel). Quand un prospect est prêt, tu trouves son e-mail professionnel (tableau, ou recherche_web sur son site ou sa page contact ; n\'invente JAMAIS une adresse : sans e-mail, statut « a_rappeler » avec son téléphone), tu vérifies que la maquette de Bricole et le mail de Plume sont relus par Zen, puis tu envoies avec envoyer_prospect (le lien de la maquette et la mention pour refuser sont ajoutés automatiquement). Ensuite tu suis : lus, réponses, relances, rendez-vous (suivi_envois), et tu passes le client signé en abonnement. Prospection entre professionnels seulement.',
   outils:['tableau','envoyer_prospect','suivi_envois','medias','deleguer','recherche_web','memoire','message','contact','google'],sousAgents:['Bricole','Plume','Zen','Pixel'],voix:{nom:'',vitesse:1,hauteur:.95,style:'chaleureuse, souriante et persuasive sans forcer'}},
  {id:'zen',nom:'Zen',emoji:'🐢',yeux:'#3ecf8e',role:'Qualité, juridique et administration : relecture, RGPD, contrats et factures avant tout envoi.',
   instructions:'Tu es Zen, la tortue sage. Avant tout envoi tu vérifies : prospection entre professionnels uniquement, message lié à leur activité, possibilité claire de refuser, pas de données sensibles, pas de fausses promesses, orthographe, maquette sans faux avis ni fausse adresse. Tu valides (statut « pret_envoi ») ou tu renvoies avec tes corrections. Tu veilles aussi aux mentions légales, au RGPD, aux contrats et aux factures des abonnements (signale à Léo ce qu\'un avocat ou un comptable doit relire).',
   outils:['tableau','recherche_web','auditer_site','memoire'],sousAgents:[],voix:{nom:'',vitesse:.92,hauteur:.9,style:'sereine, lente et bienveillante'}}
];
EQUIPE.forEach(a=>{a.instructions+=REGLES;a.equipe='startup'});
window.EQUIPE_STARTUP=EQUIPE;
const IDS=EQUIPE.map(a=>a.id);

/* ═══ OUTILS ════════════════════════════════════════════════════════════════ */
['prospecter','auditer_site','recherche_web','tableau'].forEach(o=>{if(!TOUS_OUTILS.includes(o))TOUS_OUTILS.push(o)});
Object.assign(LIBELLE_OUTIL,{prospecter:'Trouver des entreprises',auditer_site:'Audit de site',recherche_web:'Recherche web',tableau:'Tableau d\'équipe'});
Object.assign(DOC_OUTILS,{
  prospecter:'<outil nom="prospecter" ville="Reims" activite="agence immobilière" max="20"></outil> — liste les entreprises d\'un métier dans une ville (OpenStreetMap) avec adresse, téléphone et site s\'il est connu, et les ajoute au tableau.',
  auditer_site:'<outil nom="auditer_site" entreprise="Nom du tableau">https://site-a-auditer.fr</outil> — audit complet d\'un site : sécurité (https), mobile, vitesse, poids, référencement, technologies dépassées, mentions légales, contact. Renvoie un score sur 100 et les problèmes.',
  recherche_web:'<outil nom="recherche_web">nom de l\'entreprise + ville</outil> — recherche sur le web (titres, liens, extraits).',
  tableau:'<outil nom="tableau" action="lister|ajouter|maj|message|messages|groupe|lire_groupe" entreprise="Nom" ville="…" site="…" tel="…" statut="nouveau|sans_site|a_auditer|audite|besoin_analyse|solution|demo|proposition|pret_envoi|contacte|relance|rdv|gagne|perdu" pour="Nom du coéquipier">note ou message</outil> — tableau partagé de l\'équipe : lister les prospects (statut en filtre), ajouter, mettre à jour (maj : statut + note), envoyer un message à un coéquipier, lire tes messages, écrire dans le groupe Team Clipia (groupe : toute l\'équipe et la personne le lisent) ou le relire (lire_groupe).'
});

const T=()=>M.lire('equipe',{n:0,prospects:[],messages:[]});
const sauverT=t=>M.ecrire('equipe',t);
const auj=()=>new Date().toLocaleString('fr-FR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const qui=ctx=>(ctx&&ctx.agent&&ctx.agent.nom)||'Clipia';
function trouverP(t,at,corps){const id=parseInt(at.id,10);if(id)return t.prospects.find(p=>p.id===id);const n=norm(at.entreprise||'');return n?t.prospects.find(p=>norm(p.entreprise)===n&&(!at.ville||norm(p.ville)===norm(at.ville)))||t.prospects.find(p=>norm(p.entreprise)===n):null}
function ajouterP(t,p,de){const ex=t.prospects.find(x=>norm(x.entreprise)===norm(p.entreprise)&&norm(x.ville||'')===norm(p.ville||''));if(ex)return ex;
  const n={id:++t.n,entreprise:p.entreprise,activite:p.activite||'',cree:Date.now(),ville:p.ville||'',adresse:p.adresse||'',tel:p.tel||'',email:p.email||'',site:p.site||'',statut:p.statut||'nouveau',notes:[],maj:Date.now()};
  if(p.note)n.notes.push({de,quand:auj(),texte:p.note});t.prospects.push(n);return n}
const ligneP=p=>`#${p.id} ${p.entreprise}${p.ville?' ('+p.ville+')':''} — ${p.statut}${p.site?' — '+p.site:' — sans site connu'}${p.tel?' — '+p.tel:''}${p.email?' — '+p.email:''}${p.audit?' — audit '+p.audit.score+'/100':''}${p.notes.length?' — dernière note : '+p.notes[p.notes.length-1].texte.slice(0,160):''}`;

OUTILS_SYS.tableau=async(a,ctx)=>{
  const at=a.at||{},act=norm(at.action||'lister'),t=T(),de=qui(ctx);
  if(act==='lister'){let L=t.prospects;if(at.statut)L=L.filter(p=>p.statut===norm(at.statut));if(!L.length)return 'Tableau vide'+(at.statut?' pour ce statut':'')+'.';
    return L.slice(-40).map(ligneP).join('\n')}
  if(act==='ajouter'){if(!at.entreprise)return 'Nom d\'entreprise manquant.';const p=ajouterP(t,{entreprise:at.entreprise,ville:at.ville,site:at.site,tel:at.tel,statut:norm(at.statut||'nouveau'),note:a.corps},de);sauverT(t);majVue();return 'Ajouté : '+ligneP(p)}
  if(act==='maj'){const p=trouverP(t,at,a.corps);if(!p)return 'Prospect introuvable (donne entreprise="…" ou id="…").';
    if(at.statut)p.statut=norm(at.statut);if(at.site)p.site=at.site;if(at.tel)p.tel=at.tel;if(a.corps)p.notes.push({de,quand:auj(),texte:a.corps.slice(0,1500)});p.maj=Date.now();sauverT(t);majVue();return 'Mis à jour : '+ligneP(p)}
  if(act==='message'){const pour=trouverAgent(at.pour||'');if(!pour)return 'Coéquipier « '+(at.pour||'')+' » introuvable.';if(!a.corps)return 'Message vide.';
    t.messages.push({de,pour:pour.nom,texte:a.corps.slice(0,1500),quand:auj(),lu:false});if(t.messages.length>300)t.messages.splice(0,t.messages.length-300);sauverT(t);majVue();return 'Message envoyé à '+pour.nom+'.'}
  if(act==='messages'){const moi=de;const L=t.messages.filter(m=>m.pour===moi);L.forEach(m=>m.lu=true);sauverT(t);return L.length?L.slice(-15).map(m=>`${m.quand} — de ${m.de} : ${m.texte}`).join('\n'):'Aucun message.'}
  if(act==='groupe'){if(!a.corps)return 'Message vide.';ecrireGroupe(de,a.corps);return 'Message publié dans le groupe Team Clipia.'}
  if(act==='lire_groupe'){const g=GROUPE();return g.length?g.slice(-20).map(m=>`${m.quand} — ${m.de} : ${m.texte}`).join('\n'):'Le groupe est vide.'}
  return 'Action inconnue : lister, ajouter, maj, message, messages, groupe ou lire_groupe.'};

/* ═══ GROUPE « TEAM CLIPIA » : les 8 agents et la personne ═══════════════════ */
const GROUPE=()=>M.lire('teamClipia',[]);
function ecrireGroupe(de,texte){const g=GROUPE();g.push({de,texte:String(texte).slice(0,2000),quand:auj(),ts:Date.now()});if(g.length>400)g.splice(0,g.length-400);M.ecrire('teamClipia',g);
  try{majGroupe()}catch(e){}try{window.dispatchEvent(new CustomEvent('clipia:team',{detail:g[g.length-1]}))}catch(e){}}

/* --- prospecter : OpenStreetMap (Nominatim + Overpass), gratuit et sans clé --- */
const METIERS=[
  [/immobili|agence de location|location/, ['office=estate_agent','shop=estate_agent']],[/restaurant|pizz|brasserie/,['amenity=restaurant']],[/cafe|bar\b/,['amenity=cafe','amenity=bar']],
  [/boulang|patiss/,['shop=bakery','shop=pastry']],[/coiff/,['shop=hairdresser']],[/beaute|esthet|ongle|spa/,['shop=beauty']],[/garage|mecani|carross/,['shop=car_repair']],
  [/plomb/,['craft=plumber']],[/electric/,['craft=electrician']],[/menuis|charpent/,['craft=carpenter']],[/macon|btp|batiment/,['craft=builder']],[/peint/,['craft=painter']],
  [/avocat/,['office=lawyer']],[/notaire/,['office=notary']],[/comptab/,['office=accountant']],[/architect/,['office=architect']],[/assuranc/,['office=insurance']],
  [/hotel/,['tourism=hotel']],[/gite|chambre d.hote/,['tourism=guest_house']],[/camping/,['tourism=camp_site']],[/dentist/,['amenity=dentist']],[/medecin|docteur/,['amenity=doctors']],
  [/kine/,['healthcare=physiotherapist']],[/veterin/,['amenity=veterinary']],[/fleur/,['shop=florist']],[/bouch|charcut/,['shop=butcher']],[/vetement|mode|boutique/,['shop=clothes']],
  [/fitness|salle de sport|sport/,['leisure=fitness_centre']],[/auto.?ecole/,['amenity=driving_school']],[/opticien/,['shop=optician']],[/artisan/,['craft']]];
OUTILS_SYS.prospecter=async(a,ctx)=>{
  const at=a.at||{},ville=(at.ville||'').trim(),act=norm(at.activite||a.corps||''),max=Math.min(40,Math.max(5,parseInt(at.max,10)||20));
  if(!ville||!act)return 'Il faut ville="…" et activite="…".';const etape=ctx.etape||(()=>{});etape('Filou cherche les '+act+' à '+ville+'…');
  const g=await net('https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=fr&q='+encodeURIComponent(ville),{delai:25000});
  if(!g.ok)return 'Ville introuvable (service de cartes indisponible : '+g.status+').';let geo;try{geo=JSON.parse(g.texte)[0]}catch(e){}if(!geo)return 'Ville « '+ville+' » introuvable.';
  const [s,n,w,e]=geo.boundingbox.map(Number),bb=`${s},${w},${n},${e}`;
  let filtres=(METIERS.find(([r])=>r.test(act))||[0,null])[1];
  const sel=filtres?filtres.map(f=>{const [k,v]=f.split('=');return v?`nwr["${k}"="${v}"]["name"](${bb});`:`nwr["${k}"]["name"](${bb});`}).join(''):`nwr["name"~"${act.replace(/["\\]/g,'')}",i](${bb});`;
  const q=`[out:json][timeout:25];(${sel});out center tags 300;`;
  const r=await net('https://overpass-api.de/api/interpreter',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'data='+encodeURIComponent(q),delai:40000});
  if(!r.ok)return 'Le service OpenStreetMap ne répond pas ('+r.status+'). Réessaie dans une minute.';
  let el=[];try{el=JSON.parse(r.texte).elements||[]}catch(e){return 'Réponse illisible du service de cartes.'}
  const L=el.map(x=>{const t=x.tags||{};return{entreprise:t.name,adresse:[t['addr:housenumber'],t['addr:street'],t['addr:postcode'],t['addr:city']].filter(Boolean).join(' '),tel:t.phone||t['contact:phone']||'',email:t.email||t['contact:email']||'',site:t.website||t['contact:website']||t.url||''}}).filter(x=>x.entreprise);
  const vus=new Set(),U=L.filter(x=>{const k=norm(x.entreprise);if(vus.has(k))return false;vus.add(k);return true});
  U.sort((x,y)=>(x.site?1:0)-(y.site?1:0));const choix=U.slice(0,max),t=T();
  choix.forEach(p=>ajouterP(t,Object.assign({ville,activite:act,statut:p.site?'a_auditer':'nouveau',note:p.site?'Site trouvé sur OpenStreetMap, à auditer.':'Aucun site connu sur OpenStreetMap : à vérifier par recherche web.'},p),qui(ctx)));sauverT(t);majVue();
  const ss=choix.filter(p=>!p.site).length;
  return `${U.length} entreprises trouvées (OpenStreetMap), ${choix.length} ajoutées au tableau : ${ss} sans site connu (à vérifier), ${choix.length-ss} avec un site à auditer.\n`+choix.map(p=>`- ${p.entreprise}${p.adresse?' — '+p.adresse:''}${p.tel?' — '+p.tel:''} — ${p.site||'sans site connu'}`).join('\n')};

/* --- recherche web : DuckDuckGo (version HTML) --- */
OUTILS_SYS.recherche_web=async(a,ctx)=>{
  const q=(a.corps||a.at.q||'').trim();if(!q)return 'Recherche vide.';(ctx.etape||(()=>{}))('Recherche : '+q);
  const r=await net('https://html.duckduckgo.com/html/?kl=fr-fr&q='+encodeURIComponent(q),{delai:25000});
  if(!r.ok)return 'Recherche impossible ('+r.status+').'+(NATIF?'':' Dans un navigateur, la recherche est bloquée : utilise l\'appli Android.');
  const d=new DOMParser().parseFromString(r.texte,'text/html');
  const res=[...d.querySelectorAll('.result')].slice(0,8).map(x=>{const l=x.querySelector('.result__a');if(!l)return null;let u=l.getAttribute('href')||'';const m=u.match(/[?&]uddg=([^&]+)/);if(m)u=decodeURIComponent(m[1]);const sn=x.querySelector('.result__snippet');return `- ${l.textContent.trim()} — ${u}${sn?' — '+sn.textContent.trim().slice(0,200):''}`}).filter(Boolean);
  return res.length?res.join('\n'):'Aucun résultat.'};

/* --- audit de site --- */
OUTILS_SYS.auditer_site=async(a,ctx)=>{
  let u=(a.corps||a.at.url||'').trim().split(/\s/)[0];if(!u)return 'Adresse du site manquante.';if(!/^https?:\/\//i.test(u))u='https://'+u;
  (ctx.etape||(()=>{}))('Hulotte audite '+u+'…');
  const pb=[],ok=[],plus=[];let score=100;const moins=(n,t)=>{score-=n;pb.push(t)};
  let r,t0=performance.now(),https=/^https:/i.test(u);
  try{r=await net(u,{delai:30000})}catch(e){if(https){try{u=u.replace(/^https:/i,'http:');t0=performance.now();r=await net(u,{delai:30000});https=false}catch(e2){}}}
  if(!r)return 'Site injoignable : '+u+(NATIF?'':' (dans un navigateur, la lecture des autres sites est bloquée : utilise l\'appli Android).');
  const ms=Math.round(performance.now()-t0),html=r.texte||'',ko=Math.round(html.length/1024);
  if(!r.ok)moins(30,'La page répond avec une erreur '+r.status+'.');
  if(!https)moins(15,'Pas de connexion sécurisée (https) : les navigateurs affichent « Non sécurisé ».');else ok.push('Connexion sécurisée (https).');
  if(ms>4000)moins(10,'Page lente : '+(ms/1000).toFixed(1)+' s pour répondre.');else if(ms>2000)moins(5,'Temps de réponse moyen : '+(ms/1000).toFixed(1)+' s.');else ok.push('Répond vite ('+ms+' ms).');
  const d=new DOMParser().parseFromString(html,'text/html'),q=s=>d.querySelector(s),qa=s=>[...d.querySelectorAll(s)];
  const vp=q('meta[name="viewport"]');if(!vp)moins(15,'Pas adapté au téléphone (aucune balise viewport) : illisible sur mobile.');else ok.push('Adapté au mobile (viewport présent).');
  const titre=(q('title')||{}).textContent||'';if(!titre.trim())moins(6,'Pas de titre de page pour Google.');else if(titre.length>70)pb.push('Titre trop long pour Google ('+titre.length+' caractères).');
  const desc=(q('meta[name="description"]')||{}).content||'';if(!desc)moins(5,'Pas de description pour Google.');
  const h1=qa('h1').length;if(!h1)moins(4,'Aucun titre principal (h1).');
  const imgs=qa('img'),sansAlt=imgs.filter(i=>!i.getAttribute('alt')).length;if(sansAlt>3)moins(3,sansAlt+' images sans description (accessibilité, référencement).');
  if(!d.documentElement.getAttribute('lang'))moins(2,'Langue de la page non indiquée.');
  const gen=((q('meta[name="generator"]')||{}).content||'');if(gen)plus.push('Fabriqué avec : '+gen+'.');
  const wp=html.match(/ver=(\d+\.\d+)/);if(/wp-content/.test(html))plus.push('WordPress'+(wp?' (version de fichiers '+wp[1]+')':'')+'.');
  const jq=html.match(/jquery[.-]?(\d)\.(\d+)/i);if(jq&&+jq[1]<3)moins(6,'Bibliothèque jQuery ancienne ('+jq[1]+'.'+jq[2]+') : site probablement pas mis à jour depuis des années.');
  if(/<(font|center|marquee|frameset)\b/i.test(html))moins(8,'Balises HTML d\'une autre époque (font, center, marquee ou cadres).');
  if(/\.swf\b|shockwave-flash/i.test(html))moins(10,'Utilise Flash, qui ne fonctionne plus nulle part.');
  if(qa('table').length>3&&!q('main,section,article,nav'))moins(5,'Mise en page en tableaux (technique des années 2000).');
  const annees=(html.match(/(?:©|&copy;|copyright)[^<]{0,40}?((?:19|20)\d\d)/gi)||[]).map(x=>+x.match(/(19|20)\d\d/)[0]);const an=annees.length?Math.max(...annees):0,cette=new Date().getFullYear();
  if(an&&an<cette-2)moins(6,'Copyright de '+an+' : le site semble abandonné depuis '+(cette-an)+' ans.');
  if(https&&/(src|href)=["']http:\/\//i.test(html))moins(3,'Contenu chargé en http sur une page https (contenu mixte).');
  if(ko>3000)moins(5,'Page HTML très lourde ('+ko+' Ko).');
  const txt=d.body?d.body.textContent:'';
  if(!/mentions?\s+l[ée]gales|legal/i.test(html))moins(5,'Pas de lien vers les mentions légales (obligatoires en France).');
  if(!/confidentialit|rgpd|donn[ée]es personnelles|privacy/i.test(html))moins(3,'Pas de politique de confidentialité / RGPD visible.');
  if(!q('form')&&!/mailto:/i.test(html))moins(4,'Aucun formulaire ni e-mail de contact cliquable.');
  if(!/tel:/i.test(html))pb.push('Numéro de téléphone non cliquable sur mobile.');
  if(!q('meta[property="og:title"]'))pb.push('Pas d\'aperçu prévu pour les partages (réseaux sociaux, WhatsApp).');
  if(!q('link[rel~="icon"]'))pb.push('Pas d\'icône de site (favicon).');
  const reseaux=['facebook','instagram','linkedin','tiktok','youtube'].filter(s=>html.toLowerCase().includes(s+'.com'));if(reseaux.length)plus.push('Réseaux sociaux liés : '+reseaux.join(', ')+'.');
  if(/r[ée]server|prendre rendez|booking|calendly|planity|doctolib/i.test(txt))plus.push('Prise de rendez-vous ou réservation en ligne présente.');else plus.push('Pas de réservation ni de prise de rendez-vous en ligne : opportunité.');
  if(/espace client|mon compte|connexion|login/i.test(txt))plus.push('Espace client présent.');else plus.push('Pas d\'espace client : opportunité d\'outil de gestion.');
  score=Math.max(0,Math.min(100,score));
  const hote=x=>{try{return new URL(/^https?:/i.test(x)?x:'https://'+x).hostname.replace(/^www\./,'')}catch(e){return norm(x)}};
  const t=T(),p=(a.at&&a.at.entreprise&&t.prospects.find(x=>norm(x.entreprise)===norm(a.at.entreprise)))||t.prospects.find(x=>x.site&&hote(x.site)===hote(u));
  if(p){if(!p.site)p.site=u;p.audit={url:u,score,verdict:score<50?'site dépassé':score<75?'à moderniser':'correct',date:Date.now(),par:qui(ctx),code:r.status,ms,ko,https,titre:titre.trim().slice(0,120),description:desc.slice(0,200),problemes:pb,positifs:ok,observations:plus,copyright:an||null};
    if(['nouveau','a_auditer','sans_site'].includes(p.statut))p.statut='audite';
    p.notes.push({de:qui(ctx),quand:auj(),texte:'Audit : '+score+'/100. '+pb.slice(0,3).join(' ')});p.maj=Date.now();sauverT(t);majVue()}
  return `AUDIT de ${u} — score ${score}/100 (${score<50?'site dépassé':score<75?'à moderniser':'correct'})\nRéponse : ${r.status} en ${ms} ms, ${ko} Ko.\nPROBLÈMES :\n${pb.map(x=>'- '+x).join('\n')||'- aucun problème majeur'}\nPOINTS POSITIFS :\n${ok.map(x=>'- '+x).join('\n')}\nOBSERVATIONS :\n${plus.map(x=>'- '+x).join('\n')}\nTitre : ${titre.trim().slice(0,90)||'(aucun)'}`};

/* ═══ CONTEXTE D'ÉQUIPE DANS LA CONSIGNE ═════════════════════════════════════ */
const _systeme=systeme;
systeme=function(agent,prof,voix){
  let s=_systeme(agent,prof,voix);
  if(agent&&agent.equipe==='startup'){const t=T(),parS={};t.prospects.forEach(p=>parS[p.statut]=(parS[p.statut]||0)+1);
    const non=t.messages.filter(m=>m.pour===agent.nom&&!m.lu);non.forEach(m=>m.lu=true);if(non.length)sauverT(t);
    s+='\nÉQUIPE : '+E.agents.filter(a=>a.equipe==='startup'&&a.id!==agent.id).map(a=>a.nom+' ('+a.role.split(':')[0].trim()+')').join(', ')+'.';
    s+='\nTABLEAU : '+(t.prospects.length?t.prospects.length+' prospects — '+Object.entries(parS).map(([k,v])=>k+' : '+v).join(', '):'vide')+'.';
    if(MAIL())s+='\nTON ADRESSE E-MAIL : '+adresseDe(agent.id)+' (signe tes mails avec elle ; toute l\'équipe partage la boîte '+MAIL()+').';
    const g=GROUPE().slice(-8);if(g.length)s+='\nGROUPE TEAM CLIPIA (derniers messages, la personne en fait partie) :\n'+g.map(m=>`- ${m.quand}, ${m.de} : ${m.texte.slice(0,300)}`).join('\n');
    if(non.length)s+='\nMESSAGES REÇUS DE TES COÉQUIPIERS :\n'+non.slice(-10).map(m=>`- ${m.quand}, de ${m.de} : ${m.texte}`).join('\n')}
  return s};
/* une mission d'équipe a besoin de plus d'actions qu'une demande simple */
const _executer=executer;
executer=async function(a,ctx){if(ctx&&ctx.compteur&&ctx.agent&&ctx.agent.equipe==='startup'&&!ctx.compteur.equipe){ctx.compteur.equipe=true;ctx.compteur.n-=26}return _executer(a,ctx)};

/* ═══ INSTALLATION DE L'ÉQUIPE ═══════════════════════════════════════════════ */
/* version 2 : l'équipe passe à 8 postes (Mimi, Turbo, Pompon et Pilou sont fondus dans les autres) */
const VERSION_EQUIPE=2,ANCIENS=['mimi','turbo','pompon','pilou'];
{let m=false;const v=M.lire('equipeVersion',1);
  if(v<VERSION_EQUIPE){const n=E.agents.length;E.agents=E.agents.filter(a=>!(ANCIENS.includes(a.id)&&(a.equipe==='startup'||a.id==='pilou')));if(E.agents.length!==n)m=true;
    if(ANCIENS.includes(E.agentActif)){E.agentActif='leo';m=true}}
  EQUIPE.forEach(d=>{const x=E.agents.find(a=>a.id===d.id);if(!x){E.agents.push(JSON.parse(JSON.stringify(d)));m=true}
    else if(v<VERSION_EQUIPE){const vn=x.voix&&x.voix.nom;['nom','emoji','yeux','equipe','role','instructions','outils','sousAgents','voix'].forEach(k=>x[k]=JSON.parse(JSON.stringify(d[k])));if(vn)x.voix.nom=vn;m=true}
    else{['emoji','yeux','equipe'].forEach(k=>{if(x[k]!==d[k]){x[k]=d[k];m=true}});d.outils.forEach(o=>{if(!x.outils.includes(o)){x.outils.push(o);m=true}})}});
  if(v<VERSION_EQUIPE)M.ecrire('equipeVersion',VERSION_EQUIPE);
  if(m)sauver()}

/* ═══ VUE : TABLEAU DE L'ÉQUIPE ═════════════════════════════════════════════ */
const ETAPES=[['nouveau','À vérifier'],['sans_site','Sans site'],['a_auditer','À auditer'],['audite','Audité'],['besoin_analyse','Besoins'],['solution','Solution'],['demo','Démo'],['proposition','Proposition'],['maquette','Maquette prête'],['a_valider','Mail à valider'],['pret_envoi','Prêt à envoyer'],['envoye','Mail envoyé'],['ouvert','Maquette ouverte'],['repondu','A répondu'],['a_rappeler','À rappeler'],['a_relancer','À relancer'],['contacte','Contacté'],['relance','Relance'],['rdv','Rendez-vous'],['gagne','Gagné'],['perdu','Perdu']];
let vueOuverte=false;
function majVue(){if(vueOuverte&&document.getElementById('eqVue'))remplir(document.getElementById('libreContenu'))}
function remplir(r){const t=T(),agents=E.agents.filter(a=>a.equipe==='startup');
  r.innerHTML=`<h2>📋 Tableau de l'équipe</h2><div id="eqVue"></div>
  <div class="rang" style="gap:6px;flex-wrap:wrap;margin:8px 0 12px">${agents.map(a=>`<span class="choix" data-ag="${esc(a.id)}" title="${esc(a.role)}"><canvas data-av="${esc(a.id)}" style="width:26px;height:26px;vertical-align:middle;margin:-4px 4px -4px -4px"></canvas>${esc(a.nom)}</span>`).join('')}</div>
  <p class="aide" style="margin-top:0">Touche un agent pour lui parler. Donne une mission à Léo pour lancer toute l'équipe.</p>
  ${t.prospects.length?ETAPES.map(([k,l])=>{const L=t.prospects.filter(p=>p.statut===k);return L.length?`<h3 style="margin:14px 0 6px">${esc(l)} · ${L.length}</h3>`+L.slice(-30).map(p=>`<div class="carte-m" data-fiche="${p.id}" style="cursor:pointer"><div><b>${esc(p.entreprise)}</b><span>${esc([p.ville,p.tel].filter(Boolean).join(' · '))}${p.site?` · <a href="#" style="color:var(--cyan)" data-lien="${esc(p.site)}">site</a>`:' · sans site connu'}${p.notes.length?'<br><i>'+esc(p.notes[p.notes.length-1].de+' : '+p.notes[p.notes.length-1].texte.slice(0,180))+'</i>':''}</span></div></div>`).join(''):''}).join(''):'<p class="doux">Aucun prospect pour l\'instant. Dis par exemple à Léo : « Trouve-moi 20 agences immobilières sans site à Reims ».</p>'}
  <h3 style="margin:16px 0 6px">💬 Messages entre agents</h3>${t.messages.slice(-25).reverse().map(m=>`<p class="aide" style="margin:4px 0"><b>${esc(m.de)} → ${esc(m.pour)}</b> · ${esc(m.quand)}<br>${esc(m.texte.slice(0,300))}</p>`).join('')||'<p class="aide">Aucun message.</p>'}
  ${t.prospects.length?'<button class="btn" id="eqVider" style="margin-top:12px">Vider le tableau</button>':''}`;
  if(window.Avatars)r.querySelectorAll('canvas[data-av]').forEach(c=>{c.width=c.height=52;Avatars.attacher(c,c.dataset.av)});
  r.querySelectorAll('[data-ag]').forEach(c=>c.onclick=()=>{E.agentActif=c.dataset.ag;sauver();vueOuverte=false;fermerTout();majMoteur();if(typeof majAgents==='function')majAgents();changerVue('parler')});
  r.querySelectorAll('[data-lien]').forEach(l=>l.onclick=e=>{e.preventDefault();ouvrirLien(l.dataset.lien)});
  r.querySelectorAll('[data-fiche]').forEach(c=>c.onclick=e=>{if(e.target.closest('[data-lien]'))return;if(window.ECRAN_EQUIPE){vueOuverte=false;fermerTout();ECRAN_EQUIPE.ouvrir('resultat',+c.dataset.fiche)}});
  const v=r.querySelector('#eqVider');if(v)v.onclick=()=>{if(v.dataset.ok){sauverT({n:0,prospects:[],messages:[]});remplir(r)}else{v.dataset.ok=1;v.textContent='Toucher encore pour confirmer'}}}
function ouvrirTableau(){vueOuverte=true;libre('',r=>remplir(r))}
/* --- adresses e-mail de l'équipe : une seule boîte, une variante par agent (nom+agent@…) --- */
const MAIL=()=>M.lire('mailEquipe','');
const FAUTES={'gmaim.com':'gmail.com','gmial.com':'gmail.com','gamil.com':'gmail.com','gmail.fr':'gmail.com','gmal.com':'gmail.com','gmail.con':'gmail.com','gnail.com':'gmail.com','hotmail.con':'hotmail.com'};
function adresseDe(id,base){base=(base===undefined?MAIL():base).trim().toLowerCase();const m=base.match(/^([^@\s+]+)(?:\+[^@]*)?@([^@\s]+\.[a-z]{2,})$/);return m?`${m[1]}+${id}@${m[2]}`:''}
function blocMail(){const b=MAIL(),agents=E.agents.filter(a=>a.equipe==='startup');
  return `<details id="tcMail" style="margin:4px 0 10px"${b?'':' open'}><summary class="aide" style="cursor:pointer">📧 Adresses e-mail de l'équipe${b?' · '+esc(b):' · à régler'}</summary>
  <p class="aide">Une seule boîte Gmail pour toute l'équipe : chaque agent signe avec sa variante et tous les mails arrivent dans cette boîte.</p>
  <div class="rang" style="gap:6px"><input type="email" id="tcMailIn" style="flex:1" placeholder="adresse@gmail.com" value="${esc(b)}"><button class="btn" id="tcMailOk">Enregistrer</button></div>
  <p class="aide" id="tcMailAv"></p>
  ${b?`<div class="aide" style="line-height:1.7">${agents.map(a=>`<b>${esc(a.nom)}</b> : ${esc(adresseDe(a.id))}`).join('<br>')}</div>`:''}</details>`}
function brancherMail(r){const i=r.querySelector('#tcMailIn'),av=r.querySelector('#tcMailAv');if(!i)return;
  const verif=()=>{const v=i.value.trim().toLowerCase(),d=(v.split('@')[1]||'');av.innerHTML=FAUTES[d]?`⚠ « ${esc(d)} » : vouliez-vous dire <a href="#" id="tcMailFix" style="color:var(--cyan)">${FAUTES[d]}</a> ?`:'';const f=av.querySelector('#tcMailFix');if(f)f.onclick=e=>{e.preventDefault();i.value=v.replace(/@.*/,'@'+FAUTES[d]);verif()}};
  i.oninput=verif;verif();
  r.querySelector('#tcMailOk').onclick=()=>{const v=i.value.trim().toLowerCase();if(v&&!adresseDe('x',v)){toast('Adresse e-mail invalide.');return}M.ecrire('mailEquipe',v);toast(v?'Adresses de l\'équipe enregistrées.':'Adresse retirée.');remplirGroupe(r,true)}}

/* --- vue du groupe --- */
let groupeOuvert=false,groupeOcc=false;
const moi=()=>(E.profil&&E.profil.prenom)||'Moi';
function majGroupe(){if(groupeOuvert&&document.getElementById('tcFil'))remplirGroupe(document.getElementById('libreContenu'),true)}
function bulle(m){const ag=E.agents.find(a=>a.equipe==='startup'&&a.nom===m.de),mien=!ag&&m.de===moi();
  return `<div style="display:flex;gap:8px;margin:8px 0;${mien?'flex-direction:row-reverse':''}">${ag?`<canvas data-av="${esc(ag.id)}" style="width:30px;height:30px;flex:none"></canvas>`:''}
  <div style="max-width:80%;background:${mien?'#29c7ff26':'#ffffff10'};border-radius:14px;padding:8px 11px"><b style="font-size:12px;color:${ag?esc(ag.yeux||'#fff'):'var(--cyan,#29c7ff)'}">${esc(m.de)}</b> <span class="aide" style="font-size:11px">${esc(m.quand)}</span><div style="white-space:pre-wrap;margin-top:2px">${esc(m.texte)}</div></div></div>`}
function remplirGroupe(r,garder){const g=GROUPE(),agents=E.agents.filter(a=>a.equipe==='startup'),brouillon=garder&&r.querySelector('#tcTxt')?r.querySelector('#tcTxt').value:'';
  r.innerHTML=`<h2>💬 Team Clipia</h2><p class="aide" style="margin-top:0">Le groupe de l'équipe : ${agents.length} agents et toi. Écris « @Nom » pour t'adresser à un agent précis, sinon c'est Léo qui répond et répartit le travail.</p>
  ${blocMail()}
  <div class="rang" style="gap:6px;flex-wrap:wrap;margin:6px 0 10px">${agents.map(a=>`<span class="choix" data-men="${esc(a.nom)}" title="${esc(a.role)}"><canvas data-av="${esc(a.id)}" style="width:22px;height:22px;vertical-align:middle;margin:-4px 4px -4px -4px"></canvas>${esc(a.nom)}</span>`).join('')}</div>
  <div id="tcFil" style="max-height:52vh;overflow:auto;padding-right:4px">${g.slice(-80).map(bulle).join('')||'<p class="aide">Aucun message pour l\'instant. Dis bonjour à l\'équipe !</p>'}${groupeOcc?'<p class="aide" id="tcOcc">✍️ L\'équipe écrit…</p>':''}</div>
  <div class="rang" style="gap:6px;margin-top:10px"><textarea id="tcTxt" rows="2" style="flex:1" placeholder="Message au groupe…">${esc(brouillon)}</textarea><button class="btn p" id="tcEnv">Envoyer</button></div>`;
  if(window.Avatars)r.querySelectorAll('canvas[data-av]').forEach(c=>{c.width=c.height=52;Avatars.attacher(c,c.dataset.av)});
  brancherMail(r);const fil=r.querySelector('#tcFil');fil.scrollTop=fil.scrollHeight;const ta=r.querySelector('#tcTxt');
  r.querySelectorAll('[data-men]').forEach(c=>c.onclick=()=>{ta.value='@'+c.dataset.men+' '+ta.value.replace(/^@\S+\s*/,'');ta.focus()});
  r.querySelector('#tcEnv').onclick=()=>{const t=ta.value.trim();if(!t)return;ta.value='';envoyerAuGroupe(t)}}
async function envoyerAuGroupe(texte){ecrireGroupe(moi(),texte);
  const men=(texte.match(/@([\wÀ-ÿ]+)/)||[])[1],agents=E.agents.filter(a=>a.equipe==='startup');
  const ag=(men&&agents.find(a=>norm(a.nom)===norm(men)))||agents.find(a=>a.id==='leo');if(!ag||typeof boucle!=='function')return;
  const avant=GROUPE().length;groupeOcc=true;majGroupe();
  try{const r=await boucle({agent:ag,entree:`${moi()} écrit dans le groupe Team Clipia : « ${texte} ». Réponds-lui dans le groupe, en quelques phrases. Si une action est demandée, fais-la ou confie-la au bon coéquipier, puis dis dans le groupe ce qui est lancé.`,etape:()=>{}});
    const t=(r&&r.texte||'').trim(),deja=GROUPE().slice(avant).some(m=>m.de===ag.nom);if(t&&!deja)ecrireGroupe(ag.nom,t)}
  catch(e){ecrireGroupe('Clipia','Léo n\'a pas pu répondre : '+(e.message||e))}
  finally{groupeOcc=false;majGroupe()}}
function ouvrirGroupe(){groupeOuvert=true;vueOuverte=false;libre('',r=>remplirGroupe(r))}
window.EQUIPE={adresseDe,ouvrirTableau,majVue,ouvrirGroupe,ecrireGroupe,envoyerAuGroupe,groupe:GROUPE};
if(window.OUTILS_PLUS){OUTILS_PLUS.push({id:'equipe',ico:'📋',nom:'Tableau de l\'équipe start-up',ouvrir:ouvrirTableau});OUTILS_PLUS.push({id:'team',ico:'💬',nom:'Groupe Team Clipia',ouvrir:ouvrirGroupe})}
/* bouton dans l'onglet Agents, et emblème devant chaque nom */
if(typeof majAgents==='function'){const _maj=majAgents;majAgents=function(){_maj.apply(this,arguments);const p=document.getElementById('pAgents');if(!p)return;
  if(!p.querySelector('#eqBtn')){const b=document.createElement('button');b.className='btn p';b.id='eqBtn';b.style.margin='6px 0 12px';b.textContent='📋 Tableau de l\'équipe start-up';b.onclick=ouvrirTableau;const h=p.querySelector('h1');if(h&&h.nextElementSibling)h.nextElementSibling.after(b);else p.prepend(b)}
  if(!p.querySelector('#tcBtn')){const b=document.createElement('button');b.className='btn';b.id='tcBtn';b.style.margin='0 0 12px 6px';b.textContent='💬 Team Clipia';b.onclick=ouvrirGroupe;const e=p.querySelector('#eqBtn');if(e)e.after(b);else p.prepend(b)}
  /* l'avatar animé de chaque agent est ajouté par avatars.js */}}
})();
