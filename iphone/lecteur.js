(()=>{
"use strict";
/* Reconnait les persos et les equipements sur une image du jeu (1080 px de large).
   Traduction de appli/src/.../Lecteur.java : memes mesures, memes seuils. Du calcul pur, rien ne sort du telephone. */
const LARGE=1080,ETOILE_X=115,COLONNE=253,PAS=20.8;
const dessinsP=[],dessinsE=[],badges=[];let connus=new Map();
const R=Math.round,mod=(a,b)=>((a%b)+b)%b;

function sommes(v,l){
  const h=v.length/3/l,a=l+1,s=[0,1,2].map(()=>new Int32Array(a*(h+1))),q=new Int32Array(a*(h+1));
  for(let y=0;y<h;y++){const r=[0,0,0];let rq=0;
    for(let x=0;x<l;x++){const i=(y+1)*a+x+1;for(let c=0;c<3;c++){const e=v[(y*l+x)*3+c];r[c]+=e;rq+=e*e;s[c][i]=s[c][i-a]+r[c]}q[i]=q[i-a]+rq}}
  return {l,h,v,s,q};
}
/** Le calcul lourd, en WebAssembly (compare.c). Sans lui (vieil iPhone), le JavaScript fait pareil, en plus lent. */
let W=null,ici=65536;const BOUT=4096;
async function accelerer(octets){
  try{const memory=new WebAssembly.Memory({initial:512}),{instance}=await WebAssembly.instantiate(octets,{env:{memory}});W={m:memory,...instance.exports}}catch{W=null}
}
function poser(v){if(!W)return 0;if(ici+v.length>W.m.buffer.byteLength)W.m.grow(64);new Uint8Array(W.m.buffer).set(v,ici);const a=ici;ici+=v.length;return a}
/** Meilleure place du bout b dans le dessin g. */
function meilleur(b,g,xa,xb,ya,yb){
  if(W&&b.v.length*4<61440){if(poseV!==b.v){new Float32Array(W.m.buffer,BOUT,b.v.length).set(b.v);poseV=b.v}M.n=W.meilleur(BOUT,b.w,b.h,g.a,g.l,xa,xb,ya,yb);M.x=W.x();M.y=W.y();return M}
  M.n=-1;M.x=xa;M.y=ya;for(let y=ya;y<=yb;y++)for(let x=xa;x<=xb;x++){const n=comparer(b,g,x,y);if(n>M.n){M.n=n;M.x=x;M.y=y}}return M;
}
const M={n:0,x:0,y:0};let poseV=null;
/** fin = 64 x 64 x 3 octets. Le gros (32 x 32) est sa moyenne. */
function ajouter(code,fin,equip,couleur){
  const g=new Uint8Array(32*32*3);
  for(let y=0;y<32;y++)for(let x=0;x<32;x++)for(let c=0;c<3;c++){const i=(y*2*64+x*2)*3+c;g[(y*32+x)*3+c]=(fin[i]+fin[i+3]+fin[i+192]+fin[i+195]+2)>>2}
  (equip?dessinsE:dessinsP).push({code,couleur,fin:{l:64,h:64,v:W?null:fin,s:null,a:poser(fin)},gros:W?{l:32,a:poser(g)}:sommes(g,32)});
}
function reduire(p,x0,y0,pas,w,h){
  const haut=p.length/LARGE,v=new Float32Array(w*h*3);
  for(let j=0;j<h;j++){const ya=R(y0+j*pas),yb=Math.max(ya+1,R(y0+(j+1)*pas));
    for(let i=0;i<w;i++){const xa=R(x0+i*pas),xb=Math.max(xa+1,R(x0+(i+1)*pas));let r=0,g=0,b=0;
      for(let y=ya;y<yb;y++)if(y>=0&&y<haut)for(let x=xa;x<xb;x++)if(x>=0&&x<LARGE){const c=p[y*LARGE+x];r+=c>>16&255;g+=c>>8&255;b+=c&255}
      const n=(yb-ya)*(xb-xa),k=(j*w+i)*3;v[k]=r/n;v[k+1]=g/n;v[k+2]=b/n}}
  return v;
}
function bout(img,x,y,w,h,pas){
  const bw=Math.max(1,w/pas|0),bh=Math.max(1,h/pas|0),v=reduire(img,x,y,pas,bw,bh),m=[0,0,0],n=bw*bh;let t=0;
  for(let i=0;i<v.length;i++)m[i%3]+=v[i];
  for(let i=0;i<v.length;i++){v[i]-=m[i%3]/n;t+=v[i]*v[i]}
  const r=1/Math.sqrt(Math.max(t,1));for(let i=0;i<v.length;i++)v[i]*=r;
  return {w:bw,h:bh,v,plat:t<n*60};
}
function comparer(b,g,x,y){
  const w=b.w,h=b.h,bv=b.v,v=g.v;if(x<0||y<0||x+w>g.l||y+h>g.h)return -1;
  const n=w*h;let k=0,t,p=0;
  if(g.s){
    const a=g.l+1,i0=y*a+x,i1=(y+h)*a+x,q=g.q;t=q[i1+w]-q[i0+w]-q[i1]+q[i0];
    for(let c=0;c<3;c++){const s=g.s[c],e=s[i1+w]-s[i0+w]-s[i1]+s[i0];t-=e*e/n}
    if(t<n*30)return -1;
    for(let j=0;j<h;j++){let i=((y+j)*g.l+x)*3;for(let e=w*3;e>0;e--)p+=bv[k++]*v[i++]}
  }else{
    let r=0,s=0,u=0,q=0;
    for(let j=0;j<h;j++){let i=((y+j)*g.l+x)*3;for(let e=0;e<w;e++){const c=v[i++],d=v[i++],f=v[i++];r+=c;s+=d;u+=f;q+=c*c+d*d+f*f;p+=bv[k++]*c+bv[k++]*d+bv[k++]*f}}
    t=q-(r*r+s*s+u*u)/n;if(t<n*30)return -1;
  }
  return p/Math.sqrt(t);
}
const teinte=(r,g,b,v,d)=>{const h=v===r?30*(g-b)/d:v===g?60+30*(b-r)/d:120+30*(r-g)/d;return h<0?h+180:h};

// ---- etoiles : 0 grise, 1 jaune, 2 rouge, 3 arc-en-ciel (vert a bleu), 4 grise ou arc-en-ciel, 5 arc-en-ciel (violet a rose), -1 autre
function classe(c){
  const r=c>>16&255,g=c>>8&255,b=c&255,v=Math.max(r,g,b),d=v-Math.min(r,g,b);if(v<=90)return -1;
  const s=R(255*d/v);if(s<45&&v<235&&(s<=20||v<=150))return 0;
  const h=d===0?0:teinte(r,g,b,v,d);
  if(h>=18&&h<=34&&s>90&&v>150)return 1;
  if((h<=9||h>=168)&&s>45&&v>130)return 2;
  if(h>=36&&h<=135&&s>20&&v>150)return s<45&&v<235?4:3;
  if(h>135&&h<168&&s>45&&v>130)return 5;
  return s<45&&v<235?0:-1;
}
/** Un vrai arc-en-ciel change de teinte d'une etoile a l'autre ; un vetement vert ou violet, non. */
function arcEnCiel(img,x,y){
  let vus=0;
  for(let k=0;k<7;k++){const o=y*LARGE+x+R(PAS*k);let r=0,g=0,b=0;for(let j=0;j<9;j++)for(let i=0;i<9;i++){const c=img[o+j*LARGE+i];r+=c>>16&255;g+=c>>8&255;b+=c&255}
    const v=Math.max(r,g,b),d=v-Math.min(r,g,b);if(d*12>v)vus|=1<<(teinte(r,g,b,v,d)/30|0)}
  let n=0;for(;vus;vus&=vus-1)n++;return n>=3;
}
function etoiles(img,haut,x0,y0,marge,vides){
  const L=150+2*marge,H=9+2*marge,gx=x0-5-marge,gy=y0-4-marge,a=L+1;
  if(gy<0||gy+H>=haut||gx<0||gx+L>=LARGE)return null;
  const cum=[0,1,2,3,4].map(()=>new Int32Array(a*(H+1)));
  for(let y=0;y<H;y++){const r=[0,0,0,0,0];for(let x=0;x<L;x++){const k=classe(img[(gy+y)*LARGE+gx+x]);if(k===4){r[0]++;r[3]++}else if(k===5)r[4]++;else if(k>=0)r[k]++;for(let c=0;c<5;c++)cum[c][(y+1)*a+x+1]=cum[c][y*a+x+1]+r[c]}}
  let mieux=null;const etat=[0,0,0,0,0,0,0];
  for(let dy=-marge;dy<=marge;dy+=2)for(let dx=-marge;dx<=marge;dx+=2){
    let net=0,arc=0,zero=0,vide=false;
    for(let k=0;k<7;k++){const x=R(PAS*k+dx)+marge+1,y=marge+dy,nb=c=>{const t=cum[c];return t[(y+9)*a+x+9]-t[y*a+x+9]-t[(y+9)*a+x]+t[y*a+x]},v=nb(4);let e=0,m=-1;
      for(let c=0;c<4;c++){const n=nb(c)+(c===3?v:0);if(n>m){m=n;e=c}}
      net+=m;if(m*10<=243){vide=true;break}etat[k]=e;if(e===3)arc++;if(e===0)zero++}
    if(vide)continue;if(arc>=5&&zero===0&&arcEnCiel(img,gx+marge+1+dx,gy+marge+dy))etat.fill(2);else if(arc>0)continue;
    let s=etat[0],ok=true;for(let k=1;k<7;k++){s+=etat[k];ok=ok&&etat[k]<=etat[k-1]}
    if(ok&&(vides||s>0)&&(!mieux||net>mieux[1]))mieux=[s,net,x0+dx,y0+dy];
  }
  return mieux;
}

// ---- persos
function couleur(img,x,y){
  const n=[0,0,0,0,0];let t=0;
  for(let j=y+33;j<=y+46;j++)for(let i=Math.max(x-65,0);i<x+125;i++){const o=j*LARGE+i;if(o>=img.length)break;
    const c=img[o],r=c>>16&255,g=c>>8&255,b=c&255,v=Math.max(r,g,b),d=v-Math.min(r,g,b);if(v<90||d*2<v)continue;
    const h=teinte(r,g,b,v,d),k=h<8||h>168?0:h>20&&h<36?1:h>40&&h<85?3:h>95&&h<122?4:h>125&&h<160?2:-1;if(k>=0){n[k]++;t++}}
  let m=0;if(t<120)return 0;for(let k=0;k<5;k++)if(n[k]>t*.2)m|=1<<k;return m;
}
const T1=[256,268,280,292,304,316,328,340,352],T2=[232,248,264,280,296,312,328,344,360,376];
function portrait(img,x,y,moitie,coul){
  const bx=x-35,by=y-(moitie?95:105),bw=moitie?56:160,bh=moitie?75:87,v={x,y,note:-1,second:-1,code:null,pierres:""};
  for(const k of connus.values()){
    if(!(k.d.couleur&coul)||k.moitie!==moitie)continue;
    const top=meilleur(bout(img,bx,by,bw,bh,k.pas/64),k.d.fin,k.x-1,k.x+1,k.y-1,k.y+1).n;
    if(top>.88){v.note=top;v.second=0;v.code=k.d.code;return v}
  }
  const T=moitie?T2:T1,b=T.map(t=>bout(img,bx,by,bw,bh,t/32));if(b[0].plat)return null;
  const gxa=moitie?4:7,gxb=moitie?20:14,gya=moitie?5:6,gyb=moitie?14:13,l=[];
  for(const d of dessinsP)if(d.couleur&coul)l.push({d,note:-1,pas:T[0],x:gxa,y:gya});
  for(let i=0;i<b.length;i++)for(const m of l){const o=meilleur(b[i],m.d.gros,gxa,gxb,gya,gyb);if(o.n>m.note){m.note=o.n;m.pas=T[i];m.x=o.x;m.y=o.y}}
  l.sort((p,q)=>q.note-p.note);let sur=null;
  for(const m of l.slice(0,moitie?20:10)){const f={d:m.d,note:-1,moitie};
    for(let t=m.pas-12;t<=m.pas+12;t+=4){const o=meilleur(bout(img,bx,by,bw,bh,t/64),m.d.fin,m.x*2-2,m.x*2+3,m.y*2-2,m.y*2+3);if(o.n>f.note){f.note=o.n;f.pas=t;f.x=o.x;f.y=o.y}}
    if(f.note>v.note){v.second=v.note;v.note=f.note;v.code=f.d.code;sur=f}else if(f.note>v.second)v.second=f.note}
  if(sur&&v.note>.88&&v.note-v.second>(moitie?.12:.05))connus.set(v.code+moitie,sur);
  return v;
}
function zenkai(img,x0,y0){
  let or=0,n=0;
  for(let y=Math.max(y0-30,0);y<y0-8;y++)for(let x=Math.max(x0-75,0);x<x0-40;x++,n++){const c=img[y*LARGE+x],r=c>>16&255,g=c>>8&255,b=c&255,v=Math.max(r,g,b),d=v-Math.min(r,g,b);
    if(v>150&&v===r&&g>=b&&d*255>60*v&&d*255<190*v){const h=30*(g-b)/d;if(h>=18&&h<=32)or++}}
  if(or<n*.3)return 0;let mx=0,rang=-1,autre=0;
  for(const m of badges){const l=m.l,h=m.h;let top=0;for(let y=y0-36;y<=y0-29;y++)for(let x=Math.max(x0-80,0);x<=x0-72;x++){      // le badge est toujours la, a quelques pixels pres
    let si=0,sm=0,ii=0,mm=0,im=0;
    for(let j=0;j<h;j++)for(let i=0;i<l;i++){const c=img[(y+j)*LARGE+x+i],a=.299*(c>>16&255)+.587*(c>>8&255)+.114*(c&255),e=m.v[j*l+i];si+=a;sm+=e;ii+=a*a;mm+=e*e;im+=a*e}
    const q=l*h,t=(ii-si*si/q)*(mm-sm*sm/q),s=t<=0?0:(im-si*sm/q)/Math.sqrt(t);if(s>top)top=s}
    if(top>mx){autre=mx;mx=top;rang=m.rang}else if(top>autre)autre=top}
  return mx>.85||mx>.7&&mx-autre>.15?rang:-1;      // un reflet passe parfois sur le badge : il reste loin devant les autres
}
const loin=(a,b,e)=>Math.abs(mod(a-b+(e>>1),e)-(e>>1));
function lignes(vus,ecart,de,a){
  let ref=-1,top=0;for(const v of vus){let n=0;for(const w of vus)if(loin(v,w,ecart)<=7)n++;if(n>top){top=n;ref=v}}
  const out=[];if(ref<0)return out;let d=0,n=0;
  for(const w of vus)if(loin(ref,w,ecart)<=7){d+=mod(w-ref+(ecart>>1),ecart)-(ecart>>1);n++}
  for(let y=de+mod(ref+R(d/n)-de,ecart);y<a;y+=ecart)out.push(y);return out;
}
/** Garde seulement une vraie liste : des lignes qui se suivent, au moins 3 cases et 2 colonnes. */
function liste(l,ecart){
  let mieux=[];
  for(const a of l){const g=[a];let bouge=true;while(bouge){bouge=false;for(const b of l)if(!g.includes(b)&&g.some(c=>Math.abs(b.y-c.y)<ecart*1.2)){g.push(b);bouge=true}}if(g.length>mieux.length)mieux=g}
  return mieux.length>=3&&new Set(mieux.map(v=>v.x)).size>1?mieux:[];
}
function uneCase(img,haut,x,y){
  const e=etoiles(img,haut,x,y,8,true),coul=couleur(img,x,y);if(!e||!coul)return null;
  let v=portrait(img,x,e[3],false,coul);if(!v)return null;
  if(v.note<.8||v.note-v.second<.05){if(v.note>=.8)return null;v=portrait(img,x,e[3],true,coul);if(!v||v.note<.82||v.note-v.second<.12)return null}
  v.etoiles=e[0];v.zenkai=e[0]>=7?zenkai(img,x,e[3]):0;return v;
}
function reperes(img,haut,xs,de,a){const vus=[];for(const x of xs)for(let y=de;y<a;y+=6){const e=etoiles(img,haut,x,y,6,false);if(e&&couleur(img,x,e[3]))vus.push(e[3])}return vus}
function persos(img){
  const haut=img.length/LARGE,xs=[0,1,2,3].map(k=>ETOILE_X+COLONNE*k),l=[];
  for(const y of lignes(reperes(img,haut,xs,haut*2/5|0,haut*.93),206,haut/5|0,haut*.95|0))for(const x of xs){const v=uneCase(img,haut,x,y);if(v)l.push(v)}
  return liste(l,206);
}
/** Les 6 persos du profil d'un joueur : 2 lignes de 3. Tout est lu, ou rien. */
function team(img){
  const haut=img.length/LARGE,xs=[225,496,767];
  for(const y of lignes(reperes(img,haut,xs,haut/3|0,haut*.8),237,haut/3|0,haut*.7|0)){const l=[];for(let r=0;r<2;r++)for(const x of xs){const v=uneCase(img,haut,x,y+237*r);if(v)l.push(v)}if(l.length===6)return l}
  return [];
}

// ---- equipements
function moyenne(img,x,y){let r=0,g=0,b=0;const haut=img.length/LARGE;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const c=img[Math.max(0,Math.min(haut-1,y+j))*LARGE+Math.max(0,Math.min(LARGE-1,x+i))];r+=c>>16&255;g+=c>>8&255;b+=c&255}return [r/9|0,g/9|0,b/9|0]}
const ecart=(a,b)=>Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]),Math.abs(a[2]-b[2]));
function possede(img,x,y){
  let jaune=0;for(const [a,b] of [[59,50],[59,68],[50,59],[68,59]]){const c=moyenne(img,x+a,y+b);if(c[0]>200&&c[1]>180&&c[2]<90)jaune++}if(jaune>=3)return true;
  const M=(a,dy)=>moyenne(img,x+a,y+61+dy),entre=(p,v,dy)=>p.filter((a,k)=>{const c=M(a,dy);return Math.min(ecart(c,M(v[k],dy)),ecart(c,M(v[k+1],dy)))>38}).length;
  for(let dy=-4;dy<=4;dy+=2)if(entre([-27,0,27],[-40,-13,14,40],dy)>=2||entre([-13,14],[-27,0,27],dy)===2)return true;
  return false;
}
function lumiere(img,x,y){let m=255;for(let i=-2;i<=2;i++){const c=img[y*LARGE+x+i];m=Math.min(m,Math.max(c>>16&255,c>>8&255,c&255))}return m}
/** v = verte, j = doree, r = rouge, n = case fermee, "" = pas sur. */
function pierre(img,x,y){
  const haut=img.length/LARGE,n=[0,0,0,0];if(y<2||y+2>=haut)return "";
  for(let j=-2;j<=2;j++)for(let i=-6;i<=6;i++){const c=img[(y+j)*LARGE+x+i],r=c>>16&255,g=c>>8&255,b=c&255,v=Math.max(r,g,b),d=v-Math.min(r,g,b);
    if(v<62&&d<34){n[3]++;continue}if(d===0||d*100<v*30)continue;const h=teinte(r,g,b,v,d);if(h>=45&&h<=85)n[0]++;else if(h>=10&&h<=30)n[1]++;else if(h>=155||h<=5)n[2]++}
  for(let k=0;k<4;k++)if(n[k]*100>65*60)return "vjrn"[k];return "";
}
function pierres(img,x,y){
  const vus={};let m="";
  for(const p of [[-28,-1,27],[-14,13]]){
    for(let dy=57;dy<=65;dy++){let s="";for(const q of p){const c=pierre(img,x+q,y+dy);if(!c)break;s+=c}if(s.length<p.length||s[0]==="n"||/n[vjr]/.test(s))continue;vus[s]=(vus[s]||0)+1;if(!m||vus[s]>vus[m])m=s}
    if(m)return vus[m]>=2?m:""}
  return "";
}
function eveille(img,x,y){
  const M=(a,b)=>moyenne(img,x+a,y+b);let o=0;
  for(const b of [-1,1])for(const a of [-1,1]){let oui=false;for(let e=84;e<=98;e+=2){const c=M(a*e,b*e);if(c[0]>215&&c[1]>115&&c[1]<200&&c[2]<95)oui=true}if(oui)o++}
  if(o>=3)return false;
  for(const b of [-1,1]){const g=M(-78,b*78),d=M(78,b*78);if(ecart(g,d)>60||g[1]<Math.min(g[0],g[2])||d[1]<Math.min(d[0],d[2]))continue;
    let n=0;for(const a of [-1,1]){const c=M(a*78,b*78);if(Math.min(ecart(c,M(a*93,b*78)),ecart(c,M(a*78,b*93)))>20)n++}if(n<2)continue;
    let barre=0;for(let i=-20;i<=20;i+=10){let top=0;for(let j=80;j<=88;j++)top=Math.max(top,ecart(M(i,b*j),M(i,b*96)));if(top>18)barre++}if(barre>=4)return true}
  return false;
}
function unEquip(img,cx,cy,E){
  const b=bout(img,cx-45,cy-40,100,75,E/32);if(b.plat)return null;
  const gx=R((E/2-45)/(E/32)),gy=R((E/2-40)/(E/32)),l=dessinsE.map(d=>({d,note:meilleur(b,d.gros,gx-1,gx+1,gy-2,gy+2).n})).sort((p,q)=>q.note-p.note);
  const r={x:cx,y:cy,note:-1,second:-1,code:null,etoiles:0,zenkai:0,pierres:""},fins=[];
  for(let t=E-8;t<=E+8;t+=4)fins.push([bout(img,cx-45,cy-40,100,75,t/64),R((t/2-45)/(t/64)),R((t/2-40)/(t/64))]);
  const g=l.slice(0,12),tops=g.map(()=>-1);
  for(const [f,fx,fy] of fins)g.forEach((m,k)=>{tops[k]=Math.max(tops[k],meilleur(f,m.d.fin,fx-3,fx+3,fy-4,fy+4).n)});
  for(let k=0;k<g.length;k++){const m=g[k],top=tops[k];if(top>r.note){r.second=r.note;r.note=top;r.code=m.d.code}else if(top>r.second)r.second=top}
  return r.note>.8&&r.note-r.second>.15||r.note>.68&&r.note-r.second>.24?r:null;
}
function equips(img){
  const haut=img.length/LARGE,vus=[],de=haut*2/5|0;
  for(let k=0;k<5;k++){const cx=111+210*k;let debut=-1;
    for(let y=de;y<haut*.95;y++){let clair=0;for(let x=cx-54;x<cx+54;x+=4){const c=img[y*LARGE+x],r=c>>16&255,g=c>>8&255,b=c&255,v=Math.max(r,g,b);if(v>165&&v-Math.min(r,g,b)<26)clair++}
      const fond=clair>=24;if(!fond&&debut<0)debut=y;if(fond&&debut>=0){const t=y-debut;if(t>140&&t<172)vus.push(debut+(t>>1));debut=-1}}}
  for(let k=0;k<5;k++){const cx=111+210*k;let debut=-1;
    for(let y=de;y<haut*.97;y++){let oui=true,plein=0;for(const q of [-28,-1,27]){const c=pierre(img,cx+q,y);if(!c){oui=false;break}if(c!=="n")plein++}
      if(oui)oui=plein>0&&lumiere(img,cx-15,y)<120&&lumiere(img,cx+13,y)<120;
      if(oui&&debut<0)debut=y;if(!oui&&debut>=0){const t=y-debut;if(t>=2&&t<14)vus.push(debut+(t>>1)-61);debut=-1}}}
  if(vus.length<2)return [];const l=[];
  for(const y of lignes(vus,210,de,haut*.92|0))for(let k=0;k<5;k++){const x=111+210*k;if(!possede(img,x,y))continue;const v=unEquip(img,x,y,162);if(v){if(eveille(img,x,y))v.code+="+";v.pierres=pierres(img,x,y);l.push(v)}}
  return liste(l,210);
}

// ---- le compte : il faut voir 2 fois avant de croire (une photo nette compte double)
let C;const vider=()=>{C={etoiles:{},zenkai:{},equips:{},pierres:{},vusP:{},vusE:{},vusPi:{},teams:{}}};vider();
const points=(m,k,n)=>m[k]=(m[k]||0)+n,voter=(m,c,n)=>{(m[c]??={})[n]=(m[c][n]||0)+1};
const gagnant=v=>+Object.entries(v).sort((a,b)=>b[1]-a[1])[0][0],sur=x=>x.note>.85&&x.note-x.second>.3;
function reconnaitre(img){
  let v=persos(img);if(v.length)return ["persos",v];
  v=team(img);if(v.length)return ["team",v];
  v=equips(img);return [v.length?"equips":"rien",v];
}
function noter(quoi,v,poids=1){
  if(quoi==="persos")for(const x of v){points(C.vusP,x.code,(x.note>.9&&x.note-x.second>.2?2:1)*poids);voter(C.etoiles,x.code,x.etoiles);voter(C.zenkai,x.code,x.zenkai)}
  else if(quoi==="team")C.teams[v.map(x=>x.code+x.etoiles).join(" ")]=v.map(x=>[x.code,x.etoiles,x.zenkai]);
  else if(quoi==="equips"){
    const page={},pp={},surs={};
    for(const x of v){if(x.pierres)points(pp,x.code+"|"+x.pierres,1);points(page,x.code,1);surs[x.code]=sur(x)&&surs[x.code]!==false}
    for(const k in pp)for(let j=1;j<=pp[k];j++)if(points(C.vusPi,k+"#"+j,poids)>=2)C.pierres[k]=Math.max(C.pierres[k]||0,j);
    for(const k in page)for(let j=1;j<=page[k];j++)if(points(C.vusE,k+"#"+j,(surs[k]?2:1)*poids)>=2)C.equips[k]=Math.max(C.equips[k]||0,j);
  }
}
const lus=()=>Object.keys(C.etoiles).filter(c=>C.vusP[c]>=2);
const compte=()=>({persos:lus().length,equips:Object.values(C.equips).reduce((a,b)=>a+b,0),teams:Object.keys(C.teams).length});
const resultat=()=>({persos:Object.fromEntries(lus().map(c=>[c,[gagnant(C.etoiles[c]),gagnant(C.zenkai[c])]])),equips:C.equips,teams:Object.values(C.teams),recos:{},pierres:C.pierres,inconnus:[]});

/** pixels RGBA (1080 px de large) -> un entier par point */
function points32(o){const p=new Int32Array(o.length/4);for(let i=0,k=0;i<p.length;i++,k+=4)p[i]=o[k]<<16|o[k+1]<<8|o[k+2];return p}
/** Mosaique : dessins de 64 x 64, 38 par ligne. infos = {cotes, l:[[code,equip,couleur]], badges:[{rang,l,h,v}]} */
function charger(infos,o,large){
  const par=large/64;infos.l.forEach(([code,eq,coul],n)=>{const fin=new Uint8Array(64*64*3),x0=n%par*64,y0=(n/par|0)*64;let k=0;for(let y=0;y<64;y++)for(let x=0;x<64;x++){const i=((y0+y)*large+x0+x)*4;fin[k++]=o[i];fin[k++]=o[i+1];fin[k++]=o[i+2]}ajouter(code,fin,!!eq,coul)});
  badges.push(...infos.badges);
}
if(typeof module!=="undefined")module.exports={accelerer,charger,points32,persos,team,equips,reconnaitre,noter,compte,resultat,vider};
else if(typeof document!=="undefined")self.Lecteur={noter,compte,resultat,vider};      // la page compte, les ouvriers regardent
else onmessage=async e=>{const d=e.data;
  try{
    if(d.t==="charger"){if(d.wasm)await accelerer(d.wasm);charger(d.infos,new Uint8Array(d.o),d.large);postMessage({t:"pret",vite:!!W})}
    else if(d.t==="image"){const [quoi,v]=reconnaitre(points32(new Uint8Array(d.o)));postMessage({t:"lu",quoi,v,o:d.o},[d.o])}
  }catch(x){postMessage({t:"erreur",m:String(x&&x.message||x)})}
};
})();
