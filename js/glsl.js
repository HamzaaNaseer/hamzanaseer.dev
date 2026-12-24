// All shaders for the desert. Everything on screen is generated here: no models, no textures, no images.

export const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
`;

export const QUAD_VS = `#version 300 es
out vec2 uv;void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}`;

// The large shape of the land. The name sits on the face of a tall dune, the valley with the
// projects runs away from it along +z, and dunes line both sides of that valley.
export const LAND = `
float asym(float f){const float a=.76;float u=f/a,d=(1.-f)/(1.-a);return f<a?u*(.42+.58*u):d*(.3+.7*d);}
float beach(vec2 p){float z=p.y;return .046*(z-1.)+.05*(vn(p*.33+9.)-.5)*smoothstep(-6.,3.,z)+.55*smoothstep(7.,15.,z)*(.6+.8*vn(p*.2));}
float land(vec2 p){
  if(p.x>300.)return beach(p);
  float x=p.x,z=p.y,sx=x<0.?-1.:1.,ax=abs(x);
  float n1=vn(p*.085+3.1)-.5,n2=vn(p*.21+7.7)-.5;
  float h=.13*n2+.2*n1;
  float side=smoothstep(8.6,20.,ax)*smoothstep(2.,16.,z);
  float ph=(ax+2.7*sin(z*.12+sx*1.3)+1.1*sin(z*.29+sx*2.1)+2.4*n1)/9.2;
  h+=side*2.9*asym(fract(ph))*(.65+.7*vn(vec2(floor(ph)*3.1+sx*7.,z*.06)));
  // the dune that carries the name
  float zc=-9.4+1.7*sin(x*.19+.55)+.75*sin(x*.43+2.1)+.03*x;
  float hc=3.35+.6*sin(x*.15-.9)+.18*sin(x*.41+.4);
  float t=clamp((5.5-z)/(5.5-zc),0.,1.);
  float face=hc*mix(t*t*(3.-2.*t),t,.62);
  float back=hc-(zc-z)*.66;
  float far=smoothstep(-13.,-24.,z);
  float q=(z+3.*sin(x*.07+1.)+1.6*sin(x*.17+2.6)+3.*n1)/13.;
  float fd=far*(3.6*asym(fract(-q))*(.6+.8*vn(vec2(floor(-q)*5.3,x*.045)))-.4);
  // long winding ridges beyond it, one side lit and one side dark
  float u=dot(p,vec2(.52,.854)),v=dot(p,vec2(-.854,.52));
  float w2=(u+4.2*sin(v*.135+.6)+1.5*sin(v*.31+2.2)+.5*sin(v*.77))/19.;
  float f2=abs(fract(w2)*2.-1.);float id=floor(w2);
  float rg=(1.-pow(f2,1.12))*4.5*(.55+.75*vn(vec2(id*4.7,v*.055+id)))*smoothstep(-13.5,-27.,z);
  fd=max(fd,rg-.9);
  float dune=z>zc?face:max(back,fd-1.2);
  h=mix(h,h*.35+dune,smoothstep(9.,4.,z));
  return h;
}`;

export const BASE_FS =
  COMMON +
  LAND +
  `
uniform vec4 uW;in vec2 uv;out vec4 o;
void main(){vec2 p=uW.xy+(uv*2.-1.)*uW.z;float e=uW.w*.75;
  float h=land(p),a=land(p+vec2(e,0)),b=land(p-vec2(e,0)),c=land(p+vec2(0,e)),d=land(p-vec2(0,e));
  o=vec4(h,(a-b)/(2.*e),(c-d)/(2.*e),1.);}`;

// Wind ripples and grain, baked once into a tiling texture.
export const RIPPLE_FS =
  COMMON +
  `
in vec2 uv;out vec4 o;
float hp(vec2 i,float n){return h21(mod(i,n)+n*1.7);}
float pn(vec2 p,float n){p*=n;vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hp(i,n),hp(i+vec2(1,0),n),f.x),mix(hp(i+vec2(0,1),n),hp(i+vec2(1,1),n),f.x),f.y);}
float rip(vec2 q){
  float w=2.6*pn(q,3.)+1.25*pn(q+.31,7.)+.5*pn(q+.63,15.);
  float a=.35+.9*smoothstep(.25,.75,pn(q+.17,5.));
  float s=.5+.5*cos(6.2831853*(22.*q.y+w));
  return pow(s,1.35)*a;}
void main(){float e=1./1024.;float h=rip(uv);
  vec2 g=vec2(rip(uv+vec2(e,0))-h,rip(uv+vec2(0,e))-h)/e;
  float gr=h21(floor(uv*1024.)+.5);
  float c=.5*pn(uv+.4,24.)+.3*pn(uv+.1,61.)+.2*pn(uv+.8,127.);
  o=vec4(clamp(g/240.+.5,0.,1.),gr,c);}`;

// One system drawn as channels and pools. rg: arrival time and signed distance.
export const PLAN_FS =
  COMMON +
  `
#define NS 84
#define NP 12
uniform vec4 uSeg[NS];uniform vec4 uSegT[NS];uniform int uNS;
uniform vec4 uPool[NP];uniform int uNP;uniform float uHalf;uniform vec4 uLab[NP];uniform int uNL;
in vec2 uv;out vec4 o;
void main(){vec2 p=(uv*2.-1.)*uHalf;float bare=0.;
  for(int i=0;i<uNL;i++){vec2 k=abs(p-uLab[i].xy)-uLab[i].zw;bare=max(bare,smoothstep(.10,.0,max(k.x,k.y)));}
  p+=.10*(vec2(vn(p*1.1+4.),vn(p*1.1+19.))-.5)+.035*(vec2(vn(p*4.3),vn(p*4.3+9.))-.5);
  float sd=1e3,T=9.,Ti=9.,pool=0.,sm=0.;
  for(int i=0;i<uNS;i++){vec4 s=uSeg[i];vec4 t=uSegT[i];vec2 a=p-s.xy,b=s.zw-s.xy;
    float k=clamp(dot(a,b)/dot(b,b),0.,1.);float d=length(a-b*k)-t.z;float tt=mix(t.x,t.y,k);
    if(d<sd){sd=d;T=tt;}if(d<0.)Ti=min(Ti,tt);}
  float ps=1e3;
  for(int i=0;i<uNP;i++){vec4 q=uPool[i];vec2 a=p-q.xy;float an=atan(a.y,a.x+1e-5);float r=q.z*(1.+.10*sin(an*3.+q.x*5.)+.05*sin(an*5.+q.y*9.));
    float d=length(a)-r;float tt=q.w+.05*length(a)/q.z;
    if(d<ps)ps=d;
    if(d<sd){sd=d;T=tt;}if(d<0.)Ti=min(Ti,tt);}
  pool=smoothstep(.15,-.45,ps);
  o=vec4(sd<0.?Ti:T,sd,pool,1.-bare);}`;

// Where a fingertip has been. Moves with the window, slowly healed by the wind.
export const TRAIL_FS =
  COMMON +
  `
uniform sampler2D tPrev;uniform vec4 uW,uWp;uniform vec4 uSegm;uniform float uOn,uHeal,uRad;
in vec2 uv;out vec4 o;
void main(){vec2 p=uW.xy+(uv*2.-1.)*uW.z;vec2 u=(p-uWp.xy)/(2.*uWp.z)+.5;float v=0.;
  if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.)v=texture(tPrev,u).r*uHeal;
  if(uOn>.5){vec2 a=p-uSegm.xy,b=uSegm.zw-uSegm.xy;
    float l=max(dot(b,b),1e-6);float d=length(a-b*clamp(dot(a,b)/l,0.,1.))/uRad;
    d*=1.+.22*(vn(p*9.)-.5);
    float groove=-.15*exp(-d*d*1.3)*uRad/.2,rim=.05*exp(-pow((d-1.75)/.5,2.))*uRad/.2;
    v=min(v,groove);v+=max(0.,rim-max(v,0.))*step(-.01,v);}
  o=vec4(v,0.,0.,1.);}`;

// Everything that cuts into the sand near the camera, in one height map.
// r: height, g: arrival time of the water, b: distance to the bank, a: bushes
export const DETAIL_FS =
  COMMON +
  `
uniform vec4 uW;uniform sampler2D tPlanA,tPlanB,tTrail,tTextA,tTextB;
uniform vec4 uPlanA,uPlanB;uniform vec2 uPlanOn;uniform vec4 uTxt,uTxtB;uniform vec3 uCarve;uniform float uFillA,uFillB;uniform vec2 uWind;
in vec2 uv;out vec4 o;
float carve(sampler2D t,vec4 r,vec2 p){vec2 q=(p-r.xy)/r.zw+.5;if(q.x<=0.||q.x>=1.||q.y<=0.||q.y>=1.)return 9.;
  return (texture(t,vec2(q.x,q.y)).r-.5)*-1.6;}
float groove(float d){if(uCarve.z<.99)return -.23*smoothstep(.025,-.075,d)+.018*exp(-pow((d-.055)/.04,2.));return -.25*smoothstep(.02,-.17,d)+.038*exp(-pow((d-.09)/.065,2.));}
void main(){vec2 p=uW.xy+(uv*2.-1.)*uW.z;float h=0.,T=9.,sd=9.,veg=0.;
  float edge=(.05*(vn(p*7.)-.5)+.03*(vn(p*19.)-.5))*(uCarve.z<.99?.35:1.);
  // letters, wiped by the wind from one word to the next
  float ts=9.;float w=dot(p-uTxt.xy,uWind)+2.2*(vn(p*.55+3.)-.5)+.9*(vn(p*2.3)-.5);
  float ka=smoothstep(uCarve.x-1.1,uCarve.x+1.1,w),kb=smoothstep(uCarve.y+1.1,uCarve.y-1.1,w);
  if(uCarve.z>0.){float a=carve(tTextA,uTxt,p),b=carve(tTextB,uTxtB,p);
    h+=uCarve.z*(groove(a+edge*.35)*ka+groove(b+edge*.35)*kb);ts=min(mix(9.,a,step(.3,ka)),mix(9.,b,step(.3,kb)));}
  // channels and pools
  float fill=0.;vec4 s=vec4(9.);bool on=false;
  vec2 qa=(p-uPlanA.xy)/(2.*uPlanA.z)+.5,qb=(p-uPlanB.xy)/(2.*uPlanB.z)+.5;
  if(uPlanOn.x>.5&&qa.x>0.&&qa.x<1.&&qa.y>0.&&qa.y<=1.){s=texture(tPlanA,qa);fill=uFillA;on=true;}
  else if(uPlanOn.y>.5&&qb.x>0.&&qb.x<1.&&qb.y>0.&&qb.y<1.){s=texture(tPlanB,qb);fill=uFillB;on=true;}
  if(on){T=s.r;sd=s.g;float D=mix(.40,.56,s.b);
    float d=sd+edge*.8;
    h+=-D*smoothstep(.02,-.34,d)+.085*exp(-pow((d-.13)/.11,2.));
    // bushes come up along the bank a moment after the water passes
    vec2 g=p*3.4;vec2 c=floor(g);
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 id=c+vec2(i,j);vec2 r=h22(id);
      vec2 q=(id+.2+.6*r)/3.4;float k=h21(id+31.7);
      vec2 qq=(uPlanOn.x>.5&&on&&qa.y<=1.&&qa.y>0.)?(q-uPlanA.xy)/(2.*uPlanA.z)+.5:(q-uPlanB.xy)/(2.*uPlanB.z)+.5;
      vec4 sq=(qa.y<=1.&&qa.y>0.&&uPlanOn.x>.5)?textureLod(tPlanA,qq,0.):textureLod(tPlanB,qq,0.);
      float near=smoothstep(.62,.1,sq.g)*step(.10,sq.g)*step(.5,sq.a);
      float grow=smoothstep(.015,.11,fill-sq.r-.02-.06*r.x);
      if(k<near*.62){float R=(.05+.10*r.y*r.y+.03*near)*grow;float dd=length(p-q);
        float lob=1.+.25*sin(atan(p.y-q.y,p.x-q.x+1e-5)*5.+k*40.);
        veg=max(veg,sqrt(max(0.,1.-dd*dd/(R*R*lob+1e-5)))*R*1.25);}}
  }
  h+=texture(tTrail,uv).r;if(ts<sd){sd=ts;T=9.;}
  o=vec4(h,T,sd,veg);}`;

// Sun shadows, marched across the height map. Runs only when something moved.
export const SHADOW_FS =
  COMMON +
  `
uniform vec4 uW,uWF,uWN;uniform sampler2D tBase,tDet;uniform vec3 uSun;uniform int uSteps;uniform float uNear,uGrow,uStart;
in vec2 uv;out vec4 o;
float H(vec2 p){float h=textureLod(tBase,(p-uWF.xy)/(2.*uWF.z)+.5,0.).r;
  vec2 q=(p-uWN.xy)/(2.*uWN.z)+.5;if(uNear>.5&&q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec4 d=textureLod(tDet,q,0.);h+=d.r+d.a;}return h;}
void main(){vec2 p=uW.xy+(uv*2.-1.)*uW.z;vec2 q=(p-uWN.xy)/(2.*uWN.z)+.5;
  float h=texture(tBase,(p-uWF.xy)/(2.*uWF.z)+.5).r;if(uNear>.5)h+=textureLod(tDet,q,0.).r;
  h+=.006;vec2 d=normalize(uSun.xz);float tn=uSun.y/length(uSun.xz);
  float t=uStart,s=1.;float j=h21(gl_FragCoord.xy);t*=.8+.4*j;
  for(int i=0;i<uSteps;i++){float dh=h+t*tn-H(p+d*t);s=min(s,.5+.5*dh/(t*.055+.004));if(s<=0.)break;t*=uGrow;}
  s=clamp(s,0.,1.);o=vec4(s*s*(3.-2.*s));}`;

// The sea. A wave rushes up, slows, drains back, and leaves the sand wet.
export const SEA = `
#ifdef SEA
float swash(float x,float t){float n=1.5*vn(vec2(x*.13,1.))+.5*vn(vec2(x*.47,4.));float ph=fract(t*.088+n*.2);
  return smoothstep(0.,.30,ph)*(1.-smoothstep(.32,.95,ph));}
float lvlAt(vec2 p,float t){return .010+.135*swash(p.x,t)+.012*(vn(p*.9+vec2(0.,t*.4))-.5);}
float wetAt(vec2 p,float t){float m=0.;for(int i=0;i<7;i++){float k=float(i)*1.15;m=max(m,lvlAt(p,t-k)-.0045*k);}return m;}
float surf(vec2 p,float t,float D){float n=1.5*vn(vec2(p.x*.13,1.))+.5*vn(vec2(p.x*.47,4.));return fract(t*.088+n*.2+D*.055+.25*(vn(vec2(p.x*.25,D*.1))-.5));}
#endif
`;

export const LAND_VS =
  COMMON +
  SEA +
  `
layout(location=0) in vec2 aP;
uniform mat4 uVP;uniform vec4 uGrid;uniform vec4 uWF,uWN;uniform sampler2D tBase,tDet;uniform float uTime;
out vec3 vP;
float warp(float u,float k){return u*mix(1.,u*u,k);}
void main(){
  vec2 p=uGrid.xy+vec2(warp(aP.x,uGrid.w),warp(aP.y,uGrid.w))*uGrid.z;
  float h=textureLod(tBase,(p-uWF.xy)/(2.*uWF.z)+.5,0.).r;
  vec2 q=(p-uWN.xy)/(2.*uWN.z)+.5;
  if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)h+=textureLod(tDet,q,1.).r;
#ifdef SEA
  float L=lvlAt(p,uTime);float D=max(0.,1.-p.y);
  float far=smoothstep(1.5,9.,D);float cr=surf(p,uTime,D);float hump=exp(-pow((fract(cr+.5)-.5)*16.,2.))*far*smoothstep(26.,12.,D);
  h=max(h,L+far*.05*(vn(p*.6+uTime*.35)-.5)+.11*hump);
#endif
  vP=vec3(p.x,h,p.y);gl_Position=uVP*vec4(vP,1.);}`;

export const LIGHT = `
uniform vec3 uEye,uSun,uDisc,uSunC,uSkyC,uBounce,uHaze,uSandA,uSandB,uZen;uniform float uTime,uExp;
vec3 tone(vec3 c){c=max(c,0.)*uExp;vec3 a=1.-exp(-c);a=mix(vec3(dot(a,vec3(.3,.59,.11))),a,1.08);return pow(clamp(a,0.,1.),vec3(1./2.2));}
vec3 sky(vec3 d){float y=max(d.y,0.);vec3 c=mix(uHaze,uZen,smoothstep(.015,.17,y));
  float s=max(dot(d,uDisc),0.);
#ifdef SEA
  c=mix(uHaze,uZen,smoothstep(.0,.42,y));
  float az=atan(d.x,-d.z);float cl=smoothstep(.56,.74,vn(vec2(az*3.2+uTime*.004,y*46.))*.62+.38*vn(vec2(az*9.,y*120.)))*smoothstep(.03,.09,y)*smoothstep(.40,.16,y);
  c=mix(c,uHaze*vec3(1.2,1.9,2.2),cl*.5);
  c+=uSunC*(.020*pow(s,8.)+.06*pow(s,60.));
#else
  c+=uSunC*(.05*pow(s,6.)+.10*pow(s,60.));
#endif
  return c;}
// the sky as water sees it: no clouds, no hard horizon
vec3 skyR(vec3 d){float y=sqrt(d.y*d.y+.0009);vec3 c=mix(uHaze,uZen,smoothstep(0.,.42,y));float s=max(dot(normalize(vec3(d.x,y,d.z)),uDisc),0.);return c+uSunC*(.02*pow(s,8.)+.06*pow(s,60.));}
`;

export const LAND_FS =
  COMMON +
  LIGHT +
  SEA +
  `
in vec3 vP;out vec4 o;
uniform vec4 uWF,uWN;uniform sampler2D tBase,tDet,tSN,tSF,tRip;
uniform float uFillA,uFillB,uSplit,uVeil;uniform vec4 uL1,uL2;uniform float uFog,uDrift;uniform vec2 uTop;uniform vec4 uCalm;uniform vec3 uDamp;uniform float uShadeK;uniform vec2 uWind;uniform float uGust;
vec2 rot(vec2 p,float c,float s){return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
void main(){
  vec2 p=vP.xz;vec3 V=uEye-vP;float dist=length(V);V/=dist;
  vec2 uf=(p-uWF.xy)/(2.*uWF.z)+.5;vec4 b=texture(tBase,uf);
  vec2 un=(p-uWN.xy)/(2.*uWN.z)+.5;vec2 m=smoothstep(vec2(.5),vec2(.47),abs(un-.5));float inN=m.x*m.y;
  float tx=uWN.w/(2.*uWN.z);vec4 d=vec4(0.,9.,9.,0.);vec2 dg=vec2(0.),vg=vec2(0.);float ao=1.;
  if(inN>0.){d=texture(tDet,un);
    vec4 a=texture(tDet,un+vec2(tx,0)),c=texture(tDet,un-vec2(tx,0)),e=texture(tDet,un+vec2(0,tx)),f=texture(tDet,un-vec2(0,tx));
    dg=vec2(a.r-c.r,e.r-f.r)/(2.*uWN.w)*inN;vg=vec2(a.a-c.a,e.a-f.a)/(2.*uWN.w);
    float hb=textureLod(tDet,un,4.6).r,hc=textureLod(tDet,un,3.).r;
    ao=1.-inN*clamp((hb-d.r)*2.1+(hc-d.r)*2.2,-.12,.68);d.r*=inN;d.a*=inN;}
  vec2 g=b.yz+dg;
  // wind ripples: strong on open ground, gone on steep faces, in the cuts and under text
  float steep=length(b.yz);
  float calm=1.;if(uCalm.z>0.){vec2 q=abs(p-uCalm.xy)/uCalm.zw;calm=smoothstep(.75,1.25,max(q.x,q.y)+.25*(vn(p*.9)-.5));}
  float ra=smoothstep(.62,.32,steep)*smoothstep(-.10,-.005,d.r)*smoothstep(.09,.03,d.r)*smoothstep(46.,14.,dist)*mix(.18,1.,calm)*smoothstep(.02,.42,d.b);
  float mixr=smoothstep(.35,.65,vn(p*.33+11.));
  vec2 u1=rot(p,.906,.423)*.235,u2=rot(p,.97,.242)*.19+.37;
  vec4 r1=texture(tRip,u1),r2=texture(tRip,u2);
  vec2 rg=mix(rot((r1.xy-.5)*.235,.906,-.423),rot((r2.xy-.5)*.19,.97,-.242),mixr)*240.*.0185*ra;
  float fine=texture(tRip,p*1.7).a+texture(tRip,p*5.3+.3).b*.35;
  vec2 gn=(vec2(texture(tRip,p*2.9).b,texture(tRip,p*2.9+.5).b)-.5)*.16*smoothstep(26.,5.,dist);
  vec3 N=normalize(vec3(-(g.x+rg.x+gn.x),1.,-(g.y+rg.y+gn.y)));
  vec3 Ng=normalize(vec3(-g.x,1.,-g.y));
  float sh=mix(texture(tSF,uf).r,1.,0.);if(inN>0.)sh=mix(sh,texture(tSN,un).r,inN);
  // a tall dune off to the side keeps part of the frame in shade
  float t1=dot(p,vec2(-uL1.y,uL1.x)),t2=dot(p,vec2(-uL2.y,uL2.x));
  float e1=dot(p,uL1.xy)-uL1.z+uL1.w*(sin(t1*.33+.8)*.75+.25*sin(t1*.9)),e2=dot(p,uL2.xy)-uL2.z+uL2.w*(sin(t2*.42+.4)*.75+.25*sin(t2*1.05+1.));
  float hh=max(1.6-abs(e1-e2),0.)/1.6;float lit=max(e1,e2)+hh*hh*.4;
  float shade=smoothstep(-.12,.12,lit);sh*=shade;
  vec3 sand=mix(uSandA,uSandB,smoothstep(.3,.75,vn(p*.17+5.)*.7+.3*fine));
  sand*=.90+.22*fine;
  float slip=smoothstep(.40,.62,steep);sand=mix(sand,uSandB*1.02,slip*.5);
  sand*=mix(vec3(1.),uDamp,smoothstep(-.05,-.19,d.r)*step(5.,d.g));
  // water state here
  float fill=p.y<uSplit?uFillA:uFillB;float age=fill-d.g+.016*(vn(p*3.1)-.5)+.007*(vn(p*9.)-.5);
  float wet=smoothstep(.34,.02,d.b)*smoothstep(-.005,.03,age)*inN;
  sand*=mix(vec3(1.),vec3(.40,.36,.36),wet);
#ifdef SEA
  float ground=b.r+d.r;float L=lvlAt(p,uTime),Wm=wetAt(p,uTime);
  wet=max(wet,smoothstep(-.012,.02,Wm-b.r));sand*=mix(vec3(1.),vec3(.40,.34,.36),smoothstep(-.03,.012,Wm-b.r));
  N=normalize(mix(N,Ng,wet*.7));
#endif
  float ndl=dot(N,uSun);float dif=clamp(ndl*1.12+.015,0.,1.);
  vec3 amb=mix(uBounce,uSkyC,N.y*.5+.5)*ao*mix(uShadeK*vec3(1.30,.88,.80),vec3(1.),shade);
  vec3 c=sand*(uSunC*dif*sh+amb);
  // forward scatter along the crests, and grains that catch the sun
  vec3 Hv=normalize(V+uSun);float rim=pow(1.-max(dot(Ng,V),0.),4.);
  c+=uSunC*sh*rim*.16*sand;
  vec2 gc=floor(p*70.);vec2 gr=h22(gc)-.5;vec3 Gn=normalize(N+vec3(gr.x,0.,gr.y)*1.25);
  float gl=pow(max(dot(Gn,Hv),0.),260.)*smoothstep(17.,4.,dist)*step(.86,h21(gc+3.3));
  c+=uSunC*sand*sh*gl*1.1*(1.-wet)*calm;
  c+=uSunC*sh*wet*pow(max(dot(N,Hv),0.),30.)*.07;
  // bushes
  if(d.a>.004){vec3 Nv=normalize(vec3(-vg.x*.9,1.,-vg.y*.9));float k=h21(floor(p*3.4));
    vec3 leaf=mix(vec3(.045,.12,.035),vec3(.16,.26,.05),clamp(d.a*5.,0.,1.)*.7+.3*k);
    leaf*=.75+.5*fine;
    c=leaf*(uSunC*max(dot(Nv,uSun),0.)*1.05*sh+uSkyC*.9*(.4+d.a*5.));}
  // water
  float lvl=-.125-.30*(1.-smoothstep(0.,.055,age));
  float dep=(lvl-d.r)*inN;
  if(dep>0.&&age>0.&&d.b<.12){
    vec2 fl=vec2(texture(tDet,un+vec2(tx*2.,0)).g-texture(tDet,un-vec2(tx*2.,0)).g,texture(tDet,un+vec2(0,tx*2.)).g-texture(tDet,un-vec2(0,tx*2.)).g);
    float fm=length(fl);vec2 F=fm>1e-6&&fm<.2?fl/fm:vec2(0.,1.);
    float t0=fract(uTime*.35),t1=fract(uTime*.35+.5);float w0=1.-abs(2.*t0-1.);
    vec2 a0=p-F*t0*.9,a1=p-F*t1*.9+3.7;
    vec2 n0=vec2(vn(a0*7.),vn(a0*7.+31.))+.5*vec2(vn(a0*17.),vn(a0*17.+13.));
    vec2 n1=vec2(vn(a1*7.),vn(a1*7.+31.))+.5*vec2(vn(a1*17.),vn(a1*17.+13.));
    vec2 wn=(mix(n1,n0,w0)-.75);
    vec3 Nw=normalize(vec3(wn.x*.30,1.,wn.y*.30));
    vec2 rp=p-V.xz/max(V.y,.3)*dep*.30+wn*dep*.25;
    vec4 bd=texture(tDet,(rp-uWN.xy)/(2.*uWN.z)+.5);float de=max(lvl-bd.r,.0);
    float ca=0.;{vec2 q=rp*3.3;vec2 a=vec2(vn(q+uTime*.35),vn(q+7.-uTime*.3));float v=abs(vn(q*1.7+a*1.6)-.5)*2.;ca=pow(1.-v,7.);}
    vec3 bed=uSandA*.92*(uSunC*(.45+.9*ca*smoothstep(.45,.05,de))*mix(.55,1.,sh)+uSkyC);
    vec3 tr=exp(-de*vec3(8.8,1.5,1.45));
    vec3 deep=vec3(.0,.305,.360)*(vec3(dot(uSunC,vec3(.3,.4,.3)))*.50*mix(.55,1.,sh)+uSkyC*.75)*(.86+.28*vn(p*1.3+wn*.4+uTime*.12));
    vec3 wc=bed*tr+deep*(1.-tr);
    float fr=.02+.98*pow(1.-max(dot(Nw,V),0.),5.);
    vec3 R=reflect(-V,Nw);R.y=abs(R.y);wc=mix(wc,sky(R),fr*.9);
    vec3 Ns=normalize(vec3(wn.x*.95+(vn(p*23.+uTime*1.3)-.5)*.5,1.,wn.y*.95+(vn(p*23.+40.-uTime*1.1)-.5)*.5));
    float sp=pow(max(dot(Ns,Hv),0.),340.)*1.35*smoothstep(.30,.62,vn(p*1.7+uTime*.2))+pow(max(dot(Nw,Hv),0.),24.)*.05;wc+=uSunC*sp*sh;
    float ln=pow(1.-abs(vn(p*vec2(2.6)+wn*.9+uTime*.10)-.5)*2.,9.);wc+=uSunC*vec3(.35,.8,.8)*ln*.045*smoothstep(.05,.2,de);
    float foam=smoothstep(.022,.002,age)*smoothstep(.32,.62,fbm(p*9.+uTime*.6))*.75;
    wc=mix(wc,vec3(.95)*(uSunC*.5+uSkyC),foam);
    float ed=smoothstep(0.,.05,dep);c=mix(c*.8,wc,ed);}
#ifdef SEA
  {float D=max(0.,1.-p.y);
   // wet sand mirrors the sky
   vec3 Rw=reflect(-V,normalize(mix(Ng,vec3(0.,1.,0.),.55)));Rw.y=abs(Rw.y);float fw=.03+.97*pow(1.-max(dot(Ng,V),0.),5.);
   c=mix(c,skyR(Rw),clamp(fw*wet*1.15,0.,.75)*(1.-smoothstep(-.05,-.12,d.r)*.6));
   // letters hold a little water
   float pud=smoothstep(-.115,-.150,d.r)*step(5.,d.g)*inN;
   if(pud>0.){vec2 n0=vec2(vn(p*5.+uTime*.7),vn(p*5.+9.-uTime*.6))-.5;vec3 Np=normalize(vec3(n0.x*.05,1.,n0.y*.05));vec3 R=reflect(-V,Np);R.y=abs(R.y);
     float fr=.14+.86*pow(1.-max(dot(Np,V),0.),3.2);vec3 w=mix(vec3(.02,.10,.14),skyR(R),fr);w+=uSunC*pow(max(dot(R,uDisc),0.),500.)*3.;c=mix(c,w,pud);}
   float dep=L-ground;float open=smoothstep(2.,10.,D);
   if(dep>0.||D>1.){dep=max(dep,0.);
     vec2 q=(p-vec2(400.,0.))*vec2(.62,1.25);
     vec2 a1=vec2(vn(q*3.1+vec2(0.,uTime*.9)),vn(q*3.1+vec2(17.,uTime*.74)))-.5,a2=vec2(vn(q*1.15+vec2(3.,uTime*.55)),vn(q*1.15+vec2(29.,uTime*.47)))-.5,a3=vec2(vn(q*.36+vec2(5.,uTime*.3)),vn(q*.36+vec2(41.,uTime*.26)))-.5;
     vec2 n0=a1*smoothstep(26.,7.,dist)*.8+a2*smoothstep(64.,20.,dist)+a3*1.1;
     float amp=mix(.09,.34,open)*smoothstep(120.,30.,dist);vec3 Nw=normalize(vec3(n0.x*amp,1.,n0.y*amp));
     vec3 R=reflect(-V,Nw);float fr=.02+.98*pow(1.-max(dot(Nw,V),0.),5.);
     vec3 tr=exp(-dep*vec3(6.,1.9,1.7)*1.6);vec3 body=vec3(.0,.20,.27)*(vec3(dot(uSunC,vec3(.33)))*.34+uSkyC*.9);
     vec3 wc=mix(body,c,tr);wc=mix(wc,skyR(R),fr);
     float sp=pow(max(dot(R,uDisc),0.),mix(700.,110.,open));wc+=uSunC*sp*mix(1.2,2.4,open)*vec3(1.,.95,.80);
     // foam: a bright lip on the rush, lace behind it, and broken lines offshore
     float edge=L-b.r;float lip=smoothstep(.0,.006,edge)*smoothstep(.030,.004,edge);
     float lace=smoothstep(.48,.66,1.-abs(fbm(p*3.1+.35*vec2(vn(p*9.),vn(p*9.+5.))+vec2(0.,uTime*.10))-.5)*2.4-.22)*smoothstep(.16,.02,edge)*smoothstep(-.002,.02,edge);
     float cr=surf(p,uTime,D);float line=smoothstep(.86,.985,cr)*smoothstep(1.,.99,cr)*smoothstep(1.2,3.,D)*smoothstep(17.,7.,D);
     line*=smoothstep(.40,.60,fbm(p*vec2(1.3,3.4)+.4*vn(p*7.)+vec2(0.,uTime*.25)));
     float fo=clamp(lip*(.55+.6*vn(p*9.))+lace*.55*smoothstep(.35,.6,vn(p*1.1+3.))+line*.9,0.,1.);
     wc=mix(wc,vec3(.92,.86,.88)*(uSunC*.36+uSkyC*1.05),fo);
     c=mix(c,wc,D>1.?1.:smoothstep(0.,.004,L-ground));}
  }
#endif
  // sand carried by the wind, close to the ground
  float st=vn(vec2(dot(p,uWind)*.55-uTime*2.6,dot(p,vec2(-uWind.y,uWind.x))*3.1)+vec2(0.,1.5*vn(p*.4)));
  float dr=smoothstep(.62,.95,st)*smoothstep(.3,.7,vn(p*.22-uWind*uTime*.33));
  
#ifndef SEA
  c=mix(c,uSandB*(uSunC*.55*sh+uSkyC*1.1),dr*(.16+.5*uGust)*uDrift*smoothstep(4.,9.,dist));
  // sand drifts over whatever lies behind the menu, so the menu stays readable
  if(uTop.x>0.){float k=smoothstep(uTop.x*1.5,uTop.x*.8,uTop.y-gl_FragCoord.y+(vn(p*1.7)-.5)*uTop.x*.7);
    c=mix(c,mix(uSandA,uSandB,.55)*(.93+.14*fine)*(uSunC*.80*shade+mix(uBounce,uSkyC,.95)*mix(uShadeK*vec3(1.30,.88,.80),vec3(1.),shade)),k*.94);}
#endif
#ifdef SEA
  float fog=1.-exp(-pow(max(dist-40.,0.)*.0052,1.6));
#else
  float fog=1.-exp(-pow(max(dist-uFog,0.)*.0165,1.55));
#endif
  c=mix(c,sky(normalize(vP-uEye)*vec3(1.,.15,1.)),clamp(fog,0.,1.));
  o=vec4(tone(c*uVeil)+(h21(gl_FragCoord.xy+fract(uTime))-.5)/200.,1.);}`;

export const SKY_FS =
  COMMON +
  LIGHT +
  `
in vec2 uv;out vec4 o;uniform mat4 uInv;uniform float uVeil,uFar;uniform vec2 uFount;uniform vec4 uSunN;
void main(){vec4 a=uInv*vec4(uv*2.-1.,1.,1.);vec3 d=normalize(a.xyz/a.w-uEye);
  vec3 c=sky(d);
#ifdef SEA
  float sd=length((uv*2.-1.-uSunN.xy)*vec2(uSunN.z,1.));float disc=smoothstep(uSunN.w+.003,uSunN.w-.003,sd)*step(-.022,d.y);c=mix(c,vec3(4.2,2.0,.62),disc);
  // King Fahd's Fountain
  {float az=atan(d.x,-d.z)-uFount.x,y=d.y+.024;float H=uFount.y;float t=uTime*.9;float k=clamp(y/H,0.,1.2);
    float bx=.03*k*k;float fx=az/H-bx;float w=.010+.050*pow(k,1.6);
    float jet=exp(-fx*fx/(w*w))*smoothstep(1.0,.86,k+.10*(vn(vec2(fx*40.,t*3.))-.5))*(.72+.5*vn(vec2(fx*46.,k*20.-t*7.)));
    float q=max(fx,0.);float top=.99-pow(q*3.1,1.5);float drop=smoothstep(0.,.05,q)*smoothstep(top+.02,top-.10,k)*smoothstep(top-.95,top-.12,k+.25*fbm(vec2(fx*22.,k*4.+t*1.2)));
    float veil=drop*smoothstep(.34,.06,q)*(.18+1.0*fbm(vec2(fx*24.+t*.2,k*8.+t*1.6)));
    float f=clamp(jet*.98+veil*.62,0.,1.)*smoothstep(-.004,.006,y);c=mix(c,vec3(2.2,1.45,1.25),f);}
#else
  float disc=smoothstep(.99955,.99968,dot(d,uSun));c+=uSunC*disc*4.;
#endif
  // far ridgelines dissolving into the haze
  if(uFar>0.){float az=atan(d.x,-d.z);
    for(int i=0;i<3;i++){float k=float(i);float s=3.+k*2.2;
      float r=(.052-.013*k)*(vn(vec2(az*s+k*9.,k))*.8+.35*asin(sin(az*s*1.7+k*4.))/1.57+.35)-.006;
      float e=smoothstep(r+.0016,r-.0016,d.y);
      vec3 f=mix(uHaze,uSandA*(uSunC*.34+uSkyC*1.2),.16+k*.15);c=mix(c,f,e);}}
  o=vec4(tone(c*uVeil)+(h21(gl_FragCoord.xy+fract(uTime))-.5)/200.,1.);}`;

// Sand lifted off the crest and driven across the frame.
export const DUST_VS =
  COMMON +
  `
uniform mat4 uVP;uniform vec3 uEye;uniform float uTime,uGust,uPx;uniform vec2 uWind;uniform vec4 uBox;uniform vec4 uWF;uniform sampler2D tBase;
out float vA;out float vL;
void main(){float i=float(gl_InstanceID);vec2 r=h22(vec2(i,3.7)),q=h22(vec2(i,17.3));
  float sp=mix(2.2,5.2,r.x)*(1.+1.6*uGust);float life=fract(r.y+uTime*sp/uBox.w/2.);
  vec2 side=vec2(-uWind.y,uWind.x);
  vec2 p=uBox.xy+uWind*(life*2.-1.)*uBox.w+side*(q.x*2.-1.)*uBox.z;
  p+=side*.35*sin(uTime*1.7+i)+side*.6*(vn(p*.3+uTime*.2)-.5);
  float h=texture(tBase,(p-uWF.xy)/(2.*uWF.z)+.5).r;
  float y=h+.03+q.y*q.y*q.y*(1.1+2.*uGust)*(.4+.6*vn(p*.4-uWind*uTime*.4));
  vec3 a=vec3(p.x,y,p.y);float len=.05+.07*sp*.25;vec3 b=a-vec3(uWind.x,.0,uWind.y)*len;
  vec4 A=uVP*vec4(a,1.),B=uVP*vec4(b,1.);int c=gl_VertexID;
  vec2 dir=normalize(A.xy/A.w-B.xy/B.w+1e-5);vec2 nn=vec2(-dir.y,dir.x);
  float w=max(1.1*uPx,.0065/max(A.w,.1));float s=(c&1)==0?-1.:1.;vec4 P=c<2?A:B;P.xy+=nn*s*w*P.w;
  gl_Position=P;float dist=length(uEye-a);
  vA=smoothstep(0.,.12,life)*smoothstep(1.,.85,life)*smoothstep(.6,3.,dist)*smoothstep(34.,10.,dist)*(.20+.55*uGust)*(.4+.6*q.x);vL=c<2?1.:0.;}`;
export const DUST_FS =
  COMMON +
  LIGHT +
  `
in float vA;in float vL;out vec4 o;uniform float uVeil;
void main(){vec3 c=uSandB*(uSunC*.85+uSkyC);o=vec4(tone(c*uVeil),1.)*vA*vL;}`;

// Under the surface: light shafts, the glittering underside of the water, drifting specks.
// Colours are written directly, so the header can match them exactly.
export const DEEP_FS =
  COMMON +
  `
in vec2 uv;out vec4 o;
uniform vec2 uS;uniform float uTime,uPage,uLine,uD0,uD1,uDusk,uHead;
void main(){float x=uv.x*uS.x,y=(1.-uv.y)*uS.y,t=uTime;
  float l=uLine+7.*sin(x*.0058+t*.9)+4.*sin(x*.0131-t*1.25)+2.2*sin(x*.031+t*2.1);
  float dy=y-l;float a=smoothstep(-.7,.7,dy);if(a<=0.)discard;
  float D=mix(uD0,uD1,y/uS.y);vec3 c=mix(vec3(.047,.361,.412),vec3(.020,.141,.173),D);
  float calm=mix(1.,smoothstep(uHead,uHead*2.1,y),step(1.,uHead));
  vec3 hi=mix(vec3(.30,.66,.62),vec3(1.,.55,.30),uDusk);
  // light shafts from a sun high on the right
  vec2 r=vec2(x,y)-vec2(uS.x*mix(.80,.70,uDusk),-uS.y*.55);float an=atan(r.x,r.y);
  float s=.62*vn(vec2(an*11.+t*.05,t*.11+3.))+.38*vn(vec2(an*31.-t*.08,t*.17));
  s=smoothstep(.40,.92,s);float down=exp(-D*2.6)*exp(-max(dy,0.)/(uS.y*1.5));
  c+=mix(hi,vec3(.62,.50,.36),uDusk)*s*.20*down*calm;
  // the surface seen from below, running away to its own horizon
  if(dy<420.){float z=70./(dy+9.);vec2 q=vec2((x-uS.x*.62)*z*.016,z*2.1+t*.22);
    vec2 wq=.55*vec2(vn(q*1.3+t*.12),vn(q*1.3+9.));float v=abs(vn(q+wq+vec2(t*.16,0.))-.5)*2.;float v2=abs(vn(q*2.1+wq-vec2(t*.2,0.))-.5)*2.;
    float ca=pow(1.-v,5.)*.75+pow(1.-v2,7.)*.45;float f=smoothstep(400.,30.,dy)*smoothstep(0.,16.,dy)*smoothstep(7.5,2.4,z);
    c=mix(c,mix(vec3(.075,.50,.53),vec3(.16,.44,.49),uDusk),exp(-max(dy,0.)/85.)*.62*calm);
    c=mix(c,mix(vec3(.46,.90,.84),vec3(1.,.60,.38),uDusk),clamp(ca*f*mix(.50,.78,uDusk),0.,1.)*calm);
    c=mix(c,vec3(.98,.50,.36),uDusk*exp(-max(dy,0.)/26.)*.55*calm);}
  // specks carried by the current, three distances
  for(int i=0;i<3;i++){float k=float(i),cell=74.+46.*k;vec2 q=vec2(x+t*(5.+3.*k)+14.*sin(t*.21+k),y+uPage*(.30+.24*k)-t*(3.+2.*k))/cell;
    vec2 id=floor(q),f=fract(q)-.5;vec2 j=(h22(id+k*17.)-.5)*.72;float n=h21(id+k*31.+.5);
    float d=length(f-j)*cell;float R=.8+.75*k*n;c+=hi*smoothstep(R+.8,R-.6,d)*step(.45,n)*(.12+.10*k)*(1.-.45*D)*calm;}
  c=mix(c,mix(vec3(.78,.95,.91),vec3(1.,.84,.66),uDusk),smoothstep(4.5,0.,dy)*.8);
  o=vec4(c+(h21(gl_FragCoord.xy+fract(t))-.5)/220.,1.)*a;}`;

// A school of small fish. One quad each.
export const FISH_VS =
  COMMON +
  `
layout(location=0) in vec4 aA;layout(location=1) in vec4 aB;uniform vec2 uS;out vec2 q;out vec4 k;out float px;
void main(){vec2 v=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=v*vec2(1.18,.62);k=aB;px=1./aA.w;
  float s=sin(aA.z),co=cos(aA.z);vec2 r=q*aA.w;r=vec2(co*r.x-s*r.y,s*r.x+co*r.y);if(co<0.)q.y=-q.y;
  vec2 P=(aA.xy+r)/uS*2.-1.;gl_Position=vec4(P.x,-P.y,0.,1.);}`;
export const FISH_FS =
  COMMON +
  `
in vec2 q;in vec4 k;in float px;out vec4 o;uniform float uLine,uD0,uDusk;uniform vec2 uS;uniform float uTime;uniform vec2 uR;
void main(){float x=q.x,y=q.y-.11*sin(x*2.7+k.x)*(.5-.5*x);
  float u=clamp((x+.52)/1.52,0.,1.);float b=.345*pow(max(sin(3.14159*pow(u,.74)),0.),.90);float d=abs(y)-b;
  float v=(-.38-x)/.64;float th=.05+.44*v*v+.06*v;float tail=max(max(abs(y)-th,-v),v-.62-.52*(abs(y)/max(th,.01)-.3));d=min(d,tail*.8);
  float fin=max(abs(x-.02+.35*(y+.42))-.20-.35*(y+.42),max(-(y+.44),y+.1));d=min(d,fin);
  float a=smoothstep(px*.75,-px*.75,d)*k.z;if(a<.01)discard;
  float yy=(1.-gl_FragCoord.y/uR.y)*uS.y;a*=smoothstep(4.,16.,yy-uLine);
  vec3 back=vec3(.10,.44,.47),belly=vec3(.62,.88,.80),sun=mix(vec3(1.,.90,.58),vec3(1.,.72,.45),uDusk);
  vec3 c=mix(back,belly,smoothstep(-.16,.14,y));c=mix(c,sun,k.y*smoothstep(-.24,.02,y));
  c*=1.-.35*smoothstep(.02,.0,abs(length(vec2(x-.72,y+.03))-.03));c*=mix(1.,.62,uD0);
  o=vec4(c,1.)*a;}`;
