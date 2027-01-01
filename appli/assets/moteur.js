// Le cerveau du bot, version telephone. Memes regles que regles_pvp.py et conseils.py (verifie : memes teams).
"use strict";
const Moteur=(()=>{
const D=DONNEES,P=D.persos,CODES=Object.keys(P);
const LL_LEGEND=.10,COULEURS=.09,ROLES_=.01,RECENT=.5,TAG_COMMUN=.12,CANDIDATS=70,FINALISTES=80,ZENKAI_PERSO=.03,
 RESONANCE=.025,RESONANCE_LEADER=.15,DIVISEUR=5,MAXI=.40,META={Z:.45,S:.35,A:.20},
 RARETE={HERO:.8,EXTREME:.9,SPARKING:1.0,LL:1.15,LEGEND:1.4,ULTRA:1.4},
 PAS_TAG=new Set(["m","f","typephysique","typeenergie","typedefense","typeassistance"]),
 TYPES=["Type physique","Type énergie","Type défense","Type assistance"];
/* En PvP on arrive avec 6 persos et on en choisit 3 selon l'adversaire : un banc qui sait se battre compte (BANC),
   et il faut une reponse a chaque couleur (POIDS_COULEUR, AVANTAGE). Regle d'apres les 8 teams relevees. */
const BANC=.41,POIDS_COULEUR=.21,BOOST=1.35,AVANTAGE=1.5,JOUABLE=.7,BAT={rouge:"jaune",jaune:"violet",violet:"vert",vert:"bleu",bleu:"rouge"},ENNEMIS=Object.keys(BAT);
const AFF={};const affinites=(cs,iv)=>AFF[cs+(iv||"")]??=ENNEMIS.map(e=>Math.max(iv?1:0,...cs.map(x=>BAT[x]===e?AVANTAGE:BAT[e]===x?1/AVANTAGE:1)));
/* Deux facons de jouer, vues chez les meilleurs joueurs (21 teams relevees en decembre 2026) : 14 ont 6 persos equipes, donc jouables,
   6 ont un banc de SOUTIEN, sans aucun equipement, choisi seulement pour ses boosts (1 entre les deux). On note les deux et on garde la meilleure.
   SOUTIEN = ce que vaut un trio booste au maximum, sans remplacant. Regle sur les vraies teams : au-dessus de 1.25, tout devient soutien. */
const SOUTIEN=1.2;
let soutien=false,       // facon de jouer de la derniere team notee
 STYLE="";              // "s" ou "j" : le joueur veut un banc de soutien, ou 6 persos jouables ; vide = le meilleur des deux
/** w = force de chacun des 6 avec ses boosts, les 3 premiers sont les combattants ; aff = leurs affinites ; ex = malus d'un banc HERO ou EXTREME qui devrait se battre. */
function noteTeam(w,aff,ex=1){
  const f=w[0]+w[1]+w[2],s=f+BANC*(w[3]+w[4]+w[5]);let m=0,q=0;
  for(let e=0;e<5;e++){let a=0,b=0,c=0;for(let k=0;k<6;k++){const v=w[k]*aff[k][e];if(k<3)q+=v;if(v>a){c=b;b=a;a=v}else if(v>b){c=b;b=v}else if(v>c)c=v}m+=a+b+c}
  const six=((1-POIDS_COULEUR)*s+POIDS_COULEUR*m/5)*ex,trois=SOUTIEN*((1-POIDS_COULEUR)*f+POIDS_COULEUR*q/5)*ex;
  soutien=STYLE?STYLE==="s":trois>six;return soutien?trois:six;
}
/* Paliers officiels des combats classes : ils suivent l'utilisation. C = tres joue (donc fort, sans bonus) ... Z = tres peu joue (faible, gros bonus).
   JOUE = force que montre l'utilisation ; le bonus, lui, est compte par effetPalier. Regle sur le Top 20 officiel (joueurs Diamant 7 et plus) :
   le bon perso passe devant 84 fois sur 100, contre 61 avant. TOP20 : ces persos comptent encore plus. */
const JOUE={"Exclusivité":1.5,FESTIVAL:1,"FESTIVAL 2":1,C:1.6,B:1.1,A:.9,S:.75,Z:.6},JOUE_INCONNU=.8,TIER_LIST=.32,TOP20=D.teams.top20||[];
/* FORCE : place du perso dans 5 classements (0 a 1), le plus fiable compte le plus : utilisation officielle (24/12), classement PvP japonais (30/12),
   teams du haut du classement depuis le 23/12, saison d'avant, createurs. Calcul : donnees/force.py. Chaque team sert a verifier les autres. */
const FORCE=D.teams.force||{},POIDS_FORCE=.8,EXPO_JOUE=.5;
/* JOUABLE pour de vrai ? De gros boosts ne suffisent pas : il faut que le perso sache se battre. PREUVE (donnees/force.py) dit ce qu'on a vu :
   o = rang dans le Top 20 officiel (il ne compte que les persos mis au combat), a = la saison d'avant, j = classement japonais, v = fois vu en combat, b = fois vu au banc.
   Niveau 3 = au moins 2 preuves DIFFERENTES, 2 = une seule, 1 = peu vu, 0 = rien. Une seule preuve ne suffit pas : le duo Goku & Vegeta Bleu (10e du Top 20, mais vu dans
   aucune team) a decu en vrai match le 01/01/2027. Verifie sur 21 teams du haut du classement, chacune retiree de ses propres preuves : 55 combattants sur 63 ont le niveau 3. */
const PREUVE=D.teams.preuve||{},POIDS_PREUVE=[.8,.87,.95,1],PART_ZENKAI=.4;
/* TERRAIN : ce que de vrais matchs ont montre (donnees/equipes_meta.json). -1 = decevant en combat. MOI.avis : pareil, mais l'avis du joueur, et il passe avant. */
const TERRAIN=D.teams.terrain||{},POIDS_AVIS={"-1":.55,1:1.1},POIDS_TERRAIN=.7;let AVIS={};
/* AMI : match entre amis. L'aide du jeu cite les bonus de palier pour les combats classes, les combats au tresor et l'arene a 3, jamais pour les combats d'amis. */
let AMI=false;const regler=m=>{AVIS=m?.avis||{};AMI=m?.mode==="ami"};
const avisDe=c=>AVIS[c]||TERRAIN[c]?.n||0,poidsAvis=c=>POIDS_AVIS[AVIS[c]]||(TERRAIN[c]?.n<0?POIDS_TERRAIN:1);
/* Un perso qui vient de recevoir son equipement exclusif passe une saison en palier C, meme peu joue (regle officielle, dblegends.net/news/5937).
   Palier C + exclusif + aucun classement : on ne peut pas dire qu'il est tres joue. */
const JOUE_REGLE=1.2,parRegle=c=>{const p=PREUVE[c]||{};return D.paliers[0][c]==="C"&&!!EXCLU[c]&&!p.o&&!p.a&&!p.j&&!p.v};
/** Combien de preuves DIFFERENTES : Top 20 officiel, classement japonais, vu par plusieurs joueurs classes (et vu souvent compte double). */
const sources=c=>{const p=PREUVE[c]||{};return (p.o||p.a?1:0)+(p.j?1:0)+(p.v>=2?1:0)+(p.v>=4?1:0)};
const niveauPreuve=c=>{const p=PREUVE[c]||{},t=D.paliers[0][c],s=sources(c);return faibleRarete(P[c])?0:s>1?3:s?2:p.v||p.b||t==="B"||t==="C"||t==="Exclusivité"?1:0};
/** Les classements montrent le perso AVEC son Zenkai : sans lui, il ne garde qu'une part de sa reputation. */
const eveil=(c,zk)=>P[c].zk?PART_ZENKAI+(1-PART_ZENKAI)*Math.min(zk||0,7)/7:1;
/** Nom court, lisible sur une petite carte : « Super Saiyan 4 Son Goku & Vegeta » -> « Goku & Vegeta SS4 ». */
function nomCourt(n){
  const F=[["Super Saiyan divin SS évolué","Bleu évolué"],["Super Saiyan divin SS Kaioken","Bleu Kaioken"],["Super Saiyan divin SS","Bleu"],["Super Saiyan divin","Divin"],["Super Saiyan Rosé","Rosé"],["Super Saiyan légendaire","SS légendaire"],["Super Saiyan 4 ultra puissance max","SS4 max"],["Super Saiyan 4","SS4"],["Super Saiyan 3","SS3"],["Super Saiyan 2","SS2"],["Super Saiyan","SS"]];
  n=n.replace(/Son (Goku|Gohan|Goten)/g,"$1");
  const prend=t=>{const x=F.find(([a])=>t.startsWith(a+" "));return x?[x[1],t.slice(x[0].length+1)]:[null,t]},pose=(t,q)=>{const m=q.match(/^(.*?)(\s*[(:].*)?$/);return m[1]+" "+t+(m[2]||"")};
  let [a,q]=prend(n);if(!a)return n.replace("Super Saiyan divin","Divin").replace("Super Saiyan","SS");
  if(q.startsWith("- "))return n.replace(/^.*Super méchant /,"")+" "+a;
  if(q.startsWith("& ")){const [b,z]=prend(q.slice(2)),d=z.split(" & ");return b&&d.length===2?d[0]+" "+a+" & "+pose(b,d[1]):n}
  return pose(a,q);
}
for(const c in P){P[c].long=P[c].n;P[c].n=nomCourt(P[c].n)}
/* Sous 5 etoiles, un perso perd des bonus. 62 des 63 combattants vus chez les meilleurs joueurs ont 5 etoiles ou plus, aucun moins de 3. */
const peuEtoiles=e=>e>=5?1:e>=3?.95:e===2?.82:.72;
/** Niveau de la capacite Z : II a 3 etoiles, III a 6, IV a 7 (annonce officielle dblegends.net/news/5922). */
const PALIERS_Z=[3,6,7],niveauZ=e=>PALIERS_Z.filter(x=>e>=x).length;
const zenkaiDe=(c,r)=>r&&P[c].zz.length?P[c].zz[r>=7?3:r>=5?2:r>=3?1:0]:[];
const idMax=Math.max(1,...CODES.map(c=>P[c].id<9000?P[c].id:0));
const rond=(x,n=1)=>{const k=10**n;return Math.round(x*k)/k};
const simple=t=>t.normalize("NFD").replace(/[^A-Za-z0-9+]/g,"").toLowerCase();

function boostsDe(c,etoiles){const z=P[c].z;return z.length?z[Math.min(niveauZ(etoiles),z.length-1)]:[]}
function touche(b,i){
  const r=b.ou.map(([s,n])=>s==="attribut"?i.cs.includes(n):s==="rarete"?simple(i.r)===n:i.ts.has(n));
  return b.tous?r.every(Boolean):r.some(Boolean);
}
function gain(z,i,tout){let t=0;for(const b of z)if((tout&&!b.zk)||touche(b,i))for(const s in b.stats)t+=b.stats[s]*(i.pt[s]??.05);return t}
const INFO={};
function info(c){return INFO[c]??={...P[c],ts:new Set(P[c].ts),roles:P[c].t.filter(t=>TYPES.includes(t))}}

/* FESTIVAL : un tres gros bonus (+200 % de degats) donne a 2 vieux persos. A .7, il mettait Goku (Mini) leader de 11 petits comptes sur 12 :
   il a decu en vrai match le 01/01/2027. Une seule vraie team classee le joue. */
const FESTIVAL=.5;
function effetPalier(p,r,e,zk){
  const b=D.paliers[1][p];if(!b||AMI)return 1;const [d,g]=b[zk?1:0];let x=(1+d/300)*(1+g/200);
  return x**(p.startsWith("FESTIVAL")?FESTIVAL:.3);      // le bonus LL du palier Exclusivite a ete retire du jeu le 23/12/2026
}
const reputation=(c,zk)=>{const j=parRegle(c)?JOUE_REGLE:AMI&&/^FEST/.test(D.paliers[0][c])?JOUE_INCONNU:JOUE[D.paliers[0][c]]??JOUE_INCONNU,v=eveil(c,zk);return (j>1?1+(j-1)*v:j)**EXPO_JOUE*(1+POIDS_FORCE*(FORCE[c]||0)*v)*POIDS_PREUVE[niveauPreuve(c)]};
function preparer(compte){if(compte.avis||compte.mode)regler(compte);
  const I={};
  for(const c in compte.persos){
    if(!P[c])continue;
    const [e,zk]=compte.persos[c],i=info(c),m=D.meta[c],force=Math.max(P[c].f[Math.min(e||0,14)],1);
    I[c]={...i,code:c,e:e||0,zenkai:zk||0,meta:m,zz:[...boostsDe(c,e||0),...zenkaiDe(c,zk)],
      valeur:force*(RARETE[i.r]||1)*(1+(META[m]||0)*TIER_LIST)*reputation(c,zk)*(1+RECENT*Math.min(i.id/idMax,1)**3)*(1+ZENKAI_PERSO*(zk||0))*peuEtoiles(e||0)*partExclu(c,compte)*effetPalier(D.paliers[0][c],i.r,e||0,zk)*poidsAvis(c)};
  }
  return I;
}
/* Equipements. Un bonus « de base » s'ajoute aux boosts de la team (il se dilue) ; un bonus « pur » multiplie le tout : il vaut 2 a 3 fois plus.
   Les conditions (« par Saiyan », « si 3 Saga des films »...) sont comptees sur la vraie team. Poids des degats, du ki, etc. : estimations. */
const DILUE=2,DILUE_GARDE=1.5,BOOST_MOYEN={vie:.1,ap:1.2,ae:.9,dp:.9,de:.7};
/* Pierres d'un equipement : v = verte (faible), j = doree (forte), r = rouge (le maximum), n = case fermee. Part du maximum :
   rang S = 80 %, Z = 90 %, Z+ = 95 % du maximum en moyenne. Pas lues : on prend la valeur moyenne. */
const PIERRE={v:.7,j:.9,r:.98,n:0},AVEC=new WeakMap();
function avecPierres(e,p){
  if(!p||!/^[vjrn]+$/.test(p))return e;let m=AVEC.get(e);if(!m)AVEC.set(e,m={});
  return m[p]??={...e,x:(e.x||[]).map(x=>{const g=p[(x.q||1)-1]||p[p.length-1];return g==="n"?{...x,v:0}:x.h?{...x,v:Math.max(2*x.v-x.h,x.h*PIERRE[g])}:x})};
}
const etat=p=>p?[...p].reduce((s,g)=>s+({v:.72,j:.92,r:1,n:0})[g],0)/p.length:.8;
const a1=(i,tags)=>tags.some(g=>g.every(t=>i.ts.has(t)||i.cs.includes(t)));
/** Combien de fois l'effet compte pour le perso k. team = fiches, les 3 premieres combattent. */
function fois(x,k,team){
  if(!x.c||x.c==="meme")return 1;
  if(x.c==="moi")return a1(team[k],x.t)?1:0;
  let nb=0;const n=Math.min(x.m?6:3,team.length);for(let j=0;j<n;j++)if(!(x.a&&j===k)&&a1(team[j],x.t))nb++;
  return x.c==="par"?nb:nb>=(x.n||1)?1:0;
}
/** Ce que l'equipement ajoute a la force (meme unite que les boosts : 0.5 = +50 % de la force de base). B = boosts recus par stat (1 = +100 %).
    Poids regles sur les vraies listes « Recommande » du jeu (equipements des meilleurs joueurs). */
const EQ={BASE:1.7,DEF:.5,VIE:2,SPE:.35,ULT:.15,REG:1,KI:.2,CRI:.15,SI:1};
function apport(e,k,team,B){
  const p=team[k].pt,att=p.ap+p.ae,A=p.ap*(1+B.ap)+p.ae*(1+B.ae),F=(p.dp*(1+B.dp)+p.de*(1+B.de))*EQ.DEF;let s=0,choix=null;
  for(const x of e.x||[]){const f=fois(x,k,team);if(!f)continue;const v=x.v*f/100*(x.c&&x.c!=="meme"?EQ.SI:1);let a=0;
    for(const t of x.s){
      if(t==="ap"||t==="ae")a+=p[t]*v*(x.b?EQ.BASE:1+B[t]);
      else if(t==="dp"||t==="de")a+=EQ.DEF*p[t]*v*(x.b?EQ.BASE:1+B[t]);
      else if(t==="vie")a+=EQ.VIE*p.vie*v*(x.b?1:1+B.vie);
      else if(t==="inf")a+=A*v/(1+DILUE);
      else if(t==="ip")a+=p.ap*(1+B.ap)*v/(1+DILUE);
      else if(t==="ie")a+=p.ae*(1+B.ae)*v/(1+DILUE);
      else if(t==="spe")a+=A*v*EQ.SPE;
      else if(t==="ult")a+=A*v*EQ.ULT;
      else if(t==="garde")a+=F*v/(1+DILUE_GARDE);
      else if(t==="ki")a+=att*v*EQ.KI;else if(t==="cri")a+=A*v*EQ.CRI;else if(t==="reg")a+=p.vie*v*EQ.REG;
    }
    if(x.on)((choix??={})[x.q]??={n:x.on,v:[]}).v[x.o]=(choix[x.q].v[x.o]||0)+a;else s+=a}
  // case a choix (« ou ») : chaque choix compte deja pour sa part ; on peut la relancer jusqu'a avoir le meilleur
  if(choix)for(const q in choix){const c=choix[q],l=c.v.filter(z=>z);s+=.4*l.reduce((a,b)=>a+b,0)+.6*c.n*Math.max(0,...l)}
  return s;
}
/** Boosts recus par stat, pour le perso k. */
function boostsRecus(team,k){const B={vie:0,ap:0,ae:0,dp:0,de:0};
  team.forEach((d,j)=>{for(const b of d.zz)if(((k===0||j===0)&&!b.zk)||touche(b,team[k]))for(const s in b.stats)if(s in B)B[s]+=b.stats[s]/100});return B}
const conditions=(e,k,team)=>{const l=(e.x||[]).filter(x=>x.c&&x.c!=="meme");return {total:l.length,ok:l.filter(x=>fois(x,k,team)>0).length}};
const noteEquip=(n,p)=>rond(n[p.ro][0]+n[p.ro][1]*p.ph);
const PORTE={};                                            // equipement -> persos qui peuvent le porter
function peut(e,c){
  if(!e.p)return true;
  const b=PORTE[e.p]??=[...e.p].map(h=>parseInt(h,16).toString(2).padStart(4,"0")).join("").replace(/^0*1/,"");
  return b[INDEX[c]]==="1";
}
const INDEX=Object.fromEntries(CODES.map((c,k)=>[c,k])),PAR_NOM={};
/* Un equipement normal et sa version eveillee ont le meme nom et la meme image, mais pas les memes effets : chacun a sa cle ("+" = eveille).
   Deux equipements differents peuvent aussi porter le meme nom : l'image les separe. */
{const vus={};for(const e of D.equip){const ev=/^éveillé/.test(e.g),i=e.i.replace(/\.\w+$/,"");if(!ev){const k=e.k;if(vus[k]&&vus[k]!==i)e.k=k+"~"+i;else vus[k]=i}}
const parImage={};for(const e of D.equip)if(!/^éveillé/.test(e.g))parImage[e.i]??=e.k;
for(const e of D.equip)if(/^éveillé/.test(e.g)){e.k=(parImage[e.i]||e.k)+"+";e.nom+=" (éveillé)"}}
for(const e of D.equip)(PAR_NOM[e.k]??=[]).push(e);
/* Equipements EXCLUSIFS : 1 ou 2 porteurs, et de quoi remettre un vieux perso au niveau des nouveaux (+18 a +160 %). Ceux qui jouent ce perso l'ont :
   sa force mesuree (paliers, classements) le compte deja. Donc, porte, il vaut un bon equipement normal ; absent, le perso perd ce qu'il apporte.
   Le jeu ne montre que les equipements que le perso ouvert peut porter : absent du sac ne veut pas dire absent du compte, on demande au joueur (compte.sans). */
const EXCLU={},EXCLU_MINI=.18,EXCLU_PORTE=.3,EXCLU_NORMAL=.13;
for(const e of D.equip){if(!e.p)continue;let n=-1;for(const h of e.p)for(let v=parseInt(h,16);v;v&=v-1)n++;if(n>2)continue;
  for(const c of CODES)if(peut(e,c)){const i={...info(c),zz:[]},g=apport(e,0,[i],BOOST_MOYEN)/(1+Object.keys(BOOST_MOYEN).reduce((t,x)=>t+i.pt[x]*BOOST_MOYEN[x],0));if(g<EXCLU_MINI)continue;
    const o=EXCLU[c]??={g:0,l:{}};o.l[e.k]=Math.max(o.l[e.k]||0,g);if(g>o.g)Object.assign(o,{g,k:e.k,nom:e.nom,image:e.i,ou:e.ou})}}
/** Son exclusif : "oui" (dans le sac), "non" (le joueur ne l'a pas), "?" (on ne sait pas), "" (il n'en a pas besoin). */
const etatExclu=(c,compte)=>!EXCLU[c]?"":(compte.sac||[]).some(s=>s.k in EXCLU[c].l)?"oui":compte.sans?.[c]?"non":"?";
function partExclu(c,compte){const x=EXCLU[c],e=etatExclu(c,compte);if(!x||e==="?")return 1;
  const g=e==="non"?0:Math.max(...(compte.sac||[]).map(s=>x.l[s.k]||0));return (1+Math.max(g,EXCLU_NORMAL))/(1+x.g)}
/** Ce qu'un equipement ajoute au calcul : un exclusif est plafonne, sinon il compterait deux fois. */
const compteEq=(c,k,h)=>EXCLU[c]&&k in EXCLU[c].l?Math.min(h,EXCLU_PORTE):h;
const RECOS={},SITE={},EPROUVES=new Set();
/** Coup de pouce au classement : equipement conseille pour ce perso par un site, ou choisi par le jeu pour un autre perso. */
const appui=(c,k)=>SITE[c]?.includes(k)?1.3:EPROUVES.has(k)?1.12:1;
/** Place d'un equipement dans la liste « Recommande » du jeu pour ce perso : 1 = premier, 0 = pas dedans. */
const placeReco=(compte,c,k)=>{const l=compte?.recp?.[c]||RECOS[c];return l?l.indexOf(k)+1:0};
/** Le jeu calcule ses recommandes avec les equipements des meilleurs joueurs : ils passent donc avant tout, dans leur ordre. */
const rangEquip=e=>e.reco?(1-.08*(e.reco-1))*etat(e.p):0;
const mieuxEquip=(a,b)=>(a.reco?0:1)-(b.reco?0:1)||rangEquip(b)-rangEquip(a);
/** Un HERO ou EXTREME ne se bat pas en PvP : il n'a sa place au banc que si son boost touche les 3 combattants. */
const faibleRarete=i=>["HERO","EXTREME"].includes(i.r),MALUS_EX=.6,PREFERE_SP=.97;
const aide1=(z,i)=>gain(z,i,false)>0;

function equipPossibles(codes,sac,compte){
  const out={};
  for(const c of codes)out[c]=sac.map((s,k)=>({s,k})).filter(({s})=>(PAR_NOM[s.k]||[]).some(e=>peut(e,c)))
    .map(({s,k})=>({e:avecPierres(PAR_NOM[s.k][0],s.p),p:s.p,nom:s.nom,ident:k,k:s.k,reco:placeReco(compte,c,s.k)}));
  return out;
}
/** Partage les equipements entre les combattants. fiches = la team (3 combattants d'abord) ; Bs = boosts par combattant, ou la moyenne. */
function partager(trio,eq,V,fiches,Bs,pris=new Set()){
  const g={},noms={},cles={},tout=[];
  for(const c of trio){g[c]=0;noms[c]=[];cles[c]=new Set();const k=trio.indexOf(c);for(const x of eq[c]||[]){const h=apport(x.e,k,fiches,Bs?Bs[k]:BOOST_MOYEN);if(h>0||x.reco)tout.push({c,v:h*V[c]*appui(c,x.k),...x,g:h})}}
  tout.sort((a,b)=>mieuxEquip(a,b)||b.v-a.v||(b.c<a.c?-1:b.c>a.c?1:0)||b.g-a.g||(b.nom<a.nom?-1:1));
  for(const x of tout)if(!pris.has(x.ident)&&noms[x.c].length<3&&!cles[x.c].has(x.k)){
    pris.add(x.ident);cles[x.c].add(x.k);const b=(PAR_NOM[x.k]||[])[0];noms[x.c].push({nom:b?b.nom:x.nom,image:b?b.i:"",k:x.k,g:x.g,reco:x.reco,site:!!SITE[x.c]?.includes(x.k),p:x.p||"",gm:x.p&&b?apport(avecPierres(b,"rrr"),trio.indexOf(x.c),fiches,Bs?Bs[trio.indexOf(x.c)]:BOOST_MOYEN):0,...conditions(x.e,trio.indexOf(x.c),fiches)});g[x.c]+=compteEq(x.c,x.k,x.g)}
  return [g,noms];
}
function utilesDe(I){const u=new Set();for(const c in I)for(const b of I[c].zz)for(const [s,n] of b.ou)if(s==="tag"&&!PAS_TAG.has(n))u.add(n);return u}

/** opt = {deja:[[c,c,c]...] trios a ne pas refaire, commun: nombre de combattants en commun permis, avec: perso oblige de combattre}. */
function meilleure(compte,opt){
  const I=preparer(compte),tri=Object.keys(I).sort((a,b)=>I[b].valeur-I[a].valeur),n=tri.length;
  if(n<6)return null;
  const U=utilesDe(I),tags=tri.map(c=>new Set([...I[c].ts].filter(t=>U.has(t)))),V=tri.map(c=>I[c].valeur);
  const G=new Float64Array(n*n),T=new Float64Array(n*n);
  for(let a=0;a<n;a++){const d=I[tri[a]];
    for(let b=0;b<n;b++){const i=I[tri[b]];G[a*n+b]=BOOST*gain(d.zz,i,false)/100;T[a*n+b]=BOOST*gain(d.zz,i,true)/100}}
  const valeur=Object.fromEntries(tri.map(c=>[c,I[c].valeur])),eq=equipPossibles(tri,compte.sac||[],compte);
  const E=tri.map(c=>partager([c],eq,valeur,[I[c]])[0][c]),ultra=tri.map(c=>I[c].u?1:0),rare=tri.map(c=>faibleRarete(I[c]));
  let cand=tri.map((c,k)=>k).filter(k=>!["HERO","EXTREME"].includes(I[tri[k]].r));if(cand.length<3)cand=tri.map((c,k)=>k);
  cand=cand.slice(0,CANDIDATS);
  const deja=(opt?.deja||[]).map(t=>new Set(t.map(c=>tri.indexOf(c)))),commun=opt?.commun??1,avec=opt?.avec?tri.indexOf(opt.avec):-1;
  if(opt?.avec&&avec<0)return null;if(avec>=0&&!cand.includes(avec))cand.push(avec);
  const permis=(a,b,c)=>(avec<0||a===avec||b===avec||c===avec)&&deja.every(s=>s.has(a)+s.has(b)+s.has(c)<=commun);
  const m=cand.length;
  const B=new Map(),cle=(a,b,c)=>{const s=[a,b,c].sort((x,y)=>x-y);return s[0]*1e6+s[1]*1e3+s[2]};
  function bonus(a,b,c){
    const k=cle(a,b,c);let v=B.get(k);if(v!==undefined)return v;
    const i=[I[tri[a]],I[tri[b]],I[tri[c]]];v=1;
    if(i.some(x=>x.r==="LL"||x.r==="LEGEND"))v+=LL_LEGEND;
    v+=COULEURS*(new Set(i.map(x=>x.c)).size-1)+ROLES_*Math.max(new Set(i.flatMap(x=>x.roles)).size-1,0);
    for(const t of tags[a])if(tags[b].has(t)&&tags[c].has(t)){v+=TAG_COMMUN;break}
    B.set(k,v);return v;
  }
  let fin=[];
  for(const L of cand){
    const local=[];
    for(let p=0;p<m;p++){const X=cand[p];if(X===L)continue;
      for(let q=p+1;q<m;q++){const Y=cand[q];if(Y===L||!permis(L,X,Y))continue;
        let b1=-1/0,b2=-1/0,b3=-1/0,ded=0;
        for(let d=0;d<n;d++){
          const w=d===L?V[X]*T[L*n+X]+V[Y]*T[L*n+Y]+V[L]*T[L*n+L]:V[X]*G[d*n+X]+V[Y]*G[d*n+Y]+V[L]*T[d*n+L];
          if(d===L||d===X||d===Y)ded+=w;else if(w>b3){if(w>b1){b3=b2;b2=b1;b1=w}else if(w>b2){b3=b2;b2=w}else b3=w}
        }
        local.push([(V[X]*(1+E[X])+V[Y]*(1+E[Y])+V[L]*(1+E[L]+RESONANCE_LEADER*ultra[L])+ded+b1+b2+b3)*bonus(L,X,Y),L,X,Y]);
      }}
    local.sort((a,b)=>b[0]-a[0]);fin.push(...local.slice(0,FINALISTES));
  }
  if(!fin.length)return null;fin.sort((a,b)=>b[0]-a[0]);
  let top=null;
  for(const [,L,x,y] of fin.slice(0,FINALISTES)){
    const trio=[L,x,y],[g]=partager(trio.map(k=>tri[k]),eq,valeur,trio.map(k=>I[tri[k]]));
    const ap=tri.map((_,d)=>d===L?V[x]*T[L*n+x]+V[y]*T[L*n+y]+V[L]*T[L*n+L]:V[x]*G[d*n+x]+V[y]*G[d*n+y]+V[L]*T[d*n+L]);
    const fixe=trio.reduce((s,k)=>s+V[k]*(1+g[tri[k]])+ap[k],0)+V[L]*RESONANCE_LEADER*ultra[L];
    const reste=tri.map((_,k)=>k).filter(k=>!trio.includes(k)).sort((a,b)=>ap[b]-ap[a]).slice(0,12),res=[x,y].filter(k=>ultra[k]);
    const bancs=[];
    if(res.length)for(let a=0;a<reste.length;a++)for(let b=a+1;b<reste.length;b++)for(let c=b+1;c<reste.length;c++)bancs.push([reste[a],reste[b],reste[c]]);
    else bancs.push(reste.slice(0,3));
    for(const banc of bancs){
      let s=fixe+banc.reduce((t,k)=>t+ap[k],0);
      for(const k of res){let nb=0;for(const j of [...trio,...banc])if(I[tri[j]].ts.has(I[tri[k]].u))nb++;s+=V[k]*RESONANCE*nb}
      s*=bonus(L,x,y);
      if(!top||s>top.s)top={s,trio,banc};
    }
  }
  // on part des meilleures teams de base, puis on essaie tous les echanges jusqu'a ne plus rien gagner
  const aff=tri.map(c=>affinites(I[c].cs,I[c].iv)),peutJouer=new Set(cand),parts=new Map();
  const equipe=t=>{const k=t[0]+"|"+Math.min(t[1],t[2])+"|"+Math.max(t[1],t[2]);let g=parts.get(k);if(!g){const [x]=partager([t[0],t[1],t[2]].map(i=>tri[i]),eq,valeur,[t[0],t[1],t[2]].map(i=>I[tri[i]]));parts.set(k,g=x)}return g};
  const w=[0,0,0,0,0,0],af=[];
  function note(t){
    if(!permis(t[0],t[1],t[2]))return -1;
    const g=equipe(t);
    for(let k=0;k<6;k++){const c=t[k];let v=1+(k<3?g[tri[c]]:0);
      for(let j=0;j<6;j++)v+=(k===0||j===0?T:G)[t[j]*n+c];
      if(ultra[c]){if(k===0)v+=RESONANCE_LEADER;else{let nb=0;const f=I[tri[c]].u;for(const j of t)if(I[tri[j]].ts.has(f))nb++;v+=RESONANCE*nb}}
      w[k]=V[c]*v;af[k]=aff[c]}
    let ex=1;for(let k=3;k<6;k++)if(rare[t[k]])ex*=G[t[k]*n+t[0]]>0&&G[t[k]*n+t[1]]>0&&G[t[k]*n+t[2]]>0?PREFERE_SP:MALUS_EX;
    return noteTeam(w,af,ex)*bonus(t[0],t[1],t[2]);
  }
  let mieux=null;const vus=new Set(),departs=[[...top.trio,...top.banc]];
  for(const [,L,x,y] of fin){if(departs.length>=10)break;const k=[L,x,y].sort((a,b)=>a-b).join();if(vus.has(k))continue;vus.add(k);
    departs.push([L,x,y,...tri.map((_,d)=>d).filter(d=>d!==L&&d!==x&&d!==y).slice(0,3)])}
  for(let t of departs){
    let s=note(t);
    for(let tour=0;tour<30;tour++){
      let bt=null,bs=s*(1+1e-9);const voir=u=>{const z=note(u);if(z>bs){bs=z;bt=u}};
      for(let a=0;a<6;a++)for(let b=a+1;b<6;b++){if(a===1&&b===2||a>2)continue;if(b>2&&!peutJouer.has(t[b]))continue;const u=[...t];[u[a],u[b]]=[u[b],u[a]];voir(u)}
      for(let d=0;d<n;d++)if(!t.includes(d))for(let a=0;a<6;a++){if(a<3&&!peutJouer.has(d))continue;const u=[...t];u[a]=d;voir(u);
        if(a>2&&peutJouer.has(d))for(let b=0;b<3;b++){const q=[...t];q[a]=t[b];q[b]=d;voir(q)}}
      if(!bt)break;t=bt;s=bs;
    }
    if(!mieux||s>mieux.s)mieux={s,t};
  }
  // la meilleure team avec UN autre combattant : si elle est presque aussi forte, c'est au joueur de choisir
  let proche=null;
  if(!opt?.deja){const base=mieux.t,l=[];
    for(const d of cand)if(!base.slice(0,3).includes(d))for(let a=0;a<3;a++){const u=[...base],j=u.indexOf(d);if(j>=0)u[j]=u[a];u[a]=d;l.push([note(u),u])}
    for(let [s,u] of l.sort((x,y)=>y[0]-x[0]).slice(0,12)){
      for(let tour=0;tour<8;tour++){let bt=null;const voir=v=>{const z=note(v);if(z>s*(1+1e-9)){s=z;bt=v}};
        for(const b of [1,2]){const v=[...u];[v[0],v[b]]=[v[b],v[0]];voir(v)}
        for(let d=0;d<n;d++)if(!u.includes(d))for(let a=3;a<6;a++){const v=[...u];v[a]=d;voir(v)}
        if(!bt)break;u=bt}
      if(!proche||s>proche.s)proche={s,u}}
    if(proche){const q=base.slice(0,3),z=proche.u.slice(0,3);proche={part:proche.s/mieux.s,sort:tri[q.find(k=>!z.includes(k))],entre:tri[z.find(k=>!q.includes(k))]}}}
  const t=mieux.t;note(t);const pur=soutien,force=Object.fromEntries(t.map((c,k)=>[tri[c],w[k]]));
  return {I,leader:tri[t[0]],trio:t.slice(0,3).map(k=>tri[k]),banc:t.slice(3).sort((a,b)=>force[tri[b]]-force[tri[a]]).map(k=>tri[k]),eq,valeur,force,soutien:pur,note:mieux.s,proche};
}

function aFarmer(c,sac,n,fiches,k,compte){
  fiches??=[info(c)].map(i=>({...i,zz:[]}));k??=0;
  const B=fiches.length>1?boostsRecus(fiches,k):BOOST_MOYEN,pp=P[c].pt,base=1+Object.keys(B).reduce((s,x)=>s+pp[x]*B[x],0),p=P[c],out=[],aToi=new Set(sac.map(s=>s.k));
  for(const e of D.equip){
    const reco=placeReco(compte,c,e.k);if(!e.ou.length&&!reco||!peut(e,c))continue;
    const note=rond(apport(e,k,fiches,B)/base*100);
    if(note>0||reco)out.push({r:note*appui(c,e.k),site:!!SITE[c]?.includes(e.k),exclu:!!EXCLU[c]&&e.k in EXCLU[c].l,nom:e.nom,image:e.i,genre:e.g,note,reco,...conditions(e,k,fiches),effets:e.l,ou:e.ou,a_toi:aToi.has(e.k),k:e.k});
  }
  out.sort((a,b)=>mieuxEquip(a,b)||b.r-a.r);
  const vus=new Set();return out.filter(e=>!vus.has(e.k)&&vus.add(e.k)).slice(0,n);
}
/** Une team complete avec 3 equipements conseilles pour chacun. l = [[code, etoiles, zenkai] x 6], leader en premier. */
function montrerTeam(l,mien,proud){
  const I=preparer({persos:Object.fromEntries(l.map(([c,e,z])=>[c,[Math.max(e,0),Math.max(z,0),0]]))}),f=l.map(x=>I[x[0]]);if(f.some(x=>!x))return null;
  const Q=equipements(l.map(([c,e,z])=>({code:c,e:Math.max(e,0),z:Math.max(z,0)})),mien,proud);noteSix(f,proud);return {soutien:!proud&&soutien,titre:titre(l.slice(0,3).map(x=>x[0])),couleurs:new Set(f.slice(0,3).map(x=>x.c)).size,
    persos:l.map(([c,e,z],k)=>({...court(c),etoiles:Math.max(e,0),zenkai:Math.max(z,0),leader:k===0,combat:k<3||!!proud,palier:D.paliers[0][c]||"",a_toi:!!mien&&c in mien.persos,equip:Q[k].jeu}))};
}
const topOfficiel=()=>TOP20.filter(c=>P[c]).map((c,k)=>({...court(c),rang:k+1,palier:D.paliers[0][c]||""}));
const horsListe=()=>Object.keys(FORCE).filter(c=>P[c]&&!TOP20.includes(c)&&FORCE[c]>=.4).sort((a,b)=>FORCE[b]-FORCE[a]).map(court);
const court=c=>({code:c,nom:P[c].n,couleur:P[c].c,rarete:P[c].r});
/** Nom de la team : la famille commune la plus precise. */
function titre(trio){const v=c=>P[c].t.filter(t=>FAMILLES.has(simple(t))&&!TYPES.includes(t)&&!PAS_TAG.has(simple(t))),l=v(trio[0]).filter(t=>v(trio[1]).includes(t)&&v(trio[2]).includes(t));
  const nb=t=>CODES.reduce((s,c)=>s+(P[c].t.includes(t)?1:0),0);return l.length?"Team "+l.sort((a,b)=>nb(a)-nb(b))[0]:"Team mixte"}
/** opt.style = "s" (banc de soutien) ou "j" (6 persos jouables), ou rien. */
function calculer(compte,opt){STYLE=opt?.style||"";try{return calculerTeam(compte,opt)}finally{STYLE=""}}
function calculerTeam(compte,opt){
  const d={total:Object.keys(compte.persos).length,lu_le:compte.lu_le,team:[]},r=meilleure(compte,opt);
  meta(d,compte);if(!r)return d;
  const {I,leader,trio,banc,force}=r,faible=Math.min(...trio.map(c=>force[c])),team=[...trio,...banc],sac=compte.sac||[];d.note=r.note;d.titre=titre(trio);d.proche=r.proche&&r.proche.part>=PROCHE?{part:r.proche.part,sort:court(r.proche.sort),entre:{...court(r.proche.entre),joue:jouabilite(r.proche.entre,I[r.proche.entre].e,I[r.proche.entre].zenkai,compte)}}:null;
  const U=utilesDe(I),tg=c=>new Set([...I[c].ts].filter(t=>U.has(t)));
  const recu=(a,c)=>gain(I[a].zz,I[c],a===leader||c===leader);
  const fiches=team.map(c=>I[c]),Bs=team.map((_,k)=>boostsRecus(fiches,k)),pris=new Set(),[,noms]=partager(trio,r.eq,r.valeur,fiches,Bs,pris);
  // un remplacant qui peut combattre porte aussi des equipements : ceux qui restent dans le sac. Un banc de soutien n'en a pas besoin.
  const jouable=c=>!r.soutien&&!trio.includes(c)&&!["HERO","EXTREME"].includes(P[c].r)&&force[c]>=JOUABLE*faible;
  for(const c of banc)if(jouable(c)){const k=team.indexOf(c);noms[c]=partager([c],r.eq,r.valeur,[I[c],...fiches.filter(x=>x!==I[c])],[Bs[k]],pris)[1][c]}
  d.soutien=r.soutien||!banc.some(jouable);       // personne au banc ne sait se battre : c'est du soutien
  for(const c in noms)for(const e of noms[c]){const k=team.indexOf(c),B=Bs[k],p=I[c].pt;const u=1+Object.keys(B).reduce((s,x)=>s+p[x]*B[x],0);e.exclu=!!EXCLU[c]&&e.k in EXCLU[c].l;e.gain=Math.round(e.g/u*1000)/10;e.maxi=Math.round(e.gm/u*1000)/10;delete e.g;delete e.gm}
  d.team=team.map(c=>({...court(c),etoiles:I[c].e,niveau:compte.persos[c][2]||0,zenkai:I[c].zenkai,palier:D.paliers[0][c]||"",combat:trio.includes(c),leader:c===leader,jouable:jouable(c),joue:jouabilite(c,I[c].e,I[c].zenkai,compte),
    recu:trio.includes(c)?Math.round(team.reduce((s,a)=>s+recu(a,c),0)):0,aide:trio.filter(x=>x!==c&&recu(c,x)>0),equip:noms[c]||[],exclu:trio.includes(c)||jouable(c)?ficheExclu(c,compte):null,
    z:P[c].zt[Math.min(niveauZ(I[c].e),P[c].zt.length-1)]||""}));
  const com=[...tg(trio[0])].filter(t=>tg(trio[1]).has(t)&&tg(trio[2]).has(t)),nomTag=t=>{const i=P[trio[0]].ts.indexOf(t);return i<0?t:P[trio[0]].t[i]};
  const cs=new Set(trio.map(c=>P[c].c)),danger=cs.size===1&&ENNEMIS.find(e=>cs.has(BAT[e]))||"";
  d.pourquoi={danger,tags:com.map(nomTag).sort(),couleurs:new Set(trio.map(c=>P[c].c)).size,ll:trio.some(c=>["LL","LEGEND"].includes(P[c].r))};
  d.farm=trio.map((c,k)=>({...court(c),liste:aFarmer(c,sac,compte.recp?.[c]?5:3,fiches,k,compte)}));
  conseils(d,I,trio,team,leader);d.exclus=exclusUtiles(I,team,compte);
  return d;
}
/** Au-dessus de 98.5 % de la force, le calcul n'est pas assez precis pour trancher. */
const PROCHE=.985;
const placeDe=n=>n===1?"1er":n+"e";
/** Peut-on jouer ce perso, chez CE joueur ? n = niveau de preuve ; pour = ce qui le prouve ; faut = ce qu'il lui faut, et s'il l'a. pret = il a tout.
    Les seuils viennent des vrais combattants du haut du classement : 37 sur 39 ont 5 etoiles ou plus, et tous ceux qui ont un Zenkai sont au rang 4 ou plus. */
function jouabilite(c,e,zk,compte){
  if(!P[c])return null;const p=PREUVE[c]||{},t=D.paliers[0][c],n=niveauPreuve(c),pour=[],faut=[],x=compte?etatExclu(c,compte):EXCLU[c]?"?":"";
  const av=AVIS[c]||0,te=TERRAIN[c],mal=avisDe(c)<0;
  if(av)pour.push(av>0?"Ton avis : il se bat bien.":"Ton avis : décevant en match.");
  if(te&&av<=0)pour.push("Testé en vrai match : il "+te.t+".");
  if(p.o)pour.push(placeDe(p.o)+" perso le plus joué au combat (Top 20 officiel).");
  if(p.v)pour.push(p.v>1?"Vu "+p.v+" fois au combat chez les joueurs du haut du classement.":"Vu 1 seule fois au combat chez les joueurs du haut du classement.");
  if(p.j)pour.push(placeDe(p.j)+" du classement PvP japonais.");
  if(!p.o&&p.a)pour.push(placeDe(p.a)+" du Top 20 officiel la saison d'avant.");
  if(t==="C"&&!parRegle(c))pour.push("Palier C : très joué ces deux dernières saisons.");
  if(!pour.length)pour.push(faibleRarete(P[c])?"Un "+(P[c].r==="HERO"?"HERO":"EXTREME")+" ne se bat pas en combat classé. Il sert seulement au banc.":p.b?"Vu au banc chez les meilleurs joueurs, mais pas au combat.":t==="C"?"Palier C, mais ça peut venir de son nouvel équipement exclusif. Il n'est dans aucun classement.":t==="B"?"Palier B : un peu joué cette saison. Il n'est dans aucun classement.":t==="Exclusivité"?"Il est récent : pas encore assez de combats pour juger.":"Je ne l'ai vu au combat dans aucun classement.");
  if(n===2)pour.push("C'est sa seule preuve : pas assez pour être sûr.");
  faut.push({ok:e>=5,t:e>=5?"Assez d'étoiles":"5 étoiles ou plus (il en a "+e+")"});
  if(P[c].zk)faut.push({ok:zk>=4,t:zk>=7?"Zenkai 7":zk>=4?"Zenkai "+zk+" : ça marche, vise le 7":"Son Zenkai, au rang 4 ou plus"+(zk?" (il est au rang "+zk+")":"")});
  if(x)faut.push({ok:x==="oui"?true:x==="?"?null:false,t:x==="oui"?"Son équipement exclusif":"Son équipement exclusif : « "+EXCLU[c].nom+" »"});
  const pret=faut.every(f=>f.ok!==false);
  return {n,pret,avis:av,mot:faibleRarete(P[c])?"Banc seulement":mal?"Décevant":n>0&&!pret?"À monter":n>2||av>0?"Jouable":n?"À tester":"Pas prouvé",etat:mal?"non":(n>2||av>0)&&pret?"ok":n>0&&pret?"":"non",pour,faut,iv:!!P[c].iv};
}
const ficheExclu=(c,compte)=>EXCLU[c]?{etat:etatExclu(c,compte),k:EXCLU[c].k,nom:EXCLU[c].nom,image:EXCLU[c].image,ou:EXCLU[c].ou,plus:Math.round(EXCLU[c].g*100)}:null;
/** Les exclusifs que le joueur n'a pas et qui rendraient sa team plus forte : chaque perso est essaye, avec, a toutes les places. */
function exclusUtiles(I,team,compte,proud){
  const t=team.map(c=>I[c]);if(t.length<6||t.some(x=>!x))return [];const n0=noteSix(t,proud),o=[];
  for(const c in I){if(etatExclu(c,compte)!=="non"||!seBat(P[c]))continue;const x=preparer({persos:{[c]:compte.persos[c]}})[c],deja=team.indexOf(c);let b=null;
    for(let k=0;k<6;k++){if(deja>=0&&k!==deja)continue;const u=[...t];u[k]=x;const n=noteSix(u,proud);if(!b||n>b)b=n}
    const g=Math.round((b/n0-1)*100);if(g>=1)o.push({...court(c),...ficheExclu(c,compte),nomPerso:P[c].n,gain:g})}
  return o.sort((a,b)=>b.gain-a.gain).slice(0,5);
}
/** Ce qu'il faut monter, obtenir et eveiller. trio = ceux qui se battent. */
function conseils(d,I,trio,team,leader,proud){
    d.a_monter=monter(I,team,proud);d.a_obtenir=manquants(I,team,proud);
  d.zenkai=Object.keys(I).filter(c=>P[c].zk&&I[c].zenkai<7).map(c=>({...court(c),etoiles:I[c].e,rang:I[c].zenkai,manque:Math.max(0,7-I[c].e),dans_team:team.includes(c),combat:trio.includes(c),
    utile:rond(trio.reduce((s,x)=>s+gain(zenkaiDe(c,7),info(x),x===leader||c===leader),0)/trio.length)})).sort((x,y)=>y.combat-x.combat||y.dans_team-x.dans_team||y.utile-x.utile).slice(0,6);
}
/** Tes persos a monter : chacun est essaye dans ta team avec son prochain palier d'etoiles. gain = ce que la team gagne, en %. */
function monter(I,team,proud){
  const t=team.map(c=>I[c]);if(t.length<6||t.some(x=>!x))return [];const n0=noteSix(t,proud),o=[];
  const l=Object.keys(I).filter(c=>I[c].e<7&&P[c].zt.length&&!faibleRarete(P[c])),vise=c=>PALIERS_Z.find(s=>s>I[c].e);
  const faire=n=>preparer({persos:Object.fromEntries(l.map(c=>[c,[n(c),0,0]])),sac:[]}),J=faire(vise),K=faire(c=>I[c].e);
  for(const c of l){if(!J[c])continue;J[c].valeur*=I[c].valeur/K[c].valeur;const la=team.indexOf(c);let b=0;for(let k=0;k<6;k++){if(la>=0&&k!==la)continue;const u=[...t];u[k]=la>=0&&I[c].eq?{...J[c],eq:I[c].eq}:J[c];b=Math.max(b,noteSix(u,proud))}
    const g=Math.round((b/n0-1)*100);if(g>=1)o.push({...court(c),etoiles:I[c].e,prochain:vise(c),gain:g,dans_team:la>=0,combat:la>=0&&(la<3||!!proud)})}
  return o.sort((x,y)=>y.gain-x.gain||y.combat-x.combat).slice(0,6);
}
/** Les persos qui te manquent et qui rendraient ta team la plus forte : chacun est essaye a toutes les places (compte a 3 etoiles : le premier palier utile). */
function manquants(I,team,proud){
  const t=team.map(c=>I[c]);if(t.length<6||t.some(x=>!x))return [];
  const n0=noteSix(t,proud),abs=CODES.filter(c=>!I[c]&&P[c].zt.length&&seBat(P[c])),J=preparer({persos:Object.fromEntries(abs.map(c=>[c,[3,0,0]])),sans:Object.fromEntries(abs.map(c=>[c,1]))}),o=[];
  for(const c of abs){let b=null;for(let k=0;k<6;k++){const u=[...t];u[k]=J[c];const n=noteSix(u,proud);if(!b||n>b.n)b={n,k}}
    const g=Math.round((b.n/n0-1)*100);if(g>=1)o.push({...court(c),gain:g,combat:b.k<3||!!proud,place:P[team[b.k]].n,ou:c.startsWith("DBL-EVT")?"Événement":"Tirage"})}
  return o.sort((a,b)=>b.gain-a.gain).slice(0,6);
}
function meta(d,compte){
  const f=c=>({...court(c),a_toi:c in compte.persos,etoiles:compte.persos[c]?.[0]});
  const tp=D.teams.top;d.meta={top:tp&&{date:tp.date,joueurs:tp.joueurs,note:tp.note,persos:tp.persos.map(([c,n])=>({...f(c),fois:n}))},note:D.teams.note,sources:D.teams.sources,teams:D.teams.teams.map(t=>({nom:t.nom,conseil:t.conseil,trio:t.trio.map(f),banc:t.banc.map(f),
    equip:(t=>{const f=[...t.trio,...t.banc].map(c=>({...info(c),zz:[...boostsDe(c,7),...zenkaiDe(c,P[c].zk?7:0)]}));return t.trio.map((c,k)=>({nom:P[c].n,liste:aFarmer(c,[],3,f,k)}))})(t)}))};
}
function catalogue(compte){
  const aToi=new Set((compte.sac||[]).map(s=>s.k)),vus=new Set();
  return {persos:CODES.map(c=>({...court(c),long:P[c].long,a_toi:c in compte.persos,etoiles:compte.persos[c]?.[0]??null,zenkai:compte.persos[c]?.[1]||0,peut_zenkai:!!P[c].zk})),
    equip:D.equip.filter(e=>!vus.has(e.k)&&vus.add(e.k)).map(e=>({nom:e.nom,image:e.i,k:e.k,a_toi:aToi.has(e.k)}))};
}
const ajouterEquip=k=>{const e=PAR_NOM[k][0];return {nom:e.nom,k,n:e.n,main:true}};
/** Statistiques sur des teams relevees : l = [[code,etoiles,zenkai] x 6, ...]. */
function stats(l){
  const n=l.length,c={},d={},r={},f={};
  for(const t of l){
    const cs=t.map(x=>x[0]).filter(x=>P[x]);
    for(const [x,e,z] of t)if(P[x]){const o=c[x]??={code:x,n:0,e:0,z:0};o.n++;o.e+=Math.max(e,0);if(z>0)o.z++;r[P[x].r]=(r[P[x].r]||0)+1}
    for(let i=0;i<cs.length;i++)for(let j=i+1;j<cs.length;j++){const k=[cs[i],cs[j]].sort().join("|");d[k]=(d[k]||0)+1}
    const vus={};for(const x of cs)for(const g of new Set(P[x].t))vus[g]=(vus[g]||0)+1;
    for(const g in vus)if(vus[g]>=4&&!TYPES.includes(g)&&FAMILLES.has(simple(g)))f[g]=(f[g]||0)+1;
  }
  const tot=Object.values(r).reduce((a,b)=>a+b,0)||1,pc=x=>Math.round(x/n*100);
  return {n,persos:Object.values(c).sort((a,b)=>b.n-a.n||P[b.code].id-P[a.code].id).map(o=>({...court(o.code),fois:o.n,pct:pc(o.n),etoiles:Math.round(o.e/o.n),zenkai:o.z})),
    duos:Object.entries(d).filter(x=>x[1]>1).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k,v])=>({a:court(k.split("|")[0]),b:court(k.split("|")[1]),pct:pc(v),fois:v})),
    raretes:Object.entries(r).sort((a,b)=>b[1]-a[1]).map(([k,v])=>[k,Math.round(v/tot*100)]),familles:Object.entries(f).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k,v])=>[k,pc(v)])};
}
const FAMILLES=new Set(CODES.flatMap(c=>P[c].z.flat().flatMap(b=>b.ou.filter(x=>x[0]==="tag").map(x=>x[1]))));
/** Les persos tres joues dans les teams relevees comptent plus (memes seuils que le classement : 5 sur 8 = S, 3 sur 8 = A). */
function apprendre(l){
  const ordre={A:1,S:2,Z:3};for(const c in D.meta)delete D.meta[c];Object.assign(D.meta,META_DEPART);
  if(l.length>=8)for(const p of stats(l).persos){const t=p.fois/l.length>=.6?"S":p.fois/l.length>=.37?"A":null;if(t&&(ordre[t]>(ordre[D.meta[p.code]]||0)))D.meta[p.code]=t}
}
const META_DEPART={...D.meta};
/* ---- Deux modes. NORMAL : 3 persos se battent, le banc donne ses boosts. PROUD : les 6 se battent, equipe A (cases 0-2) puis equipe B (3-5) ;
   le leader n'aide que son propre trio, et les conditions des equipements se comptent dans le trio (guides dbl-optimizer.com et dblegendsnews.com). */
let UTILES=null;const utiles=()=>UTILES??=(()=>{const u=new Set();for(const c of CODES)for(const b of [...P[c].z.flat(),...P[c].zz.flat()])for(const [s,n] of b.ou)if(s==="tag"&&!PAS_TAG.has(n))u.add(n);return u})();
const tagsU=i=>i.tu??=new Set([...i.ts].filter(t=>utiles().has(t)));
function bonusTrio(a){
  let b=1+(a.some(x=>x.r==="LL"||x.r==="LEGEND")?LL_LEGEND:0)+COULEURS*(new Set(a.map(x=>x.c)).size-1)+ROLES_*Math.max(new Set(a.flatMap(x=>x.roles)).size-1,0);
  for(const x of tagsU(a[0]))if(tagsU(a[1]).has(x)&&tagsU(a[2]).has(x)){b+=TAG_COMMUN;break}return b;
}
/** Le leader (case 0) et k sont-ils lies par la regle du leader ? */
const lien=(k,j,proud)=>(k===0||j===0)&&(!proud||(k<3&&j<3));
/** Force de k avec les boosts des 6. eq = ce qu'ajoutent ses equipements. */
function forceDe(t,k,proud,eq=0){
  const c=t[k];let v=1+eq;for(let j=0;j<t.length;j++)v+=BOOST*gain(t[j].zz,c,lien(k,j,proud))/100;
  if(c.u)v+=k===0?RESONANCE_LEADER:RESONANCE*t.filter(x=>x.ts.has(c.u)).length;return c.valeur*v;
}
const noteTrio=(w,a)=>{let m=0;const af=a.map(c=>affinites(c.cs,c.iv)),s=w[0]+w[1]+w[2];for(let e=0;e<5;e++)for(let k=0;k<3;k++)m+=w[k]*af[k][e];return ((1-POIDS_COULEUR)*s+POIDS_COULEUR*m/5)*bonusTrio(a)};
/** PROUD : il faut gagner 2 rounds sur 3, donc 2 equipes solides valent mieux qu'une tres forte et une faible. */
const melange=(A,B)=>.4*(A+B)+.4*Math.min(A,B);
function noteSix(t,proud,eq){
  const w=t.map((c,k)=>forceDe(t,k,proud,eq?eq[k]:0));
  if(!proud){let ex=1;for(let k=3;k<6;k++)if(faibleRarete(t[k]))ex*=aide1(t[k].zz,t[0])&&aide1(t[k].zz,t[1])&&aide1(t[k].zz,t[2])?PREFERE_SP:MALUS_EX;
    return noteTeam(w,t.map(c=>affinites(c.cs,c.iv)),ex)*bonusTrio(t.slice(0,3))}
  return melange(noteTrio(w.slice(0,3),t.slice(0,3)),noteTrio(w.slice(3),t.slice(3)));
}
/** Vue de l'equipement pour le perso k : son trio d'abord. */
function vueDe(t,k,proud){
  const B={vie:0,ap:0,ae:0,dp:0,de:0};t.forEach((d,j)=>{for(const b of d.zz)if((lien(k,j,proud)&&!b.zk)||touche(b,t[k]))for(const s in b.stats)if(s in B)B[s]+=b.stats[s]/100});
  if(!proud)return k<3?{f:t,k,B}:{f:[t[k],...t.filter((_,j)=>j!==k)],k:0,B};         // un remplacant : s'il entre, il combat
  const d=k<3?0:3;return {f:[...t.slice(d,d+3),...t.slice(3-d,6-d)],k:k-d,B};
}
const baseDe=(i,B)=>1+Object.keys(B).reduce((s,x)=>s+i.pt[x]*B[x],0);
/** Equipements d'une team : actuels, les meilleurs du joueur, les meilleurs du jeu. l = [{code,e,z,q:[cles]}]. */
function equipements(l,mien,proud){
  const I=preparer({persos:Object.fromEntries(l.map(x=>[x.code,[x.e,x.z,0]]))}),t=l.map(x=>I[x.code]),n=proud?6:3;
  const vues=t.map((_,k)=>vueDe(t,k,proud)),aToi=new Set((mien?.sac||[]).map(s=>s.k));
  const fiche=(e,k,p)=>{const v=vues[k];if(p)e=avecPierres(e,p);return {p:p||"",r:appui(t[k].code,e.k),site:!!SITE[t[k].code]?.includes(e.k),exclu:!!EXCLU[t[k].code]&&e.k in EXCLU[t[k].code].l,nom:e.nom,image:e.i,k:e.k,genre:e.g,note:rond(apport(e,v.k,v.f,v.B)/baseDe(t[k],v.B)*100),reco:placeReco(mien,t[k].code,e.k),a_toi:aToi.has(e.k),effets:e.l,ou:e.ou,...conditions(e,v.k,v.f)}};
  const out=t.map((c,k)=>({actuel:(l[k].q||[]).filter(q=>PAR_NOM[q]).map(q=>fiche(PAR_NOM[q][0],k)),mien:[],jeu:[],nom:c.n,code:c.code}));
  const tout=[];                 // le sac se partage : un equipement ne sert qu'une fois
  (mien?.sac||[]).forEach((s,id)=>{const e=PAR_NOM[s.k]?.[0];if(e)for(let k=0;k<6;k++)if((k<n)&&PAR_NOM[s.k].some(x=>peut(x,t[k].code))){const x=fiche(e,k,s.p);if(x.note>0||x.reco)tout.push({x,k,id,v:x.note*x.r*t[k].valeur})}});
  tout.sort((a,b)=>mieuxEquip(a.x,b.x)||b.v-a.v);const pris=new Set();for(const {x,k,id} of tout)if(!pris.has(id)&&out[k].mien.length<3&&!out[k].mien.some(y=>y.k===x.k)){pris.add(id);out[k].mien.push(x)}
  for(let k=0;k<6;k++){const vus=new Set(),li=[];for(const e of D.equip)if(peut(e,t[k].code)){const x=fiche(e,k);if(e.ou.length&&x.note>0||x.reco)li.push(x)}
    li.sort((a,b)=>mieuxEquip(a,b)||b.note*b.r-a.note*a.r);for(const x of li){if(out[k].jeu.length>2)break;if(!vus.has(x.k)){vus.add(x.k);out[k].jeu.push(x)}}}
  const som=a=>rond(a.reduce((s,x)=>s+x.note,0));for(const o of out)o.total={actuel:som(o.actuel),mien:som(o.mien),jeu:som(o.jeu)};return out;
}
/** Tout ce que le perso k peut porter, du meilleur au moins bon, dans cette team (cases vides permises). */
function portables(l,k,mien,proud){
  const x=l[k],plein=l.map(y=>y||x),I=preparer({persos:Object.fromEntries(plein.map(y=>[y.code,[y.e,y.z,0]]))}),t=plein.map((y,j)=>l[j]?I[y.code]:{...I[y.code],ts:new Set(),cs:[],zz:[],t:[]}),v=vueDe(t,k,proud);
  const aToi=new Set((mien?.sac||[]).map(s=>s.k)),vus=new Set(),out=[];
  for(const e of D.equip)if(!vus.has(e.k)&&(PAR_NOM[e.k]||[]).some(y=>peut(y,x.code))){vus.add(e.k);const f=PAR_NOM[e.k][0];out.push({nom:f.nom,image:f.i,k:f.k,note:rond(apport(f,v.k,v.f,v.B)/baseDe(t[k],v.B)*100),a_toi:aToi.has(e.k),reco:placeReco(mien,x.code,e.k),...conditions(f,v.k,v.f)})}
  return out.sort((a,b)=>mieuxEquip(a,b)||b.note-a.note);
}
const toutLeJeu=(e,garde)=>{const o={};for(const c of CODES)if(!["HERO","EXTREME"].includes(P[c].r)||garde.includes(c))o[c]=[e,P[c].zk&&e>=7?7:0,0];return preparer({persos:o})};
const seBat=c=>!["HERO","EXTREME"].includes(c.r);
/** Remplit les cases vides au mieux : le banc pour tes combattants, ou l'equipe B en PROUD. l = 6 cases, null = vide. */
function completer(l,mien,proud){
  const la=l.filter(Boolean),I0=la.length?preparer({persos:Object.fromEntries(la.map(x=>[x.code,[x.e,x.z,0]]))}):{},e=la.length?Math.max(7,Math.round(la.reduce((s,x)=>s+x.e,0)/la.length)):7;       // l'ideal : des soutiens a 7 etoiles, avec leur Zenkai
  const pool=Object.values(mien?preparer(mien):toutLeJeu(e,[])).filter(c=>!I0[c.code]).sort((a,b)=>b.valeur-a.valeur),vides=l.map((x,k)=>x?-1:k).filter(k=>k>=0),peutAller=(c,k)=>k>2&&!proud||seBat(c);
  if(pool.length<vides.length)return null;let mieux=null;
  for(let d=0;d<6;d++){          // 4 departs avec les plus forts, 2 avec ceux qui boostent le plus les combattants
    const t=l.map(x=>x?I0[x.code]:null),libres=pool.filter(seBat).length>=vides.length?pool.filter(seBat):pool;let i=d%4;
    for(const k of vides)if(d<4||k<3||proud){while(t.includes(libres[i%libres.length])&&i<libres.length)i++;t[k]=libres[i++%libres.length]}
    if(d>3){if(proud)break;const trio=t.slice(0,3),aide=c=>trio.reduce((s,x,j)=>s+x.valeur*gain(c.zz,x,j===0),0),sup=pool.filter(c=>!t.includes(c)).sort((a,b)=>aide(b)-aide(a));let j=d-4;for(const k of vides)if(k>2)t[k]=sup[j++];if(t.some(x=>!x))continue}
    if(new Set(t.map(c=>c.code)).size<6)continue;let s=noteSix(t,proud);
    for(let tour=0;tour<8;tour++){let bouge=false;
      for(const k of vides){let bc=t[k],bs=s;for(const c of pool){if(t.includes(c)||!peutAller(c,k))continue;const u=t[k];t[k]=c;const n=noteSix(t,proud);t[k]=u;if(n>bs*(1+1e-9)){bs=n;bc=c}}if(bc!==t[k]){t[k]=bc;s=bs;bouge=true}}
      for(const a of vides)for(const b of vides)if(a<b&&peutAller(t[b],a)&&peutAller(t[a],b)){[t[a],t[b]]=[t[b],t[a]];const n=noteSix(t,proud);if(n>s*(1+1e-9)){s=n;bouge=true}else [t[a],t[b]]=[t[b],t[a]]}
      if(!bouge)break}
    if(!mieux||s>mieux.s)mieux={s,t:[...t]};
  }
  return mieux&&mieux.t.map((c,k)=>l[k]||{code:c.code,e:c.e,z:c.zenkai});
}
/** Trio C (PROUD, round decisif) : 2 persos d'une equipe et 1 de l'autre. */
function trioC(t){
  let m=null;for(let a=0;a<6;a++)for(let b=a+1;b<6;b++)for(let c=b+1;c<6;c++){const s=[a,b,c],n=s.filter(x=>x<3).length;if(n===0||n===3)continue;
    const u=[...s,...[0,1,2,3,4,5].filter(x=>!s.includes(x))],tt=u.map(x=>t[x]),chef=a===0;
    const w=[0,1,2].map(k=>{let v=1;for(let j=0;j<6;j++)v+=BOOST*gain(tt[j].zz,tt[k],chef&&(k===0||j===0)&&j<3)/100;return tt[k].valeur*v}),n2=noteTrio(w,tt.slice(0,3));if(!m||n2>m.n)m={n:n2,s,chef}}
  return m;
}
/** Verifie une team : l = 6 x {code,e,z} (le 1er est le leader). mien = compte ou null (tout le jeu). */
function verifier(l,mien,proud,sauf){
  const base=preparer({persos:Object.fromEntries(l.map(x=>[x.code,[x.e,x.z,0]]))}),cache={},pour=e=>cache[e]??=toutLeJeu(e,l.map(x=>x.code)),chez=mien&&preparer(mien),membres=l.map(x=>base[x.code]);
  const note=t=>noteSix(t,proud),n0=note(membres),pur=!proud&&soutien,pct=n=>Math.round((n/n0-1)*100),essai=(k,i)=>{const t=[...membres];t[k]=i;return note(t)};
  const cherche=ks=>{const o=[];
    for(const k of ks){const I=chez||pour(l[k].e);for(const c in I)if(!(sauf&&c in sauf)&&!l.some(x=>x.code===c)&&!((k<3||proud)&&!seBat(I[c])))o.push({avant:l[k].code,apres:c,n:essai(k,I[c])})}
    o.sort((a,b)=>b.n-a.n);const vus=new Set(),out=[];
    for(const x of o){if(out.length>2||pct(x.n)<1)break;if(!vus.has(x.apres)){vus.add(x.apres);out.push({avant:x.avant,apres:x.apres,gain:pct(x.n)})}}return out};
  let leader=null,etoile=null;
  for(let k=1;k<(proud?6:3);k++){let t=[...membres];if(k<3)[t[0],t[k]]=[t[k],t[0]];else{t=[...t.slice(3),...t.slice(0,3)];[t[0],t[k-3]]=[t[k-3],t[0]]}const g=pct(note(t));if(g>=1&&(!leader||g>leader.gain))leader={code:l[k].code,gain:g}}
  l.forEach((x,k)=>{const cible=PALIERS_Z.find(e=>e>x.e);if(!cible)return;const g=pct(essai(k,preparer({persos:{[x.code]:[cible,x.z,0]}})[x.code]));if(g>=1&&(!etoile||g>etoile.gain))etoile={code:x.code,cible,gain:g}});
  const fam=a=>{const com=[...tagsU(a[0])].filter(t=>tagsU(a[1]).has(t)&&tagsU(a[2]).has(t));return {tags:com.map(t=>a[0].t[P[a[0].code].ts.indexOf(t)]||t),couleurs:new Set(a.map(x=>x.c)).size,ll:a.some(x=>["LL","LEGEND"].includes(x.r))}},A=membres.slice(0,3),B=membres.slice(3);
  const recus=(proud?membres:A).map((c,k)=>Math.round(membres.reduce((s,d,j)=>s+gain(d.zz,c,lien(k,j,proud)),0))),C=proud&&trioC(membres);
  let faible=null;if(proud){const w=membres.map((c,k)=>forceDe(membres,k,true)),a=noteTrio(w.slice(0,3),A),b=noteTrio(w.slice(3),B);faible={equipe:a<b?"A":"B",ecart:Math.round((1-Math.min(a,b)/Math.max(a,b))*100)}}
  return {...fam(A),soutien:pur,b:proud?fam(B):null,recu:recus,aide:membres.map((d,j)=>A.filter((c,k)=>k!==j&&gain(d.zz,c,lien(k,j,proud))>0).length),
    combat:cherche([0,1,2]),banc:cherche([3,4,5]),leader,etoiles:etoile,note:n0,faible,trioC:C&&C.s.map(k=>l[k].code),trioChef:!!C?.chef};
}
/** La meilleure team PROUD du compte. opt = {deja:[[6 codes]...], commun, avec}. */
function meilleureProud(compte,opt){
  const I=preparer(compte),tous=Object.values(I).filter(seBat).sort((a,b)=>b.valeur-a.valeur);if(tous.length<6)return null;
  const pool=tous.slice(0,CANDIDATS+20);if(opt?.avec&&!I[opt.avec])return null;if(opt?.avec&&!pool.includes(I[opt.avec]))pool.push(I[opt.avec]);const n=pool.length;
  const G=new Float64Array(n*n),T=new Float64Array(n*n);for(let a=0;a<n;a++)for(let b=0;b<n;b++){G[a*n+b]=BOOST*gain(pool[a].zz,pool[b],false)/100;T[a*n+b]=BOOST*gain(pool[a].zz,pool[b],true)/100}
  const V=pool.map(c=>c.valeur),af=pool.map(c=>affinites(c.cs,c.iv)),seuls=pool.map(c=>{let b=0;const v=vueDe([c,c,c],0,true),li=[];for(const s of compte.sac||[]){const e=PAR_NOM[s.k]?.[0];if(e&&PAR_NOM[s.k].some(x=>peut(x,c.code)))li.push(compteEq(c.code,s.k,apport(avecPierres(e,s.p),0,[c],BOOST_MOYEN)))}li.sort((x,y)=>y-x);return li.slice(0,3).reduce((s,x)=>s+x,0)*.8});
  const memo=new Map(),bon=(a,b,c)=>{const s=[a,b,c].sort((x,y)=>x-y),k=s[0]*1e6+s[1]*1e3+s[2];let v=memo.get(k);if(v===undefined)memo.set(k,v=bonusTrio([pool[a],pool[b],pool[c]]));return v};
  const deja=(opt?.deja||[]).map(t=>new Set(t.map(c=>pool.findIndex(x=>x.code===c)))),commun=opt?.commun??3,avec=opt?.avec?pool.findIndex(x=>x.code===opt.avec):-1;
  const permis=t=>(avec<0||t.includes(avec))&&deja.every(s=>t.filter(x=>s.has(x)).length<=commun);
  function note(t){if(!permis(t))return -1;const R=[0,0];
    for(let d=0;d<2;d++){let s=0,m=0;for(let k=d*3;k<d*3+3;k++){const c=t[k];let v=1+seuls[c];for(let j=0;j<6;j++)v+=(lien(k,j,true)?T:G)[t[j]*n+c];if(pool[c].u)v+=k===0?RESONANCE_LEADER:RESONANCE*t.filter(x=>pool[x].ts.has(pool[c].u)).length;
      const w=V[c]*v;s+=w;for(let e=0;e<5;e++)m+=w*af[c][e]}R[d]=((1-POIDS_COULEUR)*s+POIDS_COULEUR*m/5)*bon(t[d*3],t[d*3+1],t[d*3+2])}
    return melange(R[0],R[1])}
  // departs : les plus forts, puis chaque grande famille
  const dep=[];const pousser=l=>{const t=[...new Set([...(avec>=0?[avec]:[]),...l])].slice(0,6);if(t.length===6)dep.push([t[0],t[2],t[4],t[1],t[3],t[5]])};
  const parFam=new Map();pool.forEach((c,k)=>{for(const x of tagsU(c)){if(!parFam.has(x))parFam.set(x,[]);parFam.get(x).push(k)}});
  pousser(pool.map((_,k)=>k));for(let d=1;d<=3;d++)pousser(pool.map((_,k)=>k).slice(d*3));
  [...parFam.values()].filter(l=>l.length>=3).sort((a,b)=>b.slice(0,6).reduce((s,k)=>s+V[k],0)-a.slice(0,6).reduce((s,k)=>s+V[k],0)).slice(0,8).forEach(l=>pousser([...l,...pool.map((_,k)=>k)]));
  let mieux=null;
  for(let t of dep){
    if(!permis(t)){for(let k=0;k<n&&!permis(t);k++)if(!t.includes(k)&&!deja.some(s=>s.has(k))){const i=t.findIndex(x=>x!==avec&&deja.some(s=>s.has(x)));if(i<0)break;t=[...t];t[i]=k}}
    let s=note(t);if(s<0)continue;
    for(let tour=0;tour<40;tour++){let bt=null,bs=s*(1+1e-9);const voir=u=>{const z=note(u);if(z>bs){bs=z;bt=u}};
      for(let a=0;a<6;a++)for(let b=a+1;b<6;b++){if(a&&((a<3)===(b<3)))continue;const u=[...t];[u[a],u[b]]=[u[b],u[a]];voir(u)}
      voir([...t.slice(3),...t.slice(0,3)]);for(let c=0;c<n;c++)if(!t.includes(c))for(let a=0;a<6;a++){const u=[...t];u[a]=c;voir(u)}
      if(!bt)break;t=bt;s=bs}
    if(!mieux||s>mieux.s)mieux={s,t};
  }
  return mieux&&{I,t:mieux.t.map(k=>pool[k]),note:mieux.s};
}
function calculerProud(compte,opt){
  const d={mode:"proud",total:Object.keys(compte.persos).length,lu_le:compte.lu_le,team:[]},r=meilleureProud(compte,opt);meta(d,compte);if(!r)return d;
  const t=r.t,l=t.map(c=>({code:c.code,e:c.e,z:c.zenkai})),Q=equipements(l,compte,true),v=verifier(l,compte,true);
  d.note=r.note;d.titre=titre(t.slice(0,3).map(c=>c.code));d.titreB=titre(t.slice(3).map(c=>c.code));
  d.team=t.map((c,k)=>({...court(c.code),etoiles:c.e,niveau:compte.persos[c.code][2]||0,zenkai:c.zenkai,palier:D.paliers[0][c.code]||"",combat:true,equipe:k<3?"A":"B",leader:k===0,jouable:true,joue:jouabilite(c.code,c.e,c.zenkai,compte),recu:v.recu[k],aide:[],exclu:ficheExclu(c.code,compte),equip:Q[k].mien.map(e=>({nom:e.nom,image:e.image,k:e.k,reco:e.reco,site:e.site,p:e.p,gain:e.note,ok:e.ok,total:e.total})),z:P[c.code].zt[Math.min(niveauZ(c.e),P[c.code].zt.length-1)]||""}));
  d.pourquoi={a:{tags:v.tags,couleurs:v.couleurs,ll:v.ll},b:v.b,faible:v.faible,trioC:v.trioC,trioChef:v.trioChef};
  d.farm=t.map((c,k)=>({...court(c.code),liste:Q[k].jeu}));conseils(d,r.I,t.map(c=>c.code),t.map(c=>c.code),t[0].code,true);d.exclus=exclusUtiles(r.I,t.map(c=>c.code),compte,true);return d;
}
const PAR_IMAGE={};for(const e of D.equip)PAR_IMAGE[e.i.replace(/\.webp$/,"")+(e.k.endsWith("+")?"+":"")]??=e.k;
const nomImage=i=>PAR_IMAGE[i]||PAR_IMAGE[i.endsWith("+")?i.slice(0,-1):i+"+"];
for(const c in D.teams.recos||{}){const l=D.teams.recos[c].map(nomImage).filter(Boolean);if(l.length>2){RECOS[c]=l;l.forEach(k=>EPROUVES.add(k))}}
for(const c in D.teams.conseil_equip||{})SITE[c]=D.teams.conseil_equip[c].map(nomImage).filter(k=>k&&(PAR_NOM[k]||[]).some(e=>peut(e,c)));
/** Qui porte ces 5 equipements « Recommande » ? Les persos qui peuvent tous les porter, ceux du joueur d'abord. */
function quiPorte(images,persos){
  const l=images.map(nomImage).filter(Boolean);if(l.length<4)return null;
  const t=CODES.filter(c=>l.every(k=>(PAR_NOM[k]||[]).some(e=>peut(e,c)))),a=t.filter(c=>c in persos);return a.length===1?a[0]:t.length===1?t[0]:null;
}
return {regler,jouabilite,exclu:(c,compte)=>ficheExclu(c,compte),horsListe,quiPorte,recoConnu:c=>!!RECOS[c],etat,calculerProud,completer,equipements,portables,montrerTeam,topOfficiel,calculer,catalogue,stats,apprendre,ajouterEquip,nomImage,porte:(c,k)=>(PAR_NOM[k]||[]).some(e=>peut(e,c)),nomEquip:k=>PAR_NOM[k]?.[0]?.nom||"",images:k=>[...new Set((PAR_NOM[k]||[]).map(e=>e.i.replace(/\.\w+$/,"")+(k.endsWith("+")?"+":"")))],verifier,age:c=>P[c].id<9000?P[c].id:0,connu:c=>!!P[c],nom:c=>P[c]?.n||"",image:c=>P[c]?.i||"",imageEquip:k=>PAR_NOM[k]?.[0]?.i||""};
})();
if(typeof module!=="undefined")module.exports=Moteur;
