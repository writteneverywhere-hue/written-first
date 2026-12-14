#!/usr/bin/env python3
"""Builds hero-demo-19: the hero's weave (from hero-demo-3) in six selectable styles.
Run from the repo root: python3 tools/make_weaves.py"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = (root / 'hero-demo-3/index.html').read_text()

def sub1(s, a, b):
    assert s.count(a) == 1, (s.count(a), a[:70])
    return s.replace(a, b)

import json, cv2, numpy as np
_D = json.loads(re.search(r'var D=(\{.*?\});', src, re.S).group(1)) if re.search(r'var D=(\{.*?\});', src, re.S) else None
_cl = np.array(_D['cl'], float); _m = cv2.imread(str(root / 'hero-demo-3/mask.png'))[:, :, 2]  # r channel (BGR)
_m = cv2.resize(_m, (1122, 1402))
def _reach(c, n, sg):
    t = 0
    while t < 400:
        x, y = c + n * sg * (t + 2)
        if not (0 <= x < 1122 and 0 <= y < 1402) or _m[int(y), int(x)] < 128: break
        t += 2
    return sg * t
_w = []
for i in range(len(_cl)):
    a, b = _cl[max(0, i - 1)], _cl[min(len(_cl) - 1, i + 1)]; tn = (b - a) / np.linalg.norm(b - a); n = np.array([-tn[1], tn[0]])
    _w.append((_reach(_cl[i], n, -1), _reach(_cl[i], n, 1)))
_w = np.array(_w, float); _w[:, 0] = cv2.GaussianBlur(_w[:, :1], (1, 5), 0)[:, 0]; _w[:, 1] = cv2.GaussianBlur(_w[:, 1:], (1, 5), 0)[:, 0]
WID = 'const vec2 WID[28]=vec2[28](' + ','.join('vec2(%.0f.,%.0f.)' % (a, b) for a, b in _w) + ');'
print(WID)

STYLES = [
 ('Original', 'The weave as it is on the site today: loose threads drift in and tighten.'),
 ('Crisp loom', 'Same idea, tightened: straight, fine threads and a clean edge that closes fast.'),
 ('Strung, then woven', 'Every thread is strung toe to cuff first, then one pass locks them into fabric.'),
 ('Knit rows', 'Knitted the way a sock really is: row after row of small V stitches.'),
 ('Cross-wound', 'Two sets of threads wind across each other and close into cloth.'),
 ('Stitch by stitch', 'The sock arrives one stitch at a time, row by row.'),
 ('One thread', 'A single thick yarn runs in from off stage and lays the sock down row by row.'),
 ('Hand-knit', 'Chunky knit stitches form along a bamboo needle that climbs the sock.'),
 ('Shuttle loom', 'Thick threads are strung, then a wooden shuttle carries the yarn across, row by row.'),
]

GLSL = r'''
uniform int uStyle;
float gDM=80.,gDD=120.,gSet=-1.,gBg=-1.,gClip=0.;
float frontAt(float q){ return -60.+(1410.+gDM+gDD+180.)*q; }
// 1: the loom, tightened
vec3 wLoom(vec2 st,float q){
  float s=st.x,t=st.y,P=uP,aa=.55*uPx; gDM=34.; gDD=56.;
  float fr=frontAt(q)+5.*(vnoise(vec2(t*.02,uTime*.3))-.5), d=fr-s;
  float dense=smoothstep(0.,gDM+gDD,d), hw=mix(max(1.1,.8*uPx),P*.62,dense);
  float cov=0.,shade=0.,j0=floor(t/P);
  for(int k=-1;k<=1;k++){
    float j=j0+float(k),h=hash(j),h2=hash(j+51.3),lead=14.+70.*h*h*h;
    if(d<-lead) continue;
    float loose=clamp(-d/lead,0.,1.);
    float wob=sin(s*.05+h*40.+uTime*(1.1+h))*(.8+3.*h2)*loose;
    float dist=abs(t-((j+.5)*P+wob)),w=hw*(1.-.45*loose);
    float c=(1.-smoothstep(w-aa,w+aa,dist))*smoothstep(-lead,-lead+3.*aa,d);
    if(c>cov){cov=c;shade=sqrt(max(0.,1.-dist*dist/(w*w)));}
  }
  if(d>-P){
    float r0=floor(s/P);
    for(int k=-1;k<=1;k++){
      float r=r0+float(k),sr=(r+.5)*P; if(fr<sr) continue;
      float dist=abs(s-sr),c=1.-smoothstep(hw-aa,hw+aa,dist);
      bool over=mod(r+j0,2.)<1.;
      if(c>cov||(over&&c>.5)){cov=max(cov,c);shade=sqrt(max(0.,1.-dist*dist/(hw*hw)));}
    }
  }
  return vec3(cov,shade,d);
}
// 2: every warp thread strung first, then one weaving pass
vec3 wStrung(vec2 st,float q){
  float s=st.x,t=st.y,P=uP,aa=.55*uPx; gDM=30.; gDD=50.; gClip=1.;
  float qa=clamp(q/.38,0.,1.), qb=clamp((q-.4)/.6,0.,1.);
  float fr=qb>0.?frontAt(qb):-1e4, d=fr-s;
  float dense=smoothstep(0.,gDM+gDD,d), hw=mix(max(1.15,.85*uPx),P*.62,dense);
  float cov=0.,shade=0.,j0=floor(t/P);
  for(int k=-1;k<=1;k++){
    float j=j0+float(k),h=hash(j),x=clamp(qa*1.4-.4*h,0.,1.);
    float head=-40.+1560.*(1.-(1.-x)*(1.-x));
    float wob=sin(s*.03+h*40.+uTime*9.)*1.5*(1.-qa)*(1.-dense);
    float dist=abs(t-((j+.5)*P+wob));
    float c=(1.-smoothstep(hw-aa,hw+aa,dist))*(1.-smoothstep(head-3.*aa,head,s));
    if(c>cov){cov=c;shade=sqrt(max(0.,1.-dist*dist/(hw*hw)));}
  }
  if(d>-P){
    float r0=floor(s/P);
    for(int k=-1;k<=1;k++){
      float r=r0+float(k),sr=(r+.5)*P; if(fr<sr) continue;
      float dist=abs(s-sr),c=1.-smoothstep(hw-aa,hw+aa,dist);
      bool over=mod(r+j0,2.)<1.;
      if(c>cov||(over&&c>.5)){cov=max(cov,c);shade=sqrt(max(0.,1.-dist*dist/(hw*hw)));}
    }
  }
  return vec3(cov,shade,d);
}
// 3: knitted in rows of V stitches, each row running across the sock
vec3 wKnit(vec2 st,float q){
  float s=st.x,t=st.y,R=uP*1.25,W=uP*1.6,aa=.55*uPx; gDM=R*10.; gDD=R*6.; gClip=1.;
  float rowPos=q*(1410./R+(gDM+gDD+180.)/R)-2., d=rowPos*R-s;
  float cov=0.,shade=0.,r0=floor(s/R);
  for(int k=-1;k<=1;k++){
    float r=r0+float(k),age=rowPos-r; if(age<0.) continue;
    float dir=mod(r,2.)<1.?1.:-1., head=-250.+500.*clamp(age/8.,0.,1.);
    float ext=1.-smoothstep(head-3.*aa,head,dir*t);
    float dense=smoothstep(3.,15.,age), hw=mix(max(1.3,uPx),R*.6,dense);
    float tri=abs(fract(t/W+.5*r)*2.-1.)*2.-1.;
    float dist=abs(s-((r+.5)*R+tri*R*.5))*.8;
    float c=(1.-smoothstep(hw-aa,hw+aa,dist))*ext;
    if(c>cov){cov=c;shade=sqrt(max(0.,1.-dist*dist/(hw*hw)));}
  }
  return vec3(cov,shade,d);
}
// 4: two families of diagonal threads wind across each other
vec3 wCross(vec2 st,float q){
  float s=st.x,t=st.y,Pd=uP*1.8,aa=.55*uPx; gDM=40.; gDD=90.; gClip=1.;
  float fr=frontAt(q)+110., cov=0.,shade=0.,dmin=1e9;
  float ia=floor((s+t*.9)/Pd), ib=floor((s-t*.9)/Pd);
  for(int f=0;f<2;f++){
    float sg=f==0?1.:-1., u=s+sg*t*.9, dF=fr-s+sg*t*.6-110.;
    dmin=min(dmin,dF);
    float dense=smoothstep(0.,gDM+gDD,dF), hw=mix(max(1.15,.85*uPx),Pd*.39,dense);
    float dist=abs(mod(u,Pd)-Pd*.5)/1.345;
    float c=(1.-smoothstep(hw-aa,hw+aa,dist))*smoothstep(0.,3.*aa,dF);
    bool over=(mod(ia+ib,2.)<1.)==(f==0);
    if(c>cov||(over&&c>.5)){cov=max(cov,c);shade=sqrt(max(0.,1.-dist*dist/(hw*hw)))*(over?1.:.82);}
  }
  return vec3(cov,shade,dmin);
}
// 5: one stitch at a time
vec3 wStitch(vec2 st,float q){
  float s=st.x,t=st.y,C=uP*1.7,aa=.6*uPx; gClip=1.; gDM=C*2.; gDD=C*5.;
  float r=floor(s/C),c=floor(t/C);
  float colF=clamp((c*C+250.)/500.,0.,1.); if(mod(r,2.)>=1.) colF=1.-colF;
  float a=q*(1410./C+34.)-1.-(r+colF*12.);
  vec2 f=vec2(s,t)/C-vec2(r,c)-.5;
  float sc=clamp(a/3.,0.,1.); sc=sc*sc*(3.-2.*sc);
  float half_=.5*sc*mix(.74,1.03,smoothstep(5.,15.,a));
  float e=max(abs(f.x),abs(f.y)), cv=a>0.?1.-smoothstep(-aa/C,aa/C,e-half_):0.;
  gSet=smoothstep(1.,5.,a); gBg=smoothstep(13.,18.,a);
  return vec3(cv,1.-.35*e/max(half_,.01),a*C);
}
// ---- thread-and-tool styles: thick yarn you can see, fed from off stage ----
vec4 gOv=vec4(0.); float gYarn=0.;
const vec3 YARN=vec3(.985,.962,.925);
vec2 at(float s,float t){
  for(int i=0;i<27;i++){ if(s<=uCum[i+1]||i==26){ float u=(s-uCum[i])/(uCum[i+1]-uCum[i]);
    vec2 tn=normalize(mix(uTan[i],uTan[i+1],clamp(u,0.,1.))); return uCl[i]+(uCl[i+1]-uCl[i])*u+vec2(-tn.y,tn.x)*t; } }
  return vec2(0.);
}
__WID__
vec2 wid(float s){ for(int i=0;i<27;i++){ if(s<=uCum[i+1]||i==26) return mix(WID[i],WID[i+1],clamp((s-uCum[i])/(uCum[i+1]-uCum[i]),0.,1.)); } return WID[0]; }
// round strand with a ply twist running along it
float ysh(float x,float a,float w){ return (.46+.54*sqrt(max(0.,1.-x*x)))*(.84+.16*sin(a/w*2.4+x*2.2)); }
void feedYarn(vec2 p,vec2 H,float w,float fade){
  vec2 A=vec2(1260.,-90.), C=mix(H,A,.5)+vec2(0.,80.+16.*sin(uTime*2.3));
  float best=1e9,al=0.,acc=0.; vec2 a=H;
  for(int i=1;i<=10;i++){ float u=float(i)/10.; vec2 b=mix(mix(H,C,u),mix(C,A,u),u);
    vec2 pa=p-a,ba=b-a; float L=length(ba),h=clamp(dot(pa,ba)/(L*L),0.,1.),dd=length(pa-ba*h);
    if(dd<best){best=dd;al=acc+h*L;} acc+=L; a=b; }
  float c=(1.-smoothstep(w-.7*uPx,w+.7*uPx,best))*fade;
  if(c>gOv.a) gOv=vec4(YARN*ysh(best/w,al,w),c);
}
// 6: one thread, laid back and forth in knitted rows
vec3 wOne(vec2 p,vec2 st,float q){
  float s=st.x,t=st.y,R=36.,aa=.7*uPx; gDM=R*4.; gDD=R*5.; gClip=1.; gYarn=1.;
  float rowPos=q*(1410.+gDM+gDD+200.)/R-1., d=rowPos*R-s, cr=floor(rowPos), f=fract(rowPos);
  vec2 wd=wid((cr+.5)*R)+vec2(-16.,16.); float hd=mod(cr,2.)<1.?mix(wd.x,wd.y,f):mix(wd.y,wd.x,f);
  float cov=0.,shade=0.,r0=floor(s/R),hw=R*.27;
  for(int k=-1;k<=1;k++){
    float r=r0+float(k); if(r>cr) continue;
    float dir=mod(r,2.)<1.?1.:-1.;
    float ext=r<cr?1.:1.-smoothstep(-2.,2.,dir*(t-hd));
    float ph=6.2832*t/(R*1.5)+3.1416*r, sl=.36*6.2832/1.5*cos(ph);
    float ds=(s-((r+.5)*R+R*.36*sin(ph)))/sqrt(1.+sl*sl);
    float c=(1.-smoothstep(hw-aa,hw+aa,abs(ds)))*ext;
    if(c>cov){cov=c;shade=ysh(ds/hw,t*1.3,hw);}
  }
  feedYarn(p,at((cr+.5)*R,hd),hw*.8,1.-smoothstep(.93,1.,q));
  return vec3(cov,shade,d);
}
// 7: hand knitted, the live stitches riding on a bamboo needle
vec3 wHand(vec2 p,vec2 st,float q){
  float s=st.x,t=st.y,R=34.,Wc=30.,aa=.7*uPx; vec2 wd=wid(s)+vec2(-12.,12.); float W2=wd.y-wd.x; gDM=R*4.; gDD=R*5.; gClip=1.; gYarn=1.;
  float rowPos=q*(1410.+gDM+gDD+200.)/R-1., cfu=(t-wd.x)/W2, lp=rowPos-clamp(cfu,0.,1.), d=lp*R-s;
  float cov=0.,shade=0.,r0=floor(s/R),hw=R*.27;
  float tri=abs(fract(t/Wc)*2.-1.)*2.-1.;
  for(int k=-1;k<=1;k++){
    float r=r0+float(k); if(r>lp) continue;
    float ds=(s-((r+.5)*R+R*.5*tri))*.42;
    float c=(1.-smoothstep(hw-aa,hw+aa,abs(ds)))*smoothstep(0.,.012,lp-r);
    if(c>cov){cov=c;shade=ysh(ds/hw,t*2.4,hw);}
  }
  float fade=1.-smoothstep(.93,1.,q);
  // the needle lies along the newest row
  float sn=(rowPos-cfu+.95)*R, rad=5.5*smoothstep(wd.y+95.,wd.y+35.,t), dn=abs(s-sn);
  float nc=(1.-smoothstep(rad-aa,rad+aa,dn))*step(wd.x-55.,t)*step(t,wd.y+95.);
  nc=max(nc,1.-smoothstep(10.-aa,10.+aa,length(vec2(s-sn,t-wd.x+55.))));
  float mr=texture(uMask,p/SZ).r;
  nc*=fade*(1.-cov*mr);
  vec3 bam=vec3(.78,.60,.38)*(.62+.38*sqrt(max(0.,1.-dn*dn/30.)))+vec3(.12)*smoothstep(2.5,0.,abs(s-sn+1.5));
  gOv=vec4(bam,nc);
  vec2 wh=wid((floor(rowPos)+.95)*R)+vec2(-12.,12.); feedYarn(p,at((floor(rowPos)+.95)*R,mix(wh.x,wh.y,fract(rowPos))),hw*.8,fade);
  return vec3(cov,shade,d);
}
// 8: a loom you can read: thick warp, a wooden shuttle carrying the weft across
vec3 wShuttle(vec2 p,vec2 st,float q){
  float s=st.x,t=st.y,Pw=24.,R=22.,aa=.7*uPx,hw=6.6; gDM=R*5.; gDD=R*6.; gClip=1.; gYarn=1.;
  float qa=clamp(q/.18,0.,1.), qb=clamp((q-.2)/.8,0.,1.);
  float rowPos=qb*(1410.+gDM+gDD+200.)/R-.5, d=q>.2?rowPos*R-s:-1e4, cr=floor(rowPos), f=fract(rowPos);
  vec2 wd=wid((cr+.5)*R)+vec2(-14.,14.); float dc=mod(cr,2.)<1.?1.:-1., hd=dc>0.?mix(wd.x,wd.y,f):mix(wd.y,wd.x,f);
  float j=floor(t/Pw),h=hash(j),x=clamp(qa*1.4-.4*h,0.,1.),head=-40.+1560.*(1.-(1.-x)*(1.-x));
  float dw=t-(j+.5)*Pw, cw=(1.-smoothstep(hw-aa,hw+aa,abs(dw)))*(1.-smoothstep(head-4.,head,s)), sw=ysh(dw/hw,s*1.3,hw);
  float r=floor(s/R),ce=0.,se=0.;
  if(q>.2&&r<=cr){ float dir=mod(r,2.)<1.?1.:-1., ext=r<cr?1.:1.-smoothstep(-2.,2.,dir*(t-hd));
    float de=s-(r+.5)*R; ce=(1.-smoothstep(hw-aa,hw+aa,abs(de)))*ext; se=ysh(de/hw,t*1.3,hw); }
  bool over=mod(r+j,2.)<1.;
  float shade=over?(ce>.5?se:sw):(cw>.5?sw:se);
  if(q>.2){
    float xs=(dc*(t-hd)-70.)/80., ys=s-(cr+.5)*R;
    float sw2=13.*(1.-xs*xs), a=abs(xs)<1.?1.-smoothstep(sw2-aa,sw2+aa,abs(ys)):0.;
    vec3 wood=vec3(.52,.34,.2)*(.7+.3*sqrt(max(0.,1.-ys*ys/max(sw2*sw2,1.))))+vec3(.2,.17,.12)*(1.-smoothstep(1.,3.5,abs(ys)))*step(abs(xs),.55);
    gOv=vec4(wood,a*(1.-smoothstep(.93,1.,q)));
  }
  return vec3(max(cw,ce),shade,d);
}
vec3 weave(vec2 p){
  gOv=vec4(0.); gYarn=0.;
  gSet=-1.; gBg=-1.; gClip=0.; gDM=80.; gDD=120.;
  if(uStyle==0) return weave0(p);
  vec2 st=proj(p); gT=st.y; float q=clamp(uProg/.9,0.,1.);
  if(uStyle==1) return wLoom(st,q);
  if(uStyle==2) return wStrung(st,q);
  if(uStyle==3) return wKnit(st,q);
  if(uStyle==4) return wCross(st,q);
  if(uStyle==5) return wStitch(st,q);
  if(uStyle==6) return wOne(p,st,q);
  if(uStyle==7) return wHand(p,st,q);
  return wShuttle(p,st,q);
}
void main(){'''

GLSL = GLSL.replace('__WID__', WID)
h = src
h = h.replace('/hero-demo-3/', '/hero-demo-3/')
h = sub1(h, '<title>Written Sock Hero 3</title>', '<title>Written: nine ways to weave the sock</title>')
# shader
h = sub1(h, 'vec3 weave(vec2 p){', 'vec3 weave0(vec2 p){')
h = sub1(h, 'void main(){\n  // the stage can move in', GLSL + '\n  // the stage can move in')
h = sub1(h, 'vec3 w=weave(p); float d=w.z,far=smoothstep(230.,330.,abs(gT));',
            'vec3 w=weave(p); float d=w.z,far=smoothstep(230.,330.,abs(gT)),DM=gDM,DD=gDD,sSet=gSet,sBg=gBg,sClip=gClip,sYarn=gYarn; vec4 sOv=gOv;')
h = sub1(h, 'const float DM=80.,DD=120.;', '')
h = sub1(h, 'float dense=smoothstep(DM*.3,DM+DD,d);', 'float DM=80.,DD=120.; float dense=smoothstep(DM*.3,DM+DD,d);')
h = sub1(h, 'float settle=smoothstep(DM+DD*.25,DM+DD+50.,d);', 'float settle=sSet>=0.?sSet:smoothstep(DM+DD*.25,DM+DD+50.,d);')
h = sub1(h, 'float bgIn=mix(smoothstep(DM*.6,DM+DD+110.,d),', 'float bgIn=mix(sBg>=0.?sBg:smoothstep(DM*.6,DM+DD+110.,d),')
h = sub1(h, 'float allow=mix(m.g,m.r,smoothstep(-10.,DM*.9,d));', 'float allow=mix(m.g,m.r,max(sClip,smoothstep(-10.,DM*.9,d)));')
h = sub1(h, 'vec3 yarn=yarnBase*(.42+.58*w.y)*twist;', 'vec3 yarn=sYarn>0.?YARN*w.y:yarnBase*(.42+.58*w.y)*twist;')
h = sub1(h, 'bg*=1.-.2*sh*(1.-cov);', 'bg*=1.-(.2+.2*sYarn)*sh*(1.-cov); bg*=1.-.2*gOv.a*(1.-sOv.a);')
h = sub1(h, 'col=mix(col,sock,m.r*settle*smoothstep(.0,1.,cov));', 'col=mix(col,sock,m.r*settle*smoothstep(.0,1.,cov)); col=mix(col,sOv.rgb,sOv.a);')
h = sub1(h, 'float sh=ws.x*mix(m.g,m.r,smoothstep(-10.,DM,ws.z))', 'float sh=ws.x*mix(m.g,m.r,max(sClip,smoothstep(-10.,DM,ws.z)))')
# js
h = sub1(h, "'uProg','uView'", "'uProg','uStyle','uView'")
h = sub1(h, "gl.uniform1f(U.uPx,scalePx);", "gl.uniform1i(U.uStyle,STYLE); gl.uniform1f(U.uPx,scalePx);")
h = sub1(h, "var WEAVE=5.6, F0=-90,", "var STYLE=0, DEMO_END=6.0, NR=[0,0,0,0,0,0,39,41,64], WEAVE=5.6, F0=-90,")
h = sub1(h, "var k=Math.min(1,Math.max(0,(t-0.25)/WEAVE));", "var TS=STYLE>=6?1.7:1, k=Math.min(1,Math.max(0,(t-0.25)/(WEAVE*TS)));")
h = sub1(h, "st.done=ease((t-DONE_AT)/0.4);", "st.done=ease((t-DONE_AT*TS)/0.4);")
h = sub1(h, "st.stitch=e<=0?0:e>=1?1.02:pace(e);", "st.stitch=1.02; e=-1;")
h = sub1(h, "view.k=ease((t-ZIN_AT)/ZIN)*(1-ease((t-ZOUT_AT)/ZOUT));\n    if(st.done>=1) setHi(true);", "view.k=0;\n    if(st.done>=1) setHi(true);")
h = sub1(h, "if(t<ZIN_AT){ loomText.textContent='Weaving row '+row+' of '+rowsTotal();",
  "var tot=NR[STYLE]||rowsTotal(); if(STYLE){ var q=Math.min(1,k/.9); if(STYLE===2) q=Math.max(0,(q-.4)/.6); if(STYLE===8) q=Math.max(0,(q-.2)/.8); row=Math.min(tot,Math.round(q*tot*(STYLE>=6?1.3:1))); }\n"
  "    if(STYLE===2&&k<.36||STYLE===8&&k<.18){ var kk=STYLE===2?.36:.18; loomText.textContent='Stringing the threads'; bar.style.setProperty('--p',(k/kk).toFixed(3)); }\n"
  "    else if(t<DEMO_END*TS){ loomText.textContent=(STYLE===3||STYLE===6||STYLE===7?'Knitting row ':STYLE===5?'Stitching row ':'Weaving row ')+row+' of '+tot; bar.style.setProperty('--p',(row/tot).toFixed(3)); } else if(false){")
h = sub1(h, "if(t>=EMB_AT-IN&&t<END){", "if(false){")
h = sub1(h, "if(t<END) again=true; else { mode='idle';", "if(t<DEMO_END*TS) again=true; else { mode='idle';")
h = sub1(h, "t0=performance.now(); mode='weave'; st.done=0; st.stitch=0;", "t0=performance.now(); mode='weave'; st.done=0; st.stitch=1.02;")
h = sub1(h, "document.getElementById('cta').addEventListener('click',function(e){ e.preventDefault(); });",
  "var chips=document.querySelectorAll('.chip'), about=document.getElementById('about');\n"
  "function pick(i,go){ STYLE=i; chips.forEach(function(c,n){ c.setAttribute('aria-pressed',n===i?'true':'false'); }); about.textContent=chips[i].dataset.about;\n"
  "  try{ history.replaceState(null,'','?s='+(i+1)); }catch(e){}\n"
  "  if(go&&gl&&mode!=='none'){ diaA=diaB; play(); } }\n"
  "chips.forEach(function(c,n){ c.addEventListener('click',function(){ pick(n,true); }); });\n"
  "var s0=parseInt((location.search.match(/[?&]s=(\\d)/)||[])[1],10); pick(s0>=1&&s0<=chips.length?s0-1:6,false);")
# markup
chips = '\n'.join('        <button class="chip" type="button" aria-pressed="%s" data-about="%s"><i>%d</i>%s</button>' % ('true' if i == 0 else 'false', d, i + 1, n) for i, (n, d) in enumerate(STYLES))
a = h.index('  <div class="copy">'); b = h.index('  <div class="stage" id="stage">')
copy = '''  <div class="copy">
    <p class="eyebrow"><i aria-hidden="true"></i>Written &middot; Weaving styles</p>
    <h1 id="hero-title">Nine ways to <em>weave</em> it.</h1>
    <p class="lede">The same sock, woven from nothing, in nine styles. 7 to 9 are the new ones: thick yarn, a needle, a shuttle. Tap one to watch it.</p>
    <div class="chips" role="group" aria-label="Weaving style">
%s
    </div>
    <p class="about" id="about">%s</p>
    <div class="actions">
      <button class="replay" type="button" id="replay">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2.5 8a5.5 5.5 0 1 0 1.8-4.1M2.5 2.5v3h3"/></svg>Replay</button>
      <span class="note">The signature is embroidered afterwards, as before. It is skipped here.</span>
    </div>
    <div hidden><b id="dia-name"></b></div>
  </div>
''' % (chips, STYLES[0][1])
h = h[:a] + copy + h[b:]
CSS = '''
.chips{display:grid;grid-template-columns:1fr 1fr;gap:.5rem}
.chip{display:flex;align-items:center;gap:.6rem;text-align:left;background:rgba(246,245,249,.55);border:1px solid var(--line);border-radius:.8rem;padding:.7rem .85rem;cursor:pointer;font-weight:500;line-height:1.2;transition:background .2s,border-color .2s,color .2s}
.chip i{font-style:normal;font-family:var(--display);font-size:1.25rem;line-height:1;color:var(--muted);min-width:.8rem}
.chip:hover{border-color:var(--ink)}
.chip[aria-pressed="true"]{background:var(--ink);border-color:var(--ink);color:#fff}
.chip[aria-pressed="true"] i{color:#fff}
.chip:nth-child(n+7){border-style:dashed}
.chips{grid-template-columns:1fr 1fr 1fr}
.about{margin:0;color:var(--muted);min-height:3em;max-width:27rem}
.note{font-size:.8125rem;color:var(--muted);max-width:17rem}
@media (max-width:820px){
 .stage{width:min(100%,46vh)!important;margin-bottom:1.4rem!important}
 .hero h1,.hero .lede,.hero .eyebrow{display:none}
 .copy{gap:.7rem!important;width:100%}
 .chip{padding:.5rem .5rem;font-size:.8rem;gap:.4rem}
 .chip i{font-size:1.05rem}
 .about{font-size:.9rem;min-height:2.9em}
}
</style>'''
i = h.index('</style>', h.index('.hero{min-height'))
h = h[:i] + CSS + h[i + len('</style>'):]
assert "getElementById('cta')" not in h
(root / 'hero-demo-19/index.html').write_text(h)
print('ok', len(h))
