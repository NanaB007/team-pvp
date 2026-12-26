/* Mise a jour a distance : un petit fichier (meta, bonus, nouveaux persos) pose par-dessus les donnees de l'appli.
   Ce sont seulement des donnees : jamais du code. Si une mise a jour bloque l'appli, elle est oubliee. */
const MAJ=(()=>{
  "use strict";
  const A=typeof Android!=="undefined"?Android:null;
  const lire=k=>{try{return (A&&A.lire?A.lire(k):localStorage.getItem(k))||""}catch{return ""}};
  const garder=(k,v)=>{try{A&&A.garder?A.garder(k,v):localStorage.setItem(k,v)}catch{}};
  const objet=x=>x&&typeof x==="object"&&!Array.isArray(x),IMG=/^[A-Za-z0-9+/=]+$/,CODE=/^[A-Za-z0-9_.-]+$/;
  const LIEN=/^https:\/\/github\.com\/NanaB007\/team-pvp-maj\/[\w./-]+$/;
  function analyser(texte){
    let m;try{m=JSON.parse(texte)}catch{return null}
    if(!objet(m)||m.format!==1||!Number.isSafeInteger(m.version))return null;
    if(!objet(m.meta)||!Array.isArray(m.paliers)||!objet(m.teams)||!objet(m.teams.top)||!Array.isArray(m.teams.top.releve))return null;
    m.persos=objet(m.persos)?m.persos:{};m.equip=Array.isArray(m.equip)?m.equip:[];m.pour=objet(m.pour)?m.pour:{};m.couleurs=objet(m.couleurs)?m.couleurs:{};
    m.images=objet(m.images)?m.images:{};
    for(const c in m.images)if(!CODE.test(c)||typeof m.images[c]!=="string"||!IMG.test(m.images[c]))delete m.images[c];
    for(const c in m.persos)if(!CODE.test(c)||!objet(m.persos[c])||typeof m.persos[c].n!=="string")return null;
    if(!objet(m.apk)||!Number.isSafeInteger(m.apk.code)||!LIEN.test(m.apk.lien||""))m.apk=null;
    return m;
  }
  const cles=l=>{const v={};return l.map(e=>{const k=e.k+"|"+e.g+"|"+e.i;v[k]=(v[k]||0)+1;return k+"|"+v[k]})};
  function poser(m){
    const D=DONNEES,neufs=Object.keys(m.persos).filter(c=>!D.persos[c]),K=cles(D.equip);
    Object.assign(D.persos,m.persos);D.meta=m.meta;D.paliers=m.paliers;D.teams=m.teams;D.version=m.version;D.date=m.date||D.date;
    if(neufs.length){const l=neufs.map(c=>new Set(m.pour[c]||[]));        // qui peut porter quoi : 1 case de plus par nouveau perso
      D.equip.forEach((e,i)=>{if(!e.p)return;let b=BigInt("0x"+e.p);for(const s of l)b=b<<1n|(s.has(K[i])?1n:0n);e.p=b.toString(16)})}
    const codes=Object.keys(D.persos),ou=new Map(K.map((k,i)=>[k,i]));
    for(const {pc,cle,...e} of m.equip){if(!e.k)continue;const s=pc&&new Set(pc);e.p=s?BigInt("0b1"+codes.map(c=>s.has(c)?1:0).join("")).toString(16):"";
      if(ou.has(cle))D.equip[ou.get(cle)]=e;else D.equip.push(e)}
  }
  let actif=null;const m=analyser(lire("maj")||"0");
  if(m&&m.version>(DONNEES.version||0)){
    const [v,n]=(lire("maj_essai")||"0 0").split(" ").map(Number);
    if(!(v===m.version&&n>=2)){garder("maj_essai",m.version+" "+(v===m.version?n+1:1));try{poser(m);actif=m}catch(e){garder("maj_essai",m.version+" 2");location.reload()}}
  }
  let bon=false;      // une erreur avant la fin du demarrage : on oublie cette mise a jour et on repart sur les donnees de l'appli
  if(actif)addEventListener("error",e=>{if(!bon&&e instanceof ErrorEvent){garder("maj_essai",actif.version+" 2");location.reload()}});
  return {
    image:x=>actif?.images[x]?"data:image/webp;base64,"+actif.images[x]:"",
    oublier(){if(!actif)return false;garder("maj_essai",actif.version+" 2");location.reload();return true},
    ok(){bon=true;if(actif)garder("maj_essai",actif.version+" 0")},
    apk:()=>{const a=analyser(lire("maj")||"0")?.apk;return a&&A&&A.version&&a.code>A.version()?a:null},
    /** texte recu -> "neuf" (a appliquer), "rien", ou "erreur" */
    recevoir(texte){
      const n=analyser(texte);if(!n)return "erreur";
      const avant=analyser(lire("maj")||"0");if(avant&&avant.version>n.version)return "rien";
      garder("maj",texte);const [v,k]=(lire("maj_essai")||"0 0").split(" ").map(Number);
      return n.version>(DONNEES.version||0)&&!(v===n.version&&k>=2)?"neuf":"rien";
    }
  };
})();
