/* La partie lourde du lecteur : comparer un bout d'ecran avec un dessin, a plusieurs places.
   clang --target=wasm32 -O3 -ffast-math -msimd128 -nostdlib -Wl,--no-entry -Wl,--import-memory -o compare.wasm compare.c */
#define E(n) __attribute__((export_name(n)))
typedef unsigned char u8;
static float px, py;
E("x") float x_(void){return px;} E("y") float y_(void){return py;}
/* bout v (w x h x 3), dessin g (l x l x 3 octets), places xa..xb, ya..yb. Rend la meilleure note (-1 a 1). */
E("meilleur") float meilleur(const float*restrict v,int w,int h,const u8*restrict g,int l,int xa,int xb,int ya,int yb){
  float top=-1;int n=w*h;px=xa;py=ya;
  for(int y=ya;y<=yb;y++)for(int x=xa;x<=xb;x++){
    if(x<0||y<0||x+w>l||y+h>l)continue;
    int r=0,s=0,u=0,q=0;float p=0;
    for(int j=0;j<h;j++){const u8*a=g+((y+j)*l+x)*3;const float*b=v+j*w*3;int e=w*3;
      for(int i=0;i<e;i++){int c=a[i];q+=c*c;p+=b[i]*(float)c;}
      for(int i=0;i<w;i++){r+=a[i*3];s+=a[i*3+1];u+=a[i*3+2];}
    }
    double t=q-((double)r*r+(double)s*s+(double)u*u)/n;if(t<n*30)continue;
    float k=p/__builtin_sqrtf((float)t);if(k>top){top=k;px=x;py=y;}
  }
  return top;
}
