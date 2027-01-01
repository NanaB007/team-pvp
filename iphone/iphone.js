"use strict";
/* Version iPhone : pas de bulle possible, donc on lit une video de l'ecran. Tout se passe dans le telephone, rien n'est envoye. */
const Web=(()=>{
  const F=1080,IOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1;
  const installee=matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
  const choix=Object.assign(document.createElement("input"),{type:"file",accept:"video/*,image/*",multiple:true,hidden:true});document.body.append(choix);
  const dessin=d=>{const t=document.createElement("template");t.innerHTML='<svg class="pas-image" viewBox="0 0 96 72" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+"</svg>";return t.content.firstChild};
  const FL='stroke="#e9c25a" stroke-width="4"';
  const IMG={
    centre:'<rect x="26" y="3" width="44" height="66" rx="9"/><path d="M38 9h20" opacity=".5"/><circle cx="41" cy="50" r="7"/><circle cx="41" cy="50" r="2.5" fill="#ff5c4d" stroke="#ff5c4d"/><path d="M52 44h9v12h-9z" opacity=".4"/><path '+FL+' d="M80 6v24m-7-7 7 8 7-8"/>',
    defile:'<rect x="26" y="3" width="44" height="66" rx="9"/><g opacity=".75"><path d="M33 16h7v9h-7zM44 16h7v9h-7zM55 16h7v9h-7zM33 31h7v9h-7zM44 31h7v9h-7zM55 31h7v9h-7zM33 46h7v9h-7zM44 46h7v9h-7zM55 46h7v9h-7z"/></g><path '+FL+' d="M82 58V20m-7 8 7-9 7 9"/>',
    stop:'<rect x="26" y="3" width="44" height="66" rx="9"/><rect x="32" y="9" width="13" height="8" rx="4" fill="#ff5c4d" stroke="#ff5c4d"/><path '+FL+' d="M6 13h16m-6-6 7 6-7 6"/><path d="M41 34h14v14H41z"/>',
    ici:'<rect x="12" y="14" width="72" height="44" rx="9"/><path d="m42 27 16 9-16 9z" fill="#e9c25a" stroke="#e9c25a"/>',
    partage:'<path d="M34 28h-8v36h44V28h-8"/><path '+FL+' d="M48 46V8m-10 9L48 7l10 10"/>',
    plus:'<rect x="22" y="10" width="52" height="52" rx="12"/><path '+FL+' d="M48 24v24M36 36h24"/>',
    logo:'<rect x="22" y="10" width="52" height="52" rx="12" fill="#e9c25a" stroke="#e9c25a"/><path d="M38 26h20M48 26v24" stroke="#16181d" stroke-width="6"/>'
  };
  const pas=l=>el("div","pas",l.map(([i,t,d],k)=>el("div","",dessin(IMG[i]),el("p","",el("b","",k+1+". "+t),d))));

  // ---- les ouvriers : ils regardent les images pendant que la page reste libre
  let equipe=null,echec=false;
  async function preparer(){
    if(equipe)return equipe;
    return equipe=(async()=>{
      const lire=async(f,t)=>{const r=await fetch(f);if(!r.ok)throw Error("Fichier manquant : "+f);return r[t]()};
      const [infos,im,wasm]=await Promise.all([lire("dessins.json","json"),lire("dessins.webp","blob"),lire("compare.wasm","arrayBuffer").catch(()=>null)]);
      const url=URL.createObjectURL(im),i=new Image();i.src=url;await i.decode();const c=document.createElement("canvas");c.width=i.naturalWidth;c.height=i.naturalHeight;const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(i,0,0);URL.revokeObjectURL(url);
      const o=x.getImageData(0,0,c.width,c.height).data;c.width=c.height=0;
      const n=Math.max(1,Math.min(3,(navigator.hardwareConcurrency||2)-1)),l=[];
      for(let k=0;k<n;k++){const w=new Worker("lecteur.js");await new Promise((ok,non)=>{w.onmessage=e=>e.data.t==="pret"?ok():non(Error(e.data.m));w.onerror=()=>non(Error("le lecteur ne démarre pas"));w.postMessage({t:"charger",infos,o:o.buffer,large:i.naturalWidth,wasm})});l.push(w)}
      return l;
    })().catch(e=>{equipe=null;throw e});
  }
  const liberer=async()=>{const l=await equipe;equipe=null;l?.forEach(w=>w.terminate())};
  /** Donne une image au premier ouvrier libre. */
  function atelier(l,surLu){
    const libres=[...l],attente=[];let enCours=0,vide=null;
    const rendre=w=>{enCours--;const a=attente.shift();if(a)a(w);else libres.push(w);if(!enCours&&vide)vide()};
    return {
      async donner(o,poids){const w=libres.pop()||await new Promise(ok=>attente.push(ok));enCours++;
        w.onerror=()=>rendre(w);w.onmessage=e=>{if(e.data.t==="lu"){Lecteur.noter(e.data.quoi,e.data.v,poids);surLu(e.data)}rendre(w)};w.postMessage({t:"image",o:o.buffer},[o.buffer])},
      fini:()=>enCours?new Promise(ok=>vide=ok):Promise.resolve()
    };
  }

  // ---- lire les fichiers
  const toile=document.createElement("canvas"),pinceau=toile.getContext("2d",{willReadFrequently:true});
  /** L'image en 1080 px de large. Un ecran couche n'est pas lu. */
  function pixels(src,l,h){if(!l||!h||l>h)return null;const H=Math.round(h*F/l);if(toile.width!==F||toile.height!==H){toile.width=F;toile.height=H}pinceau.imageSmoothingQuality="high";pinceau.drawImage(src,0,0,F,H);return pinceau.getImageData(0,0,F,H).data}
  function resume(o){const r=new Uint8Array(900),n=o.length/4,de=n*.3|0,p=(n*.62/900|0);for(let i=0;i<900;i++)r[i]=o[(de+i*p)*4+1];return r}
  const pareil=(a,b)=>{let d=0;for(let i=0;i<900;i++)d+=Math.abs(a[i]-b[i]);return d<900*2.2};
  const attendre=(e,n,ms)=>new Promise((ok,non)=>{const f=()=>{fin();ok()},g=()=>{fin();non(Error("vidéo illisible"))},t=setTimeout(g,ms),fin=()=>{clearTimeout(t);e.removeEventListener(n,f);e.removeEventListener("error",g)};e.addEventListener(n,f);e.addEventListener("error",g)});
  async function lireVideo(f,A,avance,stop){
    const v=document.createElement("video"),url=URL.createObjectURL(f);v.muted=true;v.playsInline=true;v.preload="auto";v.className="lecture";$("fiche").querySelector(".cadre-video")?.replaceChildren(v);
    try{
      const pret=attendre(v,"loadeddata",60000);v.src=url;v.load();v.play().then(()=>v.pause()).catch(()=>{});await pret;v.pause();
      const D=v.duration;if(!isFinite(D)||D<=0)throw Error("vidéo illisible");
      let avant=null,deux=0;
      for(let t=Math.min(.1,D/2);t<D&&!stop();t+=.3){
        if(Math.abs(v.currentTime-t)>.01){const s=attendre(v,"seeked",15000);v.currentTime=t;await s}
        const o=pixels(v,v.videoWidth,v.videoHeight);if(!o)throw Error("tiens l'iPhone droit, pas couché");
        const r=resume(o);if(avant&&pareil(r,avant)){if(++deux>1){avance(t/D);continue}}else deux=0;avant=r;
        await A.donner(o,1);avance(t/D);
      }
    }finally{v.removeAttribute("src");v.load();URL.revokeObjectURL(url)}
  }
  async function lirePhoto(f,A){const url=URL.createObjectURL(f),i=new Image();try{i.src=url;await i.decode();const o=pixels(i,i.naturalWidth,i.naturalHeight);if(o)await A.donner(o,2)}finally{URL.revokeObjectURL(url)}}
  let occupe=false;
  async function lire(fichiers){
    if(occupe||!fichiers.length)return;occupe=true;let arret=false,verrou=null;const soucis=[];
    const nb=el("div","compteur"),barre=el("i"),mot=el("p","gris","Je prépare la lecture…"),cadre=el("div","cadre-video"),d=$("fiche");
    const montrerNb=()=>{const c=Lecteur.compte();nb.replaceChildren(...[[c.persos,"persos"],[c.equips,"équipements"],c.teams&&[c.teams,"teams"]].filter(Boolean).map(([n,t])=>el("div","",el("b","",n),t)))};
    const garde=e=>e.preventDefault();d.addEventListener("cancel",garde);
    d.replaceChildren(el("h2","","Je lis ta vidéo"),mot,el("div","jauge",el("div","",barre)),nb,cadre,el("div","actions",clic(el("button","vide2","Arrêter ici"),e=>{arret=true;e.currentTarget.disabled=true})));barre.style.width="0%";if(!d.open)d.showModal();d.scrollTop=0;
    Lecteur.vider();montrerNb();
    try{
      try{verrou=await navigator.wakeLock?.request("screen")}catch{}
      const l=await preparer(),A=atelier(l,montrerNb);mot.textContent="Reste sur cette page. Ça peut prendre une minute.";
      for(let k=0;k<fichiers.length&&!arret;k++){const f=fichiers[k],av=x=>barre.style.width=Math.round((k+x)/fichiers.length*100)+"%";
        try{if(f.type.startsWith("video/")||/\.(mov|mp4|m4v|webm)$/i.test(f.name))await lireVideo(f,A,av,()=>arret);else await lirePhoto(f,A)}catch(e){soucis.push(e.message)}av(1)}
      await A.fini();const r=Lecteur.resultat();liberer();d.close();
      if(soucis.length&&!Object.keys(r.persos).length&&!Object.keys(r.equips).length&&!r.teams.length)return ouvrir(el("h2","","Je n'ai pas pu lire"),el("p","","Raison : "+soucis[0]+"."),el("p","gris","Refilme avec l'enregistrement d'écran de l'iPhone, puis réessaie."));
      await lecture(r);
    }catch(e){d.close();ouvrir(el("h2","","Je n'ai pas pu lire"),el("p","gris","Raison : "+(e?.message||"inconnue")+". Vérifie ta connexion, puis réessaie."))}
    finally{occupe=false;d.removeEventListener("cancel",garde);verrou?.release?.().catch(()=>{})}
  }
  choix.onchange=()=>{const l=[...choix.files];choix.value="";lire(l)};

  const OU={
    compte:["Scanner mes persos et mes équipements","Fais défiler tes listes","Dans Équipe, touche un perso, puis fais défiler doucement. Pareil pour les équipements."],
    team:["Scanner une team","Ouvre le profil du joueur","Il faut voir « Équipe actuelle » avec ses 6 persos. Reste 2 secondes."],
    joueurs:["Scanner des joueurs","Ouvre des joueurs du classement","Pour chacun, reste 2 secondes sur « Équipe actuelle ». Une seule vidéo suffit."]
  };
  return {
    demander(k){const [t,a,b]=OU[k];preparer().catch(()=>{});
      ouvrir(el("h2","",t),el("p","gris","Une seule vidéo de ton écran suffit. Elle reste dans ton téléphone."),
        pas([["centre","Lance l'enregistrement","Glisse depuis le coin en haut à droite, puis touche le rond."],["defile",a,b],["stop","Arrête","Touche le signal rouge, en haut."],["ici","Reviens ici","Touche le bouton doré."]]),
        el("div","actions",clic(el("button","plein","Choisir ma vidéo"),()=>choix.click())),
        el("details","",el("summary","","Je ne vois pas ce rond"),el("p","gris","Ouvre le Centre de contrôle, touche + en haut à gauche, puis « Ajouter une commande », et choisis « Enregistrement de l'écran ».")))},
    async partager(t){try{if(navigator.share)await navigator.share({text:t});else await navigator.clipboard.writeText(t)}catch(e){if(e.name!=="AbortError")try{await navigator.clipboard.writeText(t)}catch{}}},
    lire,
    demarrer(){
      navigator.storage?.persist?.().catch(()=>{});
      if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
      if(IOS&&!installee&&!Object.keys(MOI.persos).length&&!$("fiche").open)
        ouvrir(el("h2","","Installe-la d'abord"),el("p","gris","C'est gratuit, et ça prend 10 secondes. Sans ça, Safari peut effacer tes persos."),
          pas([["partage","Touche Partager","Le carré avec une flèche, dans Safari. Il peut être caché derrière « ••• »."],["plus","« Sur l'écran d'accueil »","Descends un peu dans la liste, puis touche « Ajouter »."],["logo","Ouvre Team PvP","Depuis ton écran d'accueil, comme une vraie appli."]]));
    }
  };
})();
addEventListener("load",()=>setTimeout(Web.demarrer,300));
