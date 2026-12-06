'use strict';
/* Clipia X10 — prospection de bout en bout :
   Pilou (agent d'envoi) reçoit les prospects audités, fait fabriquer une maquette HTML cliquable
   (photos et vidéos selon l'activité), fait rédiger le mail, le fait vérifier et l'envoie.
   + Missions lancées en parallèle (menu à gauche), Dashboard (graphiques, résultats, maquette
   telle que reçue par le client, nouvelles consignes), stratégie de prospection prête à lancer. */
(()=>{
const $q=(s,r=document)=>r.querySelector(s),$$q=(s,r=document)=>[...r.querySelectorAll(s)];
const T=()=>M.lire('equipe',{n:0,prospects:[],messages:[]}),sauverT=t=>M.ecrire('equipe',t);
const REG=()=>Object.assign({validation:true,signature:'',pexels:'',max:30,delaiRelance:4},M.lire('envoiReglages',{}));
const MISS=()=>M.lire('missions',[]),sauverM=l=>M.ecrire('missions',l.slice(-60));
const STATS=()=>M.lire('eqStats',{}),sauverS=s=>M.ecrire('eqStats',s);
const STOP=()=>M.lire('stopListe',[]);
const auj=()=>new Date().toLocaleString('fr-FR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const jour=d=>new Date(d).toISOString().slice(0,10);
const qui=ctx=>(ctx&&ctx.agent&&ctx.agent.nom)||'Clipia';
const idHex=()=>[...crypto.getRandomValues(new Uint8Array(9))].map(b=>b.toString(16).padStart(2,'0')).join('');
function trouverP(t,at){const id=parseInt(at.id,10);if(id)return t.prospects.find(p=>p.id===id);const n=norm(at.entreprise||at.prospect||'');return n?t.prospects.find(p=>norm(p.entreprise)===n)||t.prospects.find(p=>norm(p.entreprise).includes(n)):null}
const majTout=()=>{if(window.EQUIPE&&EQUIPE.ouvrirTableau&&document.getElementById('eqVue'))try{EQUIPE.majVue&&EQUIPE.majVue()}catch(e){}if(ECRAN.ouvert)ECRAN.rafraichir()};

/* ═══ PILOU, L'AGENT D'ENVOI ═════════════════════════════════════════════════ */
const STRATEGIE=`STRATÉGIE DE PROSPECTION CLIPIA (à suivre dans l'ordre, prospect par prospect) :
1. Filou trouve les entreprises (outil prospecter) : sans site, ou site dépassé.
2. Hulotte audite chaque site (auditer_site) ; sans site = opportunité directe.
3. Mimi analyse le métier : ce qui fait perdre du temps ou des clients (ex. agence de location : annonces, photos et vidéos publiées automatiquement, gestion des biens, loyers, impayés, comptabilité).
4. Bricole conçoit l'OUTIL (pas un simple site) : pages publiques + espace de gestion.
5. Pilou prend le relais : photos/vidéos (medias), maquette cliquable par Turbo (maquette), mail par Plume, relecture par Zen, envoi (envoyer_prospect).
6. Pompon suit : lus, réponses, à rappeler, à relancer.
Chaque étape est notée dans le tableau (statut + note) et le coéquipier suivant est prévenu.`;
const GUIDE_MAQUETTE=`MAQUETTE (outil maquette) : un seul fichier HTML complet, autonome, magnifique et crédible, comme un vrai site livré.
- Le vrai nom de l'entreprise, sa ville, son téléphone et son activité (jamais d'adresse ou d'avis inventés : textes d'exemple marqués « exemple »).
- Photos réalistes : uniquement les liens donnés par l'outil medias, en <img src> ou en fond (object-fit:cover). Une vidéo en arrière-plan du haut de page si l'outil en a donné une (<video autoplay muted loop playsinline>).
- Mobile d'abord, police system-ui, beaux dégradés, ombres douces, coins arrondis, animations légères au défilement.
- Cliquable : menu qui défile vers les sections, boutons d'action, onglets, et une démo de l'ESPACE DE GESTION adapté au métier (ex. location : biens, locataires, loyers payés / en retard, relances, tableau de bord avec chiffres d'exemple) en JavaScript simple dans la page.
- Un bandeau discret en bas : « Maquette réalisée pour <entreprise> — proposition ».
Écris : <outil nom="maquette" entreprise="Nom exact" titre="…"><!doctype html>…</outil>`;
const PILOU={id:'pilou',nom:'Pilou',emoji:'🐧',yeux:'#5ad1ff',couleur:'#dfe6ff',equipe:'startup',
  role:'Chargé d\'envoi : reçoit les prospects audités, fait préparer la maquette cliquable, rédige et envoie les mails.',
  instructions:`Tu es Pilou, le manchot facteur de l'équipe, précis et enthousiaste. Tu reçois les prospects prêts (audités, besoins et solution connus) et tu t'occupes de tout l'envoi :
1) Lis le tableau et les notes d'audit du prospect. Trouve son e-mail professionnel (tableau, ou recherche_web sur son site / page contact). N'invente JAMAIS une adresse : sans e-mail, mets le statut « a_rappeler » avec son téléphone.
2) Récupère 4 à 6 photos (et une vidéo si l'activité s'y prête) avec l'outil medias, adaptées à son métier.
3) Délègue à Turbo la maquette (donne-lui : entreprise, ville, téléphone, activité, problèmes de l'audit, solution de Bricole, liens des photos/vidéo). Turbo l'enregistre avec l'outil maquette.
4) Délègue à Plume le mail : court (8 lignes max), personnel, 2 ou 3 constats concrets de l'audit, le bénéfice principal, et une invitation à découvrir la maquette. Pas de pression, pas de fausse promesse.
5) Délègue à Zen la relecture. 6) Envoie avec envoyer_prospect. Le lien de la maquette et la mention de refus sont ajoutés automatiquement.
7) Note tout dans le tableau et préviens Pompon pour le suivi.`,
  outils:['tableau','medias','maquette','envoyer_prospect','deleguer','recherche_web','memoire'],sousAgents:['Turbo','Pixel','Plume','Zen'],
  voix:{nom:'',vitesse:1.05,hauteur:1.1,style:'vive, précise et joyeuse'}};
{let m=false;const x=E.agents.find(a=>a.id==='pilou');
  if(!x){const p=JSON.parse(JSON.stringify(PILOU));p.instructions+=' Tu fais partie de l\'équipe start-up de Clipia. Tout le travail passe par le tableau d\'équipe. Tu restes honnête : tu n\'inventes jamais un fait, un chiffre ou une adresse.';E.agents.push(p);m=true}
  else PILOU.outils.forEach(o=>{if(!x.outils.includes(o)){x.outils.push(o);m=true}});
  const leo=E.agents.find(a=>a.id==='leo');if(leo&&!leo.sousAgents.includes('Pilou')){leo.sousAgents.push('Pilou');m=true}
  [['turbo',['maquette','medias']],['pixel',['medias','maquette']],['pompon',['suivi_envois']],['caramel',['suivi_envois']]].forEach(([id,os])=>{const a=E.agents.find(y=>y.id===id);if(a)os.forEach(o=>{if(!a.outils.includes(o)){a.outils.push(o);m=true}})});
  if(window.EQUIPE_STARTUP&&!EQUIPE_STARTUP.find(a=>a.id==='pilou'))EQUIPE_STARTUP.push(PILOU);
  if(window.Avatars)Avatars.COULEURS.pilou=PILOU.couleur;
  if(m)sauver()}

/* ═══ OUTILS ════════════════════════════════════════════════════════════════ */
['medias','maquette','envoyer_prospect','suivi_envois'].forEach(o=>{if(!TOUS_OUTILS.includes(o))TOUS_OUTILS.push(o)});
Object.assign(LIBELLE_OUTIL,{medias:'Photos et vidéos',maquette:'Maquette cliquable',envoyer_prospect:'Envoi des mails',suivi_envois:'Suivi des envois'});
Object.assign(DOC_OUTILS,{
  medias:'<outil nom="medias" type="photo|video" n="5">agence immobilière moderne, appartement lumineux</outil> — renvoie des liens de photos (ou vidéos) réalistes libres de droits pour une maquette.',
  maquette:'<outil nom="maquette" entreprise="Nom exact" titre="…"><!doctype html>…page complète…</outil> — enregistre la maquette HTML cliquable du prospect et la met en ligne (lien suivi).',
  envoyer_prospect:'<outil nom="envoyer_prospect" entreprise="Nom exact" a="contact@entreprise.fr" sujet="…">texte du mail</outil> — envoie le mail avec le lien de la maquette (validation de la personne si elle l\'a demandée).',
  suivi_envois:'<outil nom="suivi_envois"></outil> — met à jour qui a ouvert sa maquette, qui a répondu, et liste les rappels et relances à faire.'});
if(DOC_OUTILS.tableau)DOC_OUTILS.tableau=DOC_OUTILS.tableau.replace('pret_envoi|','pret_envoi|maquette|a_valider|envoye|ouvert|repondu|a_rappeler|a_relancer|').replace('tel="…"','tel="…" email="…"');
/* le tableau garde aussi l'e-mail */
{const _t=OUTILS_SYS.tableau;OUTILS_SYS.tableau=async(a,ctx)=>{const r=await _t(a,ctx);const at=a.at||{};if(at.email&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(at.email)){const t=T(),p=trouverP(t,at);if(p){p.email=at.email.trim();sauverT(t)}}return r}}

OUTILS_SYS.medias=async(a,ctx)=>{
  const at=a.at||{},q=(a.corps||at.q||'').trim(),n=Math.min(8,Math.max(1,parseInt(at.n,10)||5)),video=norm(at.type||'')==='video';
  if(!q)return 'Décris ce qu\'il faut montrer.';(ctx.etape||(()=>{}))((qui(ctx))+' cherche des '+(video?'vidéos':'photos')+' : '+q);
  const cle=REG().pexels;
  if(cle){try{
    const u=video?'https://api.pexels.com/videos/search?per_page='+n+'&orientation=landscape&query=':'https://api.pexels.com/v1/search?per_page='+n+'&orientation=landscape&query=';
    const r=await net(u+encodeURIComponent(q),{headers:{Authorization:cle},delai:20000});
    if(r.ok){const j=JSON.parse(r.texte);
      if(video){const L=(j.videos||[]).map(v=>{const f=(v.video_files||[]).filter(x=>x.width&&x.width<=1920).sort((x,y)=>y.width-x.width)[0];return f?`- ${f.link} (affiche : ${v.image})`:null}).filter(Boolean);if(L.length)return 'Vidéos libres de droits (Pexels) :\n'+L.join('\n')}
      else{const L=(j.photos||[]).map(p=>`- ${p.src.large2x} (${p.alt||'photo'})`);if(L.length)return 'Photos libres de droits (Pexels) :\n'+L.join('\n')}}
  }catch(e){}}
  if(video)return 'Aucune vidéo disponible : ajoute une clé Pexels gratuite dans Dashboard → Réglages d\'envoi. En attendant, utilise des photos en grand format.';
  const L=Array.from({length:n},(_,i)=>`- https://image.pollinations.ai/prompt/${encodeURIComponent('professional realistic photo, '+q+', natural light, high detail, no text')}?width=1280&height=800&nologo=true&seed=${(Date.now()%9999)+i}`);
  return 'Photos réalistes générées (Pollinations, gratuites)'+(cle?'':' — pour de vraies photos, ajoute une clé Pexels dans les réglages d\'envoi')+' :\n'+L.join('\n')};

async function publier(id,html){
  const base=(E.pc.url||'').trim().replace(/\/+$/,'');if(!base||!E.pc.jeton)return null;
  const r=await net(base+'/api/telephone/vitrine/publier',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+E.pc.jeton},body:JSON.stringify({id,html}),delai:30000});
  if(!r.ok)throw new Error('mise en ligne refusée ('+r.status+')');return JSON.parse(r.texte).url}
/* les liens externes passent par la vitrine pour compter les clics */
const suivreLiens=(html,id)=>html.replace(/href=(["'])(https?:\/\/[^"']+)\1/gi,(m,q,u)=>`href=${q}/m/${id}/aller?u=${encodeURIComponent(u.replace(/&amp;/g,'&'))}${q}`);
OUTILS_SYS.maquette=async(a,ctx)=>{
  const at=a.at||{},t=T(),p=trouverP(t,at);let html=(a.corps||'').trim();
  if(!p)return 'Prospect introuvable : donne entreprise="nom exact du tableau".';
  if(!/<(html|body|main|section|div)/i.test(html))return 'La maquette doit être une page HTML complète.';
  if(!/^<!doctype/i.test(html))html='<!doctype html>\n'+html;
  if(!/name=["']viewport/i.test(html))html=html.replace(/<head[^>]*>/i,m=>m+'<meta name="viewport" content="width=device-width,initial-scale=1">');
  (ctx.etape||(()=>{}))('Maquette de '+p.entreprise+'…');
  const vid=(p.maquette&&p.maquette.vid)||idHex(),pret=suivreLiens(html,vid);
  const c=await nouvelleCreation('code','Maquette — '+p.entreprise,new Blob([pret],{type:'text/html;charset=utf-8'}),{fichier:'maquette-'+norm(p.entreprise).replace(/[^a-z0-9]+/g,'-')+'.html',ext:'html',icone:'🖼'});
  if(ctx.creations)ctx.creations.push(c.id);
  let url=null,err='';try{url=await publier(vid,pret)}catch(e){err=e.message}
  p.maquette={cid:c.id,vid,url,titre:at.titre||'Maquette',quand:Date.now(),par:qui(ctx)};if(['nouveau','sans_site','a_auditer','audite','besoin_analyse','solution','demo','proposition'].includes(p.statut))p.statut='maquette';
  p.notes.push({de:qui(ctx),quand:auj(),texte:'Maquette prête'+(url?' : '+url:' (pas encore en ligne)')});p.maj=Date.now();sauverT(t);majTout();
  return `Maquette de ${p.entreprise} enregistrée (${Math.round(pret.length/1024)} Ko)${url?' et en ligne : '+url:'. Elle n\'est pas en ligne'+(err?' ('+err+')':' : relie le serveur Clipia dans Réglages → Mon PC')+' ; elle sera jointe au mail en fichier.'}`};

/* --- le mail tel que le client le reçoit --- */
const escH=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function mailHtml({p,texte,url,signature}){
  const corps=escH(texte).split(/\n{2,}/).map(x=>`<p style="margin:0 0 14px">${x.replace(/\n/g,'<br>')}</p>`).join('');
  const sig=signature?`<p style="margin:18px 0 0;color:#444">${escH(signature).replace(/\n/g,'<br>')}</p>`:'';
  const bouton=url?`<table role="presentation" cellspacing="0" cellpadding="0" style="margin:22px 0"><tr><td style="border-radius:12px;background:linear-gradient(135deg,#7c5cff,#2f8cff);background-color:#5b6cff"><a href="${escH(url)}" style="display:inline-block;padding:14px 22px;color:#fff;text-decoration:none;font-weight:700;font-size:16px">Découvrir la maquette de ${escH(p.entreprise)} →</a></td></tr></table>`:`<p style="margin:18px 0;padding:12px 14px;border-radius:10px;background:#f2f0ff">📎 La maquette de ${escH(p.entreprise)} est jointe à ce message : ouvrez le fichier pour la parcourir.</p>`;
  return `<!doctype html><html><body style="margin:0;background:#f4f5fb"><div style="max-width:600px;margin:0 auto;padding:26px 22px;font:16px/1.55 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1d1f33;background:#fff">${corps}${bouton}${sig}<p style="margin:26px 0 0;font-size:12px;color:#888">Vous recevez ce message car ${escH(p.entreprise)} est référencée publiquement comme professionnel${p.ville?' à '+escH(p.ville):''}. Si vous ne souhaitez plus être contacté, répondez simplement « STOP » : nous ne vous écrirons plus.</p></div></body></html>`}
const mailTexte=({p,texte,url,signature})=>texte+(url?'\n\nDécouvrir la maquette : '+url:'\n\n(La maquette est jointe à ce message.)')+(signature?'\n\n'+signature:'')+'\n\n—\nVous recevez ce message car '+p.entreprise+' est référencée publiquement comme professionnel. Pour ne plus être contacté, répondez « STOP ».';
/* Gmail : texte + HTML (+ maquette jointe si elle n'est pas en ligne) */
const b64=s=>btoa(unescape(encodeURIComponent(s))).replace(/.{76}/g,'$&\r\n');
function construireMime(a,sujet,texte,html,piece){
  const f='clipia'+idHex(),g='clipia'+idHex();
  let alt=`Content-Type: multipart/alternative; boundary="${g}"\r\n\r\n--${g}\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(texte)}\r\n--${g}\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(html)}\r\n--${g}--`;
  let mime=`To: ${a}\r\nSubject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(sujet||'(sans objet)')))}?=\r\nMIME-Version: 1.0\r\n`;
  mime+=piece?`Content-Type: multipart/mixed; boundary="${f}"\r\n\r\n--${f}\r\n${alt}\r\n--${f}\r\nContent-Type: text/html; charset=UTF-8; name="${piece.nom}"\r\nContent-Disposition: attachment; filename="${piece.nom}"\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(piece.html)}\r\n--${f}--`:alt;
  return mime}
Google.envoyerHtml=async(a,sujet,texte,html,piece)=>{const mime=construireMime(a,sujet,texte,html,piece);
  const r=await Google.api('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{method:'POST',body:{raw:btoa(mime).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}});
  return r&&r.threadId};
/* Gmail par le serveur Clipia, avec un mot de passe d'application (ne se déconnecte jamais) */
const srv=()=>{const b=(E.pc.url||'').trim().replace(/\/+$/,'');return b&&E.pc.jeton?b:''};
async function appelSrv(chemin,opt={}){const b=srv();if(!b)throw new Error('Aucun serveur Clipia relié (Réglages → Mon PC).');
  const r=await net(b+chemin,{method:opt.method||'GET',headers:{'content-type':'application/json',authorization:'Bearer '+E.pc.jeton},body:opt.body?JSON.stringify(opt.body):null,delai:opt.delai||60000});
  let j={};try{j=JSON.parse(r.texte||'{}')}catch(e){}if(!r.ok)throw new Error(j.erreur||('Serveur Clipia : '+r.status));return j}
const GMS=()=>M.lire('gmailServeur',{configure:false,adresse:''});
async function majGmailServeur(){if(!srv())return GMS();try{const j=await appelSrv('/api/telephone/gmail/etat',{delai:12000});M.ecrire('gmailServeur',{configure:!!j.configure,adresse:j.adresse||''})}catch(e){}return GMS()}
const Courrier={
  mode:()=>srv()&&GMS().configure?'serveur':Google.connecte()?'google':'',
  connecte(){return !!this.mode()},
  adresse(){return this.mode()==='serveur'?GMS().adresse:Google.email()},
  async envoyer(a,sujet,texte,html,piece){if(this.mode()==='serveur'){await appelSrv('/api/telephone/gmail/envoyer',{method:'POST',body:{a,mime:construireMime(a,sujet,texte,html,piece)},delai:90000});return null}return Google.envoyerHtml(a,sujet,texte,html,piece)},
  async reponses(de,depuis){if(this.mode()==='serveur')return(await appelSrv('/api/telephone/gmail/chercher?n=3&de='+encodeURIComponent(de)+'&depuis='+depuis)).messages||[];return Google.courriels('from:'+de+' after:'+Math.floor(depuis/1000),3)}};
window.Courrier=Courrier;majGmailServeur();
/* Toute l'appli (lire mes mails, envoyer un mail…) passe aussi par le serveur quand il est relié */
{const viaSrv=()=>!!(srv()&&GMS().configure),_co=Google.connecte,_em=Google.email,_env=Google.envoyer,_cour=Google.courriels;
  Google.connecte=()=>viaSrv()||_co();Google.email=()=>viaSrv()?GMS().adresse:_em();
  Google.envoyer=async(a,sujet,texte)=>{if(!viaSrv())return _env(a,sujet,texte);const enc=x=>btoa(unescape(encodeURIComponent(x)));
    await appelSrv('/api/telephone/gmail/envoyer',{method:'POST',body:{a,mime:`To: ${a}\r\nSubject: =?UTF-8?B?${enc(sujet||'(sans objet)')}?=\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${enc(texte).replace(/.{76}/g,'$&\r\n')}`}})};
  Google.courriels=async(q='',n=5)=>{if(!viaSrv())return _cour(q,n);const de=(/from:(\S+)/.exec(q)||[])[1]||'',ap=(/after:(\d+)/.exec(q)||[])[1];
    return(await appelSrv('/api/telephone/gmail/chercher?n='+n+'&de='+encodeURIComponent(de)+'&depuis='+(ap?ap*1000:Date.now()-7*864e5))).messages||[]}}
async function texteMaquette(p){if(!p.maquette)return null;const c=await BD.lire(p.maquette.cid);return c&&c.blob?await c.blob.text():null}
async function expedier(p,e){
  if(!Courrier.connecte())throw new Error('Gmail n\'est pas connecté : Dashboard → Réglages d\'envoi → Gmail.');
  const stop=STOP();if(stop.includes(norm(e.a)))throw new Error(e.a+' a demandé à ne plus être contacté.');
  const R=REG(),n=(T().prospects.flatMap(x=>x.envois||[]).filter(x=>x.statut==='envoye'&&jour(x.date)===jour(Date.now()))).length;
  if(n>=R.max)throw new Error('Limite de '+R.max+' envois par jour atteinte (protège ton adresse Gmail). Ça repartira demain.');
  const piece=!e.url&&p.maquette?{nom:'maquette-'+norm(p.entreprise).replace(/[^a-z0-9]+/g,'-')+'.html',html:await texteMaquette(p)}:null;
  e.thread=await Courrier.envoyer(e.a,e.sujet,mailTexte({p,texte:e.texte,url:e.url,signature:R.signature}),e.html,piece&&piece.html?piece:null);
  e.statut='envoye';e.date=Date.now()}
OUTILS_SYS.envoyer_prospect=async(a,ctx)=>{
  const at=a.at||{},t=T(),p=trouverP(t,at),texte=(a.corps||'').trim(),to=(at.a||p&&p.email||'').trim();
  if(!p)return 'Prospect introuvable : donne entreprise="nom exact du tableau".';
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to))return `Pas d'e-mail valide pour ${p.entreprise}. Ne l'invente pas : cherche-le sur son site, sinon passe le statut à « a_rappeler » (téléphone : ${p.tel||'inconnu'}).`;
  if(!texte)return 'Le texte du mail est vide.';
  if(STOP().includes(norm(to)))return to+' a demandé à ne plus être contacté : aucun envoi.';
  const deja=(p.envois||[]).find(x=>x.statut!=='refuse'&&Date.now()-(x.date||x.cree)<20*864e5&&!norm(at.relance||'').startsWith('oui'));
  if(deja)return `${p.entreprise} a déjà un mail ${deja.statut==='a_valider'?'en attente de validation':'envoyé il y a moins de 20 jours'} : pas de doublon. Pour une relance, ajoute relance="oui".`;
  const R=REG(),url=p.maquette&&p.maquette.url||null;
  const e={id:idHex(),a:to,sujet:at.sujet||('Une proposition pour '+p.entreprise),texte,url,par:qui(ctx),cree:Date.now(),statut:'a_valider',mission:ctx.compteur&&ctx.compteur.mission||null,relance:norm(at.relance||'')==='oui'};
  e.html=mailHtml({p,texte,url,signature:R.signature});
  p.email=p.email||to;p.envois=p.envois||[];p.envois.push(e);
  if(!R.validation){try{await expedier(p,e);p.statut='envoye'}catch(er){e.statut='erreur';e.erreur=er.message}}
  else p.statut='a_valider';
  p.notes.push({de:qui(ctx),quand:auj(),texte:e.statut==='envoye'?'Mail envoyé à '+to:e.statut==='erreur'?'Échec de l\'envoi : '+e.erreur:'Mail prêt, en attente de ta validation (Dashboard).'});p.maj=Date.now();sauverT(t);majTout();
  return e.statut==='envoye'?`Mail envoyé à ${to} pour ${p.entreprise}${url?' avec le lien de la maquette':' avec la maquette jointe'}.`:e.statut==='erreur'?'ÉCHEC : '+e.erreur:`Mail pour ${p.entreprise} prêt : il attend la validation de la personne dans le Dashboard (à valider).`};

/* --- suivi : ouvertures (vitrine), réponses (Gmail), relances --- */
async function suivre(){
  const t=T(),out={lus:0,rep:0};let suivi=null;
  const base=(E.pc.url||'').trim().replace(/\/+$/,'');
  if(base&&E.pc.jeton){try{const r=await net(base+'/api/telephone/vitrine/suivi',{headers:{authorization:'Bearer '+E.pc.jeton},delai:15000});if(r.ok)suivi=JSON.parse(r.texte)}catch(e){}}
  for(const p of t.prospects){if(!p.maquette)continue;const s=suivi&&suivi[p.maquette.vid];
    if(s){p.vues=s.vues;p.clics=s.clics;p.vuLe=s.derniere;p.vuPremier=s.premiere;(p.envois||[]).forEach(e=>{if(e.statut==='envoye'&&s.premiere&&new Date(s.premiere).getTime()>=e.date-60000){e.lu=e.lu||s.premiere}});
      if(s.vues&&p.statut==='envoye'){p.statut='ouvert';out.lus++}}}
  await majGmailServeur();if(Courrier.connecte()){const stop=new Set(STOP());
    for(const p of t.prospects){const e=(p.envois||[]).filter(x=>x.statut==='envoye').pop();if(!e||e.repondu)continue;
      try{const l=await Courrier.reponses(e.a,e.date);if(l.length){e.repondu=Date.now();e.reponse=l[0].extrait;p.statut=/\bstop\b/i.test(l[0].extrait+' '+l[0].sujet)?'perdu':'repondu';if(p.statut==='perdu')stop.add(norm(e.a));out.rep++;p.notes.push({de:'Suivi',quand:auj(),texte:'Réponse reçue : '+l[0].extrait.slice(0,200)})}}catch(er){break}}
    M.ecrire('stopListe',[...stop])}
  const R=REG();for(const p of t.prospects){const e=(p.envois||[]).filter(x=>x.statut==='envoye').pop();if(e&&!e.repondu&&['envoye','ouvert'].includes(p.statut)&&Date.now()-e.date>R.delaiRelance*864e5)p.statut=p.vues?'a_rappeler':'a_relancer'}
  sauverT(t);majTout();return out}
OUTILS_SYS.suivi_envois=async(a,ctx)=>{const r=await suivre(),t=T(),c=k=>t.prospects.filter(p=>p.statut===k);
  return `Suivi à jour : ${r.lus} nouvelle(s) ouverture(s), ${r.rep} nouvelle(s) réponse(s).\nÀ rappeler : ${c('a_rappeler').map(p=>p.entreprise+(p.tel?' ('+p.tel+')':'')).join(', ')||'aucun'}.\nÀ relancer : ${c('a_relancer').map(p=>p.entreprise).join(', ')||'aucun'}.\nÀ valider par la personne : ${c('a_valider').length}.`};

/* ═══ STATISTIQUES ET MISSIONS ═══════════════════════════════════════════════ */
const _executer=executer;
executer=async function(a,ctx){
  const mid=ctx&&ctx.compteur&&ctx.compteur.mission;
  if(mid){const m=MISS().find(x=>x.id===mid);if(m&&m.statut==='arretee')return 'Mission arrêtée par la personne : ne fais plus rien et termine.'}
  const r=await _executer(a,ctx);
  if(ctx&&ctx.agent){const s=STATS(),k=ctx.agent.id,o=s[k]||(s[k]={actions:0,outils:{},jours:{}});o.actions++;o.outils[a.nom]=(o.outils[a.nom]||0)+1;const j=jour(Date.now());o.jours[j]=(o.jours[j]||0)+1;sauverS(s)}
  if(mid)journal(mid,`${qui(ctx)} · ${LIBELLE_OUTIL[a.nom]||a.nom}${a.nom==='deleguer'&&a.at&&a.at.agent?' → '+a.at.agent:''} : ${String(r).split('\n')[0].slice(0,220)}`,ctx.agent&&ctx.agent.id);
  return r};
const _systeme=systeme;
systeme=function(agent,prof,voix){let s=_systeme(agent,prof,voix);
  if(agent&&agent.equipe==='startup'){
    if(agent.id==='leo'||agent.id==='pilou')s+='\n'+STRATEGIE;
    if(agent.outils.includes('maquette'))s+='\n'+GUIDE_MAQUETTE;}
  return s};
function journal(id,texte,ag){const l=MISS(),m=l.find(x=>x.id===id);if(!m)return;m.journal.push({q:Date.now(),t:texte.slice(0,400),ag:ag||''});if(m.journal.length>300)m.journal.splice(0,m.journal.length-300);sauverM(l);if(ECRAN.ouvert)ECRAN.rafraichir(true)}
const EN_COURS=new Set(),MAX_PARALLELE=3;
function lancerMission({titre,consigne,agent='leo',prospect=null}){
  const l=MISS(),m={id:'m'+Date.now().toString(36),titre:(titre||consigne).slice(0,70),consigne,agent,prospect,statut:'en_attente',cree:Date.now(),journal:[]};
  l.push(m);sauverM(l);file();return m}
function file(){const l=MISS();for(const m of l){if(EN_COURS.size>=MAX_PARALLELE)break;if(m.statut==='en_attente'&&!EN_COURS.has(m.id))executerMission(m.id)}if(ECRAN.ouvert)ECRAN.rafraichir()}
async function executerMission(id){
  EN_COURS.add(id);let l=MISS(),m=l.find(x=>x.id===id);m.statut='en_cours';m.debut=Date.now();sauverM(l);
  const ag=E.agents.find(a=>a.id===m.agent)||E.agents.find(a=>a.id==='leo');
  let ctxP='';if(m.prospect){const p=T().prospects.find(x=>x.id===m.prospect);if(p)ctxP=`\nPROSPECT CONCERNÉ : #${p.id} ${p.entreprise} (${p.ville||'ville ?'}) — statut ${p.statut}${p.email?' — '+p.email:''}${p.tel?' — '+p.tel:''}.\nDernières notes :\n${p.notes.slice(-6).map(n=>'- '+n.de+' : '+n.texte).join('\n')}${(p.envois||[]).length?'\nDernier mail envoyé : « '+p.envois[p.envois.length-1].sujet+' » — '+p.envois[p.envois.length-1].texte.slice(0,600):''}`}
  journal(id,'Mission confiée à '+ag.nom+'.',ag.id);
  try{
    const r=await boucle({agent:ag,entree:`MISSION « ${m.titre} » (tu travailles en autonomie, la personne suit l'avancement dans le Dashboard) :\n${m.consigne}${ctxP}\n\nOrganise l'équipe, fais avancer le travail aussi loin que possible, puis termine par un bilan en 3 à 6 lignes.`,compteur:{n:-60,equipe:true,mission:id},etape:x=>journal(id,x,'')});
    l=MISS();m=l.find(x=>x.id===id);if(m.statut!=='arretee')m.statut='terminee';m.resume=r.texte||'(terminé)';m.fin=Date.now();sauverM(l);journal(id,'Bilan : '+(r.texte||'terminé'),ag.id);
  }catch(e){l=MISS();m=l.find(x=>x.id===id);m.statut='erreur';m.resume='Erreur : '+(e.message||e);m.fin=Date.now();sauverM(l);journal(id,'Erreur : '+(e.message||e))}
  EN_COURS.delete(id);file()}
/* une mission « en cours » à la fermeture de l'appli reprend en attente */
{const l=MISS();let m=false;l.forEach(x=>{if(x.statut==='en_cours'){x.statut='en_attente';m=true}});if(m){sauverM(l);setTimeout(file,4000)}}

/* ═══ ÉCRAN ÉQUIPE : missions à gauche, mission, dashboard ═══════════════════ */
const CSS=`
#eqApp{position:fixed;inset:0;z-index:60;background:var(--bg);display:none;flex-direction:column;color:var(--texte)}#eqApp.on{display:flex}
#eqApp .eh{display:flex;align-items:center;gap:8px;padding:calc(10px + var(--haut)) 12px 10px;border-bottom:1px solid var(--bord);background:var(--bg2)}
#eqApp .eh b{flex:1;font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#eqApp .ib{width:40px;height:40px;border-radius:12px;border:1px solid var(--bord);background:var(--carte);color:var(--texte);font-size:18px;flex:none;cursor:pointer}
#eqApp .ib.on{background:var(--grad);border-color:transparent}
#eqApp .ec{flex:1;overflow-y:auto;padding:14px 14px calc(30px + var(--bas))}
#eqMenu{position:absolute;top:0;bottom:0;left:0;width:min(84vw,330px);background:var(--bg2);border-right:1px solid var(--bord);transform:translateX(-102%);transition:transform .22s;z-index:3;display:flex;flex-direction:column;padding-top:var(--haut)}
#eqMenu.on{transform:none}#eqVoile{position:absolute;inset:0;background:#0008;z-index:2;display:none}#eqVoile.on{display:block}
#eqMenu h4{margin:14px 14px 6px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--doux)}
#eqMenu .ml{overflow-y:auto;flex:1;padding:0 8px 20px}
.mi{display:flex;gap:10px;align-items:center;padding:9px 8px;border-radius:12px;cursor:pointer;border:1px solid transparent}.mi:hover,.mi.on{background:var(--carte);border-color:var(--bord)}
.mi .tx{flex:1;min-width:0}.mi .tx b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mi .tx span{font-size:12px;color:var(--doux)}
.pt{width:9px;height:9px;border-radius:50%;flex:none}.pt.en_cours{background:#43e6a8;box-shadow:0 0 8px #43e6a8;animation:eqP 1.2s infinite}.pt.en_attente{background:#ffcf5a}.pt.terminee{background:#7c8bff}.pt.erreur{background:#ff6b7a}.pt.arretee{background:#666b90}
@keyframes eqP{50%{opacity:.35}}
.kp{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px;margin:4px 0 14px}
.kp div{background:var(--carte);border:1px solid var(--bord);border-radius:14px;padding:10px;cursor:pointer}.kp b{display:block;font-size:24px;line-height:1.1}.kp span{font-size:12px;color:var(--doux)}
.gr{background:var(--carte);border:1px solid var(--bord);border-radius:16px;padding:12px 12px 8px;margin-bottom:12px}.gr h3{margin:0 0 2px;font-size:15px}.gr p{margin:0 0 8px;font-size:12px;color:var(--doux)}
.lg{display:flex;gap:14px;font-size:12px;color:var(--doux);margin:2px 0 6px}.lg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
.hb{display:grid;grid-template-columns:96px 1fr 34px;align-items:center;gap:8px;margin:6px 0;font-size:13px}.hb .tr{height:14px;background:#ffffff0d;border-radius:4px;overflow:hidden}.hb .tr i{display:block;height:100%;background:#338ced;border-radius:0 4px 4px 0}
.hb .nm{display:flex;align-items:center;gap:6px;white-space:nowrap;overflow:hidden}.hb .v{text-align:right;font-variant-numeric:tabular-nums}
.fl{display:flex;gap:6px;overflow-x:auto;margin:6px 0 10px;scrollbar-width:none}.fl span{flex:none}
.rs{display:flex;gap:10px;align-items:center;padding:11px;border:1px solid var(--bord);border-radius:14px;background:var(--carte);margin-bottom:8px;cursor:pointer}
.rs .tx{flex:1;min-width:0}.rs b{display:block}.rs small{color:var(--doux);font-size:12px}
.ch{font-size:11.5px;padding:3px 8px;border-radius:99px;border:1px solid var(--bord);white-space:nowrap;background:#ffffff0a}
.ch.envoye,.ch.ouvert{border-color:#338ced;color:#9cc7ff}.ch.repondu,.ch.gagne{border-color:#43e6a8;color:#8ff0c8}.ch.a_rappeler,.ch.a_relancer{border-color:#e76624;color:#ffb48c}.ch.a_valider{border-color:#ffcf5a;color:#ffe08f}.ch.perdu,.ch.erreur{border-color:#ff6b7a;color:#ff9aa5}
.jr{font-size:13px;border-left:2px solid var(--bord);padding:3px 0 3px 10px;margin:0 0 4px 6px;color:var(--doux)}.jr b{color:var(--texte);font-weight:600}
.ong{display:flex;gap:6px;margin:10px 0}.vu{width:100%;height:62vh;border:1px solid var(--bord);border-radius:14px;background:#fff}
.bx{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}.bx .btn{flex:1;min-width:120px;margin:0}
#bDash{width:40px;height:40px;font-size:17px}
.ac{color:var(--cyan);text-decoration:none;cursor:pointer;border-bottom:1px dotted #42d7ff80}.ac.neuf{color:#c9b8ff;border-color:#c9b8ff80}.ac.gros{display:inline-block;padding:7px 12px;border-radius:10px;background:#42d7ff14;border:1px solid #42d7ff55;margin-top:2px}.ac.gros.neuf{background:#7c5cff22;border-color:#7c5cff88}
.ci{display:flex;flex-wrap:wrap;gap:6px 12px;margin-top:6px;font-size:12.5px;color:var(--texte)}.ci span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.fi{display:flex;gap:12px;padding:9px 2px;border-bottom:1px solid #ffffff10}.fi:last-child{border:0}.fi>span{width:22px;text-align:center;flex:none;font-size:17px}.fi small{display:block;font-size:11.5px;color:var(--doux);text-transform:uppercase;letter-spacing:.04em;margin-bottom:2px}.fi div{min-width:0;font-size:14.5px;word-break:break-word}`;
const st=document.createElement('style');st.textContent=CSS;document.head.append(st);
const app=document.createElement('div');app.id='eqApp';
app.innerHTML=`<div class="eh"><button class="ib" id="eqM" aria-label="Missions">☰</button><b id="eqTitre">Missions</b><button class="ib" id="eqD" aria-label="Dashboard">📊</button><button class="ib" id="eqX" aria-label="Fermer">✕</button></div>
<div class="ec" id="eqC"></div><div id="eqVoile"></div><nav id="eqMenu"><h4>Équipe start-up</h4><div class="ml" id="eqML"></div></nav>`;
document.body.append(app);
const ECRAN={ouvert:false,vue:'dashboard',arg:null,filtre:'tous',onglet:'fiche',
  ouvrir(vue,arg){this.ouvert=true;app.classList.add('on');this.aller(vue||this.vue,arg)},
  fermer(){this.ouvert=false;app.classList.remove('on')},
  aller(vue,arg){if(vue==='resultat'&&arg!==this.arg)this.onglet='fiche';this.vue=vue;this.arg=arg===undefined?this.arg:arg;menu(false);this.rafraichir()},
  rafraichir(leger){if(leger&&this.vue==='mission'){const j=$q('#eqJ');if(j){remplirJournal(j);majMenu();return}}majMenu();const c=$q('#eqC');const y=c.scrollTop;VUES[this.vue](c,this.arg);if(leger)c.scrollTop=y;$q('#eqD').classList.toggle('on',this.vue==='dashboard')}};
window.ECRAN_EQUIPE=ECRAN;
const menu=o=>{$q('#eqMenu').classList.toggle('on',o);$q('#eqVoile').classList.toggle('on',o)};
$q('#eqM').onclick=()=>menu(!$q('#eqMenu').classList.contains('on'));$q('#eqVoile').onclick=()=>menu(false);
$q('#eqD').onclick=()=>ECRAN.aller('dashboard');$q('#eqX').onclick=()=>ECRAN.fermer();
const avatar=(id,px)=>{const c=document.createElement('canvas');c.className='av-eq';c.dataset.av=id;c.style.cssText=`width:${px}px;height:${px}px;flex:none`;return c.outerHTML};
const brancherAvatars=r=>{if(window.Avatars)$$q('canvas.av-eq',r).forEach(c=>{const px=parseInt(c.style.width,10)||30;c.width=c.height=px*2;Avatars.attacher(c,c.dataset.av)})};
const nomAg=id=>(E.agents.find(a=>a.id===id)||{nom:id||'Équipe'}).nom;
const STATUTS={en_cours:'en cours',en_attente:'en attente',terminee:'terminée',erreur:'erreur',arretee:'arrêtée'};
const depuis=q=>{const s=Math.round((Date.now()-q)/1000);return s<60?'à l\'instant':s<3600?'il y a '+Math.round(s/60)+' min':s<86400?'il y a '+Math.round(s/3600)+' h':new Date(q).toLocaleDateString('fr-FR',{day:'numeric',month:'short'})};
function majMenu(){const l=MISS().slice().reverse();
  $q('#eqML').innerHTML=`<div class="mi ${ECRAN.vue==='dashboard'?'on':''}" data-v="dashboard"><span style="font-size:20px;width:30px;text-align:center">📊</span><div class="tx"><b>Dashboard</b><span>Résultats de tous les agents</span></div></div>
  <div class="mi ${ECRAN.vue==='nouvelle'?'on':''}" data-v="nouvelle"><span style="font-size:20px;width:30px;text-align:center">＋</span><div class="tx"><b>Nouvelle mission</b><span>Plusieurs peuvent tourner en même temps</span></div></div>
  <div class="mi" data-v="strategie"><span style="font-size:20px;width:30px;text-align:center">⭐</span><div class="tx"><b>Stratégie prospection</b><span>Sites dépassés → maquette → mail</span></div></div>
  <div class="mi ${ECRAN.vue==='prospects'?'on':''}" data-v="prospects"><span style="font-size:20px;width:30px;text-align:center">👥</span><div class="tx"><b>Prospects · ${T().prospects.length}</b><span>Fiches, audits, ancien et nouveau site</span></div></div>
  <div class="mi" data-v="tableau"><span style="font-size:20px;width:30px;text-align:center">📋</span><div class="tx"><b>Tableau de l'équipe</b><span>Prospects et messages</span></div></div>
  <h4 style="margin:16px 6px 6px">Missions · ${l.length}</h4>`+(l.map(m=>`<div class="mi ${ECRAN.vue==='mission'&&ECRAN.arg===m.id?'on':''}" data-m="${m.id}">${avatar(m.agent,30)}<div class="tx"><b>${esc(m.titre)}</b><span>${STATUTS[m.statut]} · ${depuis(m.cree)}</span></div><span class="pt ${m.statut}"></span></div>`).join('')||'<p class="aide" style="padding:0 8px">Aucune mission. Lance la stratégie de prospection ou écris la tienne.</p>');
  brancherAvatars($q('#eqML'));
  $$q('[data-v]',$q('#eqML')).forEach(x=>x.onclick=()=>{const v=x.dataset.v;if(v==='tableau'){ECRAN.fermer();EQUIPE.ouvrirTableau();return}if(v==='strategie'){ECRAN.aller('nouvelle','strategie');return}ECRAN.aller(v,null)});
  $$q('[data-m]',$q('#eqML')).forEach(x=>x.onclick=()=>ECRAN.aller('mission',x.dataset.m))}
function remplirJournal(j){const m=MISS().find(x=>x.id===ECRAN.arg);if(!m)return;j.innerHTML=m.journal.slice(-120).reverse().map(x=>`<div class="jr"><b>${new Date(x.q).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}</b> · ${esc(x.t)}</div>`).join('')||'<p class="aide">En attente de démarrage…</p>';const s=$q('#eqSt');if(s)s.innerHTML=`<span class="pt ${m.statut}" style="display:inline-block;margin-right:6px"></span>${STATUTS[m.statut]}`}
const SEL_AGENTS=(sel)=>E.agents.filter(a=>a.equipe==='startup').map(a=>`<option value="${a.id}" ${a.id===sel?'selected':''}>${esc(a.nom)} — ${esc(a.role.split(':')[0])}</option>`).join('');
const CONSIGNE_STRATEGIE=`Trouve 15 entreprises « agence de location / gestion locative » à Reims qui n'ont pas de site internet ou qui ont un site dépassé.
Pour chacune : audit complet, analyse du métier, conception d'un vrai outil (site + espace de gestion : annonces avec photos et vidéos publiées automatiquement, gestion des biens, loyers, impayés, comptabilité).
Ensuite Pilou fait réaliser une maquette HTML cliquable très réaliste et donne envie (photos et vidéo du métier), fait rédiger un mail personnalisé, le fait relire par Zen et l'envoie.
Note tout dans le tableau. Termine par un bilan : combien trouvées, auditées, maquettes, mails envoyés.`;
const VUES={
  nouvelle(c,arg){$q('#eqTitre').textContent='Nouvelle mission';const strat=arg==='strategie';
    c.innerHTML=`<p class="doux" style="margin-top:0">${strat?'⭐ <b>Stratégie de prospection</b> : Léo organise toute l\'équipe, de la recherche jusqu\'à l\'envoi des mails avec maquette. Adapte la ville, le métier et le nombre.':'Écris ta consigne : l\'agent choisi l\'exécute en autonomie avec l\'équipe. Tu peux lancer plusieurs missions en même temps.'}</p>
    <label>Titre</label><input type="text" id="nmT" value="${strat?'Prospection agences de location — Reims':''}" placeholder="Ex. : Restaurants sans site à Lille">
    <label style="margin-top:10px;display:block">Confier à</label><select id="nmA">${SEL_AGENTS('leo')}</select>
    <label style="margin-top:10px;display:block">Consigne</label><textarea id="nmC" rows="9" placeholder="Ce que l'équipe doit faire…">${strat?esc(CONSIGNE_STRATEGIE):''}</textarea>
    <p class="aide">${REG().validation?'🔒 Chaque mail attendra ta validation dans le Dashboard avant de partir.':'⚡ Envoi automatique activé (Réglages d\'envoi).'} ${Courrier.connecte()?'':'⚠ Gmail n\'est pas connecté : les mails resteront en attente.'}</p>
    <button class="btn p" id="nmGo" style="width:100%">🚀 Lancer la mission</button>`;
    $q('#nmGo',c).onclick=()=>{const cs=$q('#nmC',c).value.trim();if(!cs){toast('Écris une consigne.');return}const m=lancerMission({titre:$q('#nmT',c).value.trim()||cs,consigne:cs,agent:$q('#nmA',c).value});toast('Mission lancée 🚀');ECRAN.aller('mission',m.id)}},
  mission(c,id){const m=MISS().find(x=>x.id===id);if(!m){ECRAN.aller('dashboard');return}$q('#eqTitre').textContent=m.titre;
    const pros=T().prospects.filter(p=>(p.envois||[]).some(e=>e.mission===m.id)||m.prospect===p.id);
    c.innerHTML=`<div class="rs" style="cursor:default">${avatar(m.agent,46)}<div class="tx"><b>${esc(nomAg(m.agent))}</b><small id="eqSt"></small></div>${m.statut==='en_cours'||m.statut==='en_attente'?'<button class="btn mini" id="msStop">⏹ Arrêter</button>':'<button class="btn mini" id="msRe">↻ Continuer</button>'}</div>
    <details class="gr"><summary style="cursor:pointer"><b>Consigne</b></summary><p style="white-space:pre-wrap;color:var(--texte);font-size:13.5px;margin-top:8px">${esc(m.consigne)}</p></details>
    ${m.resume?`<div class="gr"><h3>Bilan</h3><p style="white-space:pre-wrap;color:var(--texte);font-size:14px">${esc(m.resume)}</p></div>`:''}
    ${pros.length?`<h3>Prospects de cette mission</h3>`+pros.map(ligneRes).join(''):''}
    <div class="gr"><h3>Nouvelle consigne</h3><p>Redirige l'agent : il s'appuie sur les autres pour exécuter.</p><select id="msA">${SEL_AGENTS(m.agent)}</select><textarea id="msC" rows="3" style="margin-top:8px" placeholder="Ex. : concentre-toi sur les agences sans site, et propose un rendez-vous jeudi."></textarea><button class="btn p" id="msGo" style="width:100%;margin-top:8px">Envoyer la consigne</button></div>
    <h3>Journal en direct</h3><div id="eqJ"></div>`;
    brancherAvatars(c);remplirJournal($q('#eqJ',c));brancherRes(c);
    const s=$q('#msStop',c);if(s)s.onclick=()=>{const l=MISS(),x=l.find(y=>y.id===id);x.statut='arretee';x.fin=Date.now();sauverM(l);toast('Mission arrêtée.');ECRAN.rafraichir()};
    const re=$q('#msRe',c);if(re)re.onclick=()=>{const n=lancerMission({titre:m.titre+' (suite)',consigne:'Reprends la mission là où elle s\'est arrêtée. Consigne d\'origine :\n'+m.consigne,agent:m.agent,prospect:m.prospect});ECRAN.aller('mission',n.id)};
    $q('#msGo',c).onclick=()=>{const cs=$q('#msC',c).value.trim();if(!cs)return;const n=lancerMission({titre:'Consigne : '+cs.slice(0,40),consigne:cs+'\n\n(Contexte : mission « '+m.titre+' ». '+(m.resume?'Bilan précédent : '+m.resume.slice(0,800):'')+')',agent:$q('#msA',c).value,prospect:m.prospect});ECRAN.aller('mission',n.id)}},
  dashboard(c){$q('#eqTitre').textContent='Dashboard';dessinerDash(c)},
  resultat(c,pid){const t=T(),p=t.prospects.find(x=>x.id===pid);if(!p){ECRAN.aller('dashboard');return}$q('#eqTitre').textContent=p.entreprise;dessinerRes(c,p)},
  reglages(c){$q('#eqTitre').textContent='Réglages d\'envoi';const R=REG();
    const G=GMS();
    c.innerHTML=`<div class="gr"><h3>📧 Gmail</h3>${G.configure&&srv()?`<p>✅ Relié par le serveur Clipia : <b>${esc(G.adresse)}</b>. Les mails partent de ton adresse et les réponses sont lues, sans jamais te déconnecter.</p><button class="btn mini" id="gmOff">Délier Gmail</button>`:
      `<p>Google n'accepte plus ton mot de passe habituel dans les applications. Il faut un <b>mot de passe d'application</b> (16 lettres) :</p>
      <ol style="margin:6px 0 10px 18px;padding:0;font-size:13.5px;line-height:1.5"><li>Active la <b>validation en deux étapes</b> de ton compte Google (obligatoire).</li><li>Touche le bouton ci-dessous, donne un nom (ex. « Clipia ») et touche <b>Créer</b>.</li><li>Copie les 16 lettres affichées, reviens ici et colle-les dans la case.</li></ol>
      <button class="btn mini" id="gmLien">🔑 Créer mon mot de passe d'application</button>
      ${srv()?`<label style="margin-top:10px;display:block">Ton adresse Gmail</label><input type="text" id="gmA" value="${esc(G.adresse||Google.email()||'')}" placeholder="prenom.nom@gmail.com" autocomplete="off">
      <label style="margin-top:8px;display:block">Mot de passe d'application</label><input type="password" id="gmP" placeholder="xxxx xxxx xxxx xxxx" autocomplete="off">
      <button class="btn p" id="gmOk" style="width:100%;margin-top:8px">Tester et enregistrer</button><p class="aide" id="gmMsg">Il est rangé chiffré sur ton serveur Clipia, jamais sur le téléphone.</p>`:'<p class="aide" style="color:var(--alerte)">Relie d\'abord ton serveur Clipia (Réglages → Mon PC) : c\'est lui qui envoie et lit les mails.</p>'}
      ${Google.connecte()?`<p class="aide">En attendant, la connexion Google (${esc(Google.email())}) est utilisée.</p>`:''}`}</div>
    <div class="gr"><h3>Mise en ligne des maquettes</h3><p>${E.pc.url&&E.pc.jeton?'✅ Serveur Clipia relié : '+esc(E.pc.url)+'. Chaque maquette a son lien, et on voit quand le client l\'ouvre.':'⚠ Aucun serveur relié (Réglages → Mon PC). Les maquettes partiront en pièce jointe et on ne saura pas si elles ont été ouvertes.'}</p></div>
    <label>Signature des mails</label><textarea id="rgS" rows="3" placeholder="Prénom Nom — Société&#10;06 00 00 00 00 — site.fr">${esc(R.signature)}</textarea>
    <label style="display:flex;gap:10px;align-items:center;margin:12px 0"><input type="checkbox" id="rgV" ${R.validation?'checked':''} style="width:auto"> Je valide chaque mail avant l'envoi (conseillé)</label>
    <label>Envois maximum par jour</label><input type="number" id="rgN" min="1" max="200" value="${R.max}">
    <label style="margin-top:10px;display:block">Relancer après (jours sans réponse)</label><input type="number" id="rgR" min="1" max="30" value="${R.delaiRelance}">
    <label style="margin-top:10px;display:block">Clé Pexels (vraies photos et vidéos gratuites, facultatif)</label><input type="password" id="rgP" value="${esc(R.pexels)}" placeholder="Clé gratuite sur pexels.com/api" autocomplete="off">
    <p class="aide">Prospection entre professionnels uniquement : chaque mail contient automatiquement la possibilité de refuser (« STOP »), et ceux qui refusent ne sont plus jamais contactés.</p>
    <button class="btn p" id="rgOk" style="width:100%">Enregistrer</button>`;
    const gl=$q('#gmLien',c);if(gl)gl.onclick=()=>ouvrirLien('https://myaccount.google.com/apppasswords');
    const gf=$q('#gmOff',c);if(gf)gf.onclick=async()=>{try{await appelSrv('/api/telephone/gmail/config',{method:'DELETE'})}catch(e){}M.ecrire('gmailServeur',{configure:false,adresse:''});ECRAN.rafraichir()};
    const go=$q('#gmOk',c);if(go)go.onclick=async()=>{const m=$q('#gmMsg',c);go.disabled=true;go.textContent='Test en cours…';
      try{const j=await appelSrv('/api/telephone/gmail/config',{method:'POST',body:{adresse:$q('#gmA',c).value.trim(),motDePasse:$q('#gmP',c).value}});M.ecrire('gmailServeur',{configure:true,adresse:j.adresse});toast('✅ Gmail relié : '+esc(j.adresse));ECRAN.rafraichir()}
      catch(e){m.style.color='var(--alerte)';m.textContent=e.message;go.disabled=false;go.textContent='Tester et enregistrer'}};
    majGmailServeur().then(g=>{if(ECRAN.vue==='reglages'&&g.configure!==G.configure)ECRAN.rafraichir()});
    $q('#rgOk',c).onclick=()=>{M.ecrire('envoiReglages',{signature:$q('#rgS',c).value.trim(),validation:$q('#rgV',c).checked,max:Math.max(1,+$q('#rgN',c).value||30),delaiRelance:Math.max(1,+$q('#rgR',c).value||4),pexels:$q('#rgP',c).value.trim()});toast('Réglages enregistrés.');ECRAN.aller('dashboard')}}};

/* --- Dashboard --- */
const FILTRES=[['tous','Tous'],['a_valider','À valider'],['envoye','Envoyés'],['ouvert','Lus'],['repondu','Répondus'],['a_rappeler','À rappeler'],['a_relancer','À relancer']];
const LIB={nouveau:'À vérifier',sans_site:'Sans site',a_auditer:'À auditer',audite:'Audité',besoin_analyse:'Besoins',solution:'Solution',demo:'Démo',proposition:'Proposition',maquette:'Maquette prête',a_valider:'À valider',pret_envoi:'Prêt à envoyer',envoye:'Envoyé',ouvert:'Lu',repondu:'A répondu',a_rappeler:'À rappeler',a_relancer:'À relancer',contacte:'Contacté',relance:'Relancé',rdv:'Rendez-vous',gagne:'Gagné',perdu:'Perdu'};
const dernierEnvoi=p=>(p.envois||[]).slice(-1)[0];
const ligneRes=p=>{const e=dernierEnvoi(p);return `<div class="rs" data-p="${p.id}"><div class="tx"><b>${esc(p.entreprise)}</b><small>${esc([p.ville,e&&e.date?'envoyé '+depuis(e.date):e?'préparé '+depuis(e.cree):'',p.vues?'👁 ouvert '+p.vues+' fois':''].filter(Boolean).join(' · '))}</small></div><span class="ch ${p.statut}">${esc(LIB[p.statut]||p.statut)}</span></div>`};
/* appeler, écrire, ouvrir un site : directement depuis la liste ou la fiche */
const urlSite=u=>/^https?:/i.test(u)?u:'https://'+u;
function agir(act,v){
  if(act==='tel'){const n=v.replace(/[^\d+]/g,'');if(NATIF&&NATIF.appeler)NATIF.appeler(n);else location.href='tel:'+n;return}
  if(act==='mail'){if(NATIF&&NATIF.ouvrirLien)NATIF.ouvrirLien('mailto:'+v);else location.href='mailto:'+v;return}
  if(act==='site'){ouvrirLien(urlSite(v));return}
  if(act==='neuf'){const p=T().prospects.find(x=>x.id===+v);if(p&&p.maquette&&p.maquette.url)ouvrirLien(p.maquette.url);else{ECRAN.arg=+v;ECRAN.onglet='apres';ECRAN.aller('resultat',+v)}}}
document.addEventListener('click',e=>{const a=e.target.closest('#eqApp [data-act]');if(!a)return;e.preventDefault();e.stopPropagation();agir(a.dataset.act,a.dataset.v)},true);
const brancherRes=r=>$$q('[data-p]',r).forEach(x=>x.onclick=()=>ECRAN.aller('resultat',+x.dataset.p));
function dessinerDash(c){
  const t=T(),P=t.prospects,E2=P.flatMap(p=>(p.envois||[]).map(e=>Object.assign({p},e)));
  const n=f=>P.filter(f).length,env=E2.filter(e=>e.statut==='envoye');
  const k={pros:P.length,aud:n(p=>p.notes.some(x=>/^Audit/.test(x.texte))||!['nouveau','sans_site','a_auditer'].includes(p.statut)),maq:n(p=>p.maquette),env:new Set(env.map(e=>e.p.id)).size,lus:n(p=>p.vues>0),rep:n(p=>(p.envois||[]).some(e=>e.repondu)),rap:n(p=>p.statut==='a_rappeler'),rel:n(p=>p.statut==='a_relancer'),val:E2.filter(e=>e.statut==='a_valider').length};
  const S=STATS(),ags=E.agents.filter(a=>a.equipe==='startup').map(a=>({a,v:(S[a.id]||{}).actions||0})).sort((x,y)=>y.v-x.v),maxA=Math.max(1,...ags.map(x=>x.v));
  const msgs={};t.messages.forEach(m=>{const a=E.agents.find(x=>x.nom===m.de);if(a)msgs[a.id]=(msgs[a.id]||0)+1});
  const funnel=[['Prospects',k.pros],['Audités',k.aud],['Maquettes',k.maq],['Mails envoyés',k.env],['Lus',k.lus],['Répondus',k.rep]],maxF=Math.max(1,k.pros);
  const J=Array.from({length:14},(_,i)=>jour(Date.now()-(13-i)*864e5)),parJ=J.map(j=>({j,e:env.filter(x=>jour(x.date)===j).length,l:env.filter(x=>x.lu&&jour(x.lu)===j).length})),maxJ=Math.max(1,...parJ.flatMap(x=>[x.e,x.l]));
  const L=P.filter(p=>ECRAN.filtre==='tous'?(p.envois||[]).length||p.maquette||['a_rappeler','a_relancer'].includes(p.statut):ECRAN.filtre==='a_valider'?(p.envois||[]).some(e=>e.statut==='a_valider'):ECRAN.filtre==='ouvert'?p.vues>0:ECRAN.filtre==='repondu'?(p.envois||[]).some(e=>e.repondu):ECRAN.filtre==='envoye'?(p.envois||[]).some(e=>e.statut==='envoye'):p.statut===ECRAN.filtre).sort((a,b)=>b.maj-a.maj);
  const H=150,bw=100/J.length;
  c.innerHTML=`<div class="bx" style="margin-top:0"><button class="btn" id="dbSuivi">🔄 Lectures et réponses</button><button class="btn" id="dbReg">⚙ Réglages d'envoi</button></div>
  <div class="kp">${[['Prospects',k.pros,'@prospects'],['Maquettes',k.maq,'tous'],['Envoyés',k.env,'envoye'],['Lus',k.lus,'ouvert'],['Répondus',k.rep,'repondu'],['À rappeler',k.rap,'a_rappeler'],['À relancer',k.rel,'a_relancer'],['À valider',k.val,'a_valider']].map(([l,v,f])=>`<div data-f="${f}" title="Voir : ${l}"><b>${v}</b><span>${l}</span></div>`).join('')}</div>
  <div class="gr"><h3>Entonnoir de prospection</h3><p>De la recherche à la réponse</p>${funnel.map(([l,v])=>`<div class="hb" title="${l} : ${v}"><span>${l}</span><div class="tr"><i style="width:${v?Math.max(2,v/maxF*100):0}%"></i></div><span class="v">${v}</span></div>`).join('')}</div>
  <div class="gr"><h3>Mails envoyés et lus · 14 jours</h3><div class="lg"><span><i style="background:#338ced"></i>Envoyés</span><span><i style="background:#e76624"></i>Lus</span></div>
   <svg viewBox="0 0 100 ${H/3}" preserveAspectRatio="none" style="width:100%;height:${H}px;display:block">${parJ.map((x,i)=>{const h1=x.e/maxJ*(H/3-4),h2=x.l/maxJ*(H/3-4),x0=i*bw+bw*.14,w=bw*.34;return `<g><title>${new Date(x.j).toLocaleDateString('fr-FR',{day:'numeric',month:'short'})} — ${x.e} envoyé(s), ${x.l} lu(s)</title><rect x="${i*bw}" y="0" width="${bw}" height="${H/3}" fill="transparent"/>${x.e?`<rect x="${x0}" y="${H/3-h1}" width="${w}" height="${h1}" rx=".5" fill="#338ced"/>`:''}${x.l?`<rect x="${x0+w+bw*.04}" y="${H/3-h2}" width="${w}" height="${h2}" rx=".5" fill="#e76624"/>`:''}</g>`}).join('')}<line x1="0" x2="100" y1="${H/3-.1}" y2="${H/3-.1}" stroke="#ffffff30" stroke-width=".2"/></svg>
   <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--doux);margin-top:3px"><span>${new Date(J[0]).toLocaleDateString('fr-FR',{day:'numeric',month:'short'})}</span><span>max ${maxJ} / jour</span><span>aujourd'hui</span></div></div>
  <div class="gr"><h3>Activité de chaque agent</h3><p>Actions réalisées · messages envoyés aux coéquipiers</p>${ags.map(({a,v})=>`<div class="hb" title="${esc(a.nom)} : ${v} actions, ${msgs[a.id]||0} messages"><span class="nm">${avatar(a.id,22)}${esc(a.nom)}</span><div class="tr"><i style="width:${v?Math.max(2,v/maxA*100):0}%"></i></div><span class="v">${v}</span></div>`).join('')}</div>
  <h3 style="margin:16px 0 4px">Résultats</h3><div class="fl">${FILTRES.map(([f,l])=>`<span class="choix ${ECRAN.filtre===f?'on':''}" data-fl="${f}">${l}</span>`).join('')}</div>
  ${L.map(carteP).join('')||'<p class="aide">Rien ici pour l\'instant. Lance la stratégie de prospection depuis le menu ☰.</p>'}<button class="btn" id="dbTous" style="width:100%;margin-top:6px">👥 Voir tous les prospects (${P.length})</button>`;
  brancherAvatars(c);brancherRes(c);
  $$q('[data-fl]',c).forEach(x=>x.onclick=()=>{ECRAN.filtre=x.dataset.fl;ECRAN.rafraichir()});
  $$q('.kp [data-f]',c).forEach(x=>x.onclick=()=>{if(x.dataset.f==='@prospects'){ECRAN.aller('prospects');return}ECRAN.filtre=x.dataset.f;ECRAN.rafraichir();setTimeout(()=>{const f=$q('.fl',c);if(f)f.scrollIntoView({behavior:'smooth'})},50)});
  $q('#dbReg',c).onclick=()=>ECRAN.aller('reglages');$q('#dbTous',c).onclick=()=>ECRAN.aller('prospects');
  $q('#dbSuivi',c).onclick=async e=>{e.target.textContent='…';try{const r=await suivre();toast(`${r.lus} nouvelle(s) lecture(s), ${r.rep} réponse(s).`)}catch(er){toast(esc(er.message))}ECRAN.rafraichir()}}

/* --- la liste complète des prospects --- */
const FILTRES_P=[['tous','Tous'],['sans_site','Sans site'],['depasse','Site dépassé'],['maquette','Avec maquette'],['envoye','Mail envoyé'],['a_rappeler','À rappeler']];
const verdictC=s=>s<50?'perdu':s<75?'a_relancer':'repondu';
const hoteDe=u=>{try{return new URL(/^https?:/i.test(u)?u:'https://'+u).hostname.replace(/^www\./,'')}catch(e){return u}};
function carteP(p){const e=dernierEnvoi(p);
  return `<div class="rs" data-p="${p.id}" style="align-items:flex-start"><div class="tx"><b>${esc(p.entreprise)}</b>
  <small>${esc([p.activite,p.ville].filter(Boolean).join(' · '))}</small>
  <div class="ci">${p.tel?`<a class="ac" data-act="tel" data-v="${esc(p.tel)}">📞 ${esc(p.tel)}</a>`:''}${p.email?`<a class="ac" data-act="mail" data-v="${esc(p.email)}">✉ ${esc(p.email)}</a>`:''}${p.site?`<a class="ac" data-act="site" data-v="${esc(p.site)}">🌐 ancien site · ${esc(hoteDe(p.site))}</a>`:'<span>🌐 <i>sans site</i></span>'}${p.maquette?`<a class="ac neuf" data-act="neuf" data-v="${p.id}">✨ nouveau site</a>`:''}${e&&e.date?`<span>📨 ${depuis(e.date)}</span>`:''}${p.vues?`<span>👁 ${p.vues}</span>`:''}</div></div>
  <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end">${p.audit?`<span class="ch ${verdictC(p.audit.score)}">${p.audit.score}/100</span>`:''}<span class="ch ${p.statut}">${esc(LIB[p.statut]||p.statut)}</span></div></div>`}
function csv(L){const c=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"';
  const lignes=[['Entreprise','Activité','Ville','Adresse','Téléphone','E-mail','Ancien site','Score audit','Verdict','Problèmes','Nouveau site (maquette)','Statut','Dernier mail','Envoyé le','Ouvertures']].concat(L.map(p=>{const e=dernierEnvoi(p);return[p.entreprise,p.activite,p.ville,p.adresse,p.tel,p.email,p.site,p.audit&&p.audit.score,p.audit&&p.audit.verdict,p.audit&&p.audit.problemes.join(' | '),p.maquette&&p.maquette.url,LIB[p.statut]||p.statut,e&&e.sujet,e&&e.date&&new Date(e.date).toLocaleString('fr-FR'),p.vues||0]}));
  return '﻿'+lignes.map(l=>l.map(c).join(';')).join('\r\n')}
VUES.prospects=function(c){$q('#eqTitre').textContent='Prospects';const t=T(),f=ECRAN.filtreP||'tous',q=norm(ECRAN.cherche||'');
  let L=t.prospects.filter(p=>f==='tous'||(f==='sans_site'?!p.site:f==='depasse'?p.audit&&p.audit.score<50:f==='maquette'?p.maquette:f==='envoye'?(p.envois||[]).some(e=>e.statut==='envoye'):p.statut===f));
  if(q)L=L.filter(p=>norm([p.entreprise,p.ville,p.activite,p.email,p.tel,p.site].join(' ')).includes(q));L.sort((a,b)=>b.maj-a.maj);
  c.innerHTML=`<input type="text" id="pqQ" placeholder="🔎 Chercher un nom, une ville, un e-mail…" value="${esc(ECRAN.cherche||'')}">
  <div class="fl">${FILTRES_P.map(([k,l])=>`<span class="choix ${f===k?'on':''}" data-fp="${k}">${l}</span>`).join('')}</div>
  <div style="display:flex;justify-content:space-between;align-items:center;margin:0 2px 8px"><span class="aide" style="margin:0">${L.length} prospect(s) sur ${t.prospects.length}</span>${L.length?'<button class="btn mini" id="pqCsv">⬇ Exporter (Excel)</button>':''}</div>
  ${L.map(carteP).join('')||'<p class="aide">Aucun prospect ici. Lance la stratégie de prospection depuis le menu ☰.</p>'}`;
  brancherRes(c);$$q('[data-fp]',c).forEach(x=>x.onclick=()=>{ECRAN.filtreP=x.dataset.fp;ECRAN.rafraichir()});
  const qi=$q('#pqQ',c);qi.oninput=()=>{ECRAN.cherche=qi.value;clearTimeout(qi._t);qi._t=setTimeout(()=>{ECRAN.rafraichir();const n=$q('#pqQ');n.focus();n.setSelectionRange(n.value.length,n.value.length)},350)};
  const cv=$q('#pqCsv',c);if(cv)cv.onclick=async()=>{const b=new Blob([csv(L)],{type:'text/csv;charset=utf-8'}),nom='prospects-clipia-'+jour(Date.now())+'.csv';
    if(typeof enregistrerFichier==='function'){try{await enregistrerFichier(b,nom);return}catch(e){}}const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=nom;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}};

/* --- la fiche d'un prospect : infos, audit, ancien site, nouveau site, mail, historique --- */
const ONGLETS=[['fiche','📇 Fiche'],['audit','🔍 Audit'],['avant','🌐 Ancien site'],['apres','✨ Nouveau site'],['mail','✉ Mail'],['notes','📝 Historique']];
function iframeSite(url,sandbox){const f=document.createElement('iframe');f.className='vu';f.setAttribute('sandbox',sandbox);f.setAttribute('referrerpolicy','no-referrer');f.src=url;return f}
async function dessinerRes(c,p){
  const e=dernierEnvoi(p),o=ECRAN.onglet||'fiche';
  c.innerHTML=`<div class="rs" style="cursor:default"><div class="tx"><b style="font-size:17px">${esc(p.entreprise)}</b><small>${esc([p.activite,p.ville].filter(Boolean).join(' · '))}</small></div><div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end">${p.audit?`<span class="ch ${verdictC(p.audit.score)}">${p.audit.score}/100</span>`:''}<span class="ch ${p.statut}">${esc(LIB[p.statut]||p.statut)}</span></div></div>
  ${e&&e.statut==='a_valider'?`<div class="gr" style="border-color:#ffcf5a"><h3>✉ Mail en attente de ta validation</h3><p>« ${esc(e.sujet)} » préparé par ${esc(e.par)} pour ${esc(e.a)}</p><div class="bx" style="margin:0"><button class="btn p" id="rvOk">✅ Valider et envoyer</button><button class="btn" id="rvMod">✏ Modifier</button><button class="btn" id="rvNon">Refuser</button></div>${e.erreur?`<p style="color:var(--alerte);margin-top:8px">${esc(e.erreur)}</p>`:''}</div>`:''}
  <div class="fl ong">${ONGLETS.map(([k,l])=>`<span class="choix ${o===k?'on':''}" data-o="${k}">${l}</span>`).join('')}</div>
  <div id="rvVue"></div>
  <div class="bx"><button class="btn mini" data-s="a_rappeler">📞 À rappeler</button><button class="btn mini" data-s="a_relancer">🔁 À relancer</button><button class="btn mini" data-s="rdv">📅 Rendez-vous</button><button class="btn mini" data-s="gagne">🏆 Gagné</button><button class="btn mini" data-s="perdu">Perdu</button></div>
  <div class="gr"><h3>Nouvelle consigne pour ce prospect</h3><p>L'agent redirige le travail et fait rédiger un nouveau message avec les autres agents.</p><select id="rvA">${SEL_AGENTS('pilou')}</select><textarea id="rvC" rows="3" style="margin-top:8px" placeholder="Ex. : il a ouvert la maquette 3 fois, propose-lui un appel de 15 min et ajoute une page réservations."></textarea><button class="btn p" id="rvGo" style="width:100%;margin-top:8px">Envoyer la consigne</button></div>`;
  const vue=$q('#rvVue',c),lien=(u,t)=>`<a href="#" data-ln="${esc(u)}" style="color:var(--cyan);word-break:break-all">${esc(t||u)}</a>`;
  if(o==='fiche'){const champ=(i,l,v)=>`<div class="fi"><span>${i}</span><div><small>${l}</small>${v||'<i class="doux">non renseigné</i>'}</div></div>`;
    vue.innerHTML=`<div class="gr">${champ('🏢','Entreprise',esc(p.entreprise))}${champ('🧰','Activité',esc(p.activite||''))}${champ('📍','Adresse',esc([p.adresse,p.ville].filter(Boolean).join(', ')))}
    ${champ('📞','Téléphone',p.tel?`<a class="ac gros" data-act="tel" data-v="${esc(p.tel)}">${esc(p.tel)} · Appeler</a>`:'')}${champ('✉','E-mail',p.email?`<a class="ac gros" data-act="mail" data-v="${esc(p.email)}">${esc(p.email)} · Écrire</a>`:'')}
    ${champ('🌐','Ancien site',p.site?`<a class="ac gros" data-act="site" data-v="${esc(p.site)}">${esc(hoteDe(p.site))} · Ouvrir</a>`:'<i class="doux">aucun site : opportunité directe</i>')}${champ('✨','Nouveau site (maquette)',p.maquette?`<a class="ac gros neuf" data-act="neuf" data-v="${p.id}">${p.maquette.url?'Ouvrir le nouveau site':'Voir le nouveau site'}</a>`+` · par ${esc(p.maquette.par||'Turbo')}, ${depuis(p.maquette.quand)}`:'')}
    ${champ('🔍','Audit',p.audit?`<b>${p.audit.score}/100</b> — ${esc(p.audit.verdict)} · ${p.audit.problemes.length} problème(s)`:'')}
    ${champ('📨','Mail',e?`« ${esc(e.sujet)} » · ${e.date?'envoyé '+depuis(e.date):esc(e.statut==='a_valider'?'à valider':e.statut)}${p.vues?' · 👁 ouvert '+p.vues+' fois':e&&e.date?' · pas encore ouvert':''}${p.clics?' · '+p.clics+' clic(s)':''}${e.repondu?' · 💬 a répondu':''}`:'')}
    ${champ('🗓','Trouvé',p.cree?new Date(p.cree).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'}):'')}</div>`}
  else if(o==='audit'){const a=p.audit;
    if(!a)vue.innerHTML=`<div class="gr"><p>${p.site?'Le site n\'a pas encore été audité.':'Pas de site à auditer : l\'entreprise n\'a pas de site connu.'}</p>${p.site?'<button class="btn p" id="rvAud" style="width:100%">🔍 Auditer maintenant</button>':''}</div>`;
    else{const coul=a.score<50?'#ff6b7a':a.score<75?'#e76624':'#43e6a8';
      vue.innerHTML=`<div class="gr" style="display:flex;gap:14px;align-items:center"><div style="width:84px;height:84px;border-radius:50%;flex:none;display:grid;place-items:center;background:conic-gradient(${coul} ${a.score*3.6}deg,#ffffff14 0)"><div style="width:68px;height:68px;border-radius:50%;background:var(--carte);display:grid;place-items:center;font-weight:800;font-size:22px">${a.score}</div></div>
      <div><b style="font-size:16px">${esc(a.verdict[0].toUpperCase()+a.verdict.slice(1))}</b><p style="margin:4px 0 0">${lien(a.url,hoteDe(a.url))}<br>Audité par ${esc(a.par)} · ${depuis(a.date)}<br>Réponse ${a.code} en ${a.ms} ms · ${a.ko} Ko · ${a.https?'🔒 https':'⚠ non sécurisé'}${a.copyright?' · © '+a.copyright:''}</p></div></div>
      ${a.titre?`<div class="gr"><h3>Ce que Google affiche</h3><p style="color:#8ab4ff;font-size:15px;margin:6px 0 2px">${esc(a.titre)}</p><p>${esc(a.description||'(aucune description)')}</p></div>`:''}
      <div class="gr"><h3>❌ Problèmes · ${a.problemes.length}</h3>${a.problemes.map(x=>`<div class="jr" style="border-color:#ff6b7a">${esc(x)}</div>`).join('')||'<p>Aucun problème majeur.</p>'}</div>
      <div class="gr"><h3>✅ Points positifs · ${a.positifs.length}</h3>${a.positifs.map(x=>`<div class="jr" style="border-color:#43e6a8">${esc(x)}</div>`).join('')||'<p>—</p>'}</div>
      <div class="gr"><h3>💡 Observations et opportunités</h3>${a.observations.map(x=>`<div class="jr">${esc(x)}</div>`).join('')||'<p>—</p>'}</div>
      <button class="btn" id="rvAud" style="width:100%">↻ Refaire l'audit</button>`}}
  else if(o==='avant'){if(!p.site)vue.innerHTML='<div class="gr"><p>Cette entreprise n\'a pas de site connu : la maquette sera son premier vrai outil.</p></div>';
    else{const u=/^https?:/i.test(p.site)?p.site:'https://'+p.site;vue.innerHTML=`<p class="aide">${lien(u)} — si l'aperçu reste blanc, le site interdit l'affichage intégré : ouvre-le.</p>`;vue.append(iframeSite(u,'allow-scripts allow-forms'));const b=document.createElement('div');b.className='bx';b.innerHTML='<button class="btn mini" id="rvAv">↗ Ouvrir l\'ancien site</button>';vue.append(b);$q('#rvAv',vue).onclick=()=>ouvrirLien(u)}}
  else if(o==='apres'){const h=await texteMaquette(p);if(!h){vue.innerHTML='<div class="gr"><p>Pas encore de nouveau site. Donne la consigne à Pilou ci-dessous pour le faire préparer.</p></div>'}else{const f=document.createElement('iframe');f.className='vu';f.setAttribute('sandbox','allow-scripts allow-popups allow-forms');f.srcdoc=h.replace(/href=(["'])\/m\/[a-z0-9]+\/aller\?u=([^"']+)\1/g,(m,q,u)=>`href=${q}${decodeURIComponent(u)}${q} target="_blank"`);vue.append(f);
      const b=document.createElement('div');b.className='bx';b.innerHTML=`${p.maquette.url?`<button class="btn mini" id="rvLien">↗ Ouvrir comme le client</button>`:''}<button class="btn mini" id="rvPlein">⛶ Plein écran</button>`;vue.append(b);
      const lk=$q('#rvLien',vue);if(lk)lk.onclick=()=>ouvrirLien(p.maquette.url);$q('#rvPlein',vue).onclick=()=>{f.requestFullscreen&&f.requestFullscreen()}}}
  else if(o==='mail'){if(e){const ent=document.createElement('p');ent.className='aide';ent.innerHTML=`À : <b>${esc(e.a)}</b> · Objet : <b>${esc(e.sujet)}</b> · ${e.date?'envoyé '+depuis(e.date):'pas encore envoyé'}`;vue.append(ent);const f=document.createElement('iframe');f.className='vu';f.setAttribute('sandbox','allow-popups allow-popups-to-escape-sandbox');f.srcdoc=e.html;vue.append(f);if(e.reponse){const r=document.createElement('div');r.className='gr';r.innerHTML=`<h3>💬 Sa réponse</h3><p style="color:var(--texte)">${esc(e.reponse)}</p>`;vue.append(r)}}else vue.innerHTML='<div class="gr"><p>Aucun mail préparé pour l\'instant.</p></div>'}
  else vue.innerHTML=p.notes.slice().reverse().map(n=>`<div class="jr"><b>${esc(n.de)}</b> · ${esc(n.quand)}<br>${esc(n.texte)}</div>`).join('')||'<p class="aide">Aucune note.</p>';
  $$q('[data-ln]',c).forEach(x=>x.onclick=ev=>{ev.preventDefault();ouvrirLien(/^https?:/i.test(x.dataset.ln)?x.dataset.ln:'https://'+x.dataset.ln)});
  const au=$q('#rvAud',c);if(au)au.onclick=async()=>{au.textContent='Audit en cours…';au.disabled=true;try{await OUTILS_SYS.auditer_site({at:{entreprise:p.entreprise},corps:p.site},{agent:E.agents.find(a=>a.id==='hulotte'),etape:()=>{}})}catch(er){toast(esc(er.message))}ECRAN.rafraichir()};
  $$q('[data-o]',c).forEach(x=>x.onclick=()=>{ECRAN.onglet=x.dataset.o;ECRAN.rafraichir()});
  $$q('[data-s]',c).forEach(x=>x.onclick=()=>{const t=T(),q=t.prospects.find(y=>y.id===p.id);q.statut=x.dataset.s;q.maj=Date.now();q.notes.push({de:'Toi',quand:auj(),texte:'Statut : '+(LIB[q.statut]||q.statut)});sauverT(t);toast('Statut : '+(LIB[q.statut]||q.statut));ECRAN.rafraichir()});
  $q('#rvGo',c).onclick=()=>{const cs=$q('#rvC',c).value.trim();if(!cs)return;const m=lancerMission({titre:p.entreprise+' : '+cs.slice(0,36),consigne:cs,agent:$q('#rvA',c).value,prospect:p.id});toast('Consigne envoyée à '+esc(nomAg(m.agent)));ECRAN.aller('mission',m.id)};
  const ok=$q('#rvOk',c);if(ok)ok.onclick=async()=>{ok.textContent='Envoi…';const t=T(),q=t.prospects.find(y=>y.id===p.id),x=dernierEnvoi(q);try{await expedier(q,x);q.statut='envoye';q.notes.push({de:'Toi',quand:auj(),texte:'Mail validé et envoyé à '+x.a});delete x.erreur;toast('Mail envoyé ✉')}catch(er){x.erreur=er.message;toast(esc(er.message))}q.maj=Date.now();sauverT(t);ECRAN.rafraichir()};
  const no=$q('#rvNon',c);if(no)no.onclick=()=>{const t=T(),q=t.prospects.find(y=>y.id===p.id),x=dernierEnvoi(q);x.statut='refuse';q.statut=q.maquette?'maquette':'audite';q.notes.push({de:'Toi',quand:auj(),texte:'Mail refusé.'});sauverT(t);ECRAN.rafraichir()};
  const md=$q('#rvMod',c);if(md)md.onclick=()=>{ECRAN.onglet='mail';vue.innerHTML=`<label>Objet</label><input type="text" id="mdS" value="${esc(e.sujet)}"><label style="margin-top:8px;display:block">Message</label><textarea id="mdT" rows="10">${esc(e.texte)}</textarea><button class="btn p" id="mdOk" style="width:100%;margin-top:8px">Enregistrer</button>`;vue.scrollIntoView({behavior:'smooth'});
    $q('#mdOk',vue).onclick=()=>{const t=T(),q=t.prospects.find(y=>y.id===p.id),x=dernierEnvoi(q);x.sujet=$q('#mdS',vue).value.trim()||x.sujet;x.texte=$q('#mdT',vue).value.trim()||x.texte;x.html=mailHtml({p:q,texte:x.texte,url:x.url,signature:REG().signature});sauverT(t);ECRAN.rafraichir()}}}

/* ═══ POINTS D'ENTRÉE ═══════════════════════════════════════════════════════ */
window.EQUIPE=Object.assign(window.EQUIPE||{},{prospects:()=>ECRAN.ouvrir('prospects'),missions:()=>ECRAN.ouvrir('nouvelle'),dashboard:()=>ECRAN.ouvrir('dashboard'),lancerMission,suivre});
if(window.OUTILS_PLUS){OUTILS_PLUS.push({id:'prospects',ico:'👥',nom:'Prospects (fiches et audits)',ouvrir:()=>ECRAN.ouvrir('prospects')},{id:'missions',ico:'🚀',nom:'Missions de l\'équipe',ouvrir:()=>{ECRAN.ouvrir('nouvelle');menu(true)}},{id:'dashboard',ico:'📊',nom:'Dashboard des agents',ouvrir:()=>ECRAN.ouvrir('dashboard')})}
/* bouton Dashboard dans l'en-tête de Parler */
{const h=document.getElementById('bHist');if(h&&!document.getElementById('bDash')){const b=document.createElement('button');b.className='rond';b.id='bDash';b.setAttribute('aria-label','Dashboard');b.textContent='📊';b.onclick=()=>ECRAN.ouvrir('dashboard');h.before(b)}}
/* onglet Agents : Missions et Dashboard à côté du tableau */
if(typeof majAgents==='function'){const _maj=majAgents;majAgents=function(){_maj.apply(this,arguments);const p=document.getElementById('pAgents');if(!p||p.querySelector('#eqMis'))return;const b=p.querySelector('#eqBtn');if(!b)return;
  const r=document.createElement('div');r.className='bx';r.innerHTML='<button class="btn p" id="eqMis">🚀 Missions</button><button class="btn p" id="eqDash">📊 Dashboard</button>';b.before(r);b.classList.remove('p');
  $q('#eqMis',r).onclick=()=>{ECRAN.ouvrir(MISS().length?'mission':'nouvelle',MISS().length?MISS().slice(-1)[0].id:null);menu(true)};$q('#eqDash',r).onclick=()=>ECRAN.ouvrir('dashboard')};try{majAgents()}catch(e){}}
})();
