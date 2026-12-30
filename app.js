(function(){
'use strict';
/* ===== Stockage : fichier JSON privé de l'application Android (repli : localStorage dans un navigateur) ===== */
const NATIVE=typeof window.Appli==='object'&&window.Appli!==null;
let lib=null;
const store={
  load(){let o=null;try{const t=NATIVE?Appli.load():(window.__BIBLIO_BOOT||localStorage.getItem('biblio-data'));o=t?JSON.parse(t):null}catch(e){}lib=normLib(o);if(fixEntLib(lib))setTimeout(()=>{try{store.save()}catch(e){}},0);return activeLib().livres},
  save(){const t=JSON.stringify(lib);if(NATIVE){try{return Appli.save(t)}catch(e){return false}}
    /* version web (iPhone) : IndexedDB, qui garde beaucoup plus que localStorage (couvertures) */
    let ok=false;if(window.__biblioIdbPut){window.__biblioIdbPut(t);ok=true}
    try{localStorage.setItem('biblio-data',t);ok=true}catch(e){try{localStorage.removeItem('biblio-data')}catch(x){}}
    return ok}
};
/* Plusieurs bibliothèques dans un seul fichier : {format, actif, bibliotheques:[{id, nom, livres}]}.
   Ancien format (un seul dictionnaire de livres, ou {livres}) : il devient la première bibliothèque. */
const defName=()=>(window.T||(x=>x))('Ma bibliothèque');
const isDict=o=>o&&typeof o==='object'&&!Array.isArray(o);
/* Textes venus d'anciens imports (Excel du PC, pages web) avec des codes HTML : « L&#39;aventure » → « L'aventure » */
const ENT_RE=/&(#\d{1,6}|#x[0-9a-f]{1,5}|[a-z][a-z0-9]{1,7});/i;
const ENT={amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' '};
const decEnt=s=>{let p,t=String(s);for(let i=0;i<3&&ENT_RE.test(t)&&p!==t;i++){p=t;t=t.replace(/&(#\d{1,6}|#x[0-9a-f]{1,5}|[a-z][a-z0-9]{1,7});/gi,(m,c)=>{const l=c.toLowerCase();
  if(l[0]==='#'){const n=l[1]==='x'?parseInt(l.slice(2),16):parseInt(l.slice(1),10);return n>0&&n<0x110000?String.fromCodePoint(n):m}
  if(ENT[l])return ENT[l];try{const x=document.createElement('textarea');x.innerHTML=m;return x.value}catch(e){return m}})}return t};
/* Accents abîmés (v6.9) : texte UTF-8 relu comme du Windows-1252/Latin-1 par une source en ligne : « Ã© » → « é », « â€™ » → « ’ » */
const CP1252='€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008DŽ\u008F\u0090‘’“”•–—˜™š›œ\u009DžŸ';
const MOJI_C='[\\u0080-\\u00BF€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]';
const MOJI_RE=new RegExp('[\\u00C2-\\u00F4]'+MOJI_C+'|Ã(?= )');
const MOJI_G=new RegExp('[\\u00C2-\\u00F4]'+MOJI_C+'{1,3}','g');
const mojiByte=c=>{const n=c.charCodeAt(0);if(n<0x80||n>0xFF){const i=CP1252.indexOf(c);return i<0?-1:0x80+i}return n};
let UTF8D=null;try{UTF8D=new TextDecoder('utf-8',{fatal:true})}catch(e){}
function fixMoji(s){s=String(s);if(!UTF8D||!MOJI_RE.test(s))return s;
  for(let k=0;k<2&&MOJI_RE.test(s);k++){const p=s;
    s=s.replace(MOJI_G,m=>{const lead=m.charCodeAt(0),need=lead<0xE0?1:lead<0xF0?2:3;if(m.length<need+1)return m;
      const head=m.slice(0,need+1),bytes=[...head].map(mojiByte);if(bytes.some(x=>x<0))return m;
      try{return UTF8D.decode(new Uint8Array(bytes))+m.slice(need+1)}catch(e){return m}});
    s=s.replace(/Ã[ \u00A0] /g,'à ').replace(/Ã\u00A0/g,'à').replace(/Ã(?= )/g,'à');if(s===p)break}
  return s}
const fixTxt=v=>{let d=ENT_RE.test(v)?decEnt(v):v;return MOJI_RE.test(d)?fixMoji(d):d};
const ENT_SKIP=new Set(['couverture','couvPC','lien']);
/* corrige un livre ; rend les champs changés (ou null) */
function fixEnt(b){if(!isDict(b))return null;let f=null;for(const k in b){const v=b[k];if(typeof v!=='string'||ENT_SKIP.has(k)||!(ENT_RE.test(v)||MOJI_RE.test(v)))continue;const d=fixTxt(v);if(d!==v){b[k]=d;(f=f||{})[k]=d}}return f}
function fixEntLib(L){let n=0;L.bibliotheques.forEach(x=>{for(const id in x.livres)if(fixEnt(x.livres[id]))n++});return n}
function normLib(o){
  if(o&&Array.isArray(o.bibliotheques)){
    const L={format:'ma-bibliotheque-2',actif:String(o.actif||''),bibliotheques:o.bibliotheques.filter(isDict).map((x,i)=>({id:String(x.id||'b'+i),nom:String(x.nom||'').trim()||defName(),livres:isDict(x.livres)?x.livres:{}}))};
    if(!L.bibliotheques.length)L.bibliotheques.push({id:'b0',nom:defName(),livres:{}});
    if(!L.bibliotheques.some(b=>b.id===L.actif))L.actif=L.bibliotheques[0].id;
    if(isDict(o.synchro)&&L.bibliotheques.some(b=>b.id===o.synchro.lib)){L.synchro=o.synchro;if(!Array.isArray(L.synchro.pending))L.synchro.pending=[]}
    return L}
  const one=isDict(o)?(isDict(o.livres)?o.livres:o):{};
  return {format:'ma-bibliotheque-2',actif:'b0',bibliotheques:[{id:'b0',nom:(isDict(o)&&typeof o.nom==='string'&&o.nom.trim())||defName(),livres:one}]};
}
function isTout(){return lib.bibliotheques.length>1&&pref.get('tout',false)===true}
const TSEP='~';
function toutKeys(){const seen=new Set(),out=[];lib.bibliotheques.forEach(L=>{for(const id in L.livres){const k=seen.has(id)?L.id+TSEP+id:id;seen.add(id);out.push(k)}});return out}
function toutFind(k){k=String(k);const i=k.indexOf(TSEP);if(i>0){const L=lib.bibliotheques.find(b=>b.id===k.slice(0,i));if(L&&(k.slice(i+1) in L.livres))return [L,k.slice(i+1)]}
  for(const L of lib.bibliotheques)if(Object.prototype.hasOwnProperty.call(L.livres,k))return [L,k];return null}
function libOfKey(k){const f=toutFind(k);return f?f[0]:null}
let toutProxy=null;
function addLibHtml(id){if(!isTout())return '';
  return `<label class="fld addlib"><span>Bibliothèque où ajouter</span><select id="${id||'addlib'}" class="addlibsel" translate="no">${lib.bibliotheques.map(b=>`<option value="${esc(b.id)}" ${b.id===lib.actif?'selected':''}>${esc(b.nom)}</option>`).join('')}</select></label>`}
document.addEventListener('change',e=>{const t=e.target;if(!t||!t.classList||!t.classList.contains('addlibsel')||!lib.bibliotheques.some(b=>b.id===t.value))return;
  lib.actif=t.value;store.save();load();const p=$('presel');if(p){p.outerHTML=preselHtml();bindPresel()}const fl=$('f-lieu');if(fl&&current==='form'){fl.value=prefLieu();const fe=$('f-emplacement');if(fe)fe.value=prefRayon()}toast((window.T||(x=>x))('Sera ajouté dans la bibliothèque')+' « '+activeLib().nom+' »')});
function curData(){if(!isTout())return activeLib().livres;
  if(!toutProxy)toutProxy=new Proxy({},{
    get:(t,k)=>{if(typeof k!=='string')return undefined;const f=toutFind(k);return f?f[0].livres[f[1]]:undefined},
    set:(t,k,v)=>{const f=toutFind(k);if(f)f[0].livres[f[1]]=v;else activeLib().livres[k]=v;return true},
    deleteProperty:(t,k)=>{const f=toutFind(k);if(f)delete f[0].livres[f[1]];return true},
    has:(t,k)=>!!toutFind(k),
    ownKeys:()=>toutKeys(),
    getOwnPropertyDescriptor:(t,k)=>{const f=toutFind(k);return f?{value:f[0].livres[f[1]],writable:true,enumerable:true,configurable:true}:undefined}});
  return toutProxy}
function activeLib(){return lib.bibliotheques.find(b=>b.id===lib.actif)||lib.bibliotheques[0]}
const pref={get(k,d){try{const v=localStorage.getItem('biblio-'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('biblio-'+k,JSON.stringify(v))}catch(e){}}};

/* Champs d'un livre (mêmes noms que l'application du PC, pour pouvoir échanger les sauvegardes) */
const FIELDS=['titre','auteur','editeur','annee','genre','collection','lieu','emplacement','isbn','pages','dateAcq','pretA','datePret','retourPrevu','resume','lien','couverture','statut','note','avis','dateLecture','envie','etiquettes','serie','tome','type','dessinateur','acteurs','duree','zone','support','plateforme','catalogue','emprunt','empruntDe','aRendre'];
const STATUTS={'a-lire':'À lire','en-cours':'En cours','lu':'Lu'};
/* Types d'éléments : livre (champ « type » absent), bande dessinée, DVD, CD-ROM */
const TYPES={livre:{n:'Livre',p:'Livres',ic:'📖'},bd:{n:'BD',p:'BD',ic:'💬'},dvd:{n:'DVD',p:'DVD',ic:'📀'},cd:{n:'CD',p:'CD',ic:'🎵'},cdrom:{n:'CD-ROM',p:'CD-ROM',ic:'💿'}};
const TYK=Object.keys(TYPES);
const typeOf=b=>b&&TYPES[b.type]?b.type:'livre';
const isEanType=t=>t==='dvd'||t==='cd'||t==='cdrom';
const STY={dvd:{'a-lire':'À voir','en-cours':'Commencé','lu':'Vu'},cd:{'a-lire':'À écouter','en-cours':'Commencé','lu':'Écouté'},cdrom:{'a-lire':'À essayer','en-cours':'Commencé','lu':'Utilisé'}};
const stMap=t=>STY[t]||STATUTS;
const stLabel=(t,k)=>stMap(t)[k]||'';
const TGEN={dvd:['Film','Série TV','Animation','Documentaire','Concert et spectacle','Jeunesse','Divers'],cd:['Rock','Pop','Jazz','Classique','Chanson française','Musique du monde','Bande originale','Électronique','Rap','Folk','Blues','Jeunesse','Divers'],cdrom:['Jeu','Logiciel','Encyclopédie','Éducatif','Divers']};
const LBL={bd:{auteur:'Scénariste'},dvd:{auteur:'Réalisateur',editeur:'Studio / éditeur',isbn:'Code-barres (EAN)',serie:'Série / saga',tome:'N° dans la série',dateLecture:'Vu le','#lecture':'Mon visionnage'},
  cd:{auteur:'Artiste',editeur:'Label',isbn:'Code-barres (EAN)',dateLecture:'Écouté le','#lecture':'Mon écoute'},
  cdrom:{auteur:'Développeur',isbn:'Code-barres (EAN)',genre:'Catégorie',dateLecture:'Utilisé le','#lecture':'Mon utilisation'}};
const lbl=(t,k,d)=>(LBL[t]&&LBL[t][k])||d;
const UNKAU={livre:'Auteur inconnu',bd:'Auteur inconnu',dvd:'Réalisateur inconnu',cd:'Artiste inconnu',cdrom:'Développeur inconnu'};
const fmtDur=m=>{m=parseInt(m,10);if(!(m>0))return '';return m>=60?Math.floor(m/60)+' h '+String(m%60).padStart(2,'0'):m+' min'};
let HASTYPES=false;
const stars=n=>{n=+n||0;return n?'★'.repeat(n)+'☆'.repeat(5-n):''};
const splitTags=t=>String(t||'').split(/[,;]/).map(x=>x.trim()).filter(Boolean);
const GCOL={'Roman':'--g-roman','Policier':'--g-policier','Bande dessinée':'--g-bd','Jeunesse':'--g-jeunesse','Histoire':'--g-histoire','Essai':'--g-essai','Philosophie et religion':'--g-philo','Arts, photos et musique':'--g-arts','Tourisme et montagne':'--g-tourisme','Scolaire':'--g-scolaire','Divers':'--g-divers'};
const gvar=g=>{let c=GCOL[g];if(!c){try{const r=gpref().ren;for(const k in r)if(r[k]===g&&GCOL[k]){c=GCOL[k];break}}catch(e){}}return 'var('+(c||'--g-divers')+')'};
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtDate=d=>{if(!d)return'';const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(d);return m?`${m[3]}/${m[2]}/${m[1]}`:d};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const $=id=>document.getElementById(id);
function authorKey(a){return norm(a).replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(Boolean).sort().join(' ')}
function sortName(n){n=n.split(/[,;]/)[0].trim();if(/^collectif$/i.test(n))return'~collectif';const w=n.split(/\s+/);if(w.length>1&&w[0]===w[0].toUpperCase()&&w[0].length>1)return n;return w.length>1?w[w.length-1]+' '+w.slice(0,-1).join(' '):n}
const safeUrl=u=>/^(https:\/\/|data:image\/(jpeg|png|webp);base64,)/.test(u||'')?u:'';

let data=store.load();if(isTout())data=curData();
let books=[],byId=new Map(),authors=new Map(),GENRES=[],LIEUX=[],TAGS=[],SERIES=new Map();
function load(){
  books=Object.keys(data).filter(id=>!(data[id]&&data[id].corbeille)).map(id=>{const v=data[id]||{};const b={id};FIELDS.forEach(f=>b[f]=String(v[f]==null?'':v[f]).trim());
    /* couverture de l'ordinateur (petite image ajoutée par le programme PC) sauf image choisie à la main */
    if(!/^data:/.test(b.couverture)&&/^data:image\//.test(v.couvPC||''))b.couverture=v.couvPC;
    b.type=typeOf(b);b.rayon=b.emplacement;b.titre=b.titre||'(sans titre)';b.akey=authorKey(b.auteur);b.tags=splitTags(b.etiquettes);b.skey=norm(b.serie).trim();b.retard=!!(b.pretA&&b.retourPrevu&&b.retourPrevu<today());b.emprunt=!!(b.emprunt||b.empruntDe||b.aRendre);b.rendreRetard=!!(b.emprunt&&b.aRendre&&b.aRendre<today());
    b.s=norm([b.titre,b.auteur,b.editeur,b.collection,b.isbn,b.rayon,b.annee,b.serie,b.etiquettes,b.dessinateur,b.acteurs,b.plateforme,b.catalogue].join(' '));
    b.tkey=norm(b.titre).replace(/^(le |la |les |l'|un |une |des |the )/,'');return b});
  byId=new Map(books.map(b=>[b.id,b]));HASTYPES=books.some(b=>b.type!=='livre');
  authors=new Map();
  books.forEach(b=>{if(!b.auteur||!b.akey)return;let a=authors.get(b.akey);if(!a){a={key:b.akey,names:new Map(),n:0};authors.set(b.akey,a)}a.n++;a.names.set(b.auteur,(a.names.get(b.auteur)||0)+1)});
  authors.forEach(a=>{let best='',bn=-1;a.names.forEach((n,nm)=>{const sc=n*10+(nm!==nm.toUpperCase()?5:0);if(sc>bn){bn=sc;best=nm}});a.name=best;a.sort=norm(sortName(best))});
  const gs=new Set(books.map(b=>b.genre).filter(Boolean));GENRES=[...Object.keys(GCOL).filter(g=>gs.has(g)),...[...gs].filter(g=>!GCOL[g]).sort()];
  const lc=new Map();books.forEach(b=>{if(b.lieu)lc.set(b.lieu,(lc.get(b.lieu)||0)+1)});LIEUX=[...lc].sort((a,b)=>b[1]-a[1]).map(x=>x[0]);Object.keys(extraPlaces()).forEach(l=>{if(l&&!LIEUX.includes(l))LIEUX.push(l)});
  const tg=new Map();books.forEach(b=>b.tags.forEach(t=>{const k=norm(t);if(!tg.has(k))tg.set(k,t)}));TAGS=[...tg.values()].sort((a,b)=>a.localeCompare(b,'fr'));
  SERIES=new Map();books.forEach(b=>{if(!b.skey)return;let x=SERIES.get(b.skey);if(!x){x={key:b.skey,name:b.serie,books:[]};SERIES.set(b.skey,x)}x.books.push(b)});
  SERIES.forEach(x=>{x.books.sort((a,b)=>(parseFloat(a.tome)||999)-(parseFloat(b.tome)||999));const nums=new Set(x.books.map(b=>parseInt(b.tome,10)).filter(n=>n>0));const mx=Math.max(0,...nums);x.max=mx;x.missing=[];for(let i=1;i<mx;i++)if(!nums.has(i))x.missing.push(i)});
}
function persist(){setTimeout(()=>{try{refreshThumbs();coversSoon()}catch(e){}},0);try{const lv=activeLib().livres;for(const id in lv)fixEnt(lv[id])}catch(e){}syncRecord();const ok=store.save();load();if(!ok)toast('Attention : l\'enregistrement a échoué');return ok}
function newId(){return 'm-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}
function findDup(titre,auteur,skip,isbn,ty){const t=norm(titre).trim();const ak=authorKey(auteur);const i=String(isbn||'').replace(/[^0-9X]/gi,'');return books.find(x=>x.id!==skip&&(!ty||x.type===ty)&&((norm(x.titre).trim()===t&&(!ak||!x.akey||x.akey===ak))||(i.length>=10&&x.isbn&&x.isbn.replace(/[^0-9X]/gi,'')===i)))}
/* Même livre ? ISBN égal (13 ou 10 chiffres), ou titre et auteur proches (après recherche sur Internet) */
const isbnKey=i=>{i=String(i||'').replace(/[^0-9X]/gi,'').toUpperCase();return i.length===13&&i.startsWith('978')?isbn10(i):i};
const tKey=t=>norm(t).replace(/\(.*?\)/g,' ').replace(/^\s*(le |la |les |l'|l’|un |une |des |the |a )/,'').replace(/[^a-z0-9]/g,'');
function sameAuthor(a,b){const w=x=>new Set(norm(x).split(/[^a-z]+/).filter(v=>v.length>=3));const A=w(a),B=w(b);if(!A.size||!B.size)return true;for(const v of A)if(B.has(v))return true;return false}
const numsOf=t=>(norm(t).match(/\d+/g)||[]).join(',');
const mainKey=t=>tKey(String(t||'').split(/\s+[:\-–]\s+|\s*:\s+/)[0]);
function lev(a,b){let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++)c.push(Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1)));p=c}return p[b.length]}
function similar(a,b){
  if(typeOf(a)!==typeOf(b))return false;
  const ia=isbnKey(a.isbn),ib=isbnKey(b.isbn);
  if(ia.length>=10&&ib.length>=10&&ia!==ib)return false;
  if(!(ia.length>=10&&ia===ib)&&!sameAuthor(a.auteur,b.auteur))return false;
  const na=numsOf(a.titre),nb=numsOf(b.titre);if(na&&nb&&na!==nb)return false;
  const u=tKey(a.titre),t=tKey(b.titre);if(u.length<3||t.length<3)return false;
  if(u===t)return true;
  if(Math.min(u.length,t.length)>=8&&(u.startsWith(t)||t.startsWith(u)))return true;
  const x=mainKey(a.titre),y=mainKey(b.titre);if(x!==u&&y!==t)return false;
  return x.length>=10&&y.length>=10&&Math.abs(x.length-y.length)<=2&&lev(x,y)<=2;
}
function findSame(info){
  const k=isbnKey(info.isbn);
  if(k.length>=10){const b=books.find(x=>x.isbn&&isbnKey(x.isbn)===k&&x.type===typeOf(info));if(b)return b}
  return books.find(x=>similar(x,info))||null;
}
const pairKey=(a,b)=>[a,b].sort().join('|');
function findDupPairs(){const no=new Set(pref.get('pasdoublon',[]));const out=[];
  for(let i=0;i<books.length;i++)for(let j=i+1;j<books.length;j++){const a=books[i],b=books[j];if(!no.has(pairKey(a.id,b.id))&&similar(a,b))out.push([a,b])}
  return out}
function applyTheme(){const t=pref.get('theme','auto');if(t==='auto')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=t}
applyTheme();
if(!pref.get('since',0))pref.set('since',Date.now());
load();

/* ===== État de l'affichage ===== */
const st={type:'',q:'',lieu:'',genre:'',tri:pref.get('tri','titre'),rayon:null,rlieu:null,auteur:null,decennie:null,pret:false,statut:'',tag:'',serie:null,envie:false,retard:false,sanscouv:false,limit:150};
const views=['livres','fiche','rayons','auteurs','stats','form','scan','reglages'];
const scrollPos={};let current=null,prevView=null;

function lateReturns(){const t=today(),out=[];lib.bibliotheques.forEach(L=>{for(const id in L.livres){const v=L.livres[id];if(v&&!v.corbeille&&v.aRendre&&v.aRendre<t)out.push({lib:L.id,id})}});return out}
function filtered(){
  const words=norm(st.q).split(/\s+/).filter(Boolean);
  const r=books.filter(b=>(!st.type||b.type===st.type)&&(!st.lieu||b.lieu===st.lieu)&&(!st.genre||b.genre===st.genre)&&(st.rayon===null||(b.rayon===st.rayon&&(st.rlieu===null||(b.lieu||'')===st.rlieu)))&&(!st.auteur||b.akey===st.auteur)&&(st.decennie===null||decade(b.annee)===st.decennie)&&(!st.pret||b.pretA)&&(!st.emprunt||b.emprunt)&&(!st.retard||b.retard)&&(!st.sanscouv||!safeUrl(b.couverture))&&(st.envie?b.envie:(!b.envie||st.serie!==null||st.q))&&(!st.statut||(st.statut==='non-lu'?b.statut!=='lu':b.statut===st.statut))&&(!st.tag||b.tags.some(t=>norm(t)===norm(st.tag)))&&(st.serie===null||b.skey===st.serie)&&words.every(w=>b.s.includes(w)));
  const cmp={rendre:(a,b)=>(a.aRendre||'9999').localeCompare(b.aRendre||'9999')||a.tkey.localeCompare(b.tkey,'fr'),titre:(a,b)=>a.tkey.localeCompare(b.tkey,'fr'),
    auteur:(a,b)=>(authors.get(a.akey)?.sort||'~').localeCompare(authors.get(b.akey)?.sort||'~','fr')||a.tkey.localeCompare(b.tkey,'fr'),
    annee:(a,b)=>(+b.annee||0)-(+a.annee||0)||a.tkey.localeCompare(b.tkey,'fr'),
    rayon:(a,b)=>(a.rayon||'~').localeCompare(b.rayon||'~')||a.tkey.localeCompare(b.tkey,'fr'),
    note:(a,b)=>(+b.note||0)-(+a.note||0)||a.tkey.localeCompare(b.tkey,'fr'),
    tome:(a,b)=>a.skey.localeCompare(b.skey,'fr')||(parseFloat(a.tome)||999)-(parseFloat(b.tome)||999)||a.tkey.localeCompare(b.tkey,'fr'),
    recent:(a,b)=>(b.dateAcq||'').localeCompare(a.dateAcq||'')||(b.id>a.id?1:-1)}[st.tri]||((a,b)=>a.tkey.localeCompare(b.tkey,'fr'));
  return r.sort(cmp);
}
function decade(y){y=parseInt(y,10);return y>1000?Math.floor(y/10)*10:''}
/* image vide (Amazon renvoie un point de 1×1 quand il n'a pas la couverture) : on l'oublie et on recherche */
const badCovers=new Set();let badT=0;
window.covLoad=(im,id)=>{if(im.naturalWidth>20&&im.naturalHeight>20)return;im.remove();if(!id||!data[id]||!/^https:/.test(data[id].couverture||''))return;
  badCovers.add(id);clearTimeout(badT);badT=setTimeout(()=>{let n=0;badCovers.forEach(i=>{if(data[i]&&/^https:/.test(data[i].couverture||'')){delete data[i].couverture;delete covTried[i];n++}});badCovers.clear();if(n){persist();if(!covRun.on)setTimeout(()=>runCovers(false),500)}},1500)};
function thumbImg(id,u){return `<img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer" onload="covLoad(this,'${esc(id)}')" onerror="covErr(this)">`}
function thumb(b){const u=safeUrl(b.couverture);return `<span class="thumb" data-tid="${esc(b.id)}">${u?thumbImg(b.id,u):''}</span>`}
/* v7.0 : une image qui n'arrive pas du premier coup (réseau lent juste après l'ajout) est redemandée deux fois avant d'être abandonnée */
window.covErr=im=>{const n=+(im.dataset.retry||0);if(n>=2||!/^https:/.test(im.src)){im.remove();return}im.dataset.retry=n+1;const u=im.src;setTimeout(()=>{if(im.isConnected){im.removeAttribute('src');im.src=u}},2500*(n+1))};
/* v7.0 : couverture trouvée en arrière-plan : la vignette s'affiche tout de suite, sans toucher le livre */
function showThumb(id,u){u=safeUrl(u);if(!u)return;document.querySelectorAll('.thumb[data-tid]').forEach(t=>{if(t.dataset.tid!==id)return;const im=t.querySelector('img');if(im&&im.getAttribute('src')===u)return;t.innerHTML=thumbImg(id,u)})}
function refreshThumbs(){document.querySelectorAll('.thumb[data-tid]').forEach(t=>{const b=byId.get(t.dataset.tid);const u=b&&safeUrl(b.couverture);if(!u)return;const im=t.querySelector('img');if(im&&im.getAttribute('src')===u)return;t.innerHTML=thumbImg(b.id,u)})}
let covSoonT=0;const covNow=new Set();
function coversSoon(){clearTimeout(covSoonT);covSoonT=setTimeout(()=>{
  /* éléments ajoutés aujourd'hui sans couverture : cherchés tout de suite, sans attendre la recherche de fond */
  const t=today(),D=data;books.filter(b=>b.dateAcq===t&&needCover(b)&&!covNow.has(b.id)).slice(0,6).forEach(b=>{covNow.add(b.id);
    coverFor(b,D).then(u=>{if(u&&D===data){store.save();refreshThumbs()}pref.set('covtry',covTried)}).catch(()=>{}).finally(()=>covNow.delete(b.id))});
  if(!covRun.on&&books.some(b=>needCover(b)&&!covNow.has(b.id)))runCovers(false)},800)}
function tyIcon(b){return HASTYPES?`<span class="tyic ty-${b.type}" title="${TYPES[b.type].n}" aria-label="${TYPES[b.type].n}">${TYPES[b.type].ic}</span>`:''}
function bookRow(b){
  const au=st.pret&&b.pretA?`Prêté à ${b.pretA}${b.datePret?' le '+fmtDate(b.datePret):''}`:[b.auteur,b.annee].filter(Boolean).join(' · ');
  return `<li><a class="book" href="#livre-${esc(b.id)}" style="--g:${gvar(b.genre)}"><span class="spine"></span>${thumb(b)}<span class="bk-main"><div class="bk-t">${tyIcon(b)}${esc(b.titre)}</div><div class="bk-a">${esc(au||UNKAU[b.type])}</div>${b.serie?`<div class="bk-a">${esc(b.serie)}${b.tome?' · tome '+esc(b.tome):''}</div>`:''}${b.statut||b.note?`<div class="bk-st">${b.statut?`<span class="st st-${b.statut}">${stLabel(b.type,b.statut)}</span>`:''}${b.note?`<span class="stars" aria-label="${b.note} sur 5">${stars(b.note)}</span>`:''}</div>`:''}</span><span class="bk-side">${b.envie?'<span class="tag wish">envie</span>':b.rayon?`<span class="shelf">${esc(b.rayon)}</span>`:`<span class="shelf none">—</span>`}${b.retard?'<span class="tag warn">prêt en retard</span>':b.pretA?'<span class="tag">prêté</span>':''}${b.rendreRetard?'<span class="tag warn">à rendre</span>':b.emprunt?'<span class="tag borrow">emprunté</span>':''}</span></a></li>`;
}
const ICON={scan:'<svg viewBox="0 0 24 24"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8v8M10 8v8M13 8v8M16.5 8v8"/></svg>',
  pen:'<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/></svg>',
  file:'<svg viewBox="0 0 24 24"><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5M12 18v-6M9 15l3 3 3-3"/></svg>'};

/* ===== Liste ===== */
let filtOpen=false;
function toolbarLivres(){
  if(!books.length){$('toolbar').innerHTML=libSelHtml();bindLibSel();return}
  const act=[];
  if(st.rayon!==null)act.push(['rayon',`Étagère <b>${esc(st.rayon||'sans code')}</b>${st.rlieu&&st.rlieu!==st.lieu&&LIEUX.length>1?` · <span translate="no">${esc(st.rlieu)}</span>`:''}`]);
  if(st.auteur)act.push(['auteur',`<b>${esc(authors.get(st.auteur)?.name||'')}</b>`]);
  if(st.decennie!==null)act.push(['decennie',`Années <b>${st.decennie||'inconnues'}</b>`]);
  if(st.serie!==null)act.push(['serie',`Série <b>${esc((SERIES.get(st.serie)||{}).name||'')}</b>`]);
  if(st.retard)act.push(['retard','<b>Prêts en retard</b>']);
  if(st.sanscouv)act.push(['sanscouv','<b>Sans couverture</b>']);
  const tyc={};books.forEach(b=>{tyc[b.type]=(tyc[b.type]||0)+1});const tys=TYK.filter(t=>tyc[t]);
  let nf=0;if(st.statut)nf++;if(st.envie)nf++;if(st.pret)nf++;if(st.emprunt)nf++;if(st.genre)nf++;if(st.tag)nf++;if(st.rayon!==null)nf++;if(SEL)nf++;
  $('toolbar').innerHTML=libSelHtml()+`
  <div class="srow"><div class="search"><svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
    <input id="q" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="Titre, auteur, éditeur, ISBN…" value="${esc(st.q)}" aria-label="Rechercher">
    <button class="clear" id="qclear" aria-label="Effacer" ${st.q?'':'hidden'}>×</button></div>
  <button class="fbtn" id="fbtn" aria-expanded="${filtOpen}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M7 12h10M10 18h4"/></svg><span>Filtres</span>${nf?`<b>${nf}</b>`:''}</button></div>
  ${LIEUX.length>1||tys.length>1||st.type?`<div class="quick">${LIEUX.length>1?`<select class="chip${st.lieu?' on':''}" id="qlieu" aria-label="Lieu"><option value="">Tous les lieux</option>${LIEUX.map(l=>`<option value="${esc(l)}" ${st.lieu===l?'selected':''}>${esc(l)}</option>`).join('')}</select>`:''}${tys.length>1||st.type?`<select class="chip${st.type?' on':''}" id="qtype" aria-label="Type"><option value="">Tous les types</option>${tys.map(t=>`<option value="${t}" ${st.type===t?'selected':''}>${TYPES[t].p} · ${tyc[t]}</option>`).join('')}</select>`:''}</div>`:''}
  ${act.length?`<div class="row" id="actrow">${act.map(([k,l])=>`<button class="chip active-filter" data-off="${k}" aria-label="Retirer le filtre">${l} ✕</button>`).join('')}</div>`:''}
  <div class="fpanel" id="fpanel" ${filtOpen?'':'hidden'}>
  <div class="row" id="chips">
    <button class="chip" id="selchip" aria-pressed="${!!SEL}">☑ <span>Sélectionner</span></button>
  </div>
  <div class="row" id="row2">
    <select class="chip" id="statut" aria-label="Lecture"><option value="">Lecture : tous</option>${[['a-lire','À lire'],['en-cours','En cours'],['lu','Lus'],['non-lu','Pas encore lus']].map(([v,l])=>`<option value="${v}" ${st.statut===v?'selected':''}>${l}</option>`).join('')}</select>
    <button class="chip" id="enviechip" aria-pressed="${st.envie}">Liste d'envies · ${books.filter(x=>x.envie).length}</button>
    ${(()=>{const nl=books.filter(x=>x.retard).length;return `<button class="chip${nl?' latechip':''}" id="pretchip" aria-pressed="${st.pret}"${nl?` title="${nl} en retard"`:''}>Prêtés · ${books.filter(x=>x.pretA).length}</button>`})()}
    ${(()=>{const ne=books.filter(x=>x.emprunt).length,nl=books.filter(x=>x.rendreRetard).length;return ne||st.emprunt?`<button class="chip${nl?' latechip':''}" id="empchip" aria-pressed="${st.emprunt}"><span>Empruntés</span> · ${ne}</button>`:''})()}
    ${TAGS.length?`<select class="chip" id="tagsel" aria-label="Étiquette"><option value="">Étiquettes</option>${TAGS.map(t=>`<option ${norm(st.tag)===norm(t)?'selected':''}>${esc(t)}</option>`).join('')}</select>`:''}
    ${raySelHtml()}
    <select class="chip" id="genre" aria-label="Genre"><option value="">Tous les genres</option>${GENRES.filter(g=>!st.type||books.some(b=>b.type===st.type&&b.genre===g)).map(g=>`<option ${st.genre===g?'selected':''}>${esc(g)}</option>`).join('')}</select>
    <select class="chip" id="tri" aria-label="Trier par">${[['titre','Tri : titre'],['auteur','Tri : auteur'],['annee','Tri : année'],['rayon','Tri : étagère'],['recent','Tri : derniers ajoutés'],['note','Tri : note'],['tome','Tri : série et tome'],['rendre','Tri : date de retour']].map(([v,l])=>`<option value="${v}" ${st.tri===v?'selected':''}>${l}</option>`).join('')}</select>
  </div>
  ${nf?`<button class="linkbtn fclear" id="fclear">Tout effacer</button>`:''}
  </div>`;
  bindLibSel();
  const rs=$('raysel');if(rs)rs.onchange=e=>{const v=e.target.value;if(v==='*'){st.rayon=null;st.rlieu=null}else if(v[0]==='@'){const [l,r]=v.slice(1).split('|').map(decodeURIComponent);st.rayon=r;st.rlieu=l;if(l)st.lieu=l}else{st.rayon=v;st.rlieu=LIEUX.length>1||st.lieu?st.lieu:null}st.limit=150;toolbarLivres();renderList()};
  const q=$('q');
  q.addEventListener('input',()=>{st.q=q.value;st.limit=150;$('qclear').hidden=!q.value;renderList()});
  $('qclear').onclick=()=>{st.q='';q.value='';$('qclear').hidden=true;renderList();q.focus()};
  $('fbtn').onclick=()=>{filtOpen=!filtOpen;$('fpanel').hidden=!filtOpen;$('fbtn').setAttribute('aria-expanded',String(filtOpen))};
  const fc=$('fclear');if(fc)fc.onclick=()=>{Object.assign(st,{genre:'',rayon:null,rlieu:null,pret:false,emprunt:false,statut:'',tag:'',envie:false,limit:150});SEL=null;toolbarLivres();renderList()};
  const ql=$('qlieu');if(ql)ql.onchange=e=>{st.lieu=e.target.value;if(st.lieu&&st.rayon!==null&&(st.rlieu!==null?st.rlieu!==st.lieu:!shelvesOf(st.lieu).includes(st.rayon))){st.rayon=null;st.rlieu=null}st.limit=150;toolbarLivres();renderList()};
  const qt=$('qtype');if(qt)qt.onchange=e=>{st.type=e.target.value;if(st.type)pref.set('addtype',st.type);st.genre='';st.limit=150;toolbarLivres();renderList()};
  const ar=$('actrow');
  $('chips').onclick=ar?ar.onclick=e=>chipsClick(e):e=>chipsClick(e);
  function chipsClick(e){const c=e.target.closest('button.chip');if(!c||c.id==='selchip')return;
    if(c.dataset.off){const k=c.dataset.off;st[k]=(k==='retard'||k==='sanscouv')?false:null;if(k==='rayon')st.rlieu=null;toolbarLivres();renderList();return}
    st.lieu=c.dataset.lieu;if(st.lieu&&st.rayon!==null&&(st.rlieu!==null?st.rlieu!==st.lieu:!shelvesOf(st.lieu).includes(st.rayon))){st.rayon=null;st.rlieu=null}st.limit=150;toolbarLivres();renderList()}
  $('selchip').onclick=()=>{SEL=SEL?null:new Set();toolbarLivres();renderList()};
  const ec=$('empchip');if(ec)ec.onclick=()=>{st.emprunt=!st.emprunt;if(st.emprunt)st.tri='rendre';st.limit=150;toolbarLivres();renderList()};
  $('pretchip').onclick=()=>{st.pret=!st.pret;st.limit=150;toolbarLivres();renderList()};
  const tr=$('typerow');if(tr)tr.onclick=e=>{const c=e.target.closest('button[data-ty]');if(!c)return;st.type=c.dataset.ty;if(st.type)pref.set('addtype',st.type);st.genre='';st.limit=150;toolbarLivres();renderList()};
  $('genre').onchange=e=>{st.genre=e.target.value;st.limit=150;toolbarLivres();renderList()};
  $('statut').onchange=e=>{st.statut=e.target.value;st.limit=150;toolbarLivres();renderList()};
  $('enviechip').onclick=()=>{st.envie=!st.envie;st.limit=150;toolbarLivres();renderList()};
  const ts=$('tagsel');if(ts)ts.onchange=e=>{st.tag=e.target.value;st.limit=150;toolbarLivres();renderList()};
  $('tri').onchange=e=>{st.tri=e.target.value;pref.set('tri',st.tri);renderList()};
}
/* Lieux et étagères créés à l'avance (encore sans livre) : pref « rangements » = {lieu:[étagères]} par bibliothèque */
/* v8.5 : lieu et étagère préchoisis pour les ajouts, gardés pour chaque bibliothèque ;
   seuls les lieux de la bibliothèque qui reçoit les ajouts sont proposés */
function addLieux(){const L=activeLib(),c=new Map();for(const id in L.livres){const v=L.livres[id];if(v&&!v.corbeille&&v.lieu){const l=String(v.lieu).trim();if(l)c.set(l,(c.get(l)||0)+1)}}
  const out=[...c].sort((a,b)=>b[1]-a[1]).map(x=>x[0]);Object.keys(extraPlaces()).forEach(l=>{if(l&&!out.includes(l))out.push(l)});return out}
function prefLieu(){const o=pref.get('lieulib',{})||{};const k=lib.actif;if(Object.prototype.hasOwnProperty.call(o,k))return String(o[k].lieu||'');const g=pref.get('lieu','');return g&&addLieux().includes(g)?g:''}
function prefRayon(){const o=pref.get('lieulib',{})||{};const k=lib.actif;if(Object.prototype.hasOwnProperty.call(o,k))return String(o[k].rayon||'');const g=pref.get('lieu','');return g&&addLieux().includes(g)?pref.get('rayon',''):''}
function setPrefLieu(v){const o=pref.get('lieulib',{})||{};const k=lib.actif;o[k]=Object.assign({lieu:'',rayon:prefRayon()},o[k]||{},{lieu:String(v||'')});pref.set('lieulib',o)}
function setPrefRayon(v){const o=pref.get('lieulib',{})||{};const k=lib.actif;o[k]=Object.assign({lieu:prefLieu(),rayon:''},o[k]||{},{rayon:String(v||'')});pref.set('lieulib',o)}
function RKEY(){return 'rangements-'+((lib&&lib.actif)||'b0')}
function extraPlaces(){const o=pref.get(RKEY(),{});return o&&typeof o==='object'&&!Array.isArray(o)?o:{}}
function addPlace(lieu,rayon){lieu=String(lieu||'').trim();rayon=String(rayon||'').trim().toUpperCase();if(!lieu&&!rayon)return;
  const o=extraPlaces();const k=lieu||'';o[k]=o[k]||[];if(rayon&&!o[k].includes(rayon))o[k].push(rayon);pref.set(RKEY(),o);if(lieu&&!LIEUX.includes(lieu))LIEUX.push(lieu)}
function removePlace(lieu,rayon){const o=extraPlaces();if(rayon==null)delete o[lieu];else if(o[lieu])o[lieu]=o[lieu].filter(r=>r!==rayon);pref.set(RKEY(),o);load()}
function shelvesOf(lieu){const ex=extraPlaces();const extra=lieu?(ex[lieu]||[]):Object.values(ex).flat();
  return [...new Set(books.filter(b=>!b.envie&&(!lieu||b.lieu===lieu)).map(b=>b.rayon).filter(Boolean).concat(extra))].sort((a,b)=>a.localeCompare(b,'fr',{numeric:true}))}
/* Champ avec liste de choix (v6.8) : la flèche ou un appui sur le champ montre TOUTE la liste, même si le champ est déjà rempli ;
   en tapant, la liste se réduit aux choix qui contiennent le texte. getOpts() est relu à chaque ouverture (étagères du lieu choisi). */
function combo(inp,getOpts,o){o=o||{};if(!inp||inp.dataset.combo)return;inp.dataset.combo='1';inp.removeAttribute('list');
  const w=document.createElement('span');w.className='combo';inp.parentNode.insertBefore(w,inp);w.appendChild(inp);
  const bt=document.createElement('button');bt.type='button';bt.className='combo-btn';bt.setAttribute('aria-label','Afficher la liste');bt.tabIndex=-1;bt.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>';w.appendChild(bt);
  const ul=document.createElement('ul');ul.className='combo-list';ul.setAttribute('role','listbox');ul.hidden=true;w.appendChild(ul);
  const fix=v=>{v=String(v||'').trim();return o.upper?v.toUpperCase():v};
  const draw=all=>{const raw=fix(inp.value),q=all?'':norm(raw).trim();const opts=getOpts();const os=opts.filter(x=>!q||norm(x).includes(q));
    const exact=raw&&opts.some(x=>norm(x)===norm(raw));
    let h=os.map(x=>`<li role="option" translate="no" data-v="${esc(x)}"${x===inp.value?' aria-selected="true"':''}>${esc(x)}</li>`).join('');
    /* créer sur place : « Créer “xxx” » si le texte tapé n'existe pas, sinon « + Nouveau… » */
    if(o.newLabel){if(!all&&raw&&!exact)h+=`<li role="option" class="combo-new" data-new="${esc(raw)}">+ ${esc(o.createLabel||'Créer')} « <span translate="no">${esc(raw)}</span> »</li>`;
      else h+=`<li role="option" class="combo-new" data-new="">${esc(o.newLabel)}</li>`}
    if(!h){ul.hidden=true;return}
    ul.innerHTML=h;ul.hidden=false;const sel=ul.querySelector('[aria-selected]');if(sel)sel.scrollIntoView({block:'nearest'})};
  const close=()=>{ul.hidden=true};
  const set=v=>{inp.value=v;close();inp.dispatchEvent(new Event('input',{bubbles:true}));close();inp.dispatchEvent(new Event('change',{bubbles:true}))};
  bt.addEventListener('pointerdown',e=>e.preventDefault());
  bt.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(!ul.hidden)return close();inp.focus();draw(true)});
  inp.addEventListener('click',()=>{if(ul.hidden)draw(true)});
  inp.addEventListener('input',()=>draw(false));
  inp.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
  inp.addEventListener('blur',()=>setTimeout(close,150));
  ul.addEventListener('pointerdown',e=>e.preventDefault());
  ul.addEventListener('click',e=>{const li=e.target.closest('li');if(!li)return;e.preventDefault();e.stopPropagation();
    if(li.dataset.v!==undefined)return set(li.dataset.v);
    const v=fix(li.dataset.new);
    if(!v){close();inp.value='';inp.placeholder=o.newPh||'';inp.focus();return}
    if(o.create)o.create(v);set(v);toast((o.createdMsg||'Créé')+' : '+v)});
}
/* remplace un sélecteur par une zone de saisie (nouveau lieu / nouvelle étagère) ; cb(valeur) ou cb(null) si annulé */
function askInline(sel,placeholder,upper,cb){const inp=document.createElement('input');inp.className=sel.className.replace(/\bon\b/,'')+' presel-in';inp.placeholder=placeholder;inp.autocomplete='off';if(upper)inp.setAttribute('autocapitalize','characters');
  sel.replaceWith(inp);inp.focus();let done=false;
  const ok=()=>{if(done)return;done=true;let v=inp.value.trim();if(upper)v=v.toUpperCase();cb(v||null)};
  inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();inp.blur()}else if(e.key==='Escape'){done=true;cb(null)}};inp.onblur=ok}
function raySelHtml(){const sh=shelvesOf(st.lieu);if(!sh.length)return'';
  if(!st.lieu&&LIEUX.length>1){const ls=[...LIEUX];if(books.some(b=>!b.envie&&!b.lieu&&b.rayon)||(extraPlaces()['']||[]).length)ls.push('');
    const opt=(l,r)=>`<option value="@${encodeURIComponent(l)}|${encodeURIComponent(r)}" translate="no" ${st.rayon===r&&st.rlieu===l?'selected':''}>${esc(r)}</option>`;
    return `<select class="chip" id="raysel" aria-label="Étagère"><option value="*">Toutes les étagères</option>${ls.map(l=>{const rs=l?shelvesOf(l):[...new Set(books.filter(b=>!b.envie&&!b.lieu).map(b=>b.rayon).filter(Boolean).concat(extraPlaces()['']||[]))].sort((a,b)=>a.localeCompare(b,'fr',{numeric:true}));return rs.length?`<optgroup label="${esc(l||'Sans lieu')}">${rs.map(r=>opt(l,r)).join('')}</optgroup>`:''}).join('')}${books.some(b=>!b.rayon&&!b.envie)?`<option value="" ${st.rayon===''?'selected':''}>Sans étagère</option>`:''}</select>`}
  return `<select class="chip" id="raysel" aria-label="Étagère"><option value="*">Toutes les étagères</option>${sh.map(r=>`<option value="${esc(r)}" translate="no" ${st.rayon===r?'selected':''}>${esc(r)}</option>`).join('')}${books.some(b=>!b.rayon&&!b.envie&&(!st.lieu||b.lieu===st.lieu))?`<option value="" ${st.rayon===''?'selected':''}>Sans étagère</option>`:''}</select>`}
/* Rangement présélectionné pour les prochains livres (mêmes réglages que l'écran de scan) */
function preselHtml(){const lieu=prefLieu(),ray=prefRayon();
  const ls=addLieux();if(lieu&&!ls.includes(lieu))ls.unshift(lieu);
  const rs=shelvesOf(lieu);if(ray&&!rs.includes(ray))rs.unshift(ray);
  const opt=(v,cur)=>`<option value="${esc(v)}" translate="no" ${v===cur?'selected':''}>${esc(v)}</option>`;
  return `<div class="presel" id="presel"><div class="presel-t">Rangement des livres scannés</div><div class="row">
    <select class="chip${lieu?' on':''}" id="pl-lieu" aria-label="Lieu des prochains livres"><option value="">Lieu : aucun</option>${ls.map(v=>opt(v,lieu)).join('')}<option value="*">+ Nouveau lieu…</option></select>
    <select class="chip${ray?' on':''}" id="pl-ray" aria-label="Étagère des prochains livres"><option value="">Étagère : aucune</option>${rs.map(v=>opt(v,ray)).join('')}<option value="*">+ Nouvelle étagère…</option></select>
  </div></div>`}
function bindPresel(){
  const redraw=()=>{const b=$('presel');if(b){b.outerHTML=preselHtml();bindPresel()}};
  const ask=(sel,key,up)=>askInline(sel,key==='lieu'?'Nouveau lieu':'Nouvelle étagère, ex. B02',up,v=>{if(!v)return redraw();
    if(key==='lieu')addPlace(v,'');else addPlace(prefLieu(),v);setP(key,v)});
  const setP=(key,v)=>{if(key==='lieu'){setPrefLieu(v);const r=prefRayon();if(r&&v&&!shelvesOf(v).includes(r)&&shelvesOf('').includes(r))setPrefRayon('')}else setPrefRayon(v);redraw()};
  const L=$('pl-lieu'),R=$('pl-ray');if(!L)return;
  L.onchange=()=>{if(L.value==='*')ask(L,'lieu',false);else setP('lieu',L.value)};
  R.onchange=()=>{if(R.value==='*')ask(R,'rayon',true);else setP('rayon',R.value)};
}
function welcome(){
  return `<div class="welcome"><h2>Votre bibliothèque est vide</h2>
  <p>Ajoutez vos livres un par un : scannez le code-barres au dos du livre, l'application retrouve le titre, l'auteur et la couverture sur Internet.</p>
  <div class="bigbtns">
    <a class="main" href="#scanner">${ICON.scan}<span>Scanner un livre<small>Code-barres ou numéro ISBN</small></span></a>
    <a href="#ajouter">${ICON.pen}<span>Ajouter un livre à la main<small>Pour les livres sans code-barres</small></span></a>
    <button type="button" id="w-import">${ICON.file}<span>Reprendre une sauvegarde<small>Fichier .json enregistré avant</small></span></button>
  </div>
  <p class="note">Les livres sont enregistrés sur ce téléphone, dans le dossier privé de l'application.</p></div>`;
}
/* v7.3 : sélection de plusieurs livres de la liste, puis rangement d'un coup (lieu et/ou étagère) */
let SEL=null;
function selBarHtml(r){return `<div class="selbar" id="selbar"><div class="selbar-h"><b id="selcount">${SEL.size}</b> <span>sélectionné(s)</span>
   <button type="button" class="linkbtn" id="selall">Tout sélectionner</button><button type="button" class="linkbtn" id="selnone">Aucun</button><button type="button" class="linkbtn" id="selquit">Fermer</button></div>
   <p class="note" style="margin:2px 0 6px">Touchez les livres à ranger, puis choisissez le nouvel endroit.</p>
   <div class="ls-f"><select class="chip" id="sel-lieu" aria-label="Lieu"><option value="">Lieu : ne pas changer</option>${LIEUX.map(l=>`<option value="${esc(l)}" translate="no">${esc(l)}</option>`).join('')}</select><input class="chip" id="sel-ray" autocapitalize="characters" autocomplete="off" placeholder="Étagère" aria-label="Étagère"></div>
   <button type="button" class="primary" id="selgo" style="width:100%;margin-top:8px">Ranger la sélection ici</button></div>`}
function bindSel(r){const box=$('v-livres');const cnt=()=>{const c=$('selcount');if(c)c.textContent=SEL.size};
  const mark=()=>box.querySelectorAll('a.book').forEach(a=>{const id=decodeURIComponent(a.getAttribute('href').slice(7));a.closest('li').classList.toggle('sel',SEL.has(id));a.closest('li').classList.add('selmode')});mark();
  box.onclick=e=>{if(!SEL)return;const a=e.target.closest('a.book');if(!a)return;e.preventDefault();const id=decodeURIComponent(a.getAttribute('href').slice(7));if(SEL.has(id))SEL.delete(id);else SEL.add(id);a.closest('li').classList.toggle('sel',SEL.has(id));cnt()};
  $('selall').onclick=()=>{r.forEach(b=>SEL.add(b.id));mark();cnt()};$('selnone').onclick=()=>{SEL.clear();mark();cnt()};
  $('selquit').onclick=()=>{SEL=null;box.onclick=null;toolbarLivres();renderList()};
  const L=$('sel-lieu'),Rr=$('sel-ray');
  combo(Rr,()=>shelvesOf(L.value||st.lieu||''),{upper:true,newLabel:'+ Nouvelle étagère…',newPh:'Nouvelle étagère',createLabel:'Créer l\'étagère',createdMsg:'Nouvelle étagère',create:v=>addPlace(L.value||st.lieu||'',v)});
  $('selgo').onclick=()=>{const l=L.value,ry=Rr.value.trim().toUpperCase();
    if(!SEL.size){toast('Touchez d\'abord les livres à ranger');return}if(!l&&!ry){toast('Choisissez un lieu ou une étagère');Rr.focus();return}
    let n=0;SEL.forEach(id=>{const d=data[id];if(!d)return;let ch=false;if(l&&d.lieu!==l){d.lieu=l;ch=true}if(ry&&String(d.emplacement||'')!==ry){d.emplacement=ry;ch=true}if(ch)n++});
    if(n)persist();toast(n?`${n} livre${n>1?'s':''} rangé${n>1?'s':''} : ${[l,ry].filter(Boolean).join(' · ')}`:'Rien à changer');SEL=null;box.onclick=null;toolbarLivres();renderList()}}
function renderList(){
  if(!books.length){$('vsub').textContent='';$('v-livres').innerHTML=welcome();$('w-import').onclick=importBackup;return}
  const r=filtered();const shown=r.slice(0,st.limit);
  const tot=st.envie?books.filter(b=>b.envie).length:books.filter(b=>!b.envie).length;
  $('vsub').textContent=`${r.length} / ${tot}`;
  const remind=needBackupReminder()&&!SEL;
  const lateR=SEL?[]:lateReturns();
  $('v-livres').innerHTML=(SEL?selBarHtml(r):'')+(lateR.length&&!st.emprunt?`<button class="alert rendalert" id="rendalert">⏰ <span>Livres empruntés à rendre : date dépassée</span> · <b>${lateR.length}</b></button>`:'')+(remind?`<a class="alert" href="#reglages" data-open="Sauvegarde" style="text-decoration:none;border-color:var(--accent);background:var(--accent-soft)">💾 ${autoInfo().error?'La sauvegarde automatique a échoué : touchez ici pour vérifier.':'Pensez à sauvegarder vos livres (Google Drive, Dropbox…) : touchez ici.'}</a>`:'')+(st.envie?`<p class="note">Votre liste d'envies : les livres que vous voulez acheter. Ils ne comptent pas dans votre bibliothèque.</p>`:'')+
   (r.length?`<ul class="books">${shown.map(bookRow).join('')}</ul>`:`<div class="empty">${HASTYPES?'Aucun élément ne correspond.':'Aucun livre ne correspond.'}<br>Essayez un autre mot ou retirez un filtre.</div>`)+
   (r.length>st.limit?`<button class="more" id="more">Afficher les ${Math.min(150,r.length-st.limit)} suivants (${r.length-st.limit} restants)</button>`:'');
  const m=$('more');if(m)m.onclick=()=>{st.limit+=150;renderList()};
  const ra=$('rendalert');if(ra)ra.onclick=()=>{if(!isTout()&&lateR.some(x=>x.lib!==activeLib().id))pref.set('tout',true),data=curData(),load();goList({emprunt:true,tri:'rendre'})};
  if(SEL)bindSel(r);
  const lg=$('v-livres').querySelector('details.legend');if(lg)lg.addEventListener('toggle',()=>{legendOpen=lg.open});
}
let legendOpen=false;
function legend(){
  return `<details class="legend" ${legendOpen?'open':''}><summary>Légende des couleurs</summary>
  <div class="lg-grid">${Object.keys(GCOL).map(g=>`<span class="lg"><i style="--g:${gvar(g)}"></i>${esc(gpref().ren[g]||g)}</span>`).join('')}</div>
  <div class="lg-tags"><span class="lg"><span class="shelf">A03</span>étagère</span><span class="lg"><span class="tag">prêté</span>livre prêté</span><span class="lg"><span class="tag wish">envie</span>dans la liste d'envies (pas encore acheté)</span><span class="lg"><span class="st st-lu">Lu</span><span class="stars">★★★★☆</span>lecture et note</span></div>
  <p class="note" style="margin:0">Le trait à gauche de chaque livre donne son genre.</p></details>`;
}
function goList(f){SEL=null;Object.assign(st,{type:'',q:'',lieu:'',genre:'',rayon:null,rlieu:null,auteur:null,decennie:null,pret:false,emprunt:false,statut:'',tag:'',serie:null,envie:false,retard:false,sanscouv:false,limit:150},f);scrollPos.livres=0;if(location.hash==='#livres')show('livres');else location.hash='livres'}

/* ===== Fiche ===== */
const wdTried={};
function renderFiche(b){
  $('vtitle').textContent='Fiche';$('vsub').textContent=b.lieu||'';$('toolbar').innerHTML='';
  const ty=b.type,ean=isEanType(ty);
  const rows=[['Dessinateur',b.dessinateur],['Acteurs',b.acteurs],['Plateforme',b.plateforme],['N° de catalogue',b.catalogue],[lbl(ty,'editeur','Éditeur'),b.editeur],['Collection',b.collection],['Année',b.annee],['Durée',fmtDur(b.duree)],['Format',b.support],['Zone',b.zone],[lbl(ty,'genre','Genre'),b.genre],['Lieu',b.lieu],['Étagère',b.rayon?`<span class="shelf">${esc(b.rayon)}</span>`:'',1],['Série',b.serie?`<button class="inlink" id="serlink">${esc(b.serie)}</button>${b.tome?' · tome '+esc(b.tome):''}`:'',1],['Pages',ean?'':b.pages],[ean?'Code-barres':'ISBN',b.isbn?`<span class="mono">${esc(b.isbn)}</span>`:'',1],['Ajouté le',fmtDate(b.dateAcq)],['Bibliothèque',isTout()?((libOfKey(b.id)||{}).nom||''):'']].filter(r=>r[1]);
  const amz=amzSearch(b);
  const same=b.akey?books.filter(x=>x.akey===b.akey&&x!==b):[];
  const shelf=b.rayon?books.filter(x=>x.rayon===b.rayon&&(x.lieu||'')===(b.lieu||'')&&x!==b):[];
  const cov=safeUrl(b.couverture);if(!cov)setTimeout(()=>ficheCover(b),0);
  if(ty==='dvd'&&!b.auteur&&!wdTried[b.id]&&navigator.onLine!==false){wdTried[b.id]=1;wikidataFilm(b.titre,b.annee).then(w=>{const d=data[b.id];if(!d||!w)return;let n=0;['auteur','acteurs','annee','duree'].forEach(k=>{if(w[k]&&!d[k]){d[k]=w[k];n++}});if(n){persist();toast('Fiche complétée');if(location.hash==='#livre-'+b.id)renderFiche(byId.get(b.id))}}).catch(()=>{})}
  $('v-fiche').innerHTML=`
   <div class="fiche-head"><button class="back" id="back"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m15 18-6-6 6-6"/></svg>Retour</button><div class="headbtns"><a class="edit" href="#modifier-${esc(b.id)}">Modifier</a></div>
   <div class="cover" style="--g:${gvar(b.genre)}">${cov?`<img class="cover-img" src="${esc(cov)}" alt="" referrerpolicy="no-referrer" onload="if(this.naturalWidth<=20){covLoad(this,'${esc(b.id)}')}" onerror="this.outerHTML='<div class=&quot;cover-art&quot;></div>'">`:`<div class="cover-art">${esc(b.rayon||'')}</div>`}<div style="min-width:0"><h2>${esc(b.titre)}</h2><div class="au">${b.auteur?(b.akey?`<button id="au">${esc(b.auteur)}</button>`:esc(b.auteur)):UNKAU[ty]}</div>
   <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${ty!=='livre'?`<span class="tag tytag">${TYPES[ty].ic} ${TYPES[ty].n}</span>`:''}${b.genre?`<span class="tag">${esc(b.genre)}</span>`:''}</div></div></div>
   ${b.envie?`<div class="loan pend">Dans votre liste d'envies : vous ne l'avez pas encore. <button class="ghostbtn" id="achete" style="margin-top:8px;display:block">Je l'ai acheté</button></div>`:''}
   ${b.pretA?`<div class="loan${b.retard?' late':''}">${b.retard?'⏰ <b>Retour en retard.</b> ':''}Prêté à <b>${esc(b.pretA)}</b>${b.datePret?` le ${fmtDate(b.datePret)}`:''}${b.retourPrevu?`, retour prévu le ${fmtDate(b.retourPrevu)}`:''} <button class="linkbtn" id="rendu2" style="color:var(--accent)">Il est rendu</button></div>`:''}
   ${b.emprunt?`<div class="loan${b.rendreRetard?' late':''}">${b.rendreRetard?'⏰ <b>À rendre : date dépassée.</b> ':''}<span>Livre emprunté</span>${b.empruntDe?` (<b>${esc(b.empruntDe)}</b>)`:''}. ${b.aRendre?`<span>À rendre le</span> ${fmtDate(b.aRendre)}.`:'<span>Pas de date de retour.</span>'} <button class="linkbtn" id="rendu3" style="color:var(--accent)">Je l'ai rendu</button></div>`:''}
   <div class="reading">
     <div class="seg" role="group" aria-label="Lecture">${Object.entries(stMap(ty)).map(([k,l])=>`<button type="button" data-st="${k}" aria-pressed="${b.statut===k}">${l}</button>`).join('')}</div>
     <div class="rate" role="group" aria-label="Ma note">${[1,2,3,4,5].map(i=>`<button type="button" data-n="${i}" aria-label="${i} étoile${i>1?'s':''}" class="${i<=(+b.note||0)?'on':''}">★</button>`).join('')}</div>
     ${b.avis?`<p class="avis">« ${esc(b.avis)} »</p>`:`<a class="note" href="#modifier-${esc(b.id)}" style="display:block;margin-top:6px">Écrire mon avis</a>`}
     ${b.statut==='lu'&&b.dateLecture?`<p class="note" style="margin:4px 0 0">${lbl(ty,'dateLecture','Lu le')} ${fmtDate(b.dateLecture)}</p>`:''}
   </div>
   </div>
   ${rows.length?`<dl class="meta">${rows.map(([k,v,raw])=>`<dt>${k}</dt><dd>${raw?v:esc(v)}</dd>`).join('')}</dl>`:''}
   ${b.tags.length?`<div class="tagrow">${b.tags.map(t=>`<button class="chip" data-tag="${esc(t)}">#${esc(t)}</button>`).join('')}</div>`:''}
   ${b.resume?`<div class="section">Résumé</div><p class="resume">${esc(b.resume)}</p>`:''}
   <div class="links"><a href="${amz}" target="_blank" rel="noopener" data-browser="1">Chercher sur Amazon ↗</a>${safeUrl(b.lien)||/^http:\/\//.test(b.lien)?`<a href="${esc(b.lien)}" target="_blank" rel="noopener">Lien enregistré ↗</a>`:''}</div>
   ${same.length?`<div class="section">Du même auteur · ${same.length}</div><ul class="books">${same.slice(0,12).map(bookRow).join('')}</ul>`:''}
   ${shelf.length?`<div class="section">Sur l'étagère ${esc(b.rayon)}${b.lieu&&LIEUX.length>1?' ('+esc(b.lieu)+')':''} · ${shelf.length}</div><ul class="books">${shelf.slice(0,8).map(bookRow).join('')}</ul>${shelf.length>8?`<button class="more" id="allshelf">Voir les ${shelf.length+1} livres de l'étagère</button>`:''}`:''}
   <div class="fdelbox"><button class="linkbtn delbottom" id="fdel">Supprimer</button>
   <div class="delq" id="fdelq" hidden><p>Supprimer « ${esc(b.titre)} » de la bibliothèque ?</p><div class="formbar"><button type="button" class="ghostbtn" id="fdelno">Non</button><button type="button" class="dangerbtn" id="fdelyes">Oui, supprimer</button></div></div>
   </div>`;
  $('back').onclick=()=>{if(prevView)history.back();else location.hash='livres'};
  const au=$('au');if(au)au.onclick=()=>goList({auteur:b.akey,tri:'annee'});
  const al=$('allshelf');if(al)al.onclick=()=>goList({rayon:b.rayon,rlieu:b.lieu||'',lieu:b.lieu||''});
  /* toucher la couverture (ou sa place vide) ouvre directement le changement d'image */
  const cvEl=$('v-fiche').querySelector('.cover');
  cvEl.querySelectorAll('.cover-img,.cover-art').forEach(x=>{x.classList.add('cover-tap');x.setAttribute('role','button');x.setAttribute('aria-label','Changer la couverture')});
  cvEl.addEventListener('click',e=>{if(!e.target.closest('.cover-img,.cover-art'))return;goCover=true;location.hash='modifier-'+b.id});
  $('fdel').onclick=()=>{$('fdelq').hidden=false;$('fdel').hidden=true;$('fdelq').scrollIntoView({block:'center',behavior:'smooth'})};
  $('fdelno').onclick=()=>{$('fdelq').hidden=true;$('fdel').hidden=false};
  $('fdelyes').onclick=()=>{trashBook(b.id);toast('Mis à la corbeille (Réglages › Corbeille)');if(prevView&&history.length>1)history.back();else location.replace('#livres')};
  const sl=$('serlink');if(sl)sl.onclick=()=>goList({serie:b.skey,tri:'tome'});
  $('v-fiche').querySelectorAll('[data-tag]').forEach(x=>x.onclick=()=>goList({tag:x.dataset.tag}));
  const upd=(f,msg)=>{const r=data[b.id];Object.entries(f).forEach(([k,v])=>{if(v)r[k]=v;else delete r[k]});persist();if(msg)toast(msg);renderFiche(byId.get(b.id))};
  $('v-fiche').querySelectorAll('[data-st]').forEach(x=>x.onclick=()=>{const v=b.statut===x.dataset.st?'':x.dataset.st;upd({statut:v,dateLecture:v==='lu'?(b.dateLecture||today()):''},v?'Statut : '+stLabel(ty,v):'')});
  $('v-fiche').querySelectorAll('[data-n]').forEach(x=>x.onclick=()=>{const n=+x.dataset.n;upd({note:n===(+b.note||0)?'':String(n)})});
  const ac=$('achete');if(ac)ac.onclick=()=>upd({envie:'',dateAcq:today()},'Ajouté à votre bibliothèque');
  const r3=$('rendu3');if(r3)r3.onclick=()=>{trashBook(b.id);toast('Rendu : retiré de votre collection (Réglages › Corbeille)');if(prevView&&history.length>1)history.back();else location.replace('#livres')};
  const rd=$('rendu2');if(rd)rd.onclick=()=>upd({pretA:'',datePret:'',retourPrevu:''},'Prêt terminé');
}

/* ===== Étagères ===== */
function shelfGroup(c){return /^[A-Za-z]\d/.test(c)?c[0].toUpperCase():''}
function renderRayons(){
  $('vtitle').textContent='Étagères';
  const multi=LIEUX.length>1;
  const invb=`<a class="chip invchip" href="#inventaire">📋 <span>${invGet()?'Inventaire en cours':'Faire l\'inventaire d\'une étagère'}</span></a>`;
  $('toolbar').innerHTML=multi?`<div class="row">${invb}${LIEUX.map(l=>`<a class="chip" href="#rl-${encodeURIComponent(l)}" data-jump="${esc(l)}">${esc(l)} · ${books.filter(b=>b.lieu===l).length}</a>`).join('')}</div>`:`<div class="row">${invb}</div>`;
  if(!books.length){$('vsub').textContent='';$('v-rayons').innerHTML=`<div class="empty">Aucun livre pour l'instant.</div>`;return}
  /* une étagère = le couple lieu + nom : deux lieux peuvent avoir une étagère du même nom */
  const places=multi?[...LIEUX.filter(l=>books.some(b=>b.lieu===l)),...(books.some(b=>!b.lieu||!LIEUX.includes(b.lieu))?['']:[])]:[null];
  let total=0;
  const slot=(l,c,list)=>{const gs=list.map(b=>b.genre).sort();return `<button class="slot" data-r="${esc(c)}"${l!==null?` data-l="${esc(l)}"`:''}><span class="code">${esc(c||'Sans étagère')}</span><span class="mini">${gs.slice(0,22).map(g=>`<i style="--g:${gvar(g)};height:${60+((g.length*7)%40)}%"></i>`).join('')}</span><span class="n">${list.length} livre${list.length>1?'s':''}</span></button>`};
  const block=l=>{const own=l===null?books:books.filter(b=>l?b.lieu===l:(!b.lieu||!LIEUX.includes(b.lieu)));
    const map=new Map();own.forEach(b=>{const k=b.rayon||'';if(!map.has(k))map.set(k,[]);map.get(k).push(b)});
    const codes=[...map.keys()].filter(Boolean).sort((a,b)=>a.localeCompare(b,'fr',{numeric:true}));total+=codes.length;
    const groups=[...new Set(codes.map(shelfGroup))].sort((a,b)=>(a===''?1:0)-(b===''?1:0)||a.localeCompare(b));
    return (l!==null?`<h2 class="placehead" id="rl-${encodeURIComponent(l)}" translate="no">${esc(l||'Sans lieu')}<small><span>${codes.length} étagère${codes.length>1?'s':''}</span> · <span>${own.length} livre${own.length>1?'s':''}</span></small></h2>`:'')+
      groups.map(L=>{const cs=codes.filter(c=>shelfGroup(c)===L);const n=cs.reduce((s,c)=>s+map.get(c).length,0);return `<div class="letter"><h3>${L?'Meuble '+esc(L):(groups.length>1?'Autres étagères':'Étagères')}<small>${n} livre${n>1?'s':''}</small></h3><div class="slots">${cs.map(c=>slot(l,c,map.get(c))).join('')}</div></div>`}).join('')+
      (map.has('')?`<div class="letter"><h3>Sans étagère<small>${map.get('').length} livre${map.get('').length>1?'s':''}</small></h3><div class="slots">${slot(l,'',map.get(''))}</div></div>`:'')};
  const html=places.map(block).join('');
  $('vsub').textContent=total?total+' étagère'+(total>1?'s':''):'';
  $('v-rayons').innerHTML=`<div class="shelves">${html}
   <p class="note">Chaque trait coloré est un livre, de la couleur de son genre. Une étagère s'indique dans la fiche du livre (par exemple A03 : meuble A, rayon 03)${multi?' ; chaque lieu a ses propres étagères':''}.</p></div>`;
  $('toolbar').onclick=e=>{const a=e.target.closest('[data-jump]');if(!a)return;e.preventDefault();const h=document.getElementById('rl-'+encodeURIComponent(a.dataset.jump));if(h)h.scrollIntoView({behavior:'smooth',block:'start'})};
  $('v-rayons').onclick=e=>{const s=e.target.closest('.slot');if(!s)return;const l=s.dataset.l;goList(l===undefined?{rayon:s.dataset.r,tri:'titre'}:{rayon:s.dataset.r,rlieu:l,lieu:l,tri:'titre'})};
}

/* ===== Auteurs ===== */
let aq='',aMode='auteurs';
function renderSeries(){
  $('vtitle').textContent='Séries';$('vsub').textContent=SERIES.size?SERIES.size+' série'+(SERIES.size>1?'s':''):'';
  $('toolbar').innerHTML=modeRow();bindMode();
  const list=[...SERIES.values()].sort((a,b)=>a.name.localeCompare(b.name,'fr'));
  $('v-auteurs').innerHTML=list.length?`<ul class="authors">${list.map(x=>`<li><button data-s="${esc(x.key)}"><span class="nm">${esc(x.name)}<small class="miss">${x.books.length} livre${x.books.length>1?'s':''}${x.max?' · tomes '+[...new Set(x.books.map(b=>b.tome).filter(Boolean))].join(', '):''}${x.missing.length?` · <b>manque${x.missing.length>1?'nt':''} ${x.missing.slice(0,12).join(', ')}${x.missing.length>12?'…':''}</b>`:''}</small></span><span class="ct">${x.books.length}</span></button></li>`).join('')}</ul>
   <p class="note">Les tomes manquants sont ceux qui manquent entre le tome 1 et le plus grand tome que vous avez. Indiquez la série et le numéro de tome dans la fiche de chaque livre.</p>`
   :`<div class="empty">Aucune série pour l'instant.<br>Indiquez la série et le tome dans la fiche d'un livre (bouton Modifier).</div>`;
  $('v-auteurs').onclick=e=>{const b=e.target.closest('button[data-s]');if(b)goList({serie:b.dataset.s,tri:'tome'})};
}
function modeRow(){return `<div class="row"><button class="chip" data-mode="auteurs" aria-pressed="${aMode==='auteurs'}">Auteurs</button><button class="chip" data-mode="series" aria-pressed="${aMode==='series'}">Séries</button></div>`}
function bindMode(){document.querySelectorAll('[data-mode]').forEach(x=>x.onclick=()=>{aMode=x.dataset.mode;pref.set('amode',aMode);aMode==='series'?renderSeries():renderAuteurs()})}
aMode=pref.get('amode','auteurs');
function renderAuteurs(){
  if(aMode==='series')return renderSeries();
  $('vtitle').textContent='Auteurs';$('vsub').textContent=authors.size?authors.size+' auteur'+(authors.size>1?'s':''):'';
  $('toolbar').innerHTML=`<div class="search"><svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="aq" type="search" autocomplete="off" placeholder="Chercher un auteur" value="${esc(aq)}" aria-label="Chercher un auteur"><button class="clear" id="aqclear" aria-label="Effacer" ${aq?'':'hidden'}>×</button></div>
   <div class="row"><button class="chip" data-mode="auteurs" aria-pressed="true">Auteurs</button><button class="chip" data-mode="series" aria-pressed="false">Séries</button><button class="chip" id="atri" aria-pressed="false">Trier par nombre de livres</button></div>`;
  bindMode();
  let byCount=false;
  const li=a=>`<li><button data-k="${esc(a.key)}"><span class="nm">${esc(a.name)}</span><span class="ct">${a.n}</span></button></li>`;
  const draw=()=>{
    const w=norm(aq).split(/\s+/).filter(Boolean);
    let list=[...authors.values()].filter(a=>w.every(x=>a.key.includes(x)||norm(a.name).includes(x)));
    if(!list.length){$('v-auteurs').innerHTML=`<div class="empty">${authors.size?'Aucun auteur trouvé.':'Aucun auteur pour l\'instant.'}</div>`;return}
    if(byCount){list.sort((a,b)=>b.n-a.n||a.sort.localeCompare(b.sort,'fr'));$('v-auteurs').innerHTML=`<ul class="authors">${list.map(li).join('')}</ul>`}
    else{list.sort((a,b)=>a.sort.localeCompare(b.sort,'fr'));let html='',cur='';
      list.forEach(a=>{const L=/[a-z]/.test(a.sort[0])?a.sort[0].toUpperCase():'#';if(L!==cur){if(cur)html+='</ul>';html+=`<div class="az">${L==='#'?'Collectif / autres':L}</div><ul class="authors">`;cur=L}html+=li(a)});
      $('v-auteurs').innerHTML=html+'</ul>'}
  };
  $('aq').oninput=e=>{aq=e.target.value;$('aqclear').hidden=!aq;draw()};
  $('aqclear').onclick=()=>{aq='';$('aq').value='';$('aqclear').hidden=true;draw();$('aq').focus()};
  $('atri').onclick=e=>{byCount=!byCount;e.target.setAttribute('aria-pressed',byCount);draw()};
  $('v-auteurs').onclick=e=>{const b=e.target.closest('button[data-k]');if(b)goList({auteur:b.dataset.k,tri:'annee'})};
  draw();
}

/* ===== Statistiques ===== */
function renderStats(){
  $('vtitle').textContent='Statistiques';$('vsub').textContent='';$('toolbar').innerHTML='';
  const own=books.filter(b=>!b.envie);
  const n=own.length,pret=own.filter(b=>b.pretA),isbn=own.filter(b=>b.isbn).length,wish=books.length-n;
  const pages=own.reduce((s,b)=>s+(parseInt(b.pages,10)||0),0);
  const cnt=f=>{const m=new Map();own.forEach(b=>{const k=f(b);m.set(k,(m.get(k)||0)+1)});return [...m].sort((a,b)=>b[1]-a[1])};
  const genres=cnt(b=>b.genre||'Sans genre'),lieux=cnt(b=>b.lieu||'—');
  const dec=cnt(b=>decade(b.annee)).filter(d=>d[0]!=='').sort((a,b)=>a[0]-b[0]);const dmax=Math.max(1,...dec.map(d=>d[1]));
  const nodate=own.filter(b=>decade(b.annee)==='').length;
  const bars=(arr,key,color)=>{if(!arr.length)return'';const mx=arr[0][1];return `<div class="bars">${arr.map(([k,v])=>`<button class="bar" data-${key}="${esc(k)}" style="--g:${color?color(k):'var(--accent)'}"><span class="lb">${esc(k)}</span><span class="tr"><i style="width:${(v/mx*100).toFixed(1)}%"></i></span><span class="v">${v}</span></button>`).join('')}</div>`};
  const topA=[...authors.values()].filter(a=>!/collectif/i.test(a.name)).sort((a,b)=>b.n-a.n).slice(0,8);
  const pagesTxt=pages>=10000?(Math.round(pages/1000)*1000).toLocaleString((window.LOCALE||'fr-FR')):pages.toLocaleString((window.LOCALE||'fr-FR'));
  const lus=own.filter(b=>b.statut==='lu'),enc=own.filter(b=>b.statut==='en-cours'),alire=own.filter(b=>b.statut==='a-lire');
  const y=String(new Date().getFullYear());const lusAn=lus.filter(b=>(b.dateLecture||'').startsWith(y)).length;
  const noted=own.filter(b=>+b.note);const moy=noted.length?(noted.reduce((s,b)=>s+(+b.note),0)/noted.length).toLocaleString((window.LOCALE||'fr-FR'),{maximumFractionDigits:1}):'';
  const late=own.filter(b=>b.retard);
  const pl=(v,w)=>v+' '+w+(v>1?'s':'');
  $('v-stats').innerHTML=(books.length?`
   <div class="kpis"><div class="kpi"><b>${n}</b><span>${HASTYPES?'élément':'livre'}${n>1?'s':''}</span></div><div class="kpi"><b>${authors.size}</b><span>auteur${authors.size>1?'s':''}</span></div>
   <div class="kpi"><b>${pagesTxt}</b><span>pages${pages>=10000?' (environ)':''}</span></div><div class="kpi"><b>${pret.length}</b><span>prêté${pret.length>1?'s':''} en ce moment</span></div></div>
   <div class="section">Mes lectures</div>
   <div class="kpis" style="padding-top:0"><button class="kpi" data-go="lu"><b>${lus.length}</b><span>lu${lus.length>1?'s':''} (dont ${lusAn} en ${y})</span></button><button class="kpi" data-go="en-cours"><b>${enc.length}</b><span>en cours</span></button>
   <button class="kpi" data-go="a-lire"><b>${alire.length}</b><span>à lire</span></button><div class="kpi"><b>${moy||'—'}</b><span>note moyenne${noted.length?' ('+pl(noted.length,'livre')+' noté'+(noted.length>1?'s':'')+')':''}</span></div></div>
   ${wish?`<button class="more" data-go="envie">Liste d'envies : ${pl(wish,'livre')} à acheter</button>`:''}
   ${late.length?`<div class="section">Prêts en retard</div><ul class="books">${late.map(bookRow).join('')}</ul>`:''}
   ${(()=>{const tc=cnt(b=>TYPES[b.type].p);return tc.length>1?`<div class="section">Par type</div>${bars(tc,'type')}`:''})()}
   ${lieux.length>1?`<div class="section">Par lieu</div>${bars(lieux,'lieu')}`:''}
   ${n?`<div class="section">Par genre</div>${bars(genres,'genre',g=>gvar(g))}`:''}
   ${dec.length?`<div class="section">Par décennie de parution</div>
   <div class="decades">${dec.map(([d,v])=>`<button data-dec="${d}" aria-label="${d} : ${v} livres"><em>${v}</em><i style="height:${(v/dmax*100).toFixed(1)}%"></i></button>`).join('')}</div>
   <div class="dlabels">${dec.map(([d])=>`<span>${String(d).slice(2)}</span>`).join('')}</div>
   <p class="note">Années 19xx puis 20xx (« 00 » = 2000). ${nodate} livre${nodate>1?'s':''} sans année.</p>`:''}
   ${topA.length?`<div class="section">Auteurs les plus présents</div>${bars(topA.map(a=>[a.name,a.n]),'none')}`:''}
   ${pret.length&&!late.length?`<div class="section">Livres prêtés</div><ul class="books">${pret.map(bookRow).join('')}</ul>`:''}
   <p class="note">${isbn} livre${isbn>1?'s ont':' a'} un ISBN.</p>`:`<div class="empty">Les statistiques apparaîtront quand vous aurez ajouté des livres.</div>`)+`<p class="note"><a href="#reglages" data-open="Sauvegarde">Sauvegarde, import et réglages</a></p>`;
  $('v-stats').querySelectorAll('.bar').forEach(el=>{
    el.onclick=()=>{if(el.dataset.type){const t=TYK.find(k=>TYPES[k].p===el.dataset.type);goList({type:t||''})}else if(el.dataset.lieu)goList({lieu:el.dataset.lieu==='—'?'':el.dataset.lieu});else if(el.dataset.genre)goList({genre:el.dataset.genre==='Sans genre'?'':el.dataset.genre});else{const a=topA.find(a=>a.name===el.querySelector('.lb').textContent);if(a)goList({auteur:a.key,tri:'annee'})}}});
  $('v-stats').querySelectorAll('[data-dec]').forEach(el=>el.onclick=()=>goList({decennie:+el.dataset.dec,tri:'annee'}));
  $('v-stats').querySelectorAll('[data-go]').forEach(el=>el.onclick=()=>{const g=el.dataset.go;goList(g==='envie'?{envie:true}:{statut:g})});
}

/* ===== Sauvegarde automatique (fichier choisi : téléphone, Google Drive, Dropbox, OneDrive…) ===== */
function autoInfo(){try{return NATIVE&&Appli.autoBackupInfo?JSON.parse(Appli.autoBackupInfo()||'{}'):{}}catch(e){return {}}}
function placeName(uri){const a=(/^content:\/\/([^/]+)/.exec(uri||'')||[])[1]||'';
  return /google\.android\.apps\.docs/.test(a)?'Google Drive':/dropbox/.test(a)?'Dropbox':/skydrive|onedrive|microsoft/.test(a)?'OneDrive':/externalstorage|downloads|media\.documents/.test(a)?'le téléphone':/nextcloud/.test(a)?'Nextcloud':/box\./.test(a)?'Box':''}
function fmtWhen(ms){if(!ms)return'';const d=new Date(ms);return d.toLocaleDateString((window.LOCALE||'fr-FR'),{day:'numeric',month:'long'})+(window.LANG&&window.LANG!=='fr'?', ':' à ')+d.toLocaleTimeString((window.LOCALE||'fr-FR'),{hour:'2-digit',minute:'2-digit'})}
function autoBoxHtml(){
  if(!(NATIVE&&Appli.autoBackupChoose))return `<b>Sauvegarde automatique</b><p class="note" style="margin:4px 0 0">Disponible dans l'application Android.</p>`;
  const i=autoInfo();
  if(!i.uri)return `<b>Sauvegarde automatique : désactivée</b>
    <p class="note" style="margin:4px 0 10px">Choisissez une fois un endroit (Google Drive, Dropbox, OneDrive ou un dossier du téléphone) : ensuite, chaque ajout ou modification y est copié tout seul. Gratuit, sans compte ni abonnement.</p>
    <button class="primary" id="auto-on" style="width:100%">Activer la sauvegarde automatique</button>`;
  const pl=placeName(i.uri);
  return `<b>Sauvegarde automatique : activée ✓</b>
    <p class="note" style="margin:4px 0 0">Fichier « ${esc(i.name||'sauvegarde')} »${pl?' dans '+esc(pl):''}. Chaque modification y est copiée.</p>
    ${i.error?`<p class="formmsg" style="margin:8px 0 0">La dernière copie a échoué (pas de connexion, ou fichier supprimé). Touchez « Copier maintenant » ; si cela échoue encore, choisissez un autre emplacement.</p>`:''}
    ${i.last?`<p class="note" style="margin:4px 0 0">Dernière copie : ${fmtWhen(i.last)}.</p>`:''}
    <div class="formbar" style="justify-content:flex-start;margin-top:10px"><button class="ghostbtn" id="auto-now">Copier maintenant</button><button class="ghostbtn" id="auto-change">Changer d'endroit</button><button class="linkbtn" id="auto-off">Arrêter</button></div>`;
}
function chooseAuto(){
  const cb='__auto'+Date.now();
  window[cb]=r=>{delete window[cb];if(r==='ok'){pref.set('lastbackup',Date.now());toast('Sauvegarde automatique activée')}else if(r==='erreur')toast('L\'écriture dans ce fichier a échoué : essayez un autre endroit');if(current==='reglages')renderReglages();else route()};
  Appli.autoBackupChoose('Ma-Bibliotheque-sauvegarde.json',cb);
}
function bindAutoBox(){
  const on=$('auto-on');if(on)on.onclick=chooseAuto;
  const ch=$('auto-change');if(ch)ch.onclick=chooseAuto;
  const nw=$('auto-now');if(nw)nw.onclick=()=>{nw.disabled=true;setTimeout(()=>{const ok=Appli.autoBackupNow();if(ok)pref.set('lastbackup',Date.now());toast(ok?'Copie faite':'La copie a échoué');renderReglages()},50)};
  const off=$('auto-off');if(off)off.onclick=()=>{Appli.autoBackupStop();toast('Sauvegarde automatique arrêtée');renderReglages()};
}
function lastBackupText(){const t=pref.get('lastbackup',0);return t?' Dernière sauvegarde faite : '+fmtWhen(t)+'.':''}
function needBackupReminder(){
  if(books.length<5)return false;
  if(autoInfo().uri)return !!autoInfo().error;
  const last=pref.get('lastbackup',0)||pref.get('since',0);
  return Date.now()-last>14*864e5;
}
function shareJson(){
  const name=backupName('json'),txt=backupText();
  if(NATIVE&&Appli.shareFile){if(Appli.shareFile(name,'application/json',txt))pref.set('lastbackup',Date.now());else toast('Le partage a échoué');return}
  webShare(name,'application/json',txt).then(r=>{if(r==='ok')pref.set('lastbackup',Date.now());else if(r!=='annule')saveFile(name,'application/json',txt)});
}
/* Partage d'un fichier depuis le navigateur (iPhone : « Enregistrer dans Fichiers », Drive, mail…) */
function webShare(name,mime,content){try{const f=new File([content],name,{type:mime});
  if(!navigator.canShare||!navigator.canShare({files:[f]}))return Promise.resolve('non');
  return navigator.share({files:[f],title:name}).then(()=>'ok',e=>e&&e.name==='AbortError'?'annule':'non')}catch(e){return Promise.resolve('non')}}

/* ===== Réglages : thème, sauvegarde, import ===== */
/* Réglages : lieux et étagères, avec création à l'avance (avant d'y ranger un livre) */
function placesHtml(){const own=books.filter(b=>!b.envie);const ex=extraPlaces();
  const lieux=[...LIEUX];
  return `<p class="note" style="margin:0 0 6px">Créez ici un lieu ou une étagère avant d'y ranger des livres : ils apparaîtront dans les listes de choix (scan, fiche). Un lieu ou une étagère sans livre peut être retiré avec ×.</p>
  <ul class="places">${lieux.map(l=>{const n=own.filter(b=>b.lieu===l).length;const sh=shelvesOf(l);
    return `<li data-lieu="${esc(l)}"><div class="pl-h"><b translate="no">${esc(l)}</b><span class="note">${n} livre${n>1?'s':''}</span>${!n&&ex[l]!==undefined?`<button type="button" class="pl-x" data-rmlieu="${esc(l)}" aria-label="Retirer ce lieu">×</button>`:''}</div>
    <div class="pl-sh">${sh.map(r=>{const k=own.filter(b=>b.lieu===l&&b.rayon===r).length;return `<span class="chip pl-chip" translate="no">${esc(r)}${k?` <small>${k}</small>`:` <button type="button" class="pl-x" data-rmray="${esc(r)}" aria-label="Retirer cette étagère">×</button>`}</span>`}).join('')}<button type="button" class="chip pl-add" data-addray="${esc(l)}">+ Nouvelle étagère…</button></div></li>`}).join('')}</ul>
  <button type="button" class="more" id="pl-addlieu" style="margin:0">+ Nouveau lieu…</button>`}
function bindPlaces(){const box=$('placesbox');if(!box)return;const redraw=()=>{box.innerHTML=placesHtml();bindPlaces()};
  $('pl-addlieu').onclick=e=>askInline(e.currentTarget,'Nouveau lieu',false,v=>{if(v){addPlace(v,'');toast('Lieu créé')}redraw()});
  box.querySelectorAll('[data-addray]').forEach(x=>x.onclick=()=>{const l=x.dataset.addray;askInline(x,'Nouvelle étagère, ex. B02',true,v=>{if(v){addPlace(l,v);toast('Étagère créée')}redraw()})});
  box.querySelectorAll('[data-rmlieu]').forEach(x=>x.onclick=()=>{removePlace(x.dataset.rmlieu);redraw()});
  box.querySelectorAll('[data-rmray]').forEach(x=>x.onclick=()=>{const l=x.closest('li').dataset.lieu;removePlace(l,x.dataset.rmray);redraw()});
}
/* Réglages rangés : quatre paragraphes, et dans chacun des rubriques repliables (on retrouve ouvertes celles qu'on a ouvertes) */
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('[data-open]');if(a){const o=new Set(pref.get('rgopen',[]));o.add(a.dataset.open);pref.set('rgopen',[...o])}},true);
const RGROUPS=[['Ma bibliothèque',['Bibliothèques','Lieux et étagères','Genres','Couvertures','Doublons','Corbeille']],
  ['Ordinateur et sauvegardes',['Ordinateur','Sauvegarde',"Échanger avec d'autres applications"]],
  ['Affichage',['Apparence','Langue']],['Aide et divers',['Aide','Zone dangereuse']]];
function groupReglages(){
  const root=$('v-reglages').querySelector('.tools');if(!root)return;
  const secs={},order=[];let cur=null;const tail=[];
  [...root.children].forEach(el=>{if(el.classList.contains('section')){cur={title:el.textContent.trim(),nodes:[]};secs[cur.title]=cur;order.push(cur.title);el.remove();return}
    if(cur)cur.nodes.push(el);else tail.push(el)});
  const last=root.lastElementChild&&/version/.test(root.lastElementChild.textContent)?root.lastElementChild:null;
  const open=new Set(pref.get('rgopen',[]));
  const hint=t=>t==='Ordinateur'?(lib.synchro&&syncLib()?'Reliée ✓':'Non reliée'):t==='Bibliothèques'&&multi()?activeLib().nom:'';
  const used=new Set();
  RGROUPS.concat([['',order.filter(t=>!RGROUPS.some(g=>g[1].includes(t)))]]).forEach(([g,list])=>{
    const ts=list.filter(t=>secs[t]);if(!ts.length)return;
    if(g){const h=document.createElement('div');h.className='section rgcat';h.textContent=g;root.appendChild(h)}
    ts.forEach(t=>{used.add(t);const d=document.createElement('details');d.className='rgrp';d.dataset.k=t;if(open.has(t))d.open=true;
      const sm=document.createElement('summary');const b=document.createElement('span');b.textContent=t;sm.appendChild(b);
      const hv=hint(t);if(hv){const i=document.createElement('small');if(t!=='Ordinateur')i.setAttribute('translate','no');i.textContent=hv;sm.appendChild(i)}
      const body=document.createElement('div');body.className='rgrp-b';secs[t].nodes.forEach(n=>{if(n!==last)body.appendChild(n)});
      d.appendChild(sm);d.appendChild(body);root.appendChild(d);
      d.addEventListener('toggle',()=>{const o=new Set(pref.get('rgopen',[]));if(d.open)o.add(t);else o.delete(t);pref.set('rgopen',[...o])})})});
  if(last)root.appendChild(last);
}
function renderReglages(){
  $('vtitle').textContent='Réglages';$('vsub').textContent='';$('toolbar').innerHTML='';
  const th=pref.get('theme','auto');
  $('v-reglages').innerHTML=`<div class="tools" style="padding-top:14px">
   <div class="section" style="margin-top:4px">Bibliothèques</div>
   ${libsHtml()}
   <div class="section">Lieux et étagères</div>
   <div id="placesbox">${placesHtml()}</div>
   <div class="section">Genres</div>
   <div id="genresbox">${genresHtml()}</div>
   <div class="section">Apparence</div>
   <div class="seg" role="group" aria-label="Thème">${[['auto','Comme le téléphone'],['light','Clair'],['dark','Sombre']].map(([v,l])=>`<button type="button" data-theme="${v}" aria-pressed="${th===v}">${l}</button>`).join('')}</div>
   <div class="section">Langue</div>
   <select class="fldin" id="langsel" aria-label="Langue">${[['auto','Automatique'],['fr','Français'],['en','English'],['de','Deutsch'],['es','Español'],['it','Italiano'],['nl','Nederlands'],['pt','Português'],['ja','日本語']].map(([v,l])=>`<option value="${v}" ${pref.get('lang','auto')===v?'selected':''}>${l}</option>`).join('')}</select>
   <div class="section">Ordinateur</div>
   <div class="reading" id="syncbox">${syncBoxHtml()}</div>
   <div class="section">Sauvegarde</div>
   <div class="reading" id="autobox">${autoBoxHtml()}</div>
   ${multi()?`<p class="note" style="margin:0">La sauvegarde automatique contient toutes les bibliothèques. Une sauvegarde d'une seule bibliothèque est reprise dans la bibliothèque ouverte.</p>`:''}
   <p class="note" style="margin:0">Vous pouvez aussi faire une copie à la main, quand vous voulez :</p>
   ${multi()?`<div class="seg" role="group" aria-label="Que sauvegarder ?">${[['une','Cette bibliothèque'],['toutes','Toutes les bibliothèques']].map(([v,l])=>`<button type="button" data-save="${v}" aria-pressed="${pref.get('savewhat','toutes')===v}">${l}</button>`).join('')}</div>`:''}
   <button class="more" id="share-json" style="margin:0">Envoyer une copie (Google Drive, Dropbox, e-mail…)</button>
   <button class="more" id="exp-json" style="margin:0">Enregistrer une copie dans un dossier…</button>
   <button class="more" id="imp-json" style="margin:0">Reprendre une sauvegarde…</button>
   <p class="note" style="margin:0">Pour retrouver vos livres sur un nouveau téléphone : installez l'application, puis touchez « Reprendre une sauvegarde » et choisissez le fichier (dans Google Drive, Dropbox, OneDrive ou sur le téléphone). Aucun abonnement n'est nécessaire.${lastBackupText()}</p>
   <div class="section">Couvertures</div>
   <p class="note" style="margin:0" id="covstat"></p>
   <button class="more" id="covgo" style="margin:0">Rechercher les couvertures manquantes</button>
   <button class="more" id="covlist" style="margin:0" hidden>Voir les livres sans couverture</button>
   <p class="covhelp" id="covamz" hidden></p>
   <p class="note" style="margin:0">Les couvertures sont cherchées sur Internet (Amazon, Google Books, Open Library). La recherche se fait aussi toute seule, en arrière-plan, quand le téléphone est connecté.</p>
   <div class="section">CD de musique</div>
   <label class="fld" for="dgkey" style="margin:0"><span>Clé Discogs (facultatif, pour mieux trouver les CD)</span><input id="dgkey" class="fldin" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(pref.get('discogs',''))}"></label>
   <p class="note" style="margin:0">Les CD sont cherchés dans MusicBrainz et sur Amazon. Avec une clé Discogs, la recherche est bien meilleure : créez un compte gratuit sur discogs.com, puis dans Paramètres, Développeurs, touchez « Générer un nouveau jeton » et collez-le ici.</p>
   <div class="section">Doublons</div>
   <a class="more" href="#doublons" style="margin:0;text-decoration:none;color:inherit;text-align:center">Rechercher les doublons possibles</a>
   <p class="note" style="margin:0">Même ISBN, ou même titre et même auteur (malgré les accents, majuscules ou petites fautes). Vous choisissez pour chaque paire.</p>
   <div class="section">Corbeille</div>
   <a class="more" href="#corbeille" style="margin:0;text-decoration:none;color:inherit;text-align:center"><span>Ouvrir la corbeille</span> · ${trashList().length}</a>
   <p class="note" style="margin:0">Les éléments supprimés y restent 30 jours : vous pouvez les remettre dans la bibliothèque.</p>
   <div class="section">Échanger avec d'autres applications</div>
   <button class="more" id="exp-csv" style="margin:0">Exporter la liste pour Excel (.csv)</button>
   <button class="more" id="imp-csv" style="margin:0">Importer un fichier .csv (Goodreads, Babelio, Excel…)</button>
   <p class="note" style="margin:0">L'import reconnaît les colonnes habituelles : titre, auteur, ISBN, éditeur, année, pages, note, statut de lecture (lu, en cours, à lire), étagères ou étiquettes, avis, date d'ajout. Les livres déjà présents (même titre et auteur, ou même ISBN) ne sont pas ajoutés deux fois.</p>
   <div class="section">Aide</div>
   <a class="more" id="manuel" href="https://pelvoux7592.github.io/ma-multimediatheque/manuel/" target="_blank" rel="noopener" data-browser="1" style="margin:0;text-decoration:none;color:inherit;text-align:center">📖 Lire le manuel d'utilisation ↗</a>
   <button class="more" id="intro-again" style="margin:0">Revoir la présentation</button>
   <div class="section">Zone dangereuse</div>
   <button class="linkbtn" id="wipe" style="align-self:flex-start">Effacer toute la bibliothèque…</button>
   <div id="wipeconfirm" hidden><p>Effacer les ${books.length} livres de ce téléphone ? Faites d'abord une sauvegarde si vous voulez les garder.</p><div class="formbar"><button type="button" class="ghostbtn" id="wipeno">Non</button><button type="button" class="dangerbtn" id="wipeyes">Oui, tout effacer</button></div></div>
   <p class="note" style="margin:16px 0 0">Ma Bibliothèque, version ${esc(appVer())}. Recherche des livres : Google Books et Open Library. Lecture des codes-barres : ZXing.</p>
  </div>`;
  groupReglages();
  $('v-reglages').querySelectorAll('[data-theme]').forEach(x=>x.onclick=()=>{pref.set('theme',x.dataset.theme);applyTheme();renderReglages()});
  bindAutoBox();bindLibs();bindSyncBox();bindPlaces();bindGenres();
  $('v-reglages').querySelectorAll('[data-save]').forEach(x=>x.onclick=()=>{pref.set('savewhat',x.dataset.save);renderReglages()});
  $('langsel').onchange=e=>{pref.set('lang',e.target.value);location.reload()};
  $('share-json').onclick=shareJson;
  $('exp-json').onclick=exportJson;$('exp-csv').onclick=exportCsv;$('imp-json').onclick=importBackup;$('imp-csv').onclick=importCsv;
  $('intro-again').onclick=()=>showIntro(true);
  $('covgo').onclick=()=>runCovers(true);covUi();
  $('dgkey').onchange=e=>{pref.set('discogs',e.target.value.trim());toast(e.target.value.trim()?'Clé Discogs enregistrée':'Clé Discogs retirée')};
  $('wipe').onclick=()=>{if(!books.length){toast('La bibliothèque est déjà vide');return}$('wipeconfirm').hidden=false;$('wipe').hidden=true};
  $('wipeno').onclick=()=>{$('wipeconfirm').hidden=true;$('wipe').hidden=false};
  $('wipeyes').onclick=()=>{if(isTout()){toast('Choisissez d\'abord une seule bibliothèque, en haut de la liste');return}if(lib.synchro&&lib.synchro.lib===lib.actif)syncStop();Object.keys(data).forEach(k=>delete data[k]);persist();toast('Bibliothèque effacée');location.hash='livres'};
}
let exportingBackup=false;
function saveFile(name,mime,content){
  if(NATIVE&&Appli.exportFile){const cb='__exp'+Date.now();window[cb]=r=>{delete window[cb];if(r==='ok'&&exportingBackup)pref.set('lastbackup',Date.now());exportingBackup=false;toast(r==='ok'?'Fichier enregistré':r==='annule'?'Enregistrement annulé':'L\'enregistrement du fichier a échoué')};Appli.exportFile(name,mime,content,cb);return}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:mime}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
}
function exportJson(){exportingBackup=true;saveFile(backupName('json'),'application/json',backupText())}
const CSVCOLS=[['type','Type'],['titre','Titre'],['auteur','Auteur'],['editeur','Éditeur'],['annee','Année'],['genre','Genre'],['collection','Collection'],['serie','Série'],['tome','Tome'],['lieu','Lieu'],['emplacement','Étagère'],['isbn','ISBN'],['pages','Pages'],['statut','Statut de lecture'],['note','Note'],['avis','Avis'],['dateLecture','Lu le'],['etiquettes','Étiquettes'],['envie',"Liste d'envies"],['dateAcq','Ajouté le'],['pretA','Prêté à'],['datePret','Date du prêt'],['retourPrevu','Retour prévu'],['dessinateur','Dessinateur'],['acteurs','Acteurs'],['duree','Durée (minutes)'],['support','Format'],['zone','Zone'],['plateforme','Plateforme'],['catalogue','N° de catalogue'],['resume','Résumé'],['couverture','Couverture']];
function exportCsv(){
  const q=v=>{v=String(v==null?'':v);if(/^[=+\-@]/.test(v))v="'"+v;return /[";\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  const val=(b,k)=>{const v=data[b.id][k]||'';return k==='type'?(window.T||(x=>x))(TYPES[b.type].n):k==='statut'?((window.T||(x=>x))(STATUTS[v]||'')):k==='envie'?(v?(window.LANG==='fr'?'oui':'yes'):''):v};
  const TT=window.T||(x=>x);
  const lines=[CSVCOLS.map(c=>TT(c[1])).join(';')].concat(books.slice().sort((a,b)=>a.tkey.localeCompare(b.tkey,'fr')).map(b=>CSVCOLS.map(([k])=>k==='isbn'&&b.isbn?'="'+b.isbn.replace(/"/g,'')+'"':q(val(b,k))).join(';')));
  saveFile('Ma-Bibliotheque-'+(multi()?fileSlug(activeLib().nom)+'-':'')+today()+'.csv','text/csv','﻿'+lines.join('\r\n'));
}
function parseCsv(t){
  t=t.replace(/^﻿/,'');
  const first=t.split(/\r?\n/,1)[0];const cnt=c=>first.split(c).length-1;
  const d=[';',',','\t'].sort((a,b)=>cnt(b)-cnt(a))[0];
  const rows=[];let row=[],f='',q=false;
  for(let i=0;i<t.length;i++){const c=t[i];
    if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
    else if(c==='"')q=true;else if(c===d){row.push(f);f=''}
    else if(c==='\n'||c==='\r'){if(c==='\r'&&t[i+1]==='\n')i++;row.push(f);rows.push(row);row=[];f=''}
    else f+=c}
  if(f||row.length){row.push(f);rows.push(row)}
  return rows.filter(r=>r.some(x=>x.trim()));
}
const COLMAP=[['titre',['titre','title','nom du livre','livre']],['auteur',['auteur','author','auteurs','authors','auteur(s)','ecrivain']],['isbn13',['isbn13','isbn 13','ean']],['isbn',['isbn','isbn10','code isbn']],
 ['editeur',['editeur','publisher','edition','maison d\'edition']],['annee',['annee','year published','annee de publication','date de publication','date de parution','parution','annee de parution','publication date','year']],['annee2',['original publication year']],
 ['pages',['pages','number of pages','nombre de pages','nb pages']],['note',['note','my rating','ma note','rating','note personnelle']],['statut',['statut de lecture','reading status','statut','status','exclusive shelf','etat de lecture','lecture']],
 ['etiquettes',['etiquettes','tags','bookshelves','mots-cles','etiquette']],['avis',['avis','my review','critique','commentaire','review','mon avis']],['dateAcq',['ajoute le','date added','date d\'ajout','date ajout','date d\'acquisition']],
 ['dateLecture',['lu le','read on','date read','date de lecture','date de fin de lecture']],['serie',['serie','series','saga']],['tome',['tome','volume','numero de tome','#']],['genre',['genre','genres','categorie']],['collection',['collection','imprint / collection']],
 ['lieu',['lieu','location']],['emplacement',['etagere','emplacement','rayon','shelf']],['resume',['resume','description','synopsis','summary']],['pretA',['prete a','pret a','emprunteur','lent to']],['datePret',['date du pret','loan date']],['retourPrevu',['retour prevu','due back']],
 ['envie',['liste d\'envies','wishlist','envie']],['couverture',['couverture','cover','image']],['type',['type','support type','media']],['dessinateur',['dessinateur','illustrateur','artist']],['acteurs',['acteurs','actors','cast']],['duree',['duree','duree (minutes)','runtime','duration']],['support',['format']],['zone',['zone','region']],['plateforme',['plateforme','platform']],['catalogue',['n° de catalogue','numero de catalogue','catalogue','catalog number','catno']]];
function csvType(v){const n=norm(v).replace(/[^a-z0-9]/g,'');if(!n)return '';if(/^(bd|bandedessinee|comics?|manga)$/.test(n))return 'bd';if(/^(dvd|bluray|film|movie|video)/.test(n))return 'dvd';if(/^(cd|cdaudio|album|musique|music)$/.test(n))return 'cd';if(/^(cdrom|logiciel|software|jeu|game)/.test(n))return 'cdrom';return ''}
function csvDate(v){v=String(v||'').trim();let m=/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/.exec(v);if(m)return m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0');
  m=/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/.exec(v);if(m)return m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');return ''}
function csvStatut(v){const n=norm(v).trim();if(!n)return '';if(window.allTr&&window.allTr('Lu').some(x=>norm(x)===n))return 'lu';if(window.allTr&&window.allTr('En cours').some(x=>norm(x)===n))return 'en-cours';if(window.allTr&&window.allTr('À lire').some(x=>norm(x)===n))return 'a-lire';if(/^(read|lu|lus|termine|deja lu)$/.test(n))return 'lu';if(/(currently|^reading$|en cours|en train)/.test(n))return 'en-cours';if(/(to-read|to read|a lire|pal|pile)/.test(n))return 'a-lire';if(/(wish|envie|pense-bete|a acheter)/.test(n))return 'envie';return ''}
function importCsv(){
  const apply=txt=>{
    if(txt==null)return;
    const rows=parseCsv(txt);if(rows.length<2){toast('Ce fichier ne contient pas de liste de livres');return}
    const head=rows[0].map(h=>norm(h).replace(/^﻿/,'').trim());
    const col={};COLMAP.forEach(([k,names])=>{for(const nm of names){const i=head.indexOf(nm);if(i>=0){col[k]=i;break}}});
    if(window.allTr)CSVCOLS.forEach(([k,fr])=>{const kk=k==='isbn'?'isbn13':k;if(col[kk]!=null)return;for(const t of window.allTr(fr)){const i=head.indexOf(norm(t).trim());if(i>=0){col[kk]=i;break}}});
    if(col.titre==null){toast('Colonne « Titre » introuvable dans ce fichier');return}
    const g=(r,k)=>col[k]==null?'':String(r[col[k]]||'').trim();
    let n=0,skip=0;const seen=[];
    rows.slice(1).forEach(r=>{
      let titre=g(r,'titre');if(!titre)return;
      const b={titre};
      let serie=g(r,'serie'),tome=g(r,'tome');
      const ms=/^(.*?)\s*\(([^()]+?),?\s*#(\d+(?:\.\d+)?)\)\s*$/.exec(titre);
      if(ms){b.titre=ms[1].trim();if(!serie)serie=ms[2].trim();if(!tome)tome=ms[3]}
      if(serie)b.serie=serie;if(tome)b.tome=tome.replace(/^#/,'');
      ['auteur','editeur','genre','collection','lieu','emplacement','resume','avis','pretA','couverture','dessinateur','acteurs','support','zone','plateforme','catalogue'].forEach(k=>{const v=g(r,k);if(v)b[k]=v});
      const cty=csvType(g(r,'type'));if(cty)b.type=cty;const du=parseInt(g(r,'duree'),10);if(du>0)b.duree=String(du);
      const isbn=(g(r,'isbn13')||g(r,'isbn')).replace(/[^0-9Xx]/g,'').toUpperCase();if(isbn.length===13||isbn.length===10||(cty&&(isbn.length===12||isbn.length===8)))b.isbn=isbn;
      const y=/\d{4}/.exec(g(r,'annee')||g(r,'annee2'));if(y)b.annee=y[0];
      const pg=parseInt(g(r,'pages'),10);if(pg>0)b.pages=String(pg);
      const nt=Math.round(parseFloat(g(r,'note').replace(',','.')));if(nt>=1&&nt<=5)b.note=String(nt);
      const stt=csvStatut(g(r,'statut'));if(stt==='envie')b.envie='1';else if(stt)b.statut=stt;
      if(/^(oui|yes|1|x|vrai|true|ja|si|sí|sim|はい)$/i.test(g(r,'envie')))b.envie='1';
      const tags=splitTags(g(r,'etiquettes')).filter(t=>!/^(read|to-read|currently-reading)$/i.test(t));if(tags.length)b.etiquettes=tags.join(', ');
      ['dateAcq','dateLecture','datePret','retourPrevu'].forEach(k=>{const d=csvDate(g(r,k));if(d)b[k]=d});
      if(!b.dateAcq&&!b.envie)b.dateAcq=today();
      if(findDup(b.titre,b.auteur,null,b.isbn)||seen.some(x=>norm(x.titre)===norm(b.titre)&&authorKey(x.auteur)===authorKey(b.auteur))){skip++;return}
      seen.push(b);data[newId()+n]=b;n++;
    });
    if(!n){toast(skip?'Tous ces livres sont déjà dans la bibliothèque':'Aucun livre trouvé dans ce fichier');return}
    persist();toast(`${n} livre${n>1?'s':''} importé${n>1?'s':''}${skip?`, ${skip} déjà présent${skip>1?'s':''}`:''}`);goList({tri:'recent'});
  };
  if(NATIVE&&Appli.importFile){const cb='__csv'+Date.now();window[cb]=t=>{delete window[cb];apply(t)};Appli.importFile(cb);return}
  const i=document.createElement('input');i.type='file';i.accept='.csv,text/csv,text/plain';i.onchange=()=>{const f=i.files[0];if(f)f.text().then(apply)};i.click();
}
function importBackup(){
  const apply=txt=>{
    if(txt==null)return;
    let o;try{o=JSON.parse(txt)}catch(e){toast('Ce fichier n\'est pas une sauvegarde lisible');return}
    let n=0,skip=0;
    if(o&&Array.isArray(o.bibliotheques)){
      const src=normLib(o).bibliotheques;
      const fresh=lib.bibliotheques.length===1&&!Object.keys(data).length;
      src.forEach(sb=>{let d=lib.bibliotheques.find(b=>sameName(b.nom,sb.nom));if(!d){d={id:newLibId(),nom:sb.nom,livres:{}};lib.bibliotheques.push(d)}
        const [a,k]=mergeBooks(d.livres,sb.livres);n+=a;skip+=k});
      if(fresh&&lib.bibliotheques.length>1&&!Object.keys(lib.bibliotheques[0].livres).length){lib.bibliotheques.shift()}
      const act=lib.bibliotheques.find(b=>sameName(b.nom,(src.find(x=>x.id===o.actif)||src[0]).nom));
      if(fresh&&act)lib.actif=act.id;
      if(!lib.bibliotheques.some(b=>b.id===lib.actif))lib.actif=lib.bibliotheques[0].id;
      data=curData();
    }else{
      if(isDict(o)&&isDict(o.livres))o=o.livres;
      if(!isDict(o)){toast('Ce fichier n\'est pas une sauvegarde de bibliothèque');return}
      [n,skip]=mergeBooks(data,o);
    }
    if(!n){toast(skip?'Tous ces livres sont déjà dans la bibliothèque':'Aucun livre trouvé dans ce fichier');return}
    persist();setTimeout(()=>runCovers(false),1500);
    toast(`${n} livre${n>1?'s':''} ajouté${n>1?'s':''}${skip?`, ${skip} déjà présent${skip>1?'s':''}`:''}`);
    goList({});
  };
  if(NATIVE&&Appli.importFile){const cb='__imp'+Date.now();window[cb]=t=>{delete window[cb];apply(t)};Appli.importFile(cb);return}
  const i=document.createElement('input');i.type='file';i.accept='.json,application/json';i.onchange=()=>{const f=i.files[0];if(f)f.text().then(apply)};i.click();
}


/* ===== Échange avec le programme de l'ordinateur, par Google Drive =====
   L'ordinateur écrit Bibliotheque-donnees.json dans Google Drive ; l'application le lit (il fait foi),
   y ajoute ses propres modifications pas encore prises en compte, et les écrit dans modif-telephone-apk.json,
   que le programme de l'ordinateur (version 32 ou plus) applique. */
const SYNC_OK=NATIVE&&typeof Appli.syncRead==='function';
const PCF=FIELDS.concat(['prix','luCP','corbeille']);
function syncInfo(){try{return SYNC_OK?JSON.parse(Appli.syncInfo()||'{}'):{}}catch(e){return {}}}
function syncLib(){const s=lib.synchro;return s&&lib.bibliotheques.find(b=>b.id===s.lib)||null}
let syncSnap=null,syncBusy=false,pushT=null,autSnap={};
const otherLibs=()=>{const L=syncLib();return lib.bibliotheques.filter(b=>b!==L)};
function autSnapInit(){autSnap={};const s=lib.synchro;if(!s||!s.libs)return;otherLibs().forEach(b=>{if(s.libs[b.id])autSnap[b.id]=snapOf(b.livres)})}
function diffOps(cur,snap){const ops=[];
  for(const id in cur){const v=cur[id],o=snap.get(id);
    if(o===undefined){ops.push({op:'add',id,fields:pcFields(v)});continue}
    if(JSON.stringify(v)===o)continue;
    const old=JSON.parse(o),f={};PCF.forEach(k=>{const a=String(v[k]==null?'':v[k]),b=String(old[k]==null?'':old[k]);if(a!==b)f[k]=a});
    if(Object.keys(f).length)ops.push({op:'set',id,fields:f})}
  for(const id of snap.keys())if(!(id in cur))ops.push({op:'delete',id});
  return ops}
const snapOf=l=>{const m=new Map();for(const id in l)m.set(id,JSON.stringify(l[id]));return m};
const pcFields=v=>{const f={};PCF.forEach(k=>{if(v[k]!=null&&String(v[k]).trim()!=='')f[k]=String(v[k])});return f};
const newCid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
function syncRecord(){
  const L=syncLib();if(!L||!syncSnap)return;
  const cur=L.livres,ops=[];
  for(const id in cur){const v=cur[id],o=syncSnap.get(id);
    if(o===undefined){ops.push({op:'add',id,fields:pcFields(v)});continue}
    if(JSON.stringify(v)===o)continue;
    const old=JSON.parse(o),f={};PCF.forEach(k=>{const a=String(v[k]==null?'':v[k]),b=String(old[k]==null?'':old[k]);if(a!==b)f[k]=a});
    if(Object.keys(f).length)ops.push({op:'set',id,fields:f})}
  for(const id of syncSnap.keys())if(!(id in cur))ops.push({op:'delete',id});
  syncSnap=snapOf(cur);
  otherLibs().forEach(b=>{const sn=autSnap[b.id];if(!sn)return;diffOps(b.livres,sn).forEach(o=>{o.lib=b.nom;ops.push(o)});autSnap[b.id]=snapOf(b.livres)});
  if(!ops.length)return;
  const now=Date.now();ops.forEach(o=>{o.cid=newCid();o.at=now});
  lib.synchro.pending.push(...ops);syncPush();
}
function syncPush(){clearTimeout(pushT);pushT=setTimeout(()=>{const s=lib.synchro;if(!s||!SYNC_OK)return;
  const txt=JSON.stringify({persistant:true,application:'Ma Bibliothèque (Android)',at:new Date().toISOString(),changes:s.pending.filter(c=>!c.lib).map(({cid,op,id,fields})=>fields?{cid,op,id,fields}:{cid,op,id}),
    autres:(()=>{const g=new Map();s.pending.filter(c=>c.lib).forEach(({cid,op,id,fields,lib:n})=>{if(!g.has(n))g.set(n,[]);g.get(n).push(fields?{cid,op,id,fields}:{cid,op,id})});return [...g].map(([nom,changes])=>({nom,changes}))})()});
  const cb='__sw'+Date.now();window[cb]=r=>{delete window[cb];if(!lib.synchro)return;lib.synchro.pushErr=r!=='ok';store.save();syncUi()};
  Appli.syncWrite(txt,cb)},1200)}
function reflected(c,pc){const b=pc[c.id];
  if(c.op==='add')return !!b;
  if(c.op==='delete')return !b;
  if(!b)return true;
  return Object.keys(c.fields||{}).every(k=>String(b[k]==null?'':b[k])===String(c.fields[k]==null?'':c.fields[k]))}
const isPcFile=pc=>isDict(pc)&&!isDict(pc.livres)&&!Array.isArray(pc.bibliotheques)&&Object.values(pc).every(v=>isDict(v));
const AUTK='~autres';
function syncApply(pc,mod,manual){
  syncRecord();
  const s=lib.synchro,L=syncLib();if(!L)return;
  /* autres bibliothèques de l'ordinateur (programme v87 ou plus) */
  let AUT=null;if(AUTK in pc){const a=pc[AUTK];AUT=a&&Array.isArray(a.bibliotheques)?a.bibliotheques.filter(x=>isDict(x)&&String(x.nom||'').trim()&&isDict(x.livres)):null;pc=Object.assign({},pc);delete pc[AUTK]}
  const pcOf=n=>AUT&&AUT.find(x=>sameName(x.nom,n));
  const n0=s.pending.length;
  /* un changement reste en attente tant que l'ordinateur ne l'a pas pris en compte (abandon seulement après 3 jours sans effet) */
  s.pending=s.pending.filter(c=>{if(!c.lib)return !reflected(c,pc)&&!(mod&&mod>c.at+2592e5);if(!AUT)return true;const p=pcOf(c.lib);return !(p&&reflected(c,p.livres))&&!(mod&&mod>c.at+2592e5)});
  let autChanged=false;
  if(AUT){s.libs=s.libs||{};const now=Date.now();
    AUT.forEach(p=>{if(!otherLibs().some(b=>sameName(b.nom,p.nom))){const b={id:newLibId(),nom:String(p.nom).trim(),livres:{}};lib.bibliotheques.push(b);s.libs[b.id]=true;autChanged=true}});
    otherLibs().forEach(b=>{const p=pcOf(b.nom),pl=p?p.livres:{};
      if(!s.libs[b.id]){/* première fois : les livres du téléphone absents de l'ordinateur lui sont envoyés */
        const list=Object.values(pl);
        for(const id in b.livres){const v=b.livres[id];if(!isDict(v)||!String(v.titre||'').trim())continue;const q=pl[id];
          if(!q){if(!list.some(x=>similar(x,v)))s.pending.push({cid:newCid(),at:now,op:'add',id,lib:b.nom,fields:pcFields(v)});continue}
          const f={};PCF.forEach(k=>{if(!String(q[k]==null?'':q[k]).trim()&&v[k]!=null&&String(v[k]).trim())f[k]=String(v[k])});
          if(Object.keys(f).length)s.pending.push({cid:newCid(),at:now,op:'set',id,lib:b.nom,fields:f})}
        s.libs[b.id]=true}
      const vw={};for(const id in pl)vw[id]=pl[id];
      s.pending.filter(c=>c.lib&&sameName(c.lib,b.nom)).forEach(c=>{if(c.op==='add')vw[c.id]=Object.assign({},c.fields);else if(c.op==='delete')delete vw[c.id];else if(vw[c.id])vw[c.id]=Object.assign({},vw[c.id],c.fields)});
      if(JSON.stringify(vw)!==JSON.stringify(b.livres)){b.livres=vw;autChanged=true;if(lib.actif===b.id&&!isTout())data=vw}
      autSnap[b.id]=snapOf(vw)})}
  const view={};for(const id in pc)view[id]=pc[id];
  /* codes HTML dans les textes de l'ordinateur : corrigés ici et renvoyés à l'ordinateur */
  {const now=Date.now();for(const id in view){const f=fixEnt(view[id]);if(f&&!s.pending.some(c=>c.op==='set'&&c.id===id&&Object.keys(f).every(k=>c.fields&&c.fields[k]===f[k])))s.pending.push({cid:newCid(),at:now,op:'set',id,fields:f})}}
  s.pending.forEach(c=>{if(c.lib)return;if(c.op==='add')view[c.id]=Object.assign({},c.fields);else if(c.op==='delete')delete view[c.id];else if(view[c.id])view[c.id]=Object.assign({},view[c.id],c.fields)});
  const changed=JSON.stringify(view)!==JSON.stringify(L.livres)||autChanged;
  L.livres=view;if(lib.actif===L.id&&!isTout())data=view;
  syncSnap=snapOf(view);Object.assign(s,{last:Date.now(),error:0,modified:mod||s.modified||0});
  store.save();
  if(s.pending.length!==n0||(s.pushErr&&s.pending.length))syncPush();
  if(changed&&(lib.actif===L.id||isTout()||autChanged)){load();if(['livres','rayons','auteurs','stats'].includes(current))show(current);else if(current==='fiche')route()}
  if(manual)toast('Synchronisé avec l\'ordinateur');
  syncUi();
}
/* lit le fichier de l'ordinateur ; en morceaux quand l'application le permet (fichier de plusieurs Mo) */
function syncReadText(cb){
  if(typeof Appli.syncReadBig!=='function'||typeof Appli.syncChunk!=='function'){Appli.syncRead(cb);return}
  const k='__sb'+Date.now()+Math.random().toString(36).slice(2,6);
  window[k]=r=>{delete window[k];
    if(!r||r[0]!=='#'){window[cb]&&window[cb](null);return}
    const n=+r.slice(1),parts=[];let off=0;
    try{while(off<n){const c=Appli.syncChunk(off,1000000);if(!c)break;parts.push(c);off+=c.length}}catch(e){}
    try{Appli.syncChunk(n,0)}catch(e){}
    window[cb]&&window[cb](off>=n?parts.join(''):null)};
  Appli.syncReadBig(k);
}
function syncPull(manual){
  const s=lib.synchro;if(!SYNC_OK||!s||!syncLib()||syncBusy)return;
  if(!syncInfo().data)return;
  syncBusy=true;const cb='__sr'+Date.now();
  window[cb]=r=>{delete window[cb];syncBusy=false;if(!lib.synchro)return;
    let o=null,pc=null;try{o=r&&JSON.parse(r);pc=o&&JSON.parse(o.text)}catch(e){}
    if(!isPcFile(pc)){lib.synchro.error=1;store.save();if(manual)toast('Le fichier de l\'ordinateur n\'a pas pu être lu');syncUi();return}
    syncApply(pc,o.modified||0,manual)};
  syncReadText(cb);
}
function syncStop(){if(SYNC_OK)Appli.syncStop();delete lib.synchro;syncSnap=null;autSnap={};store.save()}
/* Relier : 1) choisir Bibliotheque-donnees.json dans Google Drive, 2) créer modif-telephone-apk.json à côté */
function syncLink(step,cloud){
  const box=$('syncsteps');if(!box)return;
  if(cloud)syncLink.cloud=cloud;const C=syncLink.cloud||'Google Drive';
  if(step===1){
    box.hidden=false;box.innerHTML=`<p>Étape 1 sur 2 : dans <b translate="no">${esc(C)}</b>, ouvrez le dossier « Bibliotheque » et touchez le fichier « Bibliotheque-donnees.json ».</p><p class="note">Si le sélecteur s'ouvre ailleurs, touchez ☰ en haut à gauche pour choisir <b translate="no">${esc(C)}</b>.</p>`;
    const cb='__sp'+Date.now();window[cb]=r=>{delete window[cb];
      if(r==='annule'||r==='erreur'){box.innerHTML=r==='erreur'?`<p>Le sélecteur de fichiers n'a pas pu s'ouvrir.</p>`:'';box.hidden=r!=='erreur';return}
      const cb2='__sv'+Date.now();window[cb2]=t=>{delete window[cb2];let pc=null;try{pc=JSON.parse(JSON.parse(t).text)}catch(e){}
        if(!t){Appli.syncStop();box.innerHTML=`<p class="formmsg">Le fichier de l'ordinateur n'a pas pu être lu (pas de connexion ?). Réessayez plus tard.</p>`;return}
        if(!isPcFile(pc)||!Object.keys(pc).length){Appli.syncStop();box.innerHTML=`<p class="formmsg">Ce fichier n'est pas celui de l'ordinateur. Choisissez « Bibliotheque-donnees.json » dans le dossier « Bibliotheque » de <b translate="no">${esc(C)}</b>.</p>`;return}
        syncLink.pc=pc;syncLink(2)};
      syncReadText(cb2)};
    Appli.syncPickData(cb);return}
  if(step===2){
    box.innerHTML=`<p>✓ Fichier de l'ordinateur trouvé : ${Object.keys(syncLink.pc).length} livres.</p><p>Étape 2 sur 2 : touchez le bouton ci-dessous, ouvrez le même dossier « Bibliotheque » de <b translate="no">${esc(C)}</b>, puis touchez « Enregistrer ». Ce fichier sert à envoyer vos modifications à l'ordinateur.</p><p class="note">Ne touchez aucun fichier existant : gardez le nom proposé.</p><button type="button" class="primary" id="sync-step2" style="width:100%">Créer le fichier d'échange</button>`;
    $('sync-step2').onclick=()=>{const cb='__sc'+Date.now();window[cb]=r=>{delete window[cb];
      if(r==='annule')return;
      if(r==='erreur'){box.innerHTML+=`<p class="formmsg">L'écriture du fichier a échoué : réessayez.</p>`;return}
      if(r==='meme-fichier'){box.querySelectorAll('.formmsg').forEach(e=>e.remove());box.insertAdjacentHTML('beforeend',`<p class="formmsg">Attention : ne touchez pas « Bibliotheque-donnees.json », ce serait écraser le fichier de l'ordinateur. Gardez le nom proposé « modif-telephone-apk.json » et touchez seulement « Enregistrer ».</p>`);return}
      syncFinish()};
      Appli.syncCreateChanges('modif-telephone-apk.json','{"persistant":true,"changes":[]}',cb)};
    return}
}
/* Relier par le Wi-Fi de la maison : trouver le programme de l'ordinateur, puis taper son code */
function wifiLink(step,arg){
  const box=$('syncsteps');if(!box)return;box.hidden=false;
  if(step===1){
    box.innerHTML=`<p>Recherche de l'ordinateur sur le Wi-Fi…</p>`;
    const cb='__wf'+Date.now();window[cb]=r=>{delete window[cb];let l=[];try{l=JSON.parse(r)||[]}catch(e){}
      if(l.length===1){wifiLink(2,l[0]);return}
      box.innerHTML=(l.length?`<p>Plusieurs ordinateurs ont répondu : touchez le vôtre.</p>`+l.map((o,i)=>`<button type="button" class="ghostbtn wifipc" data-i="${i}" style="width:100%;margin-top:6px"><span translate="no">${esc(o.nom||o.ip)} (${esc(o.ip)})</span></button>`).join('')
        :`<p class="formmsg">Aucun ordinateur trouvé sur ce Wi-Fi.</p><p class="note">Vérifiez que le programme Bibliothèque est ouvert sur l'ordinateur, que « Synchro par le Wi-Fi local » est cochée dans ses Réglages, et que le téléphone est sur le même Wi-Fi.</p>`)
        +`<p class="note" style="margin-top:10px">Ou tapez l'adresse affichée dans les Réglages de l'ordinateur :</p><div class="formbar" style="margin-top:4px"><input id="wifiip" inputmode="decimal" placeholder="192.168.1.20" style="flex:1"><button type="button" class="ghostbtn" id="wifiipgo">OK</button></div><button type="button" class="linkbtn" id="wifiagain">Chercher de nouveau</button>`;
      box.querySelectorAll('.wifipc').forEach(b=>b.onclick=()=>wifiLink(2,l[+b.dataset.i]));
      $('wifiagain').onclick=()=>wifiLink(1);
      $('wifiipgo').onclick=()=>{const v=$('wifiip').value.trim();if(!v)return;box.insertAdjacentHTML('beforeend',`<p class="note" id="wifiwait">Recherche…</p>`);
        const c2='__wg'+Date.now();window[c2]=r=>{delete window[c2];let m=[];try{m=JSON.parse(r)||[]}catch(e){}$('wifiwait')?.remove();
          if(m.length)wifiLink(2,m[0]);else box.insertAdjacentHTML('beforeend',`<p class="formmsg">Pas de réponse à cette adresse.</p>`)};
        Appli.wifiFind(v,c2)}};
    Appli.wifiFind('',cb);return}
  if(step===2){const o=arg;wifiLink.pc=o;
    box.innerHTML=`<p>✓ Ordinateur trouvé : <b translate="no">${esc(o.nom||o.ip)}</b></p><p>Tapez le code à 6 chiffres affiché dans les Réglages du programme de l'ordinateur (rubrique « Wi-Fi local ») :</p><div class="formbar" style="margin-top:4px"><input id="wificode" inputmode="numeric" maxlength="6" placeholder="123456" style="flex:1;letter-spacing:.2em"><button type="button" class="primary" id="wificodego">Relier</button></div><div id="wifimsg"></div>`;
    $('wificodego').onclick=()=>{const code=$('wificode').value.replace(/\D/g,'');if(code.length<4)return;
      $('wifimsg').innerHTML=`<p class="note">Lecture des livres de l'ordinateur…</p>`;
      Appli.syncWifiSet(o.url,code,(o.nom||'')+' ('+o.ip+')');
      const cb='__wr'+Date.now();window[cb]=t=>{delete window[cb];let pc=null;try{pc=JSON.parse(JSON.parse(t).text)}catch(e){}
        if(!t||!isPcFile(pc)){const st=syncInfo().status;Appli.syncStop();
          $('wifimsg').innerHTML=st===403?`<p class="formmsg">Code incorrect : vérifiez le code affiché sur l'ordinateur.</p>`:`<p class="formmsg">L'ordinateur n'a pas répondu. Réessayez.</p>`;return}
        syncLink.pc=pc;syncFinish()};
      syncReadText(cb)};
    return}
}
function syncFinish(){
  const pc=syncLink.pc;syncLink.pc=null;const L=activeLib();
  lib.synchro={lib:L.id,pending:[],last:0};const ops=[];const pcList=Object.values(pc);
  for(const id in L.livres){const v=L.livres[id];if(!isDict(v)||!String(v.titre||'').trim())continue;
    const p=pc[id];
    if(!p){if(!pcList.some(x=>similar(x,v)))ops.push({op:'add',id,fields:pcFields(v)});continue}
    const f={};PCF.forEach(k=>{if(!String(p[k]==null?'':p[k]).trim()&&v[k]!=null&&String(v[k]).trim())f[k]=String(v[k])});
    if(Object.keys(f).length)ops.push({op:'set',id,fields:f})}
  const now=Date.now();ops.forEach(o=>{o.cid=newCid();o.at=now});lib.synchro.pending=ops;
  syncSnap=null;syncApply(pc,0,false);syncPush();
  toast('Bibliothèque reliée à l\'ordinateur');renderReglages();
}
function syncBoxHtml(){
  if(!SYNC_OK)return `<p class="note" style="margin:0">Disponible dans l'application Android.</p>`;
  const s=lib.synchro,L=syncLib(),i=syncInfo();
  if(!s||!L||!i.data){
    let cl=[];try{cl=typeof Appli.cloudList==='function'?JSON.parse(Appli.cloudList())||[]:[]}catch(e){}
    if(!cl.length)cl=['Google Drive'];const wifi=typeof Appli.wifiFind==='function';
    return `<p class="note" style="margin:0 0 10px">Échangez vos livres avec le programme Bibliothèque de l'ordinateur : ce que vous changez d'un côté arrive de l'autre. Choisissez le même moyen que dans les Réglages de l'ordinateur.</p>
    <div class="syncways">${cl.map(c=>`<button class="ghostbtn" data-cloud="${esc(c)}" style="width:100%;margin-top:6px">☁ <span>Par</span> <b translate="no">${esc(c)}</b></button>`).join('')}
    ${wifi?`<button class="ghostbtn" id="sync-wifi" style="width:100%;margin-top:6px">📶 Par le Wi-Fi de la maison (sans cloud)</button>`:''}</div>
    <p class="note" style="margin:8px 0 0">Avec un cloud, l'échange se fait partout, même loin de la maison. Avec le Wi-Fi, il se fait quand le téléphone et l'ordinateur sont sur le même Wi-Fi, avec le programme ouvert.</p>
    <div id="syncsteps" class="syncsteps" hidden></div>`}
  const wifiOn=i.mode==='wifi';
  const n=s.pending.length;
  return `<b>Reliée à l'ordinateur ✓</b>
    <p class="note" style="margin:4px 0 0"><span>Bibliothèque reliée :</span> <b translate="no">${esc(L.nom)}</b></p>${wifiOn?`<p class="note" style="margin:2px 0 0"><span>Par le Wi-Fi, avec :</span> <b translate="no">${esc(i.dataName||'')}</b></p>`:`<p class="note" style="margin:2px 0 0"><span>Fichier de l'ordinateur :</span> <b translate="no">${esc(i.dataName||'Bibliotheque-donnees.json')}</b></p>`}
    ${s.last?`<p class="note" style="margin:4px 0 0">Dernière synchronisation : ${fmtWhen(s.last)}.</p>`:''}
    ${n?`<p class="note" style="margin:4px 0 0">${n} modification${n>1?'s':''} en attente : l'ordinateur les prendra en compte à son prochain démarrage.</p>`:''}
    ${s.error?(wifiOn?(i.status===403?`<p class="formmsg" style="margin:8px 0 0">L'ordinateur refuse le code : il a peut-être été changé. Touchez « Arrêter » puis reliez de nouveau.</p>`:`<p class="formmsg" style="margin:8px 0 0">L'ordinateur n'est pas joignable : il doit être allumé, avec le programme Bibliothèque ouvert, sur le même Wi-Fi. Vos modifications attendent.</p>`):`<p class="formmsg" style="margin:8px 0 0">Le fichier de l'ordinateur n'a pas pu être lu (pas de connexion ?). Réessayez plus tard.</p>`):''}
    ${s.pushErr&&!wifiOn?`<p class="formmsg" style="margin:8px 0 0">Le fichier d'échange n'a pas pu être écrit. S'il a été supprimé, touchez « Arrêter » puis reliez de nouveau.</p>`:''}
    <div class="formbar" style="justify-content:flex-start;margin-top:10px"><button class="ghostbtn" id="sync-now">Synchroniser maintenant</button><button class="linkbtn" id="sync-off">Arrêter</button></div>`;
}
function bindSyncBox(){
  const a=$('sync-link');if(a)a.onclick=()=>syncLink(1);
  document.querySelectorAll('#syncbox [data-cloud]').forEach(b=>b.onclick=()=>syncLink(1,b.dataset.cloud));
  const w=$('sync-wifi');if(w)w.onclick=()=>wifiLink(1);
  const n=$('sync-now');if(n)n.onclick=()=>syncPull(true);
  const o=$('sync-off');if(o)o.onclick=()=>{syncStop();toast('Synchronisation arrêtée');renderReglages()};
}
function syncUi(){const b=$('syncbox');if(b&&current==='reglages'&&!$('syncsteps')?.innerHTML){b.innerHTML=syncBoxHtml();bindSyncBox()}}

/* ===== Doublons possibles ===== */
function renderDoublons(){
  $('vtitle').textContent='Doublons possibles';$('toolbar').innerHTML='';
  const pairs=findDupPairs();$('vsub').textContent=pairs.length?`${pairs.length} paire${pairs.length>1?'s':''}`:'';
  const row=b=>`<div class="duprow"><a href="#livre-${esc(b.id)}" class="dupb"><span class="t" translate="no">${esc(b.titre)}</span><span class="a" translate="no">${esc(b.auteur||'')}</span>
    <span class="d">${b.rayon?`<span class="shelf">${esc(b.rayon)}</span> `:''}${b.isbn?`<span translate="no">ISBN ${esc(b.isbn)}</span>`:'<i>sans ISBN</i>'}${b.lieu?` · <span translate="no">${esc(b.lieu)}</span>`:''}</span></a>
    <button type="button" class="ghostbtn" data-keep="${esc(b.id)}">Garder celui-ci</button></div>`;
  $('v-reglages').innerHTML=`<div class="tools" style="padding-top:14px">
   <div class="fiche-head" style="margin:0"><button class="back" id="dup-back"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m15 18-6-6 6-6"/></svg>Retour</button></div>
   ${pairs.length?`<p class="note" style="margin:0">« Garder celui-ci » garde ce livre, le complète avec ce qui manque dans l'autre (ISBN, éditeur, résumé…) et supprime l'autre.</p>`:`<div class="empty">Aucun doublon trouvé.</div>`}
   ${pairs.map(([a,b])=>`<div class="duppair" data-a="${esc(a.id)}" data-b="${esc(b.id)}">${row(a)}${row(b)}<button type="button" class="linkbtn" data-notdup>Ce sont deux livres différents</button></div>`).join('')}
  </div>`;
  $('dup-back').onclick=()=>{location.hash='reglages'};
  $('v-reglages').querySelectorAll('.duppair').forEach(el=>{const A=el.dataset.a,B=el.dataset.b;
    el.querySelectorAll('[data-keep]').forEach(bt=>bt.onclick=()=>{const k=bt.dataset.keep,o=k===A?B:A;const K=data[k],O=data[o];if(!K||!O)return;
      FIELDS.forEach(f=>{if(!String(K[f]||'').trim()&&String(O[f]||'').trim())K[f]=O[f]});data[o].corbeille=today();persist();toast('Doublon mis à la corbeille');renderDoublons()});
    el.querySelector('[data-notdup]').onclick=()=>{const l=pref.get('pasdoublon',[]);l.push(pairKey(A,B));pref.set('pasdoublon',l);renderDoublons()}});
}

/* ===== Plusieurs bibliothèques ===== */
const multi=()=>lib.bibliotheques.length>1;
/* v8.2 : choix « Toutes » = toutes les bibliothèques affichées et cherchées ensemble.
   lib.actif reste une vraie bibliothèque (celle qui reçoit les ajouts) ; le choix est gardé dans pref « tout ». */
function libSelHtml(){if(!multi())return '';
  const T=isTout();let nt=0;lib.bibliotheques.forEach(b=>nt+=nLive(b.livres));
  return `<select class="fldin libsel" id="libsel" aria-label="Bibliothèque" translate="no"><option value="*" ${T?'selected':''}>${esc((window.T||(x=>x))('Toutes les bibliothèques'))} (${nt})</option>${lib.bibliotheques.map(b=>`<option value="${esc(b.id)}" ${!T&&b.id===lib.actif?'selected':''}>${esc(b.nom)} (${nLive(b.livres)})</option>`).join('')}</select>`}
function bindLibSel(){const s=$('libsel');if(s)s.onchange=()=>switchLib(s.value)}
function switchLib(id,stay){if(id==='*'){pref.set('tout',true);data=curData();load();if(stay&&current==='reglages')renderReglages();else goList({});return}
  if(!lib.bibliotheques.some(b=>b.id===id))return;
  pref.set('tout',false);lib.actif=id;data=activeLib().livres;store.save();load();
  if(stay&&current==='reglages')renderReglages();else goList({});
  if(!covRun.on)setTimeout(()=>runCovers(false),1500)}
const newLibId=()=>'b'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const sameName=(a,b)=>norm(a).trim()===norm(b).trim();
function libsHtml(){
  const a=activeLib();
  return `<div class="libs">${lib.bibliotheques.map(b=>{const n=nLive(b.livres);return `<button type="button" class="librow" data-lib="${esc(b.id)}" aria-pressed="${b.id===lib.actif}"><span class="ln" translate="no">${esc(b.nom)}</span><small>${n} livre${n>1?'s':''}</small></button>`}).join('')}</div>
   ${multi()?`<p class="note" style="margin:0">Touchez une bibliothèque pour l'ouvrir. Chacune a ses propres livres, étagères, statistiques et liste d'envies.</p>`:''}
   <div class="formbar" style="justify-content:flex-start;margin:0"><button type="button" class="ghostbtn" id="lib-new">Nouvelle bibliothèque</button><button type="button" class="ghostbtn" id="lib-ren">Renommer</button>${multi()?`<button type="button" class="linkbtn" id="lib-del">Supprimer…</button>`:''}</div>
   <div id="lib-form" hidden><input class="fldin" id="lib-name" maxlength="40" placeholder="Nom de la bibliothèque" aria-label="Nom de la bibliothèque"><div class="formbar" style="margin-top:8px"><button type="button" class="ghostbtn" id="lib-cancel">Annuler</button><button type="button" class="primary" id="lib-ok">Créer</button></div></div>
   <div id="lib-delq" hidden><p>Supprimer la bibliothèque « ${esc(a.nom)} » et ses ${Object.keys(a.livres).length} livres ?</p><p class="note" style="margin:0 0 8px">Faites d'abord une sauvegarde si vous voulez les garder.</p><div class="formbar"><button type="button" class="ghostbtn" id="lib-delno">Non</button><button type="button" class="dangerbtn" id="lib-delyes">Oui, supprimer</button></div></div>`}
function bindLibs(){
  document.querySelectorAll('.librow').forEach(x=>x.onclick=()=>{if(x.dataset.lib!==lib.actif)switchLib(x.dataset.lib)});
  let mode='';const f=$('lib-form'),inp=$('lib-name'),ok=$('lib-ok');
  const open=m=>{mode=m;f.hidden=false;$('lib-delq').hidden=true;inp.value=m==='ren'?activeLib().nom:'';ok.textContent=(window.T||(x=>x))(m==='ren'?'Enregistrer':'Créer');inp.focus()};
  $('lib-new').onclick=()=>open('new');$('lib-ren').onclick=()=>open('ren');
  $('lib-cancel').onclick=()=>{f.hidden=true};
  const go=()=>{const nom=inp.value.trim();if(!nom){inp.focus();return}
    if(lib.bibliotheques.some(b=>sameName(b.nom,nom)&&!(mode==='ren'&&b.id===lib.actif))){toast('Ce nom est déjà utilisé');return}
    if(mode==='ren'){activeLib().nom=nom;store.save();renderReglages();return}
    const b={id:newLibId(),nom,livres:{}};lib.bibliotheques.push(b);switchLib(b.id,true);toast('Bibliothèque créée')};
  ok.onclick=go;inp.onkeydown=e=>{if(e.key==='Enter')go()};
  const d=$('lib-del');if(d){d.onclick=()=>{f.hidden=true;$('lib-delq').hidden=false};
    $('lib-delno').onclick=()=>{$('lib-delq').hidden=true};
    $('lib-delyes').onclick=()=>{const id=lib.actif;if(lib.synchro&&lib.synchro.lib===id)syncStop();lib.bibliotheques=lib.bibliotheques.filter(b=>b.id!==id);lib.actif=lib.bibliotheques[0].id;data=curData();store.save();load();toast('Bibliothèque supprimée');renderReglages()}}
}
function backupAll(){return multi()&&pref.get('savewhat','toutes')==='toutes'}
function fileSlug(n){return norm(n).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,30)||'bibliotheque'}
function backupName(ext){return 'Ma-Bibliotheque-'+(multi()?(backupAll()?'toutes-':fileSlug(activeLib().nom)+'-'):'')+today()+'.'+ext}
function backupText(){return JSON.stringify(backupAll()||isTout()?lib:{format:'ma-bibliotheque-1',nom:activeLib().nom,livres:data},null,1)}
function mergeBooks(dst,src){let n=0,skip=0;const have=Object.values(dst).map(v=>[norm(v.titre).trim(),authorKey(v.auteur)]);
  Object.keys(src).forEach(id=>{const v=src[id];if(!isDict(v)||!String(v.titre||'').trim())return;
    const b={};FIELDS.forEach(f=>{if(v[f]!=null&&String(v[f]).trim())b[f]=String(v[f]).trim()});
    if(!b.emplacement&&v.rayon)b.emplacement=String(v.rayon).trim();
    const t=norm(b.titre).trim(),ak=authorKey(b.auteur);
    if(have.some(([ht,ha])=>ht===t&&(!ak||!ha||ha===ak))){skip++;return}
    dst[dst[id]?newId()+n:id]=b;n++});
  return [n,skip]}

/* ===== Couvertures retrouvées sur Internet (comme le programme de l'ordinateur) ===== */
function isbn10(i){i=String(i||'').replace(/[^0-9X]/gi,'').toUpperCase();if(i.length===10)return i;if(i.length!==13||!i.startsWith('978'))return '';
  const c=i.slice(3,12);let t=0;for(let k=0;k<9;k++)t+=(+c[k])*(10-k);const ck=(11-t%11)%11;return c+(ck===10?'X':String(ck))}
const STOPW=new Set(['les','des','une','the','and','pour','sur','dans','par','avec','aux']);
function titleWords(t){return norm(t).replace(/\(.*?\)/g,' ').split(/[^a-z0-9]+/).filter(w=>w.length>=3&&!STOPW.has(w)).slice(0,4)}
function titleMatch(found,t){const w=titleWords(t);if(!w.length)return false;const f=norm(found).replace(/[^a-z0-9]+/g,' ');const hit=w.filter(x=>f.includes(x)).length;return hit>=Math.min(2,w.length)}
function linkAsin(b){const m=/amazon\.[a-z.]+\/([^\/?]+)\/(?:dp|gp\/product)\/([0-9A-Z]{10})/.exec(b.lien||'');if(!m)return '';let s=m[1];try{s=decodeURIComponent(s)}catch(e){}return titleMatch(s.replace(/-/g,' '),b.titre)?m[2]:''}
function probeImg(u){return new Promise(res=>{const im=new Image();im.referrerPolicy='no-referrer';const t=setTimeout(()=>{im.src='';res(false)},12000);
  im.onload=()=>{clearTimeout(t);res(im.naturalWidth>40&&im.naturalHeight>40)};im.onerror=()=>{clearTimeout(t);res(false)};im.src=u})}
const gbImg=v=>{const im=(v&&v.imageLinks)||{};const u=im.thumbnail||im.smallThumbnail;return u?u.replace(/^http:/,'https:').replace('&edge=curl',''):''};
async function findCover(b){
  const amz=c=>'https://images-na.ssl-images-amazon.com/images/P/'+c+'.01.LZZZZZZZ.jpg';
  const a=linkAsin(b);if(a&&await probeImg(amz(a)))return amz(a);
  const isbn=String(b.isbn||'').replace(/[^0-9X]/gi,'').toUpperCase();let isbnOk=(isbn.length===10||isbn.length===13)&&!isEanType(typeOf(b));
  if(isbnOk){const g=await getJson('https://www.googleapis.com/books/v1/volumes?maxResults=3&q=isbn:'+isbn);const it=(g&&g.items)||[];
    if(it.length&&b.titre&&!it.some(x=>titleMatch([x.volumeInfo.title,x.volumeInfo.subtitle].join(' '),b.titre)))isbnOk=false;
    if(isbnOk){const c=isbn10(isbn);if(c&&c!==a&&await probeImg(amz(c)))return amz(c);
      const u=it.map(x=>gbImg(x.volumeInfo)).find(Boolean);if(u&&await probeImg(u))return u;
      const ol='https://covers.openlibrary.org/b/isbn/'+isbn+'-M.jpg?default=false';if(await probeImg(ol))return ol}}
  if(typeOf(b)==='cd'){const e=eanOk(b.isbn||'');
    if(e){const d=await dgSearch('barcode='+e).catch(()=>null);const dc=(d||[]).find(x=>x.couverture);if(dc&&await probeImg(dc.couverture))return dc.couverture;
      const m=await mbSearch('barcode:'+e).catch(()=>null);for(const x of (m||[]).slice(0,3))if(await probeImg(CAA(x._mb)))return CAA(x._mb)}}
  if(!b.titre||b.titre==='(sans titre)')return '';
  const t=b.titre.replace(/\(.*?\)/g,' ').replace(/\s+/g,' ').trim(),sn=sortName(b.auteur||'').split(' ')[0]||'';
  /* comme on le fait à la main : recherche Amazon par titre, auteur et éditeur (la plus efficace, donc d'abord) */
  const az={};let u=await amazonSearchCover(b,az);if(u)return u;
  if(b.editeur&&!az.hits){u=await amazonSearchCover(Object.assign({},b,{editeur:''}),{});if(u)return u}
  const g=await getJson('https://www.googleapis.com/books/v1/volumes?maxResults=10&q='+encodeURIComponent('intitle:'+t+(sn?' inauthor:'+sn:'')));
  for(const x of (g&&g.items)||[]){const v=x.volumeInfo||{};if(titleMatch([v.title,v.subtitle].join(' '),b.titre)){const u=gbImg(v);if(u&&await probeImg(u))return u}}
  const o=await getJson('https://openlibrary.org/search.json?limit=5&fields=title,cover_i&title='+encodeURIComponent(t)+(sn?'&author='+encodeURIComponent(sn):''));
  for(const d of (o&&o.docs)||[]){if(d.cover_i&&titleMatch(d.title,b.titre)){const u='https://covers.openlibrary.org/b/id/'+d.cover_i+'-M.jpg';if(await probeImg(u))return u}}
  return '';
}
/* page lue par le navigateur invisible du téléphone (Amazon y répond comme à une personne) */
function readPage(url){return new Promise(res=>{const cb='__page'+Date.now()+Math.random().toString(36).slice(2,6);
  const t=setTimeout(()=>{delete window[cb];res(null)},120000);window[cb]=r=>{clearTimeout(t);delete window[cb];res(r||null)};
  try{Appli.pageHtml(url,cb)}catch(e){clearTimeout(t);delete window[cb];res(null)}})}
/* première couverture d'une recherche Amazon (livres) dont le titre correspond ; les résultats sponsorisés sont ignorés */
async function amazonSearchCover(b,info){
  const url=amzSearch(b).replace(/^https:\/\/www\.amazon\.[a-z.]+\//,'https://www.amazon.fr/');
  covRun.amzAsk=(covRun.amzAsk||0)+1;
  let page=NATIVE&&Appli.pageHtml?await readPage(url):null;if(!page||!/s-image/.test(page))page=await getText(url,15000)||page;
  const hits=page?(page.match(/\bs-image\b/g)||[]).length:0;if(info)info.hits=hits;
  if(hits)covRun.amzOk=(covRun.amzOk||0)+1;if(!page)return '';
  /* chaque résultat : de son image à l'image suivante ; le titre est dans le texte alt ou dans le bloc */
  const re=/<img[^>]*class="[^"]*\bs-image\b[^"]*"[^>]*>/g,pos=[];let m;while((m=re.exec(page))&&pos.length<12)pos.push([m.index,m[0]]);
  const dec=x=>x.replace(/&amp;/g,'&').replace(/&#39;|&#x27;|&apos;/g,"'").replace(/&quot;/g,'"').replace(/&nbsp;|&#160;/g,' ');
  for(let k=0;k<pos.length;k++){const tag=pos[k][1];
    const prev=page.slice(k?pos[k-1][0]:Math.max(0,pos[k][0]-3000),pos[k][0]),next=page.slice(pos[k][0],k+1<pos.length?pos[k+1][0]:pos[k][0]+6000);
    const alt=dec((/\salt="([^"]*)"/.exec(tag)||[])[1]||'');
    const text=dec((next+' ').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,' ').replace(/<[^>]+>/g,' ')).slice(0,1500);
    if(/sponsoris/i.test(alt)||/sponsoris/i.test(text.slice(0,300)))continue;
    if(!titleMatch(alt,b.titre)&&!titleMatch(text,b.titre))continue;
    const cands=[];for(const a of ['src','data-src','data-a-hires'])(()=>{const r=new RegExp('\\s'+a+'="(https:[^"]+)"').exec(tag);if(r)cands.push(r[1])})();
    const ss=/\ssrcset="([^"]+)"/.exec(tag);if(ss)ss[1].split(',').forEach(x=>{const u=x.trim().split(/\s+/)[0];if(/^https:/.test(u))cands.push(u)});
    const src=cands.find(u=>/\/images\/I\//.test(u));if(!src)continue;
    const big=src.replace(/\._[^/]*_\.(jpg|png|webp)$/,'._SL500_.$1');
    if(await probeImg(big))return big;if(await probeImg(src))return src}
  return '';
}
const covTried=pref.get('covtry',{});
const COVRETRY=3*864e5;
function needCover(b,force){return !b.envie&&!safeUrl(b.couverture)&&(force||!(covTried[b.id]>Date.now()-COVRETRY))}
const covRun={on:false,done:0,total:0,found:0};
async function coverFor(b,D){D=D||data;const u=await findCover(b);if(u&&D[b.id]&&safeUrl(D[b.id].couverture))return '';if(u&&D[b.id]){D[b.id].couverture=u;delete covTried[b.id];if(D===data){const bb=byId.get(b.id);if(bb)bb.couverture=u;showThumb(b.id,u)}}else covTried[b.id]=Date.now();return u}
async function runCovers(force){
  if(covRun.on||navigator.onLine===false)return;
  const list=books.filter(b=>needCover(b,force)&&!covNow.has(b.id));if(!list.length)return;
  const D=data;Object.assign(covRun,{on:true,done:0,total:list.length,found:0,amzAsk:0,amzOk:0});covUi();
  let i=0,dirty=0;const flush=()=>{if(dirty){dirty=0;const keep=current==='fiche'||current==='form'||data!==D;store.save();if(!keep)load()}pref.set('covtry',covTried)};
  const worker=async()=>{while(i<list.length&&covRun.on&&data===D){while(scanBusy&&covRun.on)await new Promise(r=>setTimeout(r,1500));if(i>=list.length||!covRun.on)break;const b=list[i++];if(navigator.onLine===false){covRun.on=false;break}
    const u=await coverFor(b,D);covRun.done++;if(u){covRun.found++;dirty++}if(dirty>=20)flush();covUi()}};
  await Promise.all([worker(),worker(),worker()]);flush();if(data===D)load();covRun.on=false;covUi(true);if(data!==D||books.some(b=>needCover(b)))setTimeout(()=>runCovers(false),500);
  /* recherche lancée à la main : montrer ensuite les livres toujours sans couverture */
  else if(force&&current==='reglages'&&books.some(b=>!b.envie&&!safeUrl(b.couverture))){toast(`${covRun.found} couverture${covRun.found>1?'s':''} trouvée${covRun.found>1?'s':''} sur ${covRun.total} livre${covRun.total>1?'s':''}`);goList({sanscouv:true})}
}
function covUi(end){const el=$('covstat');if(!el)return;const miss=books.filter(b=>!b.envie&&!safeUrl(b.couverture)).length;
  el.textContent=covRun.on?`Recherche des couvertures… ${covRun.done} / ${covRun.total}`:end&&covRun.total?`${covRun.found} couverture${covRun.found>1?'s':''} trouvée${covRun.found>1?'s':''} sur ${covRun.total} livre${covRun.total>1?'s':''}`:miss?`${miss} livre${miss>1?'s':''} sans couverture`:'Tous les livres ont une couverture';
  const bt=$('covgo');if(bt)bt.disabled=covRun.on;
  const st=$('covamz');if(st){st.hidden=!covRun.amzAsk;st.textContent='Amazon : '+(covRun.amzOk||0)+' / '+(covRun.amzAsk||0)}
  const cl=$('covlist');if(cl){cl.hidden=covRun.on||!miss;cl.onclick=()=>goList({sanscouv:true})}}
async function ficheCover(b){
  /* fiche ouverte : on cherche de nouveau si le dernier essai date de plus de 10 minutes */
  if(b.envie||safeUrl(b.couverture)||ficheCover.busy===b.id)return;
  const here=()=>current==='fiche'&&location.hash==='#livre-'+b.id;
  const art=()=>here()&&document.querySelector('#v-fiche .cover .cover-art');
  const msg=t=>{const x=art();if(!x)return;const cv=x.closest('.cover');let s=cv.parentNode.querySelector('.covmsg');if(!t){if(s)s.remove();return}if(!s){s=document.createElement('p');s.className='note covmsg';cv.after(s)}s.textContent=t};
  if(navigator.onLine===false){msg('Pas de connexion Internet : la couverture sera cherchée plus tard.');return}
  if(covTried[b.id]>Date.now()-6e5){msg('');return}
  ficheCover.busy=b.id;msg('Recherche de la couverture…');
  let u='';try{u=await coverFor(b)}catch(e){}ficheCover.busy='';pref.set('covtry',covTried);
  if(u){store.save();const bb=byId.get(b.id);if(bb)bb.couverture=u;/* la liste et l'accueil gardent la nouvelle image */
    msg('');const box=art();if(box)box.outerHTML=`<img class="cover-img cover-tap" role="button" aria-label="Changer la couverture" src="${esc(u)}" alt="" referrerpolicy="no-referrer">`}
  else msg('');
}

/* ===== Navigation ===== */
function show(name,arg){
  if(current)scrollPos[current]=window.scrollY;
  if(current==='scan'&&name!=='scan')stopCamera();
  views.forEach(v=>$('v-'+v).hidden=v!==name);
  const tab=(name==='fiche'||name==='form'||name==='scan')?(prevView||'livres'):name;
  document.querySelectorAll('nav.tabs a').forEach(a=>{if(a.dataset.tab===tab)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  {let f=$('fab');if(!f){f=document.createElement('a');f.id='fab';f.className='fab';f.href='#scanner';f.setAttribute('aria-label','Ajouter');f.textContent='+';document.body.appendChild(f)}f.hidden=name!=='livres'}
  if(name==='livres'){$('vtitle').textContent='Ma collection';toolbarLivres();renderList()}
  else if(name==='fiche')renderFiche(arg);
  else if(name==='rayons'&&arg!=='inventaire')renderRayons();
  else if(name==='auteurs')renderAuteurs();
  else if(name==='stats')renderStats();
  else if(name==='form')renderForm(arg);
  else if(name==='scan')renderScan();
  else if(name==='reglages'){if(arg==='doublons')renderDoublons();else if(arg==='corbeille')renderCorbeille();else renderReglages()}
  else if(name==='rayons'&&arg==='inventaire')renderInventaire();
  if(name!=='fiche'&&name!=='form'&&name!=='scan')prevView=name;
  current=name;
  window.scrollTo(0,(name==='fiche'||name==='form'||name==='scan'||arg==='doublons'||arg==='corbeille'||arg==='inventaire')?0:(scrollPos[name]||0));
}
function route(){
  const h=decodeURIComponent(location.hash.slice(1));
  if(h.startsWith('livre-')){const b=byId.get(h.slice(6));if(b)return show('fiche',b)}
  if(h.startsWith('modifier-')){const b=byId.get(h.slice(9));if(b)return show('form',b)}
  if(h==='ajouter')return show('form',null);
  if(h==='scanner')return show('scan');
  if(h==='doublons')return show('reglages','doublons');
  if(h==='corbeille')return show('reglages','corbeille');
  if(h==='inventaire')return show('rayons','inventaire');
  show(['livres','rayons','auteurs','stats','reglages'].includes(h)?h:'livres');
}
window.addEventListener('hashchange',route);
/* Bouton retour d'Android : true = géré ici */
window.retourAndroid=function(){
  if(introOpen()){closeIntro();return true}
  if(current==='livres'&&(st.type||st.q||st.lieu||st.genre||st.rayon!==null||st.auteur||st.decennie!==null||st.pret||st.statut||st.tag||st.serie!==null||st.envie||st.retard||st.sanscouv)){goList({});return true}
  if(current==='livres'||!location.hash||location.hash==='#livres')return false;
  if(location.hash==='#doublons'||location.hash==='#corbeille'){location.hash='reglages';return true}
  if(location.hash==='#inventaire'){location.hash='rayons';return true}
  if(['rayons','auteurs','stats','reglages'].includes(current)){location.hash='livres';return true}
  history.back();return true;
};
window.pauseAndroid=function(){stopCamera()};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCamera()});

/* ===== CD de musique : MusicBrainz (gratuit, sans clé) et Discogs (clé personnelle facultative, Réglages) ===== */
const MB='https://musicbrainz.org/ws/2/',CAA=id=>'https://coverartarchive.org/release/'+id+'/front-500';
const mbArtist=r=>(r['artist-credit']||[]).map(x=>(x.name||(x.artist&&x.artist.name)||'')+(x.joinphrase||'')).join('').trim();
function mbItem(r){const li=(r['label-info']||[]).find(x=>x&&x.label)||(r['label-info']||[])[0]||{};const tr=(r.media||[]).reduce((n,m)=>n+(m['track-count']||0),0);
  return {type:'cd',titre:r.title||'',auteur:mbArtist(r),annee:(String(r.date||'').match(/^\d{4}/)||[''])[0],editeur:(li.label&&li.label.name)||'',catalogue:li['catalog-number']||'',isbn:eanOk(r.barcode||'')||'',_mb:r.id,_cd:(r.media||[]).some(m=>/CD/i.test(m.format||'')),_tr:tr}}
async function mbSearch(q){const j=await getJson(MB+'release/?fmt=json&limit=10&query='+encodeURIComponent(q),12000);if(!j)return null;
  const l=(j.releases||[]).map(mbItem);return l.filter(x=>x._cd).concat(l.filter(x=>!x._cd))}
const dgKey=()=>String(pref.get('discogs','')||'').trim();
const DGG={'Rock':'Rock','Pop':'Pop','Jazz':'Jazz','Classical':'Classique','Electronic':'Électronique','Hip Hop':'Rap','Folk, World, & Country':'Musique du monde','Stage & Screen':'Bande originale','Blues':'Blues','Children\'s':'Jeunesse','Reggae':'Musique du monde','Latin':'Musique du monde','Funk / Soul':'Pop'};
async function dgSearch(params){const k=dgKey();if(!k)return [];const j=await getJson('https://api.discogs.com/database/search?type=release&per_page=10&'+params+'&token='+encodeURIComponent(k),12000);if(!j)return null;
  return (j.results||[]).map(r=>{const p=String(r.title||'').split(' - ');const au=p.length>1?p.shift():'';const fr=(r.country||'')==='France';
    return {type:'cd',titre:p.join(' - '),auteur:au.replace(/\s*\(\d+\)/g,'').replace(/\*/g,''),annee:String(r.year||''),editeur:((r.label||[])[0]||'').replace(/\s*\(\d+\)/g,''),catalogue:r.catno&&!/^none$/i.test(r.catno)?r.catno:'',genre:DGG[(r.genre||[])[0]]||'',
      couverture:/^https:/.test(r.cover_image||'')&&!/spacer\.gif/.test(r.cover_image)?r.cover_image:'',isbn:eanOk(((r.barcode||[]).map(x=>String(x).replace(/\D/g,'')).find(x=>eanOk(x)))||'')||'',_cd:(r.format||[]).some(f=>/^CD/i.test(f)),_fr:fr}})}
async function lookupCd(ean){
  const out={isbn:ean,type:'cd'};eanDiag.length=0;
  const [d,m]=await Promise.all([dgSearch('barcode='+ean).catch(()=>null),mbSearch('barcode:'+ean).catch(()=>null)]);
  if(dgKey())eanDiag.push(d?'Discogs : '+d.length+' résultat'+(d.length>1?'s':''):'Discogs : pas de réponse');
  eanDiag.push(m?'MusicBrainz : '+m.length+' résultat'+(m.length>1?'s':''):'MusicBrainz : pas de réponse');
  const fill=x=>{if(x)Object.keys(x).forEach(k=>{if(x[k]&&!out[k]&&k[0]!=='_')out[k]=x[k]})};
  fill((d||[])[0]);const mb=(m||[])[0];fill(mb);
  if(!out.couverture)for(const x of (m||[]).slice(0,3)){if(await probeImg(CAA(x._mb))){out.couverture=CAA(x._mb);break}}
  if(!out.titre||!out.couverture){let am={};try{am=await amazonMedia(ean,'cd')}catch(e){eanDiag.push('Amazon : erreur')}
    if(!out.titre){fill(am)}else if(am.couverture)out.couverture=am.couverture}
  if(!out.titre)out._diag=eanDiag.join(' · ');
  Object.keys(out).forEach(k=>{if(!out[k])delete out[k]});return out}
/* CD : recherche par titre ou numéro de catalogue (Discogs, MusicBrainz) */
async function musicFind(q,cat){
  /* n° de catalogue : tel quel, sans le suffixe de disque (« 429 874-2 » → « 429 874 »), sans espaces ni tirets */
  const cv=cat?[...new Set([q,q.replace(/\s*[-\s]\d$/,''),q.replace(/[\s.-]/g,''),q.replace(/\s*[-\s]\d$/,'').replace(/[\s.-]/g,'')].map(x=>x.replace(/"/g,'').trim()).filter(x=>x.length>=3))]:[];
  const qs=cat?cv.map(x=>'catno:"'+x+'"').join(' OR '):q;
  let [d,m]=await Promise.all([dgSearch(cat?'catno='+encodeURIComponent(q):'q='+encodeURIComponent(q)).catch(()=>null),mbSearch(qs).catch(()=>null)]);
  if(cat&&d&&!d.length)for(const x of cv.slice(1)){d=await dgSearch('catno='+encodeURIComponent(x)).catch(()=>null);if(!d||d.length)break}
  let mm=m||[];
  mm.forEach(x=>{x.couverture='https://coverartarchive.org/release/'+x._mb+'/front-250'});
  const seen=new Set(),res=[];for(const x of (d||[]).concat(mm)){const k=norm(x.titre+'|'+x.auteur+'|'+x.annee+'|'+x.catalogue);if(seen.has(k))continue;seen.add(k);res.push(x)}
  return res.slice(0,8)}

/* ===== Numéro de catalogue ===== */
const catKey=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
function loadScript(src){return new Promise((ok,ko)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=ko;document.head.appendChild(s)})}
/* Lecture du texte par la caméra : Tesseract (fichiers dans www/ocr, rien n'est envoyé sur Internet) */
function ocrWorker(){
  if(!ocWorker)ocWorker=(async()=>{if(!window.Tesseract)await loadScript('ocr/tesseract.min.js');
    const w=await Tesseract.createWorker('eng',1,{workerPath:'ocr/worker.min.js',corePath:'ocr/tesseract-core-lstm.wasm.js',langPath:'ocr',gzip:true,cacheMethod:'none',workerBlobURL:false});
    await w.setParameters({tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 -./',tessedit_pageseg_mode:'6'});return w})().catch(e=>{ocWorker=null;throw e});
  return ocWorker}
function ocrPrep(c){const x=c.getContext('2d'),im=x.getImageData(0,0,c.width,c.height),d=im.data;let s=0;
  for(let i=0;i<d.length;i+=4){const g=d[i]*.3+d[i+1]*.59+d[i+2]*.11;d[i]=d[i+1]=d[i+2]=g;s+=g}
  if(s/(d.length/4)<110)for(let i=0;i<d.length;i+=4)d[i]=d[i+1]=d[i+2]=255-d[i];/* texte clair sur fond foncé */
  x.putImageData(im,0,0);return c}
function catBest(text){
  const ls=String(text||'').split(/\n+/).map(l=>l.replace(/[^A-Z0-9 \-./]/g,'').replace(/\s+/g,' ').replace(/^[\s\-./]+|[\s\-./]+$/g,'').trim()).filter(Boolean);
  let best='',sc=0;for(const l of ls){const dg=(l.match(/\d/g)||[]).length;if(dg<2||l.length<4)continue;const v=dg*2+Math.min(l.length,20)-(l.length>24?l.length-24:0);if(v>sc){sc=v;best=l}}
  return best}
/* v7.6 : lire le titre sur la photo d'une couverture (Tesseract, sur le téléphone, rien n'est envoyé), puis chercher ce texte dans les catalogues */
let covOcrW=null;
function coverOcrWorker(){if(!covOcrW)covOcrW=(async()=>{if(!window.Tesseract)await loadScript('ocr/tesseract.min.js');
  const w=await Tesseract.createWorker('eng',1,{workerPath:'ocr/worker.min.js',corePath:'ocr/tesseract-core-lstm.wasm.js',langPath:'ocr',gzip:true,cacheMethod:'none',workerBlobURL:false});
  await w.setParameters({tessedit_pageseg_mode:'11'});return w})().catch(e=>{covOcrW=null;throw e});return covOcrW}
function imgCanvas(src,max){return new Promise((ok,ko)=>{const im=new Image();im.onload=()=>{const k=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight));const c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);ok(c)};im.onerror=ko;im.src=src})}
function ocrLines(d){const out=[];const add=l=>{if(l&&l.text&&l.bbox)out.push({t:l.text,h:l.bbox.y1-l.bbox.y0,y:l.bbox.y0,c:l.confidence||0})};
  if(d&&Array.isArray(d.lines)&&d.lines.length)d.lines.forEach(add);else (d&&d.blocks||[]).forEach(b=>(b.paragraphs||[]).forEach(p=>(p.lines||[]).forEach(add)));return out}
/* texte à chercher : les lignes écrites le plus gros (titre, auteur), sans les mots isolés illisibles */
function coverQuery(lines){
  const clean=t=>String(t).replace(/[|_~=<>{}\[\]\\@#*^"“”«»]/g,' ').replace(/[^\p{L}\p{N}' ,.:!?&-]/gu,' ').replace(/\s+/g,' ').trim();
  const L=lines.map(l=>Object.assign({},l,{t:clean(l.t)})).filter(l=>l.c>=45&&(l.t.match(/\p{L}/gu)||[]).length>=3&&!/^(roman|edition|editions|collection|poche|folio|tome|isbn)$/i.test(l.t));
  if(!L.length)return '';const big=L.slice().sort((a,b)=>b.h-a.h);const hmax=big[0].h;
  const keep=big.filter(l=>l.h>=hmax*0.45).slice(0,3).sort((a,b)=>a.y-b.y);
  return keep.map(l=>l.t).join(' ').split(' ').slice(0,10).join(' ')}
async function coverText(src){const c=await imgCanvas(src,1400);const w=await coverOcrWorker();const r=await w.recognize(ocrPrep(c),{},{blocks:true,text:true});
  const d=r&&r.data||{};const q=coverQuery(ocrLines(d));return {q,all:String(d.text||'').trim()}}
async function ocrCatalogue(c){const w=await ocrWorker();const r=await w.recognize(ocrPrep(c));return catBest(r&&r.data&&r.data.text)}

/* ===== Formulaire : ajouter / modifier / supprimer ===== */
/* 5e colonne : types pour lesquels le champ s'affiche (tous si absent) */
const FORM=[['type','Type','typesel'],['titre','Titre','text',1],['auteur','Auteur','text'],['dessinateur','Dessinateur','text',0,'bd'],['acteurs','Acteurs principaux','text',0,'dvd'],['plateforme','Plateforme (Windows, Mac…)','plat',0,'cdrom'],
 ['serie','Série','serie',0,'livre bd dvd'],['tome','Tome n°','num',0,'livre bd dvd'],['editeur','Éditeur','text'],['annee','Année','num'],['duree','Durée (minutes)','num',0,'dvd cd'],['support','Format','support',0,'dvd'],['zone','Zone','zone',0,'dvd'],
 ['genre','Genre','genre'],['collection','Collection','text',0,'livre bd'],['isbn','ISBN','num'],['catalogue','N° de catalogue','text',0,'dvd cd cdrom'],['pages','Pages','num',0,'livre bd'],
 ['#lecture','Ma lecture'],['statut','Statut','statut'],['note','Ma note','note'],['dateLecture','Lu le','date'],['avis','Mon avis','area3'],
 ['#','Rangement'],['lieu','Lieu','lieu'],['emplacement','Étagère','shelf'],['etiquettes','Étiquettes (séparées par des virgules)','tags'],['envie',"Liste d'envies : je ne l'ai pas encore, je veux l'acheter",'check'],
 ['#','Prêt'],['pretA','Prêté à','text'],['datePret','Date du prêt','date'],['retourPrevu','Retour prévu','date'],
 ['#emprunt','Emprunt'],['emprunt',"Livre emprunté : il n'est pas à moi, je dois le rendre",'check'],['empruntDe','Emprunté à (ami, médiathèque…)','text'],['aRendre','À rendre le (laisser vide si pas de date)','date'],
 ['#','Autres informations'],['resume','Résumé','area'],['couverture','Image de couverture (adresse web)','cover']];
const FK=FORM.filter(f=>f[0][0]!=='#');
/* Couverture choisie à la main : image collée ou prise dans la galerie, réduite et gardée dans la fiche */
/* v7.9 : numéro de version affiché au lancement (téléphone : versionName ; PC : « 79 (ordinateur) » ; web : WEB_VER) */
const WEB_VER='9.3';
function appVer(){try{if(NATIVE&&window.Appli&&Appli.version){const v=Appli.version();if(v&&v!=='test')return String(v)}}catch(e){}return NATIVE?WEB_VER:'web '+(window.WEB_VERSION||WEB_VER)}
let coverImg=null;
/* v7.7 : dernière photo de couverture prise, gardée sur le téléphone pour pouvoir la remettre */
let lastPhoto=null;try{lastPhoto=localStorage.getItem('dernphoto')}catch(e){}
let scanPhoto=null; /* v7.8 : photo de la page Ajouter, mise comme couverture du livre choisi */
function keepPhoto(d){lastPhoto=d;try{localStorage.setItem('dernphoto',d)}catch(e){}const b=$('covmine');if(b)b.hidden=false}
function shrinkImage(blob){return new Promise((res,rej)=>{const u=URL.createObjectURL(blob);const im=new Image();
  im.onload=()=>{const k=Math.min(1,420/im.naturalHeight,300/im.naturalWidth);const c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);
    c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);res(c.toDataURL('image/jpeg',0.82))};
  im.onerror=()=>{URL.revokeObjectURL(u);rej()};im.src=u})}
/* Amazon search for a book: title (without edition year or brackets), author's surname, publisher;
   the ISBN only when there is no title. Old ISBNs are often wrong, the title is safer. */
function amzSearch(b){
  const t=String(b.titre||'').replace(/\(.*?\)/g,' ').replace(/\b(19|20)\d\d\b/g,' ');
  const a=String(b.auteur||'').split(/[,;&/]/)[0].trim().split(/\s+/).filter(w=>w.length>2&&!/^collectif$/i.test(w)).pop()||'';
  const q=[t,a,b.editeur||''].join(' ').replace(/\s+/g,' ').trim()||String(b.isbn||'');
  const dep={dvd:'i=dvd&',cdrom:''}[typeOf(b)];
  return 'https://www.amazon.'+({en:'com',de:'de',es:'es',it:'it',nl:'nl',pt:'es',ja:'co.jp'}[window.LANG]||'fr')+'/s?'+(dep==null?'i=stripbooks&':dep)+'k='+encodeURIComponent(q);
}
function googleImgUrl(u){try{const x=new URL(u);const v=x.searchParams.get('imgurl');return v&&/^https:\/\//.test(v)?v:''}catch(e){return ''}}
async function googlePageImage(u){const page=await getText(u,15000);if(!page)return '';
  const m=/imgurl=(https[^&"'\\]+)/.exec(page)||/<meta property="og:image" content="(https:[^"]+)"/.exec(page);if(!m)return '';
  let v=m[1];try{v=decodeURIComponent(v)}catch(e){}return /^https:\/\//.test(v)?v.replace(/&amp;/g,'&'):''}
const isImgUrl=u=>/\.(jpe?g|png|webp|gif)(\?|$)/i.test(u)||/\/images\/I\//.test(u);
/* Image de couverture d'une page produit Amazon (lien copié ou partagé depuis l'application Amazon). */
async function amazonPageImage(u){
  const page=await getText(u,20000);if(!page)return '';
  const res=[/"hiRes":"(https:[^"]+)"/,/data-old-hires="(https:[^"]+)"/,/"large":"(https:[^"]+)"/,/id="(?:landingImage|imgBlkFront|ebooksImgBlkFront)"[^>]*?src="(https:[^"]+)"/,/<meta property="og:image" content="(https:[^"]+)"/];
  for(const r of res){const m=r.exec(page);if(m)return m[1].replace(/\\u002F/g,'/').replace(/\._[^/]*_\.(jpg|png)$/,'.$1')}
  return '';
}
/* Liens vers Amazon / Google Images : dans le navigateur (on peut y copier une image), pas dans l'application Amazon. */
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[data-browser]');
  if(a&&NATIVE&&window.Appli&&Appli.openBrowser&&/^https:/.test(a.href)){e.preventDefault();try{Appli.openBrowser(a.href)}catch(x){location.href=a.href}}},true);
function bindCoverPick(cur){
  coverImg=/^data:image\//.test(cur||'')?cur:null;
  const prev=$('covprev'),inp=$('f-couverture'),clr=$('covclear');if(!prev)return;
  const show=u=>{prev.innerHTML=u?`<img src="${esc(u)}" alt="" referrerpolicy="no-referrer">`:'';clr.hidden=!u};
  const take=async(blob,mine)=>{try{const d=await shrinkImage(blob);if(mine)keepPhoto(d);coverImg=d;inp.value='';show(d);toast('Image de couverture ajoutée')}catch(e){toast('Cette image n\'a pas pu être lue')}};
  const z=$('pastezone');
  z.addEventListener('paste',e=>{e.preventDefault();const it=[...((e.clipboardData&&e.clipboardData.items)||[])].find(i=>i.type.startsWith('image/'));
    if(it){take(it.getAsFile());z.blur();return}
    const t=(e.clipboardData&&e.clipboardData.getData('text/plain')||'').trim();
    const lk=(t.match(/https:\/\/\S+/)||[])[0];
    if(lk&&isImgUrl(lk)){inp.value=lk;coverImg=null;show(lk);z.blur();return}
    const gi=lk&&googleImgUrl(lk);if(gi){inp.value=gi;coverImg=null;show(gi);z.blur();return}
    if(lk&&/^https:\/\/(images\.app\.goo\.gl|share\.google|(www\.)?google\.[a-z.]+\/(imgres|search))/i.test(lk)){z.blur();toast('Recherche de l\'image sur la page Google…');
      googlePageImage(lk).then(u=>{if(u){inp.value=u;coverImg=null;show(u);toast('Image de couverture ajoutée')}else toast('Pas d\'image trouvée : dans Google Images, ouvrez l\'image, appuyez longuement dessus puis « Copier l\'image »')});return}
    if(lk&&/^https:\/\/([a-z0-9-]+\.)*(amazon\.fr|amzn\.eu|amzn\.to|a\.co)\//i.test(lk)){z.blur();toast('Recherche de l\'image sur la page Amazon…');
      amazonPageImage(lk).then(u=>{if(u){inp.value=u;coverImg=null;show(u);toast('Image de couverture ajoutée')}else toast('Pas d\'image trouvée sur cette page : copiez plutôt l\'image elle-même')});return}
    if(lk){inp.value=lk;coverImg=null;show(lk);z.blur();return}
    toast('Pas d\'image à coller : sur Amazon, appuyez longuement sur la couverture puis « Copier l\'image »')});
  z.addEventListener('beforeinput',e=>{if(e.inputType!=='insertFromPaste')e.preventDefault()});
  z.addEventListener('input',()=>{const im=z.querySelector('img');z.textContent='Touchez ici, puis « Coller » une image copiée';
    if(im&&/^data:image\//.test(im.src)){fetch(im.src).then(r=>r.blob()).then(take)}else if(im&&/^https:/.test(im.src)){inp.value=im.src;coverImg=null;show(im.src)}});
  const amzA=$('covamz'),fv=k=>{const e=$('f-'+k);return e?e.value:''};
  const gooA=$('covgoo');
  const amzSet=()=>{const o={titre:fv('titre'),auteur:fv('auteur'),editeur:fv('editeur'),isbn:fv('isbn'),type:fv('type')};amzA.href=amzSearch(o);
    gooA.href='https://www.google.com/search?tbm=isch&q='+encodeURIComponent(decodeURIComponent(amzSearch(o).split('k=')[1]||'')+' '+({bd:'bd',dvd:'dvd',cd:'cd',cdrom:'cd-rom'}[o.type]||'livre'))};
  amzSet();[amzA,gooA].forEach(a=>{a.addEventListener('pointerdown',amzSet);a.addEventListener('focus',amzSet)});
  $('covfile').onclick=()=>$('covfilein').click();
  /* v7.5 : photo de la couverture (appareil photo), et recherche de la photo dans Google Lens */
  const cc=$('covcam');if(cc)cc.onclick=()=>{if(NATIVE&&Appli.photoCover)takePhoto(d=>fetch(d).then(r=>r.blob()).then(b=>take(b,true)));else $('covcamin').click()};
  $('covcamin').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)take(f,true)};
  const cm=$('covmine');if(cm){cm.hidden=!lastPhoto;cm.onclick=()=>{if(!lastPhoto)return;coverImg=lastPhoto;inp.value='';show(lastPhoto);toast('Image de couverture ajoutée')}};
  const cl=$('covlens');if(cl)cl.onclick=()=>lensSearch(d=>fetch(d).then(r=>r.blob()).then(b=>{if(!coverImg&&!inp.value)take(b,true);else shrinkImage(b).then(keepPhoto)}).catch(()=>{}));
  $('covfilein').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)take(f)};
  inp.addEventListener('input',()=>{const u=inp.value.trim();if(u){coverImg=null;show(safeUrl(u))}else show(coverImg)});
  clr.onclick=()=>{coverImg=null;inp.value='';show('')};
  if(coverImg)clr.hidden=false;
}
let draft=null,draftScan=false,goCover=false; /* livre pré-rempli venant du scanner */
/* type proposé pour un nouvel élément : celui choisi en haut de « Ajouter un élément » */
function addType(){const t=pref.get('addtype','livre');return TYPES[t]?t:'livre'}
const ADDT={livre:'Ajouter un livre',bd:'Ajouter une BD',dvd:'Ajouter un DVD',cd:'Ajouter un CD',cdrom:'Ajouter un CD-ROM'};
const GTYPES=[['livre','Livres et BD'],['dvd','DVD'],['cd','CD de musique'],['cdrom','CD-ROM']];
const gkey=t=>TGEN[t]?t:'livre';
function gpref(){const o=pref.get('genres',{});const g=o&&typeof o==='object'&&!Array.isArray(o)?o:{};g.add=g.add&&typeof g.add==='object'?g.add:{};g.ren=g.ren&&typeof g.ren==='object'?g.ren:{};return g}
function allLivres(){const out=[];lib.bibliotheques.forEach(L=>{for(const id in L.livres){const v=L.livres[id];if(isDict(v)&&!v.corbeille)out.push(v)}});return out}
function genreList(t){const k=gkey(t),g=gpref();const base=(TGEN[k]||Object.keys(GCOL)).map(x=>g.ren[x]||x);
  const used=allLivres().filter(v=>gkey(v.type||'livre')===k&&v.genre).map(v=>String(v.genre));
  return [...new Set([...base,...(g.add[k]||[]),...used])]}
function genreCount(t,n){const k=gkey(t);return allLivres().filter(v=>gkey(v.type||'livre')===k&&v.genre===n).length}
function renameGenre(t,old,nw){const k=gkey(t),g=gpref();nw=String(nw).trim();if(!nw||nw===old)return 0;
  let n=0;lib.bibliotheques.forEach(L=>{for(const id in L.livres){const v=L.livres[id];if(isDict(v)&&gkey(v.type||'livre')===k&&v.genre===old){v.genre=nw;n++}}});
  const base=TGEN[k]||Object.keys(GCOL);let hit=false;
  for(const x of base){if((g.ren[x]||x)===old){if(x===nw)delete g.ren[x];else g.ren[x]=nw;hit=true}}
  const a=g.add[k]||[];const i=a.indexOf(old);if(i>=0)a.splice(i,1);
  if(!hit&&!genreList(k).includes(nw))a.push(nw);g.add[k]=a;pref.set('genres',g);
  if(n)persist();return n}
function genresHtml(){const g=gpref(),lv=allLivres();
  return `<p class="note" style="margin:0 0 6px">Touchez ✎ pour renommer un genre : tous les livres qui l'ont sont changés, dans toutes les bibliothèques. Un genre créé ici apparaît dans la liste de la fiche.</p>
  <ul class="places">${GTYPES.filter(([t])=>t==='livre'||lv.some(v=>gkey(v.type||'livre')===t)||(g.add[t]||[]).length).map(([t,lb])=>`<li data-gt="${t}"><div class="pl-h"><b>${lb}</b></div>
    <div class="pl-sh">${genreList(t).map(n=>{const c=genreCount(t,n);return `<span class="chip pl-chip"><span translate="no">${esc(n)}</span>${c?` <small>${c}</small>`:''} <button type="button" class="pl-x" data-gren="${esc(n)}" aria-label="Renommer ce genre">✎</button>${!c&&(g.add[t]||[]).includes(n)?`<button type="button" class="pl-x" data-grm="${esc(n)}" aria-label="Retirer ce genre">×</button>`:''}</span>`}).join('')}<button type="button" class="chip pl-chip pl-add" data-gadd="${t}">+ Nouveau genre…</button></div></li>`).join('')}</ul>`}
function bindGenres(){const box=$('genresbox');if(!box)return;const redraw=()=>{box.innerHTML=genresHtml();bindGenres()};
  box.querySelectorAll('[data-gadd]').forEach(x=>x.onclick=()=>{const t=x.dataset.gadd;askInline(x,'Nouveau genre',false,v=>{if(v){const g=gpref();if(genreList(t).includes(v))toast('Ce genre existe déjà');else{(g.add[t]=g.add[t]||[]).push(v);pref.set('genres',g);toast('Genre créé')}}redraw()})});
  box.querySelectorAll('[data-gren]').forEach(x=>x.onclick=()=>{const t=x.closest('li').dataset.gt,old=x.dataset.gren,chip=x.closest('.pl-chip');
    askInline(chip,'Nouveau nom',false,v=>{if(v&&v!==old){const n=renameGenre(t,old,v);toast(n?`« ${old} » → « ${v} » : ${n} modifié${n>1?'s':''}`:'Genre renommé')}redraw()});
    const i=box.querySelector('.presel-in');if(i){i.value=old;i.select()}});
  box.querySelectorAll('[data-grm]').forEach(x=>x.onclick=()=>{const t=x.closest('li').dataset.gt,g=gpref();g.add[t]=(g.add[t]||[]).filter(n=>n!==x.dataset.grm);pref.set('genres',g);redraw()});
}
function genreOpts(t,v){const L=genreList(t);return `<option value="">—</option>${L.map(g=>`<option ${v===g?'selected':''}>${esc(g)}</option>`).join('')}${v&&!L.includes(v)?`<option selected>${esc(v)}</option>`:''}`}
function statutOpts(t,v){return `<option value="">—</option>${Object.entries(stMap(t)).map(([s2,l2])=>`<option value="${s2}" ${v===s2?'selected':''}>${l2}</option>`).join('')}`}
/* ===== Corbeille (v7.1) : un élément supprimé garde ses informations 30 jours ; champ « corbeille » = date de suppression, envoyé par la synchro ===== */
const TRASH_DAYS=30;
function nLive(L){let n=0;for(const k in L)if(!(L[k]&&L[k].corbeille))n++;return n}
function trashBook(id){const d=data[id];if(!d)return;d.corbeille=today();persist()}
function trashList(){return Object.keys(data).filter(id=>data[id]&&data[id].corbeille).map(id=>Object.assign({id},data[id])).sort((a,b)=>String(b.corbeille).localeCompare(String(a.corbeille)))}
function purgeTrash(){const lim=new Date(Date.now()-TRASH_DAYS*864e5);const ls=lim.getFullYear()+'-'+String(lim.getMonth()+1).padStart(2,'0')+'-'+String(lim.getDate()).padStart(2,'0');
  let n=0;lib.bibliotheques.forEach(x=>{for(const id in x.livres){const c=x.livres[id]&&x.livres[id].corbeille;if(c&&String(c)<ls){delete x.livres[id];n++}}});if(n)persist();return n}
function renderCorbeille(){
  $('vtitle').textContent='Corbeille';$('toolbar').innerHTML='';
  const L=trashList();$('vsub').textContent=L.length?String(L.length):'';
  const row=b=>`<li class="trrow" data-id="${esc(b.id)}"><div class="trt"><b translate="no">${esc(b.titre||'(sans titre)')}</b><span translate="no">${esc(b.auteur||'')}</span><small><span>Supprimé le</span> ${fmtDate(b.corbeille)}</small></div>
    <div class="formbar trbar"><button type="button" class="ghostbtn" data-restore="${esc(b.id)}">Restaurer</button><button type="button" class="linkbtn" data-kill="${esc(b.id)}">Effacer</button></div></li>`;
  $('v-reglages').innerHTML=`<div class="tools" style="padding-top:14px">
    <div class="fiche-head" style="margin:0;padding:0"><a class="back" href="#reglages"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m15 18-6-6 6-6"/></svg>Réglages</a></div>
    <p class="note">Les éléments supprimés restent ici 30 jours. Vous pouvez les remettre dans la bibliothèque, ou les effacer tout de suite.</p>
    ${L.length?`<ul class="trash">${L.map(row).join('')}</ul>
    <div class="danger"><button type="button" class="linkbtn" id="trempty">Vider la corbeille</button><div id="tremptyq" hidden><p>Effacer définitivement tout le contenu de la corbeille ?</p><div class="formbar"><button type="button" class="ghostbtn" id="tremptyno">Non</button><button type="button" class="dangerbtn" id="tremptyyes">Oui, tout effacer</button></div></div></div>`:`<div class="empty">La corbeille est vide.</div>`}</div>`;
  const box=$('v-reglages');
  box.querySelectorAll('[data-restore]').forEach(x=>x.onclick=()=>{const d=data[x.dataset.restore];if(d){delete d.corbeille;persist();toast('Remis dans la bibliothèque')}renderCorbeille()});
  box.querySelectorAll('[data-kill]').forEach(x=>x.onclick=()=>{delete data[x.dataset.kill];persist();toast('Effacé définitivement');renderCorbeille()});
  const e=$('trempty');if(e){e.onclick=()=>{$('tremptyq').hidden=false;e.hidden=true};$('tremptyno').onclick=()=>{$('tremptyq').hidden=true;e.hidden=false};
    $('tremptyyes').onclick=()=>{trashList().forEach(b=>delete data[b.id]);persist();toast('Corbeille vidée');renderCorbeille()}}
}

/* ===== Inventaire d'une étagère (v7.1) : on scanne ou on coche les livres présents, puis on voit ceux qui manquent ===== */
function invGet(){const v=pref.get('inv',null);return v&&typeof v==='object'&&v.rayon!=null?v:null}
function invBooks(v){return books.filter(b=>!b.envie&&(b.lieu||'')===(v.lieu||'')&&b.rayon===v.rayon)}
function invKey(v){return (v.lieu||'')+'|'+v.rayon}
function invNote(id){const v=invGet();const d=data[id];if(!v||!d)return;if((d.lieu||'')===(v.lieu||'')&&String(d.emplacement||'').trim()===v.rayon&&!v.vus.includes(id)){v.vus.push(id);pref.set('inv',v)}
  setTimeout(()=>{const el=$('s-inv');if(el)el.outerHTML=invBanner()},0)}
function invBanner(){const v=invGet();if(!v)return '<div id="s-inv" hidden></div>';const all=invBooks(v);const n=all.filter(b=>v.vus.includes(b.id)).length;
  return `<a class="alert invbanner" id="s-inv" href="#inventaire">📋 <span>Inventaire en cours</span> <b translate="no">${esc(v.rayon)}${v.lieu?' · '+esc(v.lieu):''}</b> : ${n} / ${all.length} · <span>Voir la liste</span></a>`}
function renderInventaire(){
  $('vtitle').textContent='Inventaire';$('toolbar').innerHTML='';
  let v=invGet();
  const lieu=v?v.lieu:(st.rlieu!=null?st.rlieu:(st.lieu||prefLieu()||LIEUX[0]||'')),rayon=v?v.rayon:(st.rayon||'');
  const ls=[...LIEUX];if(lieu&&!ls.includes(lieu))ls.unshift(lieu);const rs=shelvesOf(lieu);
  const dates=pref.get('invdates',{});
  const opt=(x,cur)=>`<option value="${esc(x)}" translate="no" ${x===cur?'selected':''}>${esc(x)}</option>`;
  let body='';
  if(!v){$('vsub').textContent='';
    body=`<p class="note">Choisissez l'étagère à vérifier. Ensuite, scannez chaque livre posé dessus (ou cochez-le dans la liste) : à la fin, vous voyez ceux qui manquent.</p>
      <div class="row invsel"><select class="chip" id="inv-lieu" aria-label="Lieu">${LIEUX.length?'':'<option value="">Lieu : aucun</option>'}${ls.map(x=>opt(x,lieu)).join('')}</select>
      <select class="chip" id="inv-ray" aria-label="Étagère"><option value="">Étagère…</option>${rs.map(x=>opt(x,rayon)).join('')}</select></div>
      ${rayon&&dates[(lieu||'')+'|'+rayon]?`<p class="note"><span>Dernier inventaire de cette étagère</span> : ${fmtDate(dates[(lieu||'')+'|'+rayon])}</p>`:''}
      <button type="button" class="primary" id="inv-start" style="width:100%" ${rayon?'':'disabled'}>Commencer l'inventaire</button>`}
  else{const all=invBooks(v).sort((a,b)=>a.tkey.localeCompare(b.tkey,'fr'));const seen=all.filter(b=>v.vus.includes(b.id)),miss=all.filter(b=>!v.vus.includes(b.id));
    $('vsub').textContent=seen.length+' / '+all.length;
    const row=(b,ok)=>`<li class="invrow${ok?' ok':''}"><button type="button" class="invck" data-ck="${esc(b.id)}" aria-pressed="${ok}" aria-label="Présent">${ok?'✓':''}</button><a href="#livre-${esc(b.id)}"><b translate="no">${esc(b.titre)}</b><span translate="no">${esc(b.auteur||'')}</span></a></li>`;
    body=`<div class="invhead"><b translate="no">${esc(v.rayon)}${v.lieu?' · '+esc(v.lieu):''}</b><span class="invcount"><span>Vérifiés</span> : ${seen.length} / ${all.length}</span></div>
      <button type="button" class="primary bigscan" id="inv-scan" style="width:100%">📷 <span>Scanner les livres de cette étagère</span></button>
      <p class="note">Un livre scanné qui était rangé ailleurs est déplacé sur cette étagère. Vous pouvez aussi toucher la case d'un livre pour le marquer présent.</p>
      ${miss.length?`<div class="section"><span>À vérifier</span> · ${miss.length}</div><ul class="invlist">${miss.map(b=>row(b,false)).join('')}</ul>`:''}
      ${seen.length?`<div class="section"><span>Présents</span> · ${seen.length}</div><ul class="invlist">${seen.map(b=>row(b,true)).join('')}</ul>`:''}
      <div id="inv-end-box"><button type="button" class="more" id="inv-end">Terminer l'inventaire</button></div>
      <button type="button" class="linkbtn" id="inv-cancel">Abandonner sans rien changer</button>`}
  $('v-rayons').innerHTML=`<div class="form invform">
    <div class="fiche-head" style="margin:0;padding:0"><a class="back" href="#rayons"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m15 18-6-6 6-6"/></svg>Étagères</a></div>${body}</div>`;
  if(!v){const L=$('inv-lieu'),Rr=$('inv-ray');
    L.onchange=()=>{st.rlieu=L.value;st.rayon=null;renderInventaire()};Rr.onchange=()=>{st.rlieu=L.value;st.rayon=Rr.value||null;renderInventaire()};
    $('inv-start').onclick=()=>{const r=Rr.value;if(!r)return;pref.set('inv',{lieu:L.value,rayon:r,vus:[],at:today()});renderInventaire()};return}
  $('v-rayons').querySelectorAll('[data-ck]').forEach(x=>x.onclick=()=>{const id=x.dataset.ck;const w=invGet();if(!w)return;const i=w.vus.indexOf(id);if(i>=0)w.vus.splice(i,1);else w.vus.push(id);pref.set('inv',w);renderInventaire()});
  $('inv-scan').onclick=()=>{setPrefLieu(v.lieu||'');setPrefRayon(v.rayon);pref.set('scanenvie',false);location.hash='scanner'};
  $('inv-cancel').onclick=()=>{pref.set('inv',null);toast('Inventaire abandonné');renderInventaire()};
  $('inv-end').onclick=()=>{const all=invBooks(v),miss=all.filter(b=>!v.vus.includes(b.id));
    const finish=msg=>{const d=pref.get('invdates',{});d[invKey(v)]=today();pref.set('invdates',d);pref.set('inv',null);toast(msg);location.hash='rayons'};
    if(!miss.length)return finish('Inventaire terminé : rien ne manque');
    $('inv-end-box').innerHTML=`<div class="delq"><p><b>${miss.length}</b> <span>élément(s) non trouvé(s) sur l'étagère.</span></p><p class="note">Vous pouvez les retirer de cette étagère (ils restent dans la bibliothèque, sans étagère), ou les laisser comme ils sont.</p>
      <div class="formbar" style="flex-wrap:wrap"><button type="button" class="ghostbtn" id="inv-keep">Les laisser</button><button type="button" class="primary" id="inv-unshelf">Les retirer de l'étagère</button></div></div>`;
    $('inv-keep').onclick=()=>finish('Inventaire terminé');
    $('inv-unshelf').onclick=()=>{miss.forEach(b=>{if(data[b.id])delete data[b.id].emplacement});persist();finish('Inventaire terminé : étagère mise à jour')}};
}
const scanQ=()=>{const q=pref.get('scanq',[]);return Array.isArray(q)?q:[]};
let scanBusy=false,scanRedraw=null;
async function scanWork(){if(scanBusy)return;scanBusy=true;
  let wait=0;
  try{for(;;){const now=Date.now(),it=scanQ().find(x=>!(x.after>now));if(!it){const n=scanQ().filter(x=>x.after>now).map(x=>x.after-now);if(n.length)wait=Math.min(...n)+500;break}if(navigator.onLine===false)break;const ean=isEanType(it.ty);
    let info=null;try{info=await within((ean?lookupEan(it.code,it.ty):lookupIsbn(it.code)).catch(()=>null),40000)}catch(e){}
    const late=!info;info=Object.assign({},info||{});const diag=info._diag||(ean?eanDiag.concat(late?['délai de 40 s dépassé']:[]).join(' · '):'');info.isbn=info.isbn||it.code;if(ean)info.type=it.ty;
    if(it.ty==='bd'){info.type='bd';if(!info.genre)info.genre='Bande dessinée';const au=String(info.auteur||'').split(/\s*,\s*/).filter(Boolean);if(au.length>1&&!info.dessinateur){info.auteur=au[0];info.dessinateur=au.slice(1).join(', ')}}
    Object.keys(info).forEach(k=>{if(k[0]==='_'||info[k]==null||info[k]==='')delete info[k]});
    if(it.envie)info.envie='1';else{if(it.lieu)info.lieu=it.lieu;if(it.rayon)info.emplacement=it.rayon}
    pref.set('scanq',scanQ().filter(x=>x.code!==it.code));
    const L=lib.bibliotheques.find(b=>b.id===it.lib)||activeLib();
    const same=info.titre?findSame(info):null;
    if(!info.titre&&!it.retry&&navigator.onLine!==false){pref.set('scanq',scanQ().concat([Object.assign({},it,{retry:1,after:Date.now()+60000})]))}
    else if(!info.titre||same){const f=pref.get('scanfail',[]).filter(x=>x.code!==it.code);f.unshift({code:it.code,ty:it.ty,lib:L.id,info,same:same?same.id:'',diag,at:Date.now()});pref.set('scanfail',f.slice(0,60))}
    else{const id=newId();L.livres[id]=Object.assign({dateAcq:today()},info);session.unshift(id);persist();noteScan(id);toast((info.envie?'Liste d\'envies : ':'Ajouté : ')+info.titre)}
    if(scanRedraw)try{scanRedraw()}catch(e){}}}
  finally{scanBusy=false;if(scanRedraw)try{scanRedraw()}catch(e){}if(wait){clearTimeout(scanWork.t);scanWork.t=setTimeout(scanWork,wait)}}}
setTimeout(()=>{if(scanQ().length)scanWork()},3000);window.addEventListener('online',()=>{if(scanQ().length)scanWork()});
function noteScan(id){invNote(id);const l=pref.get('derscans',[]).filter(x=>x!==id);l.unshift(id);pref.set('derscans',l.slice(0,40))}
/* v7.5 : petite croix pour vider une zone de saisie (formulaire, scan, recherches) ; masquée quand la zone est vide (:placeholder-shown) */
function addClears(root){if(!root)return;root.querySelectorAll('input').forEach(inp=>{
  if(inp.dataset.clr||inp.closest('.search')||inp.hidden||inp.readOnly)return;const t=(inp.getAttribute('type')||'text').toLowerCase();if(!['text','url','search','email','tel'].includes(t))return;
  inp.dataset.clr='1';if(!inp.hasAttribute('placeholder'))inp.setAttribute('placeholder',' ');
  let host=inp.parentElement;if(!host.classList.contains('combo')){const w=document.createElement('span');w.className='clr'+(inp.classList.contains('chip')?' clr-chip':'')+(inp.classList.contains('bigin')?' clr-big':'');host.insertBefore(w,inp);w.appendChild(inp);host=w}else host.classList.add('combo-x');
  const bt=document.createElement('button');bt.type='button';bt.className='fx';bt.tabIndex=-1;bt.setAttribute('aria-label','Effacer');bt.textContent='×';
  inp.after(bt);bt.addEventListener('pointerdown',e=>e.preventDefault());
  bt.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();inp.value='';inp.dispatchEvent(new Event('input',{bubbles:true}));inp.dispatchEvent(new Event('change',{bubbles:true}));inp.focus()})})}
/* ===== Photo et Google Lens (v7.5, téléphone Android) ===== */
const CAN_LENS=!!(NATIVE&&window.Appli&&Appli.lens&&Appli.photoCover);
const CAN_PHOTO=!!((NATIVE&&window.Appli&&Appli.photoCover)||(!NATIVE&&window.matchMedia&&matchMedia('(pointer:coarse)').matches));
function takePhoto(ok){const cb='__ph'+Date.now();window[cb]=r=>{delete window[cb];if(/^data:image\//.test(r||''))ok(r);else if(r==='refuse')toast('L\'appareil photo n\'est pas autorisé');else if(r&&r!=='annule')toast('La photo n\'a pas pu être prise')};try{Appli.photoCover(cb)}catch(e){delete window[cb]}}
let lensWait=null;
function lensSearch(onPhoto){takePhoto(d=>{if(onPhoto)onPhoto(d);let before='';try{before=Appli.clipText()||''}catch(e){}
  if(Appli.lens(d)!=='ok'){toast('Google Lens n\'a pas pu être ouvert');return}
  lensWait={at:Date.now(),before};toast('Dans Google Lens, copiez le titre trouvé, puis revenez ici')})}
function lensBack(){if(!lensWait||current!=='form'||Date.now()-lensWait.at>15*60000)return;let t='';try{t=(Appli.clipText()||'').trim()}catch(e){}
  const box=$('lensmsg');if(!box||!t||t===lensWait.before)return;const txt=t.replace(/\s+/g,' ').slice(0,200);lensWait=null;
  box.innerHTML=`<div class="lensmsg"><div><span>Texte copié dans Google Lens</span> : « <b translate="no">${esc(txt)}</b> »</div><div class="formbar" style="justify-content:flex-start;flex-wrap:wrap;margin:6px 0 0"><button type="button" class="primary" id="lens-go">Mettre comme titre et chercher</button><button type="button" class="ghostbtn" id="lens-ti">Mettre comme titre</button><button type="button" class="linkbtn" id="lens-no">Ignorer</button></div></div>`;
  const put=()=>{const f=$('f-titre');if(f){f.value=txt;f.dispatchEvent(new Event('input',{bubbles:true}))}box.innerHTML=''};
  $('lens-ti').onclick=put;$('lens-no').onclick=()=>{box.innerHTML=''};$('lens-go').onclick=()=>{put();const w=$('f-web');if(w)w.click()};
  box.scrollIntoView({behavior:'smooth',block:'center'})}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(lensBack,400)});
function renderForm(b){
  const add=!b;const pre=add?(draft||{}):null;const fromScan=add&&draftScan;draft=null;draftScan=false;
  const val=k=>(v=>typeof v==='string'&&!ENT_SKIP.has(k)?fixTxt(v):v)(b?(data[b.id][k]||''):(pre[k]||(k==='lieu'?prefLieu():k==='emplacement'?prefRayon():k==='type'?(addType()==='livre'?'':addType()):k==='genre'&&addType()==='bd'&&!pre.type?'Bande dessinée':'')));
  let ty=TYPES[val('type')]?val('type'):'livre';
  $('vtitle').textContent=add?ADDT[ty]:'Modifier';$('vsub').textContent='';$('toolbar').innerHTML='';
  const shelves=shelvesOf(String(val('lieu')||'').trim());
  const field=([k,l,type,req,tys])=>{const dt=tys?` data-ty="${tys}"${tys.split(' ').includes(ty)?'':' hidden'}`:'';
    if(k[0]==='#')return `<div class="section"${k.length>1?` data-k="${k}"`:''}>${lbl(ty,k,l)}</div>`;const v=val(k);const id='f-'+k;let input;
    if(type==='typesel')return `<div class="fld"><span>Type</span><div class="seg typeseg" role="radiogroup" aria-label="Type">${TYK.map(t=>`<button type="button" data-fty="${t}" role="radio" aria-pressed="${t===ty}"><span aria-hidden="true">${TYPES[t].ic}</span> ${TYPES[t].n}</button>`).join('')}</div><input type="hidden" id="${id}" value="${ty==='livre'?'':ty}"></div>`;
    if(type==='support')input=`<select id="${id}"><option value="">—</option>${['DVD','Blu-ray','Blu-ray 4K','VHS'].map(s2=>`<option ${v===s2?'selected':''}>${s2}</option>`).join('')}${v&&!['DVD','Blu-ray','Blu-ray 4K','VHS'].includes(v)?`<option selected>${esc(v)}</option>`:''}</select>`;
    else if(type==='zone')input=`<input id="${id}" type="text" list="zones" placeholder="ex. 2" value="${esc(v)}" autocomplete="off">`;
    else if(type==='plat')input=`<input id="${id}" type="text" list="plats" value="${esc(v)}" autocomplete="off">`;
    else if(type==='check')return `<label class="switch"><input type="checkbox" id="${id}" ${v?'checked':''}> ${l}</label>`;
    if(type==='statut')input=`<select id="${id}">${statutOpts(ty,v)}</select>`;
    else if(type==='note')input=`<select id="${id}"><option value="">—</option>${[5,4,3,2,1].map(i=>`<option value="${i}" ${String(v)===String(i)?'selected':''}>${stars(i)}</option>`).join('')}</select>`;
    else if(type==='area3')input=`<textarea id="${id}" rows="3">${esc(v)}</textarea>`;
    else if(type==='genre')input=`<select id="${id}">${genreOpts(ty,v)}</select>`;
    else if(type==='area')input=`<textarea id="${id}" rows="5">${esc(v)}</textarea>`;
    else if(type==='cover')return `<div class="fld"><span>Image de couverture</span>
      <div class="covpick"><div class="covprev" id="covprev">${safeUrl(v)?`<img src="${esc(v)}" alt="" referrerpolicy="no-referrer">`:''}</div>
      <div class="covbtns"><div class="pastezone" id="pastezone" contenteditable="true" inputmode="none" aria-label="Coller une image ici">Touchez ici, puis « Coller » une image copiée</div>
      <a class="ghostbtn" id="covamz" target="_blank" rel="noopener" href="#" data-browser="1">Chercher sur Amazon ↗</a>
      <a class="ghostbtn" id="covgoo" target="_blank" rel="noopener" href="#" data-browser="1">Chercher dans Google Images ↗</a>
      ${CAN_LENS?`<button type="button" class="ghostbtn" id="covlens">🔍 <span>Photographier et chercher avec Google Lens</span></button>`:''}
      ${CAN_PHOTO?`<button type="button" class="ghostbtn" id="covcam">📷 <span>Photographier la couverture</span></button>`:''}<button type="button" class="ghostbtn" id="covmine" hidden>🖼 <span>Remettre ma dernière photo</span></button>
      <p class="note covhelp">Dans le navigateur, appuyez longuement sur la couverture, puis « Copier l'image ». Revenez ici, touchez le cadre ci-dessus et « Coller ». Un lien Amazon (bouton Partager) marche aussi.</p>
      <button type="button" class="ghostbtn" id="covfile">Choisir une image du téléphone…</button>
      <button type="button" class="linkbtn" id="covclear" ${v?'':'hidden'}>Retirer l'image</button></div></div>
      <input type="file" id="covfilein" accept="image/*" hidden><input type="file" id="covcamin" accept="image/*" capture="environment" hidden>
      <input id="${id}" type="url" value="${/^data:/.test(v)?'':esc(v)}" data-img="${/^data:/.test(v)?'1':''}" placeholder="ou collez l'adresse web d'une image" autocomplete="off"></div>`;
    else input=`<input id="${id}" type="${type==='date'?'date':type==='url'?'url':'text'}" ${type==='num'?'inputmode="numeric"':''} ${type==='shelf'?'list="shelves" autocapitalize="characters"':''} ${type==='lieu'?'list="lieux" placeholder="ex. Maison, Bureau…"':''}${type==='serie'?'list="series"':''}${type==='tags'?'placeholder="ex. cadeau, à relire"':''} value="${esc(v)}" ${req?'required':''} autocomplete="off">`;
    return `<label class="fld" for="${id}"${dt}><span><span data-lk="${k}" data-l="${esc(l)}">${lbl(ty,k,l)}</span>${req?' *':''}</span>${input}</label>`};
  const cov=safeUrl(val('couverture'));
  $('v-form').innerHTML=`<form id="bookform" class="form" novalidate>
    <datalist id="shelves">${shelves.map(s=>`<option value="${esc(s)}">`).join('')}</datalist>
    <datalist id="series">${[...SERIES.values()].map(x=>`<option value="${esc(x.name)}">`).join('')}</datalist>
    <datalist id="lieux">${addLieux().map(s=>`<option value="${esc(s)}">`).join('')}</datalist>
    <datalist id="zones">${['2','1','0 (toutes zones)','B','A'].map(s=>`<option value="${s}">`).join('')}</datalist>
    <datalist id="plats">${['Windows','Mac','Windows et Mac','Linux','PlayStation','Nintendo'].map(s=>`<option value="${s}">`).join('')}</datalist>
    ${add?addLibHtml():''}
    <div class="formbar formtop"><button type="button" class="ghostbtn" id="cancel-top">Annuler</button><button type="submit" class="primary" id="submit-top">${add?'Ajouter':'Enregistrer'}</button></div>
    ${cov?`<div class="found"><img src="${esc(cov)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()"><p class="note" style="margin:0">${add&&pre.isbn?(isEanType(ty)?'Fiche trouvée sur Internet pour le code-barres ':'Fiche trouvée sur Internet pour l\'ISBN ')+esc(pre.isbn)+'. Vérifiez, complétez le lieu et l\'étagère, puis touchez Ajouter.':''}</p></div>`:''}
    ${add&&pre._diag?`<p class="note diag">Recherche du code-barres ${esc(pre.isbn||'')} : ${esc(pre._diag)}. Tapez le titre puis utilisez « Chercher sur Amazon » plus bas pour la couverture.</p>`:''}
    ${add&&pre.isbn&&!pre.titre&&!isEanType(ty)?`<p class="note diag">${esc(navigator.onLine===false?'Pas de connexion Internet : complétez la fiche à la main.':'Cet ISBN n\'a pas été trouvé sur Internet. Tapez le titre (et l\'auteur si vous le connaissez), puis touchez « Chercher sur Internet avec ce titre ». Ou bien touchez « Chercher avec une photo de la couverture ».')}</p>`:''}
    ${(()=>{const fx=f=>field(f)+(f[0]==='auteur'?`<div class="formbar websearch" style="justify-content:flex-start;margin:-2px 0 4px"${add?'':' hidden'}><button type="button" class="ghostbtn" id="f-web">🔎 Chercher sur Internet avec ce titre</button><button type="button" class="ghostbtn" id="f-photo">📷 <span>Chercher avec une photo de la couverture</span></button>${CAN_LENS?`<button type="button" class="ghostbtn" id="f-lens">🔍 <span>Chercher avec Google Lens</span></button>`:''}<input type="file" id="f-photoin" accept="image/*" capture="environment" hidden></div><div id="lensmsg"></div><div id="f-webres"></div>`.replace(/^/,add?'':'<div class="editsearch">')+(add?'':'</div>'):'');if(!add){const up=['lieu','emplacement','genre'],iA=FORM.findIndex(f=>f[0]==='auteur');return FORM.slice(0,iA+1).map(fx).join('')+up.map(k=>fx(FORM.find(f=>f[0]===k))).join('')+FORM.slice(iA+1).filter(f=>!up.includes(f[0])).map(fx).join('')}const iR=FORM.findIndex(f=>f[1]==='Rangement'),iP=FORM.findIndex(f=>f[1]==='Prêt'),iA=FORM.findIndex(f=>f[0]==='auteur');
      return FORM.slice(0,iA+1).map(fx).join('')+FORM.slice(iR,iP).map(fx).join('')+`<button type="button" class="morebtn" id="f-more">＋ Plus de détails (éditeur, série, lecture, résumé…)</button><div id="f-morebox" hidden>`+FORM.slice(iA+1,iR).concat(FORM.slice(iP)).map(fx).join('')+`</div>`})()}
    ${!add&&b.pretA?`<button type="button" class="ghostbtn" id="rendu">Le livre a été rendu</button>`:''}
    <p class="formmsg" id="formmsg" role="alert" hidden></p>
    <div class="formbar"><button type="button" class="ghostbtn" id="cancel">Annuler</button><button type="submit" class="primary" id="submit">${add?'Ajouter':'Enregistrer'}</button></div>
    ${add?'':`<div class="danger"><button type="button" class="linkbtn" id="del">${ty==='livre'?'Supprimer ce livre':'Supprimer cet élément'}</button><div id="delconfirm" hidden><p>Supprimer « ${esc(b.titre)} » de la bibliothèque ?</p><div class="formbar"><button type="button" class="ghostbtn" id="delno">Non</button><button type="button" class="dangerbtn" id="delyes">Oui, supprimer</button></div></div></div>`}
  </form>`;
  const msg=t=>{const m=$('formmsg');m.textContent=t;m.hidden=!t};
  {const curL=()=>($('f-lieu')||{value:''}).value.trim();
  combo($('f-lieu'),()=>add?addLieux():LIEUX.slice(),{newLabel:'+ Nouveau lieu…',newPh:'Tapez le nom du nouveau lieu',createLabel:'Créer le lieu',createdMsg:'Nouveau lieu',create:v=>addPlace(v,'')});
  combo($('f-emplacement'),()=>shelvesOf(curL()),{upper:true,newLabel:'+ Nouvelle étagère…',newPh:'Tapez la nouvelle étagère, ex. B02',createLabel:'Créer l\'étagère',createdMsg:'Nouvelle étagère',create:v=>addPlace(curL(),v)})}
  {const fl=$('f-lieu'),dl=$('shelves');if(fl&&dl)fl.addEventListener('input',()=>{dl.innerHTML=shelvesOf(fl.value.trim()).map(s=>`<option value="${esc(s)}">`).join('')})}
  addClears($('v-form'));
  $('cancel').onclick=$('cancel-top').onclick=()=>history.back();
  {const mb=$('f-more');if(mb)mb.onclick=()=>{$('f-morebox').hidden=false;mb.remove()}}
  /* changer de type : on montre les champs de ce type, les saisies sont gardées */
  const setType=t=>{ty=t;$('f-type').value=t==='livre'?'':t;
    document.querySelectorAll('[data-fty]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.fty===t)));
    document.querySelectorAll('#bookform [data-ty]').forEach(x=>x.hidden=!x.dataset.ty.split(' ').includes(t));
    document.querySelectorAll('#bookform [data-lk]').forEach(x=>x.textContent=lbl(t,x.dataset.lk,x.dataset.l));
    document.querySelectorAll('#bookform .section[data-k]').forEach(x=>{const f=FORM.find(f=>f[0]===x.dataset.k);if(f)x.textContent=lbl(t,f[0],f[1])});
    const g=$('f-genre');let gv=g.value;if(t==='bd'&&!gv)gv='Bande dessinée';else if(gv==='Bande dessinée'&&t!=='bd'&&t!=='livre')gv='';g.innerHTML=genreOpts(t,gv);
    const s=$('f-statut');s.innerHTML=statutOpts(t,s.value);
    if(add)$('vtitle').textContent=ADDT[t];
    const d=$('del');if(d)d.textContent=t==='livre'?'Supprimer ce livre':'Supprimer cet élément'};
  document.querySelectorAll('[data-fty]').forEach(x=>x.onclick=()=>setType(x.dataset.fty));
  bindCoverPick(add?(/^data:image\//.test(val('couverture'))?val('couverture'):''):val('couverture'));
  /* recherche sur Internet par le titre (ISBN non trouvé, saisie à la main) : on choisit, la fiche se remplit */
  const fillForm=info=>{info=Object.assign({},info);for(const k in info)if(typeof info[k]==='string'&&!ENT_SKIP.has(k))info[k]=fixTxt(info[k]);if(info.type&&TYPES[info.type]&&info.type!==ty)setType(info.type);
    const main=['titre','auteur','editeur','annee'];
    Object.keys(info).forEach(k=>{const v=info[k];if(v==null||v===''||k==='couverture'||k==='type'||k==='envie'||k==='lieu'||k==='emplacement')return;
      const e=$('f-'+k);if(!e||e.type==='checkbox'||e.type==='hidden')return;
      if(e.value.trim()&&!(add&&main.includes(k)))return;
      if(e.tagName==='SELECT'){if([...e.options].some(o=>o.value===String(v)))e.value=String(v);return}
      e.value=String(v)});
    const ci=$('f-couverture');if(info.couverture&&ci&&!ci.value.trim()&&!coverImg){ci.value=info.couverture;ci.dispatchEvent(new Event('input'))}};
  const useAsCover=(d,force)=>{const ci=$('f-couverture');if(!ci||(!force&&(coverImg||ci.value)))return;fetch(d).then(r=>r.blob()).then(shrinkImage).then(x=>{keepPhoto(x);if(!force&&(coverImg||ci.value))return;coverImg=x;ci.value='';const pv=$('covprev');if(pv)pv.innerHTML=`<img src="${esc(x)}" alt="">`;const cl=$('covclear');if(cl)cl.hidden=false}).catch(()=>{})};
  const fl=$('f-lens');if(fl)fl.onclick=()=>lensSearch(useAsCover);
  /* v7.6 : photo de la couverture → lecture du titre → recherche dans les catalogues → fiche remplie */
  const photoGo=async d=>{const box=$('f-webres');if(!box)return;useAsCover(d,true);box.innerHTML='<p>Lecture du texte de la couverture…</p>';
    let r={q:''};try{r=await within(coverText(d),45000)||{q:''}}catch(e){}
    if(!$('f-webres'))return;
    if(!r.q){box.innerHTML='<p class="formmsg">Le texte de la couverture n\'a pas pu être lu. Reprenez la photo de face, bien éclairée, la couverture remplissant l\'image.</p>';return}
    $('f-titre').value=r.q;$('f-auteur').value=$('f-auteur').value||'';msg('');
    box.innerHTML=`<p class="note"><span>Texte lu sur la couverture</span> : « <b translate="no">${esc(r.q)}</b> »</p>`;
    await webGo(r.q,true)};
  $('f-photo').onclick=()=>{if(NATIVE&&window.Appli&&Appli.photoCover)takePhoto(photoGo);else $('f-photoin').click()};
  $('f-photoin').onchange=e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const rd=new FileReader();rd.onload=()=>photoGo(rd.result);rd.readAsDataURL(f)};
  const wb=$('f-web');
  const webGo=async(q0,fromPhoto)=>{const q=(typeof q0==='string'?q0:[$('f-titre').value,$('f-auteur').value].join(' ')).replace(/\s+/g,' ').trim();const box=$('f-webres');const pre0=fromPhoto?box.innerHTML:'';
    if(!q){msg('Tapez d\'abord le titre (et l\'auteur si vous le connaissez).');$('f-titre').focus();return}msg('');
    const t=ty,cat=($('f-catalogue')&&$('f-catalogue').value.trim().toUpperCase())||'';
    box.innerHTML=pre0+'<p>Recherche sur Internet…</p>';wb.disabled=true;
    const list=await findByText(q,t,t==='cd'?cat:'').catch(()=>[]);
    wb.disabled=false;if(!$('f-webres'))return;
    if(!list.length){box.innerHTML=pre0+`<p class="formmsg">${navigator.onLine===false?'Pas de connexion Internet.':fromPhoto?'Rien trouvé avec le texte lu. Corrigez le titre ci-dessus (gardez les mots importants), puis touchez « Chercher sur Internet avec ce titre ».':'Rien trouvé avec ce titre. Essayez avec moins de mots, ou ajoutez l\'auteur.'}</p>`;return}
    box.innerHTML=pre0+`<div class="section">Trouvés : touchez le vôtre</div>${pickListHtml(list)}<div class="formbar" style="justify-content:flex-start"><button type="button" class="ghostbtn" id="f-webno">Aucun ne correspond</button></div>`;
    $('f-webno').onclick=()=>{box.innerHTML=''};
    box.querySelectorAll('.covpickbtn').forEach(x=>x.onclick=async()=>{const c=list[+x.dataset.i];box.innerHTML='<p>Récupération de la fiche…</p>';
      const info=await pickInfo(c,t,cat).catch(()=>Object.assign({},c));if(!$('f-webres'))return;
      fillForm(info);box.innerHTML='<p class="isbnok">✓ Fiche remplie. Vérifiez-la et complétez le lieu et l\'étagère.</p>';
      $('f-titre').scrollIntoView({behavior:'smooth',block:'center'})})};
  wb.onclick=()=>webGo();
  if(add&&fromScan&&pre.isbn&&!pre.titre&&!isEanType(ty))setTimeout(()=>{const f=$('f-titre');if(f)f.focus()},80);
  if(goCover){goCover=false;const pk=document.querySelector('.covpick');if(pk)setTimeout(()=>{pk.closest('.fld').scrollIntoView({block:'start'});pk.classList.add('flash')},60)}
  const r=$('rendu');if(r)r.onclick=()=>{$('f-pretA').value='';$('f-datePret').value='';$('f-retourPrevu').value='';r.hidden=true};
  $('bookform').onsubmit=e=>{e.preventDefault();msg('');
    const v={};FK.forEach(([k,,t])=>v[k]=t==='check'?($('f-'+k).checked?'1':''):$('f-'+k).value.trim());
    if(coverImg!==null&&!v.couverture)v.couverture=coverImg;
    if(v.etiquettes)v.etiquettes=splitTags(v.etiquettes).join(', ');
    if(v.statut==='lu'&&!v.dateLecture)v.dateLecture=today();
    if(!v.titre){msg('Le titre est obligatoire.');$('f-titre').focus();return}
    if(v.emplacement)v.emplacement=v.emplacement.toUpperCase();
    if(v.isbn)v.isbn=v.isbn.replace(/[\s-]/g,'');
    if(v.duree){const dm=/^(\d+)\s*h\s*(\d*)/i.exec(v.duree);v.duree=dm?String(+dm[1]*60+(+dm[2]||0)):String(parseInt(v.duree,10)||'')}
    if(v.pretA&&!v.datePret)v.datePret=today();
    const dup=add?findDup(v.titre,v.auteur,null,v.isbn,v.type||'livre'):null;
    if(dup&&add){$('formmsg').innerHTML=`${(v.type||'livre')==='livre'?'Ce livre est déjà dans la bibliothèque :':'Cet élément est déjà dans la bibliothèque :'} <a href="#livre-${esc(dup.id)}">${esc(dup.titre)}</a>${dup.rayon?' (étagère '+esc(dup.rayon)+')':''}.`;$('formmsg').hidden=false;return}
    const id=add?newId():b.id;
    const rec=add?{dateAcq:today()}:Object.assign({},data[id]);
    FK.forEach(([k])=>{if(v[k])rec[k]=v[k];else delete rec[k]});
    if(rec.empruntDe||rec.aRendre)rec.emprunt='1';
    data[id]=rec;
    if(add){setPrefLieu(v.lieu);setPrefRayon(v.emplacement);pref.set('addtype',v.type||'livre')}
    if(fromScan)noteScan(id);
    persist();
    toast(add?((v.type||'livre')==='livre'?'Livre ajouté':'Élément ajouté'):'Modifications enregistrées');
    location.replace('#livre-'+id);
  };
  if(!add){
    $('del').onclick=()=>{$('delconfirm').hidden=false;$('del').hidden=true};
    $('delno').onclick=()=>{$('delconfirm').hidden=true;$('del').hidden=false};
    $('delyes').onclick=()=>{trashBook(b.id);toast('Mis à la corbeille (Réglages › Corbeille)');location.replace('#livres')};
  }
}

/* ===== ISBN : contrôle et recherche sur Internet ===== */
function isbnOk(s){s=String(s||'').replace(/[^0-9X]/gi,'').toUpperCase();
  if(s.length===13&&/^97[89]/.test(s)){let sum=0;for(let i=0;i<12;i++)sum+=(+s[i])*(i%2?3:1);return (10-sum%10)%10===+s[12]?s:''}
  if(s.length===10){let sum=0;for(let i=0;i<10;i++)sum+=(s[i]==='X'?10:+s[i])*(10-i);if(sum%11)return '';const b='978'+s.slice(0,9);let t=0;for(let i=0;i<12;i++)t+=(+b[i])*(i%2?3:1);return b+((10-t%10)%10)}
  return ''}
async function getJson(url,ms){const c=new AbortController();const t=setTimeout(()=>c.abort(),ms||9000);try{const r=await fetch(url,{signal:c.signal});if(!r.ok)return null;return await r.json()}catch(e){return null}finally{clearTimeout(t)}}
const cap=s=>{s=String(s||'').trim();return s&&s===s.toUpperCase()&&/[A-Z]{3}/.test(s)?s.toLowerCase().replace(/(^|[\s\-'’(])(\p{L})/gu,(m,a,b)=>a+b.toUpperCase()):s};
function getText(url,ms){
  if(NATIVE&&Appli.httpGet)return new Promise(res=>{const cb='__http'+Date.now()+Math.random().toString(36).slice(2,6);
    const t=setTimeout(()=>{delete window[cb];res(null)},ms||15000);window[cb]=r=>{clearTimeout(t);delete window[cb];res(r||null)};
    try{Appli.httpGet(url,cb)}catch(e){clearTimeout(t);delete window[cb];res(null)}});
  const c=new AbortController();const t=setTimeout(()=>c.abort(),ms||9000);
  return fetch(url,{signal:c.signal}).then(r=>r.ok?r.text():null).catch(()=>null).finally(()=>clearTimeout(t))}
function bnfName(c){c=String(c||'').replace(/\(.*?\)/g,'').replace(/\.\s*(Auteur|Traducteur|Illustrateur|Préfacier|Éditeur scientifique|Directeur|Collaborateur|Adaptateur|Postfacier|Photographe|Dessinateur|Scénariste|Coloriste|Annotateur|Commentateur|Compilateur|Narrateur)[^]*$/i,'').trim().replace(/[.,;]+$/,'');
  const m=/^([^,]+),\s*(.+)$/.exec(c);return m?m[2].trim()+' '+m[1].trim():c}
async function bnfLookup(isbn){
  const out={};
  const q=enc=>getText('https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&recordSchema=dublincore&maximumRecords=3&query='+encodeURIComponent(enc));
  /* la BnF indexe surtout l'ISBN à 10 chiffres (souvent avec tirets) : on cherche les deux formes */
  const i10=isbn10(isbn);
  let x=await q('bib.isbn all "'+(i10||isbn)+'"');
  if(x&&/numberOfRecords>\s*0\s*</.test(x)&&i10)x=await q('bib.isbn all "'+isbn+'"');
  try{
    let doc=x&&new DOMParser().parseFromString(x,'application/xml');
    const recs=doc?[...doc.getElementsByTagNameNS('*','dc')]:[];
    const r=recs.find(d=>d.getElementsByTagNameNS('*','title').length);if(!r)return out;
    const all=k=>[...r.getElementsByTagNameNS('*',k)].map(e=>e.textContent.trim()).filter(Boolean);
    const t=(all('title')[0]||'').split(' / ')[0].replace(/\s*\[Texte imprimé\]\s*/i,' ').replace(/\s+:\s+/,' : ').replace(/\s*:\s*(roman|récit|nouvelles|roman policier|thriller)\s*$/i,'').trim();
    out.titre=t;
    const cr=all('creator');const au=cr.filter(c=>/Auteur/i.test(c));out.auteur=(au.length?au:cr).slice(0,3).map(bnfName).filter(Boolean).join(', ');
    let pub=all('publisher')[0]||'';const pm=/^(.*?)\s*\(([^)]*)\)\s*$/.exec(pub);if(pm)pub=pm[1];if(pub.includes(' : '))pub=pub.split(' : ').pop();out.editeur=pub.replace(/[,;].*$/,'').trim();
    const y=/\b(1[5-9]\d\d|20\d\d)\b/.exec(all('date')[0]||'');if(y)out.annee=y[1];
    const pg=/(\d+)\s*p\./.exec(all('format').join(' '));if(pg)out.pages=pg[1];
    const col=all('relation').concat(all('description')).map(v=>/^Collection\s*:\s*(.+)$/i.exec(v)).find(Boolean);if(col)out.collection=col[1].split(/\s*[;,]\s*/)[0].trim();
  }catch(e){}
  return out}
async function amazonLookup(isbn){
  const out={};const dec=v=>{const d=document.createElement('textarea');d.innerHTML=v;return d.value.trim()};
  const i10=isbn10(isbn);
  if(i10){const page=await getText('https://www.amazon.fr/dp/'+i10);
    const m=page&&/id="productTitle"[^>]*>\s*([^<]+?)\s*</.exec(page);
    if(m){out.titre=dec(m[1]);const a=/class="author[^"]*"[^>]*>[\s\S]*?<a[^>]*>\s*([^<]+?)\s*<\/a>/.exec(page);if(a)out.auteur=dec(a[1]);
      const p=/(?:Éditeur|&Eacute;diteur|Editeur)\s*(?:&rlm;|&lrm;|\u200f|\u200e|:|\s)*<\/span>\s*<span[^>]*>\s*([^<]+?)\s*</.exec(page);
      if(p){let pub=dec(p[1]);const y=/\b(1[5-9]\d\d|20\d\d)\b/.exec(pub);if(y)out.annee=y[1];const i=pub.search(/[;(]/);if(i>0)pub=pub.slice(0,i);out.editeur=pub.trim()}
      return out}}
  const page=await getText('https://www.amazon.fr/s?i=stripbooks&k='+isbn);
  const m=page&&/<img[^>]+class="s-image"[^>]*>/.exec(page);
  if(m){const alt=/alt="([^"]*)"/.exec(m[0]);if(alt){const t=dec(alt[1]);if(t&&!/sponsoris/i.test(t))out.titre=t}}
  return out}
async function lookupIsbn(isbn){
  const out={isbn};
  const [g,o]=await Promise.all([
    getJson('https://www.googleapis.com/books/v1/volumes?q=isbn:'+isbn+'&maxResults=5'),
    getJson('https://openlibrary.org/api/books?bibkeys=ISBN:'+isbn+'&format=json&jscmd=data')]);
  /* Google renvoie parfois un autre livre (ex. Soie pour Le Médianoche amoureux) : on ne garde que celui qui porte bien cet ISBN */
  const myK=isbnKey(isbn);
  const gItem=((g&&g.items)||[]).find(it=>((it.volumeInfo||{}).industryIdentifiers||[]).some(x=>isbnKey(x.identifier)===myK));
  const gi=gItem&&gItem.volumeInfo;
  const ol=o&&o['ISBN:'+isbn];
  if(gi){out.titre=[gi.title,gi.subtitle].filter(Boolean).join(' : ');out.auteur=(gi.authors||[]).join(', ');out.editeur=gi.publisher||'';
    out.annee=(gi.publishedDate||'').slice(0,4);out.pages=gi.pageCount?String(gi.pageCount):'';out.resume=gi.description||'';
    const im=gi.imageLinks||{};const u=im.thumbnail||im.smallThumbnail;if(u)out.couverture=u.replace(/^http:/,'https:').replace('&edge=curl','')}
  if(ol){if(!out.titre)out.titre=[ol.title,ol.subtitle].filter(Boolean).join(' : ');
    if(!out.auteur)out.auteur=(ol.authors||[]).map(a=>a.name).join(', ');
    if(!out.editeur)out.editeur=((ol.publishers||[])[0]||{}).name||'';
    if(!out.annee){const m=/\d{4}/.exec(ol.publish_date||'');if(m)out.annee=m[0]}
    if(!out.pages&&ol.number_of_pages)out.pages=String(ol.number_of_pages);
    if(!out.couverture&&ol.cover)out.couverture=(ol.cover.medium||ol.cover.large||'').replace(/^http:/,'https:');
    if(ol.series&&ol.series[0]&&!out.collection)out.collection=String(ol.series[0])}
  if(!out.titre){const g2=await getJson('https://www.googleapis.com/books/v1/volumes?q='+isbn+'&maxResults=1');const v=g2&&g2.items&&g2.items[0]&&g2.items[0].volumeInfo;
    if(v&&(v.industryIdentifiers||[]).some(x=>x.identifier.replace(/-/g,'')===isbn)){out.titre=v.title||'';out.auteur=(v.authors||[]).join(', ');out.editeur=v.publisher||'';out.annee=(v.publishedDate||'').slice(0,4);out.pages=v.pageCount?String(v.pageCount):'';out.resume=v.description||'';const im=v.imageLinks||{};if(im.thumbnail)out.couverture=im.thumbnail.replace(/^http:/,'https:')}}
  /* Livres français absents de Google et Open Library : catalogue de la BnF, puis Amazon */
  if(!out.titre){const b=await bnfLookup(isbn);Object.keys(b).forEach(k=>{if(!out[k])out[k]=b[k]})}
  if(!out.titre){const z=await amazonLookup(isbn);Object.keys(z).forEach(k=>{if(!out[k])out[k]=z[k]})}
  out.titre=cap(out.titre);out.auteur=String(out.auteur||'').split(/(\s+|,\s*)/).map(x=>/\S/.test(x)?cap(x):x).join('');
  Object.keys(out).forEach(k=>{if(!out[k])delete out[k]});
  return out;
}

/* ===== DVD et CD-ROM : code-barres EAN (pas un ISBN) ===== */
function eanOk(s){s=String(s||'').replace(/\D/g,'');if(s.length===12)s='0'+s;if(s.length!==13&&s.length!==8)return '';
  const d=[...s].map(Number),c=d.pop();let sum=0;d.reverse().forEach((x,i)=>sum+=x*(i%2?1:3));return (10-sum%10)%10===c?s:''}
const htmlDec=v=>{const d=document.createElement('textarea');d.innerHTML=v;return d.value};
/* page Amazon : navigateur invisible (téléphone ou ordinateur), sinon lecture directe */
const within=(pr,ms)=>Promise.race([pr,new Promise(r=>setTimeout(()=>r(null),ms))]);
const eanDiag=[];
async function amazonPage(url){const good=p=>p&&p.length>=5000&&/s-image/.test(p),never=new Promise(()=>{});
  const g=getText(url,15000).then(p=>p||'').catch(()=>''),w=NATIVE&&Appli.pageHtml?within(readPage(url),30000).then(p=>p||'').catch(()=>''):Promise.resolve('');
  const f=await Promise.race([g.then(p=>good(p)?p:never),w.then(p=>good(p)?p:never),Promise.all([g,w]).then(()=>'')]);if(f)return f;
  const [a,b]=await Promise.all([g,w]);return (b&&b.length>=5000?b:a)||b||''}
/* autre recherche : le code-barres sur un moteur de recherche (titres des pages des magasins) */
async function webTitle(ean){
  const u='https://html.duckduckgo.com/html/?q='+ean;
  let p=await getText(u,12000);if(!p&&NATIVE&&Appli.pageHtml)p=await within(readPage(u),25000);
  let ts=p?[...p.matchAll(/class="result__a"[^>]*>([\s\S]*?)<\/a>/g)].map(m=>htmlDec(m[1].replace(/<[^>]+>/g,'')).trim()):[];
  if(!ts.length){const bp=await getText('https://www.bing.com/search?q='+ean+'&setlang=fr&cc=FR',12000);
    if(bp){p=bp;ts=bp.split('<li class="b_algo"').slice(1).filter(x=>x.split('</li>')[0].includes(ean)).map(x=>{const h=/<h2[^>]*>([\s\S]*?)<\/h2>/.exec(x);return h?htmlDec(h[1].replace(/<[^>]+>/g,'')).trim():''}).filter(Boolean)}}
  if(!p){eanDiag.push('moteur de recherche : pas de réponse');return ''}
  eanDiag.push('moteur de recherche : '+ts.length+' résultat'+(ts.length>1?'s':''));
  for(const t0 of ts){let t=t0.split(/\s+[-|–—:]\s+/).find(x=>!/^(amazon|fnac|ebay|cdiscount|rakuten|leclerc|cultura|momox|recyclivre|ean|dvd|blu-?ray|cd-?rom|jeux? vid[ée]o|logiciels?|bing|duckduckgo)\b/i.test(x.trim())&&!/^\d+$/.test(x.trim()))||'';
    t=t.replace(new RegExp(ean,'g'),' ').replace(/\b(EAN|DVD|Blu-?ray|CD-?ROM|Zone\s*\d|neuf|occasion|achat|prix|pas cher)\b/gi,' ').replace(/[\[\]()]/g,' ').replace(/\s*[:,-]\s*$/,'').replace(/\s+/g,' ').trim();
    if(t.length>=3&&!/^\d+$/.test(t)&&!/^(amazon|fnac|ebay|cdiscount|rakuten)/i.test(t))return t}
  return ''}
/* résultats d'une recherche Amazon : asin, titre, image (les annonces sponsorisées sont ignorées) */
function amazonResults(page){
  const out=[];if(!page)return out;
  const re=/<img[^>]*class="[^"]*\bs-image\b[^"]*"[^>]*>/g,pos=[];let m;while((m=re.exec(page))&&pos.length<12)pos.push([m.index,m[0]]);
  for(let k=0;k<pos.length;k++){const tag=pos[k][1];
    const prev=page.slice(Math.max(k?pos[k-1][0]:0,pos[k][0]-6000),pos[k][0]),next=page.slice(pos[k][0],k+1<pos.length?pos[k+1][0]:pos[k][0]+6000);
    const alt=htmlDec((/\salt="([^"]*)"/.exec(tag)||[])[1]||'').trim();
    const text=htmlDec(next.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,' ').replace(/<[^>]+>/g,' ')).replace(/\s+/g,' ');
    if(/sponsoris/i.test(alt)||/sponsoris/i.test(text.slice(0,300)))continue;
    const i=prev.lastIndexOf('data-asin="');let asin=i>=0?(/^data-asin="([A-Z0-9]{10})"/.exec(prev.slice(i))||[])[1]:'';
    const head=i>=0?prev.slice(Math.max(0,prev.lastIndexOf('<div',i)),prev.length):prev.slice(-1500);if(/sponsoris|AdHolder|s-sponsored/i.test(head))continue;
    if(!asin)asin=(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/.exec(next)||[])[1]||'';
    let t=alt;const h2=/<h2[^>]*>([\s\S]*?)<\/h2>/.exec(next);if(h2){const ht=htmlDec(h2[1].replace(/<[^>]+>/g,' ')).replace(/\s+/g,' ').trim();if(ht.length>t.length)t=ht}
    if(!t)continue;
    const src=(/\ssrc="(https:[^"]+)"/.exec(tag)||[])[1]||'';
    out.push({asin,titre:t,couverture:/\/images\/I\//.test(src)?src.replace(/\._[^/]*_\.(jpg|png|webp)$/,'._SL500_.$1'):''})}
  return out}
/* titre Amazon d'un DVD : « Titre [Blu-ray] [Édition Collector] » → titre + format */
function cleanMediaTitle(t,info){
  t=String(t||'');
  if(/4K|UHD/i.test(t))info.support=info.support||'Blu-ray 4K';else if(/blu-?ray/i.test(t))info.support=info.support||'Blu-ray';else if(/\bDVD\b/i.test(t))info.support=info.support||'DVD';
  if(info.type==='cdrom'){const p=/\b(PC|Windows|Mac)\b/i.exec(t);if(p&&!info.plateforme)info.plateforme=/mac/i.test(p[1])?'Mac':'Windows'}
  return t.replace(/\s*[\[(][^\])]*[\])]\s*/g,' ').replace(/\s+-\s+(DVD|Blu-ray|PC|CD-ROM).*$/i,'').replace(/\s+/g,' ').trim()}
/* détails de la page produit Amazon (Réalisateur, Acteurs, Durée…) */
function amazonDetails(page,info){
  const txt=htmlDec(page.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,' ').replace(/<\/(li|tr|div|p|table)>|<(li|tr)\b[^>]*>|<br\s*\/?>/gi,'\n').replace(/<\/th>/gi,' : ').replace(/<[^>]+>/g,' ')).replace(/[‎‏]/g,'');
  const get=re=>{const m=re.exec(txt);return m?m[1].replace(/\s+/g,' ').trim().replace(/[,;]\s*$/,''):''};
  const L=k=>new RegExp('(?:^|\\n)[ \\t]*'+k+'[ \\t]*:[ \\t]*([^\\n]+)','i');
  const t=/id="productTitle"[^>]*>\s*([^<]+?)\s*</.exec(page);if(t)info.titre=htmlDec(t[1]);
  const im=[/"hiRes":"(https:[^"]+)"/,/data-old-hires="(https:[^"]+)"/,/"large":"(https:[^"]+)"/,/id="(?:landingImage|imgBlkFront)"[^>]*?src="(https:[^"]+)"/].map(r=>r.exec(page)).find(Boolean);
  if(im)info.couverture=im[1].replace(/\\u002F/g,'/');
  const rea=get(L('R[ée]alisateurs?'));if(rea)info.auteur=rea;
  const act=get(L('Acteurs'));if(act)info.acteurs=act.split(/,\s*/).slice(0,5).join(', ');
  const du=get(L('Dur[ée]e'));if(du){const h=/(\d+)\s*h/i.exec(du),mi=/(\d+)\s*min/i.exec(du);const n=(h?+h[1]*60:0)+(mi?+mi[1]:0);if(n)info.duree=String(n)}
  const st=get(L('Studio'))||get(L('[ÉE]diteur'));if(st)info.editeur=st.replace(/\s*\(.*$/,'');
  const ds=get(L('Date de sortie(?: du DVD)?'))||get(L('Date de mise en ligne'));const y=/\b(19|20)\d\d\b/.exec(ds);if(y)info.annee=y[0];
  const fm=get(L('Format'));const z=/(?:Zone|R[ée]gion)\s*:?\s*(?:R[ée]gion\s*)?([0-9ABC](?:\s*\/\s*[0-9ABC])*)/i.exec(fm+' '+get(L('R[ée]gion'))+' '+get(L('Zone')));if(z)info.zone=z[1].replace(/\s+/g,'');
  if(/blu-?ray/i.test(fm))info.support=/4K|UHD/i.test(fm)?'Blu-ray 4K':'Blu-ray';
  const pf=get(L('Plate-?forme'))||get(L("Syst[èe]me d'exploitation"));if(pf)info.plateforme=pf.replace(/\s*\|.*$/,'');
  return info}
/* produit trouvé par une recherche Amazon (code-barres ou titre), puis sa page */
async function amazonMedia(q,ty,pick){
  const url='https://www.amazon.fr/s?k='+encodeURIComponent(q)+(ty==='dvd'&&!/^\d+$/.test(q)?'&i=dvd':ty==='cd'&&!/^\d+$/.test(q)?'&i=popular':'');
  let res=[pick];if(!pick){const pg=await amazonPage(url);res=amazonResults(pg);eanDiag.push(pg?'Amazon : '+res.length+' résultat'+(res.length>1?'s':''):'Amazon : pas de réponse')}
  if(!res.length)return {};
  const r=res[0];const info={type:ty,titre:r.titre,couverture:r.couverture};
  if(r.asin){const du='https://www.amazon.fr/dp/'+r.asin;let page=await getText(du,12000);if(!page||!/productTitle/.test(page))page=await within(amazonPage(du),10000)||page;if(page)amazonDetails(page,info);info.lien='https://www.amazon.fr/dp/'+r.asin}
  info.titre=cleanMediaTitle(info.titre,info);return info}
/* catalogue de la BnF : les DVD et CD-ROM édités en France y sont déposés (recherche par EAN) */
function bnfPerson(c){c=String(c||'').replace(/\(.*?\)/g,' ').split(/\.\s+/)[0].replace(/\s+/g,' ').trim().replace(/[.,;]+$/,'');const m=/^([^,]+),\s*(.+)$/.exec(c);return m?m[2].trim()+' '+m[1].trim():c}
function bnfMediaParse(x,ty){
  const out={};if(!x)return out;
  const doc=new DOMParser().parseFromString(x,'application/xml');
  const r=[...doc.getElementsByTagNameNS('*','dc')].find(d=>d.getElementsByTagNameNS('*','title').length);if(!r)return out;
  const all=k=>[...r.getElementsByTagNameNS('*',k)].map(e=>e.textContent.trim()).filter(Boolean);
  out.titre=(all('title')[0]||'').split(' / ')[0].replace(/\s*\[[^\]]*\]\s*/g,' ').replace(/\s+:\s+/,' : ').replace(/\s+/g,' ').trim();
  const people=all('creator').concat(all('contributor'));
  const rea=people.filter(c=>/r[ée]alisat|metteur en sc/i.test(c));const act=people.filter(c=>/interpr[èe]te|acteur|actrice/i.test(c));
  const dev=people.filter(c=>/programmeur|concepteur|d[ée]veloppeur|auteur/i.test(c));
  if(ty==='dvd'){if(rea.length)out.auteur=rea.slice(0,2).map(bnfPerson).join(', ');if(act.length)out.acteurs=act.slice(0,5).map(bnfPerson).join(', ')}
  else{const l=dev.length?dev:people;if(l.length)out.auteur=l.slice(0,2).map(bnfPerson).join(', ')}
  let pub=all('publisher')[0]||'';const pm=/^(.*?)\s*\(([^)]*)\)\s*$/.exec(pub);if(pm)pub=pm[1];if(pub.includes(' : '))pub=pub.split(' : ').pop();out.editeur=pub.replace(/\[.*?\]/g,'').replace(/[,;].*$/,'').trim();
  const y=/\b(1[5-9]\d\d|20\d\d)\b/.exec(all('date')[0]||'');if(y)out.annee=y[1];
  const fm=all('format').join(' ');
  const d=/\((?:(\d+)\s*h\s*)?(\d+)\s*min/i.exec(fm)||/\b(?:(\d+)\s*h\s*)?(\d+)\s*min/i.exec(fm);if(d)out.duree=String((+d[1]||0)*60+(+d[2]));
  const z=/zone\s*([0-9ABC])\b/i.exec(fm);if(z)out.zone=z[1].toUpperCase();
  if(/blu-?ray/i.test(fm))out.support='Blu-ray';else if(/DVD/i.test(fm))out.support='DVD';
  const pf=/(Windows|Macintosh|Mac\s*OS|Linux)/i.exec(fm+' '+all('description').join(' '));if(pf&&ty==='cdrom')out.plateforme=/mac/i.test(pf[1])?'Mac':pf[1];
  const res=all('description').find(v=>v.length>80&&!/^(Notice|Contient|Note)/i.test(v));if(res)out.resume=res;
  Object.keys(out).forEach(k=>{if(!out[k])delete out[k]});return out}
/* DVDFr : la base française des DVD et Blu-ray (fiche complète à partir du code-barres) */
const dvTx=s=>htmlDec(String(s||'').replace(/<[^>]+>/g,' ')).replace(/\s+/g,' ').trim();
const dvSupport=s=>/4k|uhd/i.test(s)?'Blu-ray 4K':/blu/i.test(s)?'Blu-ray':/vhs/i.test(s)?'VHS':s?'DVD':'';
async function dvdfrMedia(ean){
  const p=await getText('https://www.dvdfr.com/dvd/'+ean+'/',15000);
  if(!p){eanDiag.push('DVDFr : pas de réponse');return {}}
  const h1=/<h1[^>]*class="titre[^"]*"[^>]*>([\s\S]*?)<\/h1>/.exec(p);
  if(!h1||!p.includes(ean)){eanDiag.push('DVDFr : inconnu');return {}}
  const out={};const y=/\((\d{4})\)/.exec(dvTx(h1[1]));
  out.titre=dvTx(h1[1].replace(/<span class="commentLangue">[\s\S]*?<\/span>/,''));if(y)out.annee=y[1];
  const au=/<h2 class="auteurs[^"]*"[^>]*>([\s\S]*?)<\/h2>/.exec(p);if(au)out.auteur=dvTx(au[1]).replace(/^de\s+/i,'');
  const av=/class="list_interprete_product[^"]*"[^>]*>([\s\S]*?)<\/p>/.exec(p);if(av)out.acteurs=dvTx(av[1]).replace(/^Avec\s*:\s*/i,'').split(/\s*,\s*/).filter(Boolean).slice(0,6).join(', ');
  const du=/Durée\s*:\s*(\d+)\s*mn/.exec(p);if(du)out.duree=du[1];
  const info=k=>{const m=new RegExp('<p class="libelle">\\s*'+k+'\\s*</p>\\s*<p class="info">([\\s\\S]*?)</p>').exec(p);return m?dvTx(m[1]):''};
  out.editeur=info('Éditeur');out.zone=info('Zone');out.support=dvSupport(info('Support principal'));
  if(!out.annee){const d=/(\d{4})/.exec(info('Date de parution'));if(d)out.annee=d[1]}
  const im=/<meta (?:name|property)="og:image" content="(https:[^"]+)"/.exec(p);if(im)out.couverture=im[1];
  const ds=/<p class="description">([\s\S]*?)<\/p>/.exec(p);if(ds)out.resume=dvTx(ds[1]);
  Object.keys(out).forEach(k=>{if(!out[k])delete out[k]});
  eanDiag.push('DVDFr : trouvé');return out}
/* DVDFr : recherche par le titre */
async function dvdfrSearch(q){
  const p=await getText('https://www.dvdfr.com/listeliv.php?mots_recherche='+encodeURIComponent(q),15000);if(!p)return [];
  const out=[],seen=new Set();
  for(const b of p.split(/class="[^"]*\bzone_image\b[^"]*">/).slice(1)){
    const e=(/\/dvd\/(\d{8,13})-/.exec(b)||[])[1];const t=/<h2 class="livre_titre">([\s\S]*?)<\/h2>/.exec(b);if(!e||!t||seen.has(e))continue;seen.add(e);
    const tt=dvTx(t[1]),y=/\((\d{4})\)\s*$/.exec(tt);const a=/<h2 class="livre_auteur">([\s\S]*?)<\/h2>/.exec(b);const ed=/itemprop="publisher">([\s\S]*?)</.exec(b);const im=/<img[^>]*src="(https:[^"]+)"/.exec(b);
    out.push({titre:tt.replace(/\s*\(\d{4}\)\s*$/,''),auteur:a?dvTx(a[1]):'',editeur:ed?dvTx(ed[1]):'',annee:y?y[1]:'',isbn:e,couverture:im&&!/no_image/.test(im[1])?im[1]:'',src:'DVDFr',_dvdfr:1});
    if(out.length>=8)break}
  return out}
async function bnfMedia(ean,ty){
  const x=await getText('https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&recordSchema=dublincore&maximumRecords=3&query='+encodeURIComponent('bib.ean all "'+ean+'"'));
  let o={};try{o=bnfMediaParse(x,ty)}catch(e){}
  eanDiag.push(x?'BnF : '+(o.titre?'trouvé':'inconnu'):'BnF : pas de réponse');return o}
/* Wikidata (base libre, accessible depuis l'appli) : réalisateur, acteurs, année et durée d'un film d'après son titre */
async function wikidataFilm(titre,annee){
  const W='https://www.wikidata.org/w/api.php?format=json&origin=*&';
  const t=String(titre||'').replace(/\s*[:(].*$/,'').trim();if(t.length<2)return {};
  const s=await getJson(W+'action=wbsearchentities&language=fr&uselang=fr&type=item&limit=8&search='+encodeURIComponent(t),8000);
  const ids=((s&&s.search)||[]).map(x=>x.id);if(!ids.length)return {};
  const e=await getJson(W+'action=wbgetentities&props=claims|labels&languages=fr|en&ids='+ids.join('|'),8000);const E=(e&&e.entities)||{};
  const FILM=new Set(['Q11424','Q24869','Q506240','Q202866','Q93204','Q226730','Q17123180','Q20650540','Q5398426','Q1259759','Q21191270','Q24862','Q28968511','Q130232','Q645928','Q959790']);
  const val=c=>c&&c.mainsnak&&c.mainsnak.datavalue&&c.mainsnak.datavalue.value;
  const cl=(x,p)=>((x.claims||{})[p]||[]).map(val).filter(Boolean);
  const year=x=>{const d=cl(x,'P577').map(v=>+String(v.time||'').slice(1,5)).filter(Boolean);return d.length?Math.min(...d):0};
  const lab=x=>{const l=x.labels||{};return norm((l.fr||l.en||{}).value||'')};
  const films=ids.map(i=>E[i]).filter(x=>x&&cl(x,'P31').some(v=>FILM.has(v.id)));
  const want=norm(t).replace(/[^a-z0-9]/g,'');
  const f=films.find(x=>lab(x).replace(/[^a-z0-9]/g,'')===want&&(!annee||Math.abs(year(x)-annee)<=3))||films.find(x=>lab(x).replace(/[^a-z0-9]/g,'')===want)||null;
  if(!f)return {};
  const out={};
  const dir=cl(f,'P57').map(v=>v.id).slice(0,2),cast=cl(f,'P161').map(v=>v.id).slice(0,5);
  if(dir.length||cast.length){const p=await getJson(W+'action=wbgetentities&props=labels&languages=fr|en&ids='+dir.concat(cast).join('|'),8000);const PE=(p&&p.entities)||{};
    const nm=i=>{const l=(PE[i]&&PE[i].labels)||{};return (l.fr||l.en||{}).value||''};
    out.auteur=dir.map(nm).filter(Boolean).join(', ');out.acteurs=cast.map(nm).filter(Boolean).join(', ')}
  const y=year(f);if(y)out.annee=String(y);
  const du=cl(f,'P2047').map(v=>Math.round(Math.abs(parseFloat(v.amount))*(/Q7727$/.test(v.unit||'')?1:/Q25235$/.test(v.unit||'')?60:/Q11574$/.test(v.unit||'')?1/60:1))).find(n=>n>0);if(du)out.duree=String(du);
  Object.keys(out).forEach(k=>{if(!out[k])delete out[k]});return out}
async function lookupEan(ean,ty){
  if(ty==='cd')return lookupCd(ean);
  const out={isbn:ean,type:ty};eanDiag.length=0;
  const ps=[amazonMedia(ean,ty).catch(()=>{eanDiag.push('Amazon : erreur');return {}}),bnfMedia(ean,ty).catch(()=>({})),(ty==='dvd'||ty==='cdrom')?dvdfrMedia(ean).catch(()=>({})):Promise.resolve({})];
  await Promise.race([Promise.all(ps),...ps.map(p=>p.then(x=>x&&x.titre?x:new Promise(()=>{})))]);
  const [a,bn,df]=await Promise.all(ps.map(p=>within(p,4000).then(x=>x||{})));
  Object.keys(df).forEach(k=>{if(df[k])out[k]=df[k]});
  Object.keys(a).forEach(k=>{if(a[k]&&!out[k])out[k]=a[k]});Object.keys(bn).forEach(k=>{if(bn[k]&&!out[k])out[k]=bn[k]});
  /* base gratuite de codes-barres (100 recherches par jour) */
  if(!out.titre){const u='https://api.upcitemdb.com/prod/trial/lookup?upc='+ean;let j=await getJson(u);if(!j){const tx=await getText(u);try{j=tx&&JSON.parse(tx)}catch(e){}}
    const it=j&&j.items&&j.items[0];
    eanDiag.push(j?'base de codes-barres : '+((j.items||[]).length?'trouvé':'inconnu'):'base de codes-barres : pas de réponse');
    if(it&&it.title){out.titre=cleanMediaTitle(it.title,out);if(it.brand||it.publisher)out.editeur=it.publisher||it.brand;const im=(it.images||[]).find(x=>/^https:/.test(x));if(im&&!out.couverture)out.couverture=im}}
  /* titre seul trouvé sur le Web : on cherche ensuite ce titre sur Amazon (réalisateur, couverture…) */
  if(!out.titre){const t=await webTitle(ean);if(t){out.titre=cleanMediaTitle(t,out);try{const b=await amazonMedia(out.titre,ty);Object.keys(b).forEach(k=>{if(b[k]&&k!=='titre'&&!out[k])out[k]=b[k]})}catch(e){}}}
  if(out.titre&&ty==='dvd'&&(!out.auteur||!out.acteurs||!out.duree)){const w=await within(wikidataFilm(out.titre,out.annee).catch(()=>({})),5000)||{};Object.keys(w).forEach(k=>{if(w[k]&&!out[k])out[k]=w[k]})}
  if(!out.titre)out._diag=eanDiag.join(' · ');
  out.type=ty;if(ty==='dvd'&&!out.support)out.support='DVD';
  Object.keys(out).forEach(k=>{if(!out[k])delete out[k]});
  return out}

/* ===== Scanner : caméra en direct (lecture automatique) ===== */
let camOn=false,camStream=null,camTimer=null,lastCode='',lastAt=0,busyIsbn=false,busyAt=0,scanQueue=[],session=[],decoding=false;
let ocStream=null,ocWorker=null;
function stopOcr(){if(ocStream){ocStream.getTracks().forEach(t=>t.stop());ocStream=null}const v=$('ocam-video');if(v)v.srcObject=null;const c=$('ocam');if(c)c.hidden=true}
function stopCamera(){stopOcr();camOn=false;clearTimeout(camTimer);if(camStream){camStream.getTracks().forEach(t=>t.stop());camStream=null}const v=$('cam-video');if(v)v.srcObject=null}
function decodeCanvasJs(c){
  if(!window.ZXing)return '';
  const Z=ZXing;const h=new Map();h.set(Z.DecodeHintType.POSSIBLE_FORMATS,[Z.BarcodeFormat.EAN_13,Z.BarcodeFormat.EAN_8,Z.BarcodeFormat.UPC_A]);
  const r=new Z.MultiFormatReader();r.setHints(h);
  try{return r.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(c)))).getText()}catch(e){return ''}
}
async function decodePhotoJs(file){
  const bmp=await createImageBitmap(file);
  for(const max of [1400,900,2000]){for(const rot of [0,90]){
    const sc=Math.min(1,max/Math.max(bmp.width,bmp.height));const w=Math.round(bmp.width*sc),h=Math.round(bmp.height*sc);
    const c=document.createElement('canvas');c.width=rot?h:w;c.height=rot?w:h;const x=c.getContext('2d');
    if(rot){x.translate(h/2,w/2);x.rotate(Math.PI/2);x.drawImage(bmp,-w/2,-h/2,w,h)}else x.drawImage(bmp,0,0,w,h);
    const r=decodeCanvasJs(c);if(r)return r}}
  return '';
}
/* titre Amazon d'un livre : sans « (Folio) », « [Broché] »… */
const cleanBookTitle=t=>String(t||'').replace(/\s*\[[^\]]*\]/g,'').replace(/\s*\((?:poche|broché|relié|folio|livre de poche|french edition|édition [^)]*)\)/gi,'').replace(/\s+/g,' ').trim();
/* catalogue de la BnF : recherche par mots (titre, auteur) */
async function bnfSearch(q){
  const x=await getText('https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&recordSchema=dublincore&maximumRecords=8&query='+encodeURIComponent('bib.anywhere all "'+q.replace(/"/g,' ')+'"'),12000);
  if(!x)return [];const out=[];
  try{const doc=new DOMParser().parseFromString(x,'application/xml');
    for(const r of doc.getElementsByTagNameNS('*','dc')){const all=k=>[...r.getElementsByTagNameNS('*',k)].map(e=>e.textContent.trim()).filter(Boolean);
      const t=(all('title')[0]||'').split(' / ')[0].replace(/\s*\[[^\]]*\]\s*/g,' ').replace(/\s+:\s+/,' : ').trim();if(!t)continue;
      const cr=all('creator'),au=cr.filter(c=>/Auteur/i.test(c));
      let pub=all('publisher')[0]||'';const pm=/^(.*?)\s*\(([^)]*)\)\s*$/.exec(pub);if(pm)pub=pm[1];if(pub.includes(' : '))pub=pub.split(' : ').pop();
      const y=/\b(1[5-9]\d\d|20\d\d)\b/.exec(all('date')[0]||'');
      const im=all('identifier').map(v=>/ISBN\s*([0-9Xx-]{10,17})/.exec(v)).find(Boolean);
      out.push({titre:cap(t),auteur:(au.length?au:cr).slice(0,2).map(bnfName).filter(Boolean).join(', '),editeur:pub.replace(/[,;].*$/,'').trim(),annee:y?y[1]:'',isbn:im?isbnOk(im[1])||'':'',couverture:'',src:'BnF'})}}
  catch(e){}
  return out}
/* recherche par le texte (titre, auteur…) : propositions selon le type */
async function findByText(q,ty,cat){
  if(navigator.onLine===false)return [];
  if(ty==='cd')return musicFind(q,cat).then(async l=>l.length?l:amazonResults(await amazonPage('https://www.amazon.fr/s?k='+encodeURIComponent(q)+'&i=popular')).slice(0,6));
  if(ty==='dvd'){const [d,a]=await Promise.all([dvdfrSearch(q).catch(()=>[]),within(amazonPage('https://www.amazon.fr/s?k='+encodeURIComponent(q)+'&i=dvd'),20000).then(p=>amazonResults(p||'')).catch(()=>[])]);
    return d.slice(0,6).concat(a.slice(0,Math.max(2,8-d.length)))}
  if(isEanType(ty))return amazonResults(await amazonPage('https://www.amazon.fr/s?k='+encodeURIComponent(q))).slice(0,6);
  return (await searchByText(q)).map(c=>Object.assign(c,ty==='bd'?{type:'bd'}:{}));
}
/* fiche complète d'une proposition choisie */
async function pickInfo(c,ty,cat){
  const info={};
  if(ty==='cd'&&c.type==='cd'){Object.keys(c).forEach(k=>{if(c[k]&&k[0]!=='_')info[k]=c[k]});
    if(c._mb)info.couverture=await probeImg(CAA(c._mb))?CAA(c._mb):'';
    if(cat&&!info.catalogue)info.catalogue=cat;return info}
  if(c._dvdfr){const z=await dvdfrMedia(c.isbn).catch(()=>({}));const o=Object.assign({type:ty},c,z);delete o._dvdfr;delete o.src;delete o.score;
    if(ty==='dvd'&&(!o.auteur||!o.acteurs||!o.duree)){const w=await wikidataFilm(o.titre,o.annee).catch(()=>({}));Object.keys(w).forEach(k=>{if(w[k]&&!o[k])o[k]=w[k]})}
    if(!o.support)o.support='DVD';if(cat&&!o.catalogue)o.catalogue=cat;return o}
  if(isEanType(ty)){const z=await amazonMedia('',ty,c).catch(()=>({}));if(ty==='dvd'){if(!z.support)z.support='DVD';const w=await wikidataFilm(cleanMediaTitle(z.titre||c.titre,{type:ty})).catch(()=>({}));Object.keys(w).forEach(k=>{if(w[k]&&!z[k])z[k]=w[k]})}
    return Object.assign({type:ty,titre:cleanMediaTitle(c.titre,{type:ty}),couverture:c.couverture},z,cat?{catalogue:cat}:{})}
  const d=c.isbn?await lookupIsbn(c.isbn).catch(()=>({})):{};
  ['titre','auteur','editeur','annee','isbn','couverture','type'].forEach(k=>{if(c[k])info[k]=c[k]});
  Object.keys(d).forEach(k=>{if(d[k]&&(!info[k]||k==='resume'||k==='pages'))info[k]=d[k]});
  if(!info.auteur&&d.auteur)info.auteur=d.auteur;if(!info.couverture&&d.couverture)info.couverture=d.couverture;
  if(ty==='bd'){info.type='bd';const au=String(info.auteur||'').split(/\s*,\s*/).filter(Boolean);if(au.length>1&&!info.dessinateur){info.auteur=au[0];info.dessinateur=au.slice(1).join(', ')}}
  return info}
/* liste des propositions (touchez la vôtre) */
const pickListHtml=list=>`<ul class="books covres">${list.map((c,i)=>`<li><button type="button" class="covpickbtn" data-i="${i}">${c.couverture?`<img src="${esc(c.couverture)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">`:'<span class="nocov"></span>'}<span class="cr-t"><b translate="no">${esc(c.titre)}</b><span translate="no">${esc(c.auteur||'')}</span><small translate="no">${esc([c.editeur,c.catalogue,c.annee,c.src].filter(Boolean).join(' · '))}</small></span></button></li>`).join('')}</ul>`;
/* livres dont le titre ou l'auteur contient les mots lus (Google Livres, Open Library, BnF, Amazon) */
async function searchByText(q){
  const words=[...new Set(norm(q).replace(/[^a-z0-9]+/g,' ').split(' ').filter(w=>w.length>=3))];
  const [g,o,bn,az]=await Promise.all([
    getJson('https://www.googleapis.com/books/v1/volumes?maxResults=15&q='+encodeURIComponent(q)),
    getJson('https://openlibrary.org/search.json?limit=10&fields=title,subtitle,author_name,publisher,first_publish_year,isbn,cover_i&q='+encodeURIComponent(q)),
    bnfSearch(q).catch(()=>[]),
    within(amazonPage('https://www.amazon.fr/s?i=stripbooks&k='+encodeURIComponent(q)),16000).then(p=>amazonResults(p||'').slice(0,5)).catch(()=>[])]);
  const out=[];
  for(const it of (g&&g.items)||[]){const v=it.volumeInfo||{};const ids=v.industryIdentifiers||[];
    const i13=(ids.find(x=>x.type==='ISBN_13')||ids.find(x=>x.type==='ISBN_10')||{}).identifier||'';
    out.push({titre:[v.title,v.subtitle].filter(Boolean).join(' : '),auteur:(v.authors||[]).join(', '),editeur:v.publisher||'',annee:(v.publishedDate||'').slice(0,4),isbn:isbnOk(i13)||'',couverture:gbImg(v)})}
  for(const d of (o&&o.docs)||[]){const i=(d.isbn||[]).find(x=>/^97[89]\d{10}$/.test(x))||'';
    out.push({titre:[d.title,d.subtitle].filter(Boolean).join(' : '),auteur:(d.author_name||[]).slice(0,2).join(', '),editeur:(d.publisher||[])[0]||'',annee:d.first_publish_year?String(d.first_publish_year):'',isbn:isbnOk(i)||'',couverture:d.cover_i?'https://covers.openlibrary.org/b/id/'+d.cover_i+'-M.jpg':''})}
  out.push(...(bn||[]));
  for(const a of az||[])out.push({titre:cleanBookTitle(a.titre),auteur:'',isbn:isbnOk(a.asin)||'',couverture:a.couverture||'',src:'Amazon'});
  const seen=new Set(),seenT=new Set(),seenI=new Set(),res=[];
  for(const c of out){if(!c.titre)continue;const tk=norm(c.titre).replace(/[^a-z0-9]+/g,'');const hay=norm(c.titre+' '+c.auteur).replace(/[^a-z0-9]+/g,' ');
    c.score=words.filter(w=>hay.includes(w)).length+(c.couverture?0.3:0)+(c.isbn?0.2:0);
    const k=norm(c.titre).replace(/[^a-z0-9]+/g,'')+'|'+norm(c.auteur.split(',')[0]).replace(/[^a-z]+/g,'');
    if(c.score<1||seen.has(k)||(!c.auteur&&seenT.has(tk))||(c.isbn&&seenI.has(c.isbn)))continue;seen.add(k);seenT.add(tk);if(c.isbn)seenI.add(c.isbn);res.push(c)}
  return res.sort((a,b)=>b.score-a.score).slice(0,8);
}
let scanAgain='';
function renderScan(){
  $('vtitle').textContent='Ajouter un élément';$('vsub').textContent='';$('toolbar').innerHTML='';
  const ty=addType(),ean=isEanType(ty),bk=ty==='livre';
  const quick=pref.get('quick',true);
  $('v-scan').innerHTML=`<div class="form">
    <div class="fiche-head" style="margin:0;padding:0"><button class="back" id="s-back"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m15 18-6-6 6-6"/></svg>Retour</button></div>
    <div class="section" style="margin:4px 0 0">Qu'ajoutez-vous ?</div>
    <div class="seg typeseg addtype" role="radiogroup" aria-label="Type">${TYK.map(t=>`<button type="button" data-aty="${t}" role="radio" aria-pressed="${t===ty}"><span aria-hidden="true">${TYPES[t].ic}</span> ${TYPES[t].n}</button>`).join('')}</div>
    ${invBanner()}
    ${addLibHtml('addlib-s')}
    ${preselHtml()}
    <div class="section" style="margin:4px 0 0">Scanner le code-barres</div>
    <button type="button" class="primary bigscan" id="cam-btn">Lecture automatique par la caméra</button>
    <div class="cam" id="cam" hidden><video id="cam-video" playsinline muted autoplay></video><div class="aim"></div><div class="hint">Mettez le code-barres dans le cadre : il est lu tout seul</div></div>
    <div id="s-out" class="scanout" hidden></div>
    <div id="s-queue"></div>
    <label class="fld" for="s-isbn"><span>${ean?'Ou tapez le code-barres (les 13 chiffres sous les barres)':'Ou tapez le numéro ISBN (13 chiffres sous le code-barres, commence par 978 ou 979)'}</span>
    <div class="scanrow isbnrow"><input id="s-isbn" type="text" inputmode="numeric" enterkeyhint="go" placeholder="${ean?'':'978…'}" autocomplete="off" class="fldin bigin"><button type="button" class="primary" id="s-go">Chercher</button></div></label>
    <div class="section" style="margin:10px 0 0">${bk?'Livre sans code-barres':'Sans code-barres'}</div>
    <label class="fld" for="s-ptxt"><span>${ean?'Chercher par le titre':'Chercher par le titre (et l\'auteur si vous le connaissez)'}</span>
    <div class="scanrow"><input id="s-ptxt" type="text" enterkeyhint="search" placeholder="${{livre:'Mémoires d\'Hadrien Yourcenar',bd:'Astérix le Gaulois',dvd:'Le Grand Bleu',cd:'Abbey Road The Beatles',cdrom:'Encarta 98'}[ty]}" autocomplete="off" class="fldin"><button type="button" class="primary" id="s-pgo">Chercher</button></div></label>
    <button type="button" class="ghostbtn" id="s-photo">📷 <span>Chercher avec une photo de la couverture</span></button><input type="file" id="s-photoin" accept="image/*" capture="environment" hidden>
    ${ean?`<label class="fld" for="s-cat"><span>Ou par le numéro de catalogue (imprimé sur la tranche ou au dos, par exemple CDP 7 46000 2)</span>
    <div class="scanrow"><input id="s-cat" type="text" enterkeyhint="search" autocapitalize="characters" autocomplete="off" class="fldin" placeholder="CDP 7 46000 2"><button type="button" class="primary" id="s-cgo">Chercher</button></div></label>
    ${NATIVE?`<button type="button" class="ghostbtn" id="s-cocr">📷 Lire le numéro de catalogue avec la caméra</button>
    <div class="cam ocam" id="ocam" hidden><video id="ocam-video" playsinline muted autoplay></video><div class="aim"></div><div class="hint">Mettez le numéro dans le cadre, puis touchez « Lire »</div></div>
    <div class="formbar" id="ocam-bar" hidden style="justify-content:flex-start"><button type="button" class="primary" id="ocam-read">Lire</button><button type="button" class="ghostbtn" id="ocam-stop">Fermer la caméra</button></div>
    <p class="note" id="ocam-msg" hidden></p>`:''}`:''}
    <div id="s-pres"></div>
    <button type="button" class="ghostbtn" id="s-manual">Ajout manuel : saisir la fiche</button>
    <div class="switchrow"><label class="switch"><input type="checkbox" id="s-quick" ${quick?'checked':''}> <span>Ajout rapide</span></label><label class="switch"><input type="checkbox" id="s-envie" ${pref.get('scanenvie',false)?'checked':''}> <span>Liste d'envies</span></label></div>
    <button type="button" class="ghostbtn" id="s-lastbtn">10 derniers livres scannés</button>
    <div id="s-last" hidden></div>
    <div id="s-session"></div>
  </div>`;
  const drawSession=()=>{const l=session.map(id=>byId.get(id)).filter(Boolean);$('s-session').innerHTML=l.length?`<div class="section">Ajoutés pendant cette séance · ${l.length}</div><ul class="books">${l.map(bookRow).join('')}</ul>`:''};
  drawSession();
  bindPresel();
  document.querySelectorAll('[data-aty]').forEach(x=>x.onclick=()=>{if(x.dataset.aty===addType())return;pref.set('addtype',x.dataset.aty);stopCamera();renderScan()});
  const switchTo=(t,code)=>{pref.set('addtype',t);stopCamera();scanAgain=code;renderScan()};
  $('s-manual').onclick=()=>{stopCamera();location.hash='ajouter'};
  /* Livre sans code-barres : recherche par titre → livres proposés */
  const tgo=()=>{const q=$('s-ptxt').value.trim();if(q)coverSearch(q)};
  scanPhoto=null;['cam-btn','s-go','s-pgo','s-cgo'].forEach(k=>{const e=$(k);if(e)e.addEventListener('click',()=>{scanPhoto=null})});
  $('s-ptxt').addEventListener('keydown',e=>{if(e.key==='Enter')scanPhoto=null});
  const sPhotoGo=async d=>{const box=$('s-pres');if(!box)return;stopCamera();box.innerHTML='<p>Lecture du texte de la couverture…</p>';
    try{const x=await shrinkImage(await (await fetch(d)).blob());keepPhoto(x);scanPhoto=x}catch(e){}
    let r={q:''};try{r=await within(coverText(d),45000)||{q:''}}catch(e){}
    if(!$('s-pres'))return;
    if(!r.q){box.innerHTML='<p class="formmsg">Le texte de la couverture n\'a pas pu être lu. Reprenez la photo de face, bien éclairée, la couverture remplissant l\'image.</p>';return}
    $('s-ptxt').value=r.q;coverSearch(r.q)};
  $('s-photo').onclick=()=>{if(NATIVE&&window.Appli&&Appli.photoCover)takePhoto(sPhotoGo);else $('s-photoin').click()};
  $('s-photoin').onchange=e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const rd=new FileReader();rd.onload=()=>sPhotoGo(rd.result);rd.readAsDataURL(f)};
  $('s-pgo').onclick=tgo;
  const cgo=()=>{const i=$('s-cat');const q=(i.value||'').replace(/\s+/g,' ').trim();if(q){stopOcr();coverSearch(q,q.toUpperCase())}};
  if($('s-cgo')){$('s-cgo').onclick=cgo;$('s-cat').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();cgo()}}}
  if($('s-cocr')){
    const msg=t=>{const m=$('ocam-msg');if(m){m.textContent=t;m.hidden=!t}};
    const close=()=>{stopOcr();$('ocam-bar').hidden=true;$('s-cocr').hidden=false};
    $('s-cocr').onclick=async()=>{stopCamera();if($('cam'))$('cam').hidden=true;$('cam-btn').textContent='Lecture automatique par la caméra';
      try{ocStream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}});
        const v=$('ocam-video');if(!v){stopOcr();return}v.srcObject=ocStream;await v.play().catch(()=>{});
        try{const tr=ocStream.getVideoTracks()[0],caps=tr.getCapabilities?tr.getCapabilities():{};if(caps.focusMode&&caps.focusMode.includes('continuous'))await tr.applyConstraints({advanced:[{focusMode:'continuous'}]})}catch(e){}
        $('ocam').hidden=false;$('ocam-bar').hidden=false;$('s-cocr').hidden=true;msg('');ocrWorker().catch(()=>{})}
      catch(e){close();msg('La caméra n\'a pas pu s\'ouvrir. Tapez le numéro de catalogue.')}};
    $('ocam-stop').onclick=()=>{close();msg('')};
    $('ocam-read').onclick=async()=>{const v=$('ocam-video'),vw=v.videoWidth,vh=v.videoHeight;if(!vw)return;
      /* zone du cadre (cadre 84 % × 30 % de l'image visible 4/3) + petite marge */
      const ar=4/3,pw=vw/vh>ar?vh*ar:vw,ph=vw/vh>ar?vh:vw/ar,sw=Math.round(pw*0.88),sh=Math.round(ph*0.36),sx=Math.round((vw-sw)/2),sy=Math.round((vh-sh)/2);
      const c=document.createElement('canvas');const k=Math.min(2,1600/sw);c.width=Math.round(sw*k);c.height=Math.round(sh*k);
      c.getContext('2d').drawImage(v,sx,sy,sw,sh,0,0,c.width,c.height);
      $('ocam-read').disabled=true;msg('Lecture du texte… (la première fois, quelques secondes)');
      try{const t=await ocrCatalogue(c);if(t){$('s-cat').value=t;msg('Numéro lu et placé dans la case. Corrigez-le si besoin, puis touchez « Chercher ».');close();$('s-cat').focus()}
        else msg('Aucun numéro lu. Rapprochez le téléphone, gardez le numéro bien droit dans le cadre, puis touchez « Lire ».')}
      catch(e){msg('La lecture du texte a échoué. Tapez le numéro de catalogue.')}
      const r=$('ocam-read');if(r)r.disabled=false}}$('s-ptxt').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();tgo()}};
  async function coverSearch(q,cat,force){
    const box=$('s-pres');if(!box||!q)return;
    if(cat){const k=catKey(q),dup=books.filter(b=>b.type===ty&&b.catalogue&&catKey(b.catalogue)===k);
      if(dup.length&&!force){box.innerHTML=`<p>${dup[0].envie?'Déjà dans votre liste d\'envies :':'Déjà dans la bibliothèque :'}</p><ul class="books">${dup.slice(0,3).map(bookRow).join('')}</ul><div class="formbar"><button type="button" class="ghostbtn" id="s-cforce">C'est un autre exemplaire, chercher quand même</button></div>`;$('s-cforce').onclick=()=>coverSearch(q,cat,true);return}}
    box.innerHTML=`<p>${ean?'Recherche sur Internet…':'Recherche des livres correspondants…'}</p>`;
    const list=await findByText(q,ty,cat).catch(()=>[]);
    if(!$('s-pres'))return;
    box.innerHTML=(list.length?`<div class="section">${ean?'Trouvés : touchez le vôtre':'Livres trouvés : touchez le vôtre'}</div>${pickListHtml(list)}`
      :`<p class="formmsg">${navigator.onLine===false?'Pas de connexion Internet.':ean?'Rien trouvé avec ce texte.':'Aucun livre trouvé avec ce texte.'}</p>`)
      +`<div class="formbar" style="justify-content:flex-start;flex-wrap:wrap">${cat&&ty!=='cd'?'<button type="button" class="ghostbtn" id="s-ascd">🎵 C\'est un CD de musique : chercher dans les bases musicales</button>':''}<button type="button" class="ghostbtn" id="s-pnone">Aucun ne correspond : saisir la fiche</button></div>`;
    if($('s-ascd'))$('s-ascd').onclick=()=>{pref.set('addtype','cd');stopCamera();renderScan();const i=$('s-cat');if(i){i.value=cat;$('s-cgo').click()}};
    box.querySelectorAll('.covpickbtn').forEach(b=>b.onclick=async()=>{const c=list[+b.dataset.i];const ti=$('s-ptxt');if(ti)ti.value='';
      if(ty==='cd'&&c.type==='cd'){const info={};Object.keys(c).forEach(k=>{if(c[k]&&k[0]!=='_')info[k]=c[k]});
        if(c._mb){box.innerHTML='<p>Recherche de la couverture…</p>';info.couverture=await probeImg(CAA(c._mb))?CAA(c._mb):''}
        if(cat&&!info.catalogue)info.catalogue=cat;openDraft(info,true);return}
      if(ean){box.innerHTML='<p>Recherche sur Internet…</p>';const info=await pickInfo(c,ty,cat).catch(()=>Object.assign({type:ty},c));openDraft(info,true);return}
      if(c.isbn){$('s-pres').innerHTML='';handle(c.isbn);$('s-out')?.scrollIntoView({behavior:'smooth',block:'center'});return}
      openDraft(Object.assign({},c,{couverture:c.couverture||''}),true)});
    $('s-pnone').onclick=()=>{const ti=$('s-ptxt');if(ti)ti.value='';box.innerHTML='';openDraft(Object.assign(cat?{catalogue:cat}:{titre:q},ty==='livre'?{}:{type:ty},ty==='bd'?{genre:'Bande dessinée'}:{}))};
  }
  function openDraft(info,pick){
    if(scanPhoto){info.couverture=scanPhoto;scanPhoto=null}
    const lieu=prefLieu(),rayon=prefRayon();
    if(pref.get('scanenvie',false))info.envie='1';else{if(lieu)info.lieu=lieu;if(rayon)info.emplacement=rayon}
    /* Ajout rapide : un résultat choisi dans la liste est ajouté tout de suite, sans passer par la fiche */
    if(pick&&info.titre&&$('s-quick')&&$('s-quick').checked){
      const id=newId();data[id]=Object.assign({dateAcq:today()},info);noteScan(id);persist();session.unshift(id);
      if(navigator.vibrate)navigator.vibrate(60);toast((info.envie?'Liste d\'envies : ':'Ajouté : ')+info.titre);drawSession();drawLast();
      ['s-ptxt','s-cat'].forEach(k=>{const i=$(k);if(i)i.value=''});
      const box=$('s-pres');if(box){box.innerHTML=`<div class="found">${info.couverture?`<img src="${esc(info.couverture)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">`:''}<div><div class="t">${esc(info.titre)}</div><div class="a">${esc(info.auteur||'')}</div><p class="note">Ajouté. <a href="#modifier-${id}">Modifier la fiche</a>.</p><button type="button" class="linkbtn" id="s-pundo">Annuler cet ajout</button></div></div>`;
        $('s-pundo').onclick=()=>{delete data[id];persist();const i=session.indexOf(id);if(i>=0)session.splice(i,1);drawSession();drawLast();toast('Ajout annulé');box.innerHTML=''}}
      return}
    draft=info;draftScan=true;location.hash='ajouter'}
  /* 10 derniers livres scannés : corriger lieu et étagère sur place */
  const drawLast=()=>{const box=$('s-last');if(!box||box.hidden)return;
    const ids=pref.get('derscans',[]).filter(id=>data[id]).slice(0,10);
    const dls=new Map();const dlFor=l=>{l=l||'';if(!dls.has(l))dls.set(l,'lsshelves'+dls.size);return dls.get(l)};
    box.innerHTML=ids.length?`<div class="section">Derniers livres scannés</div><p class="note" style="margin:0 0 6px">Corrigez le lieu ou l'étagère directement ici : c'est enregistré tout de suite.</p>
      <div class="lsbulk"><div class="lsbulk-t">Tout ranger au même endroit</div><div class="ls-f"><select class="chip" id="lsb-lieu" aria-label="Lieu"><option value="">Lieu : ne pas changer</option>${LIEUX.map(l=>`<option value="${esc(l)}" translate="no">${esc(l)}</option>`).join('')}</select><input class="chip" id="lsb-ray" autocapitalize="characters" autocomplete="off" placeholder="Étagère" aria-label="Étagère"></div>
      <button type="button" class="primary" id="lsb-go" style="width:100%;margin-top:8px"><span>Appliquer aux derniers livres scannés</span> (${ids.length})</button></div><ul class="lastscan">${ids.map(id=>{const d=data[id];const ls=[...LIEUX];if(d.lieu&&!ls.includes(d.lieu))ls.unshift(d.lieu);
      return `<li data-id="${esc(id)}"><a class="ls-t" href="#livre-${esc(id)}"><b translate="no">${esc(d.titre||'(sans titre)')}</b><span translate="no">${esc(d.auteur||'')}</span></a><div class="ls-f"><select class="chip ls-lieu" aria-label="Lieu"><option value="">Lieu : aucun</option>${ls.map(l=>`<option value="${esc(l)}" translate="no" ${l===(d.lieu||'')?'selected':''}>${esc(l)}</option>`).join('')}<option value="*">+ Nouveau lieu…</option></select><input class="chip ls-ray" list="${dlFor(d.lieu)}" autocapitalize="characters" autocomplete="off" placeholder="Étagère" aria-label="Étagère" value="${esc(d.emplacement||'')}"></div></li>`}).join('')}</ul>${[...dls].map(([l,id])=>`<datalist id="${id}">${shelvesOf(l).map(x=>`<option value="${esc(x)}">`).join('')}</datalist>`).join('')}`:`<p class="note">Aucun livre scanné pour l'instant.</p>`;
    setTimeout(()=>addClears(box),0);
    box.querySelectorAll('li[data-id]').forEach(li=>{const id=li.dataset.id;
      const save=(k,v)=>{const d=data[id];if(!d||(d[k]||'')===v)return;if(v)d[k]=v;else delete d[k];persist();toast('Correction enregistrée')};
      li.querySelector('.ls-lieu').onchange=e=>{const sel=e.target;if(sel.value!=='*'){save('lieu',sel.value);return drawLast()}askInline(sel,'Nouveau lieu',false,v=>{if(v){addPlace(v,'');save('lieu',v)}drawLast()})};
      const r=li.querySelector('.ls-ray');combo(r,()=>shelvesOf(data[id]&&data[id].lieu||''),{upper:true,newLabel:'+ Nouvelle étagère…',newPh:'Nouvelle étagère',createLabel:'Créer l\'étagère',createdMsg:'Nouvelle étagère',create:v=>addPlace(data[id]&&data[id].lieu||'',v)});r.onchange=()=>{r.value=r.value.trim().toUpperCase();save('emplacement',r.value)};
      r.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();r.blur()}}});
    /* v7.3 : mettre d'un coup tous ces livres sur le même lieu et la même étagère */
    const bl=$('lsb-lieu'),br=$('lsb-ray'),bg=$('lsb-go');
    if(bl&&br&&bg){combo(br,()=>shelvesOf(bl.value||''),{upper:true,newLabel:'+ Nouvelle étagère…',newPh:'Nouvelle étagère',createLabel:'Créer l\'étagère',createdMsg:'Nouvelle étagère',create:v=>addPlace(bl.value||'',v)});
      bg.onclick=()=>{const l=bl.value,r=br.value.trim().toUpperCase();if(!l&&!r){toast('Choisissez un lieu ou une étagère');br.focus();return}
        let n=0;ids.forEach(id=>{const d=data[id];if(!d)return;let ch=false;if(l&&d.lieu!==l){d.lieu=l;ch=true}if(r&&String(d.emplacement||'')!==r){d.emplacement=r;ch=true}if(ch)n++});
        if(n)persist();toast(n?`${n} livre${n>1?'s':''} rangé${n>1?'s':''} : ${[l,r].filter(Boolean).join(' · ')}`:'Rien à changer');drawLast()}}};
  $('s-lastbtn').onclick=()=>{const box=$('s-last');box.hidden=!box.hidden;$('s-lastbtn').textContent=box.hidden?'10 derniers livres scannés':'Masquer les derniers livres scannés';drawLast();if(!box.hidden)box.scrollIntoView({behavior:'smooth',block:'start'})};
 $('s-quick').onchange=e=>{pref.set('quick',e.target.checked);pref.set('quickv89',1)};
 const drawQueue=()=>{const box=$('s-queue');if(!box)return;const q=scanQ(),f=pref.get('scanfail',[]);
   box.innerHTML=(q.length?`<p class="note qwait">⏳ <span>Recherche en arrière-plan</span> : <b>${q.length}</b></p>`:'')+(f.length?`<div class="section"><span>À compléter</span> · ${f.length}</div><ul class="qfails">${f.map((x,i)=>{const s=x.same&&byId.get(x.same);return `<li><div><b translate="no">${esc(x.info&&x.info.titre||x.code)}</b> <span class="note">${s?'Déjà dans la bibliothèque ?':'Pas trouvé sur Internet'}</span>${!s&&x.diag?`<div class="note qdiag" translate="no">${esc(x.diag)}</div>`:''}</div><div class="formbar" style="justify-content:flex-start;margin:4px 0 0"><button type="button" class="ghostbtn" data-qfix="${i}">${s?'Vérifier et ajouter':'Compléter la fiche'}</button><button type="button" class="linkbtn" data-qdel="${i}">Retirer</button></div></li>`}).join('')}</ul>`:'');
   box.querySelectorAll('[data-qdel]').forEach(x=>x.onclick=()=>{const f=pref.get('scanfail',[]);f.splice(+x.dataset.qdel,1);pref.set('scanfail',f);drawQueue()});
   box.querySelectorAll('[data-qfix]').forEach(x=>x.onclick=()=>{const f=pref.get('scanfail',[]);const it=f.splice(+x.dataset.qfix,1)[0];pref.set('scanfail',f);if(!it)return;
     if(it.lib&&it.lib!==lib.actif&&lib.bibliotheques.some(b=>b.id===it.lib)){lib.actif=it.lib;store.save();if(!isTout())data=curData();load()}
     scanQueue=[];draft=Object.assign({isbn:it.code},it.info||{});draftScan=true;stopCamera();location.hash='ajouter'})};
 scanRedraw=()=>{if(!$('s-queue')){scanRedraw=null;return}drawSession();drawLast();drawQueue()};drawQueue();
 if(!pref.get('quickv89',0)){pref.set('quickv89',1);if(!pref.get('quick',true)){pref.set('quick',true);const q=$('s-quick');if(q)q.checked=true}}$('s-envie').onchange=e=>pref.set('scanenvie',e.target.checked);
  const out=html=>{const o=$('s-out');if(!o)return;o.innerHTML=html;o.hidden=!html};
  async function handle(code){
    const sw=(msg,...ts)=>{out(`<p>${msg}</p><div class="formbar" style="flex-wrap:wrap;justify-content:flex-start">${ts.map(t=>`<button type="button" class="ghostbtn" data-sw="${t}">${{livre:'C\'est un livre',bd:'C\'est une BD',dvd:'C\'est un DVD',cd:'C\'est un CD',cdrom:'C\'est un CD-ROM'}[t]}</button>`).join('')}</div>`);
      document.querySelectorAll('[data-sw]').forEach(x=>x.onclick=()=>switchTo(x.dataset.sw,code))};
    const isbn=ean?'':isbnOk(code);
    if(ean){const e=eanOk(code);
      if(!e){out(`<p>Le code lu (<b>${esc(code)}</b>) n'est pas un code-barres valide.</p>`);return}
      if(/^97[89]/.test(e)&&isbnOk(e)){sw(`Le code lu (<b>${esc(e)}</b>) est un ISBN : c'est un livre ou une BD.`,'livre','bd');return}
      code=e}
    else if(!isbn){if(eanOk(code)){sw(`Le code lu (<b>${esc(code)}</b>) n'est pas un ISBN : ce n'est pas un livre. Est-ce un DVD, un CD ou un CD-ROM ?`,'dvd','cd','cdrom');return}
      out(`<p>Le code lu (<b>${esc(code)}</b>) n'est pas un ISBN de livre. Visez le code-barres qui commence par 978 ou 979.</p>`);return}
    /* une recherche est déjà en cours : on garde ce code pour après, au lieu de l'ignorer */
    if(busyIsbn&&Date.now()-busyAt<45000){const k=isbn||code;if(!scanQueue.includes(k)){scanQueue.push(k);toast('Code lu, en attente : la recherche précédente n\'est pas finie')}return}
    busyIsbn=false;
    if(ean){const dup=books.filter(b=>b.type===ty&&b.isbn&&eanOk(b.isbn)===code);
      if(dup.length&&placeExisting(dup,code))return;
      if(dup.length){out(`<p>${dup[0].envie?'Déjà dans votre liste d\'envies :':'Déjà dans la bibliothèque :'}</p><ul class="books">${dup.slice(0,3).map(bookRow).join('')}</ul><div class="formbar"><button type="button" class="ghostbtn" id="s-force">C'est un autre exemplaire, l'ajouter quand même</button></div>`);$('s-force').onclick=()=>found(code,true);return}
      go(code);return}
    const dup=books.filter(b=>b.isbn&&b.isbn.replace(/[^0-9X]/gi,'')===isbn);
    if(!dup.length){const k=isbnKey(isbn);dup.push(...books.filter(b=>b.isbn&&isbnKey(b.isbn)===k))}
    if(dup.length&&placeExisting(dup,isbn))return;
    if(dup.length){out(`<p>Ce livre (ISBN <b>${isbn}</b>) est déjà ${dup[0].envie?'dans votre liste d\'envies':'dans la bibliothèque'} :</p><ul class="books">${dup.slice(0,3).map(bookRow).join('')}</ul><div class="formbar"><button type="button" class="ghostbtn" id="s-force">C'est un autre exemplaire, l'ajouter quand même</button></div>`);$('s-force').onclick=()=>found(isbn,true);return}
    go(isbn);
  }
  /* Livre déjà présent : même rangement → rien ; autre rangement → on le range au lieu/étagère choisis */
  function placeExisting(list,isbn){
    const lieu=prefLieu(),rayon=prefRayon();
    if(pref.get('scanenvie',false)||(!lieu&&!rayon))return false;
    const mine=list.filter(b=>!b.envie);if(!mine.length)return false;
    const here=b=>(!lieu||b.lieu===lieu)&&(!rayon||b.rayon===rayon);
    const where=(l,r)=>[l,r].filter(Boolean).map(esc).join(' · ')||'—';
    const h=mine.find(here);
    if(h){noteScan(h.id);drawLast();if(navigator.vibrate)navigator.vibrate([40,60,40]);
      out(`<p class="isbnok">${ean?'✓ Code-barres lu :':'✓ ISBN lu :'} <b>${isbn}</b></p><p>Déjà rangé ici : <b translate="no">${where(h.lieu,h.rayon)}</b></p><p>Rien n'a changé.</p><ul class="books">${bookRow(h)}</ul><div class="formbar"><button type="button" class="ghostbtn" id="s-force">C'est un autre exemplaire, l'ajouter quand même</button></div>`);
      $('s-force').onclick=()=>found(isbn,true);return true}
    const b=mine[0],d=data[b.id],old={lieu:d.lieu,emplacement:d.emplacement};
    if(lieu)d.lieu=lieu;if(rayon)d.emplacement=rayon;noteScan(b.id);persist();drawLast();
    if(navigator.vibrate)navigator.vibrate(60);toast('Rangement mis à jour');
    const nb=byId.get(b.id)||b;
    out(`<p class="isbnok">${ean?'✓ Code-barres lu :':'✓ ISBN lu :'} <b>${isbn}</b></p><p>Ce livre était déjà dans la bibliothèque. Son rangement est mis à jour :</p><p><b translate="no">${where(old.lieu,old.emplacement)}</b> → <b translate="no">${where(d.lieu,d.emplacement)}</b></p><ul class="books">${bookRow(nb)}</ul><div class="formbar" style="flex-wrap:wrap;justify-content:flex-start"><button type="button" class="ghostbtn" id="s-moveundo">Annuler : remettre l'ancien rangement</button><button type="button" class="ghostbtn" id="s-force">C'est un autre exemplaire, l'ajouter</button></div>`);
    $('s-moveundo').onclick=()=>{const x=data[b.id];if(x){['lieu','emplacement'].forEach(k=>{if(old[k])x[k]=old[k];else delete x[k]});persist();drawLast()}toast('Ancien rangement remis');out('')};
    $('s-force').onclick=()=>{const x=data[b.id];if(x){['lieu','emplacement'].forEach(k=>{if(old[k])x[k]=old[k];else delete x[k]});persist();drawLast()}found(isbn,true)};
    return true}
  /* v9.0 : Ajout rapide → le code va dans la file d'attente, la recherche se fait en arrière-plan */
  function go(c){if(!($('s-quick')&&$('s-quick').checked))return found(c);
    if(scanQ().some(x=>x.code===c)){toast('Ce code est déjà en attente');return}
    const q=scanQ();q.push({code:c,ty,lib:lib.actif,lieu:prefLieu(),rayon:prefRayon(),envie:pref.get('scanenvie',false)?1:0,at:Date.now()});pref.set('scanq',q);
    pref.set('scanfail',pref.get('scanfail',[]).filter(x=>x.code!==c));
    if(navigator.vibrate)navigator.vibrate(50);
    out(`<p class="isbnok">${ean?'✓ Code-barres lu :':'✓ ISBN lu :'} <b>${esc(c)}</b></p><p class="note">Recherche en arrière-plan. Scannez le suivant.</p>`);
    drawQueue();scanWork()}
  async function found(isbn,force){
    busyIsbn=true;busyAt=Date.now();
    out(`<p class="isbnok">${ean?'✓ Code-barres lu :':'✓ ISBN lu :'} <b>${isbn}</b></p><p>${ean?'Recherche sur Internet…':'Recherche du livre sur Internet…'}</p>`);
    let info=ean?{isbn,type:ty}:{isbn};
    /* recherche limitée à 40 s ; une erreur ne doit jamais bloquer les lectures suivantes */
    if(navigator.onLine!==false){try{info=await within((ean?lookupEan(isbn,ty):lookupIsbn(isbn)).catch(()=>null),40000)||info}catch(e){}}
    if(ty==='bd'){info.type='bd';if(!info.genre)info.genre='Bande dessinée';const au=String(info.auteur||'').split(/\s*,\s*/).filter(Boolean);if(au.length>1&&!info.dessinateur){info.auteur=au[0];info.dessinateur=au.slice(1).join(', ')}}
    busyIsbn=false;
    const next=()=>{const c=scanQueue.shift();if(c&&$('s-out'))setTimeout(()=>handle(c),400)};
    if(!$('s-out')){scanQueue=[];return}
    const lieu=prefLieu(),rayon=prefRayon();
    if(pref.get('scanenvie',false))info.envie='1';else{if(lieu)info.lieu=lieu;if(rayon)info.emplacement=rayon}
    if(scanPhoto){info.couverture=scanPhoto;scanPhoto=null}
    const ok=!!info.titre;
    const same=ok&&!force?findSame(info):null;
    if(same){
      const fill=!same.isbn;
      out(`<p class="isbnok">${ean?'✓ Code-barres lu :':'✓ ISBN lu :'} <b>${isbn}</b></p><p><b>${bk?'Ce livre semble déjà':'Cet élément semble déjà'} ${same.envie?'dans votre liste d\'envies':'dans la bibliothèque'} :</b></p><ul class="books">${bookRow(same)}</ul>
        <div class="formbar" style="flex-wrap:wrap;justify-content:flex-start">${fill?`<button type="button" class="primary" id="s-fill">${ean?'C\'est le même : ajouter le code-barres à sa fiche':'C\'est le même livre : ajouter l\'ISBN à sa fiche'}${!same.envie&&!pref.get('scanenvie',false)&&(lieu||rayon)?' et le ranger ici':''}</button>`:''}<button type="button" class="ghostbtn" id="s-force2">${bk?'C\'est un autre livre ou un autre exemplaire, l\'ajouter':'C\'est un autre exemplaire, l\'ajouter quand même'}</button></div>`);
      if(navigator.vibrate)navigator.vibrate([60,80,60]);
      const f=$('s-fill');if(f)f.onclick=()=>{const d=data[same.id];noteScan(same.id);d.isbn=isbn;if(!same.envie&&!pref.get('scanenvie',false)){if(lieu)d.lieu=lieu;if(rayon)d.emplacement=rayon}['editeur','annee','pages','resume','couverture','collection','acteurs','duree','support','zone','plateforme','dessinateur'].forEach(k=>{if(!d[k]&&info[k])d[k]=info[k]});persist();toast('ISBN ajouté à la fiche');drawLast();
        out(`<p class="isbnok">✓ ISBN ajouté à la fiche de « ${esc(same.titre)} ».</p>${!same.envie&&(lieu||rayon)?`<p>Rangement : <b translate="no">${[d.lieu,d.emplacement].filter(Boolean).map(esc).join(' · ')}</b></p>`:''}<p class="note">Scannez le livre suivant.</p>`)};
      $('s-force2').onclick=()=>found(isbn,true);
      next();return}
    if($('s-quick')&&$('s-quick').checked&&ok){
      const id=newId();data[id]=Object.assign({dateAcq:today()},info);noteScan(id);persist();session.unshift(id);
      if(navigator.vibrate)navigator.vibrate(60);
      toast((info.envie?'Liste d\'envies : ':'Ajouté : ')+info.titre);
      drawSession();drawLast();
      out(`<p class="isbnok">${ean?'✓ Code-barres lu :':'✓ ISBN lu :'} <b>${isbn}</b></p><div class="found">${info.couverture?`<img src="${esc(info.couverture)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">`:''}<div><div class="t">${esc(info.titre)}</div><div class="a">${esc(info.auteur||'')}</div><p class="note">Ajouté. <a href="#modifier-${id}">Modifier la fiche</a>. Scannez le livre suivant.</p><button type="button" class="linkbtn" id="s-undo">Annuler cet ajout</button></div></div>`);
      $('s-undo').onclick=()=>{delete data[id];persist();const i=session.indexOf(id);if(i>=0)session.splice(i,1);drawSession();toast('Ajout annulé');out('')};
      next();return}
    if(!ok)info.titre='';
    scanQueue=[];draft=info;draftScan=true;stopCamera();
    if(!ok)toast(navigator.onLine===false?'Pas de connexion Internet : complétez la fiche à la main':bk?'Livre non trouvé par l\'ISBN : tapez le titre et cherchez':'Fiche non trouvée sur Internet : tapez le titre et cherchez');
    location.hash='ajouter';
  }
  /* Caméra en direct : une image toutes les 0,3 s, recadrée sur le cadre, lue par le téléphone (ZXing) */
  async function startCamera(quiet){
    const btn=$('cam-btn');
    try{
      if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw {name:'NotSupported'};
      camOn=true;$('cam').hidden=false;btn.textContent='Arrêter la caméra';
      if(!quiet)out('');
      camStream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}});
      if(!camOn){stopCamera();return}
      const v=$('cam-video');v.srcObject=camStream;await v.play().catch(()=>{});
      const track=camStream.getVideoTracks()[0];
      try{const caps=track.getCapabilities?track.getCapabilities():{};const adv={};
        if(caps.focusMode&&caps.focusMode.includes('continuous'))adv.focusMode='continuous';
        if(caps.zoom&&caps.zoom.max>=1.5)adv.zoom=Math.min(2,caps.zoom.max);
        if(Object.keys(adv).length)await track.applyConstraints({advanced:[adv]})}catch(e){}
      const c=document.createElement('canvas');
      /* image figée (caméra coupée par le téléphone, mise au point bloquée) : on relance la caméra toute seule */
      let sameSince=Date.now(),lastFocus=Date.now(),prevTick=Date.now();const rvfc=!!v.requestVideoFrameCallback;
      if(rvfc){const onF=()=>{sameSince=Date.now();if(camOn&&v.srcObject===camStream&&v.requestVideoFrameCallback)v.requestVideoFrameCallback(onF)};v.requestVideoFrameCallback(onF)}
      const tick=()=>{
        if(!camOn)return;
        const now0=Date.now();if(now0-prevTick>1500)sameSince=now0;prevTick=now0;
        if(v.paused)v.play().catch(()=>{});
        if(track.readyState==='ended'||(rvfc&&now0-sameSince>3000)){restartCamera();return}
        if(now0-lastFocus>6000&&now0-lastAt>6000){lastFocus=now0;try{const caps=track.getCapabilities?track.getCapabilities():{};if(caps.focusMode&&caps.focusMode.includes('continuous'))track.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{})}catch(e){}}
        const vw=v.videoWidth,vh=v.videoHeight;
        if(vw&&vh&&!decoding){
          decoding=true;
          /* zone visible du cadre (le cadre couvre 80 % de la largeur affichée) + marge */
          const sw=Math.round(vw*0.92),sh=Math.round(Math.min(vh,vw*0.85));const sx=Math.round((vw-sw)/2),sy=Math.round((vh-sh)/2);
          const k=Math.min(1,1280/sw);c.width=Math.round(sw*k);c.height=Math.round(sh*k);
          c.getContext('2d').drawImage(v,sx,sy,sw,sh,0,0,c.width,c.height);
          let code='';
          try{code=NATIVE&&Appli.decodeImage?Appli.decodeImage(c.toDataURL('image/jpeg',0.9).split(',')[1]):decodeCanvasJs(c)}catch(e){}
          decoding=false;
          if(code){const now=Date.now();
            if(!(code===lastCode&&now-lastAt<4000)){lastCode=code;lastAt=now;
              const cm=$('cam');if(cm){cm.classList.add('flash');setTimeout(()=>cm.classList.remove('flash'),300)}
              if(navigator.vibrate)navigator.vibrate(40);handle(code)}}
        }
        camTimer=setTimeout(tick,300);
      };
      tick();
    }catch(e){
      stopCamera();if($('cam'))$('cam').hidden=true;if(btn)btn.textContent='Lecture automatique par la caméra';
      const n=e&&e.name;
      out(`<p>${n==='NotAllowedError'||n==='SecurityError'?'L\'application n\'a pas l\'autorisation d\'utiliser la caméra. Autorisez-la dans Paramètres du téléphone, Applications, Ma Bibliothèque, Autorisations, Appareil photo.':n==='NotFoundError'?'Aucune caméra trouvée sur cet appareil.':'La caméra n\'a pas pu s\'ouvrir. Utilisez le bouton photo ou tapez le numéro ISBN.'}</p>`);
    }
  }
  /* relance discrète de la caméra (au plus une fois toutes les 3 s) */
  let restartAt=0;
  function restartCamera(){if(!camOn||!$('cam'))return;const n=Date.now();if(n-restartAt<3000){camTimer=setTimeout(()=>{if(camOn)restartCamera()},3000);return}restartAt=n;
    clearTimeout(camTimer);if(camStream){camStream.getTracks().forEach(t=>t.stop());camStream=null}decoding=false;startCamera(true)}
  window.__camRestart=restartCamera;
  if(!window.__camVis){window.__camVis=1;document.addEventListener('visibilitychange',()=>{if(!document.hidden&&camOn&&$('cam')&&window.__camRestart)window.__camRestart()})}
  $('cam-btn').onclick=()=>{if(camOn){stopCamera();$('cam').hidden=true;$('cam-btn').textContent='Lecture automatique par la caméra'}else startCamera()};
  $('s-back').onclick=()=>{stopCamera();if(prevView&&history.length>1)history.back();else location.hash='livres'};
  const inp=$('s-isbn');
  inp.addEventListener('input',e=>{const v=e.target.value;if(v.replace(/[^0-9X]/gi,'').length>=13&&isbnOk(v)){e.target.value='';handle(v)}});
  inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('s-go').click()}});
  inp.addEventListener('input',e=>{const v=e.target.value.replace(/\D/g,'');if(ean&&v.length===13&&eanOk(v)){e.target.value='';handle(v)}});
  $('s-go').onclick=()=>{const v=inp.value;if(!isbnOk(v)&&!eanOk(v)){out(ean?`<p>« ${esc(v)} » n'est pas un code-barres valide (13 chiffres).</p>`:`<p>« ${esc(v)} » n'est pas un ISBN valide (13 chiffres commençant par 978 ou 979, ou 10 chiffres).</p>`);return}inp.value='';handle(v)};
  addClears($('v-scan'));
  if(scanAgain){const c=scanAgain;scanAgain='';handle(c)}
}

/* ===== Présentation au premier lancement ===== */
const INTRO=[
 ['📚','Bienvenue dans Ma Bibliothèque','Rangez tous vos livres dans votre téléphone : titre, auteur, étagère, prêts… Tout reste sur votre téléphone, sans compte ni publicité.'],
 ['📷','Ajoutez un livre en une photo','Touchez « Scanner un livre » et photographiez le code-barres au dos : le titre, l\'auteur et la couverture sont retrouvés sur Internet.'],
 ['⭐','Suivez vos lectures','Marquez vos livres à lire, en cours ou lus, donnez une note, notez à qui vous les prêtez et gardez une liste d\'envies pour la librairie.'],
 ['💾','Vos livres en sécurité','Dans Réglages, activez la sauvegarde automatique : vos livres sont copiés dans votre Google Drive, Dropbox ou OneDrive, ou sur le téléphone. Gratuit, sans abonnement.']];
let introStep=0;
const introOpen=()=>!!$('intro')&&!$('intro').hidden;
function closeIntro(){const el=$('intro');if(el)el.hidden=true;pref.set('intro',1)}
function showIntro(force){
  if(!force&&pref.get('intro',0))return;
  introStep=0;let el=$('intro');
  if(!el){el=document.createElement('div');el.id='intro';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');document.body.appendChild(el)}
  const draw=()=>{const [ic,t,p]=INTRO[introStep];const last=introStep===INTRO.length-1;
    el.innerHTML=`<div class="intro-card"><div class="intro-ic" aria-hidden="true">${ic}</div><h2>${t}</h2><p>${esc(p)}</p>
     <div class="dots">${INTRO.map((_,i)=>`<i class="${i===introStep?'on':''}"></i>`).join('')}</div>
     <div class="formbar" style="justify-content:space-between"><button type="button" class="ghostbtn" id="intro-skip">${last?'Fermer':'Passer'}</button><button type="button" class="primary" id="intro-next">${last?'Commencer':'Suivant'}</button></div></div>`;
    $('intro-skip').onclick=closeIntro;$('intro-next').onclick=()=>{if(last)closeIntro();else{introStep++;draw()}}};
  el.hidden=false;draw();
}
function toast(t){let el=$('toast');if(!el){el=document.createElement('div');el.id='toast';el.setAttribute('role','status');document.body.appendChild(el)}el.textContent=t;el.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>el.hidden=true,3500)}

route();
showIntro(false);
(function verToast(){let el=$('toast');if(!el){el=document.createElement('div');el.id='toast';el.setAttribute('role','status');document.body.appendChild(el)}
  el.innerHTML=`<span>Version installée</span> : <b translate="no">${esc(appVer())}</b>`;el.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>el.hidden=true,5000)})();
if(syncLib()){syncSnap=snapOf(syncLib().livres);autSnapInit()}setTimeout(()=>syncPull(false),1200);setInterval(()=>{if(!document.hidden)syncPull(false)},120000);window.repriseAndroid=()=>syncPull(false);
setTimeout(()=>{try{purgeTrash()}catch(e){}},2500);setTimeout(()=>runCovers(false),4000);window.addEventListener('online',()=>runCovers(false));
})();
