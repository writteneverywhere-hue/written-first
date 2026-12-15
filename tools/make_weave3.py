#!/usr/bin/env python3
"""Builds hero-demo-21: the approved hero (hero-demo-3) with a weave made only of the real sock.
Every thread shows the sock photo's own pixels, taken from the place that thread ends up;
threads widen until they touch, so the result is the photo itself (no pattern, no cross-fade).
Run: python3 tools/make_weave3.py"""
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent
h = (root / 'hero-demo-3/index.html').read_text()
def sub1(a, b):
    global h
    assert h.count(a) == 1, (h.count(a), a[:70]); h = h.replace(a, b)

WEAVE = r'''vec2 gTn,gHome;
// x: coverage, y: roundness across the thread, z: distance behind the growing edge
vec3 weave(vec2 p){
  vec2 st=proj(p); float s=st.x,t=st.y,P=uP,aa=.6*uPx; gT=t; gHome=p;
  vec2 nr=vec2(-gTn.y,gTn.x);
  float fr=uFront+16.*(vnoise(vec2(t*.012,uTime*.3))-.5), d=fr-s;
  float dense=smoothstep(0.,240.,d);
  float hw=mix(max(1.7,P*.21),P*.58,dense);
  float cov=0.,rel=1.,j0=floor(t/P);
  for(int k=-2;k<=2;k++){
    float j=j0+float(k),h=hash(j),h2=hash(j+51.3),lead=26.+170.*h*h*h;
    if(d<-lead) continue;
    float loose=clamp(-d/lead,0.,1.);
    float amp=(2.5+9.*h2)*loose+1.2*(1.-dense)*(1.-loose);
    float wob=sin(s*.042+h*40.+uTime*(1.1+h))*amp+sin(s*.12+h2*17.-uTime*1.9)*amp*.3;
    float dx=t-((j+.5)*P+wob),w=hw*(1.-.4*loose);
    float c=(1.-smoothstep(w-aa,w+aa,abs(dx)))*smoothstep(-lead,-lead+5.*aa,d);
    if(c>cov){cov=c;rel=sqrt(max(0.,1.-dx*dx/(w*w)));gHome=p-nr*wob;}
  }
  if(d>-P){
    float r0=floor(s/P);
    for(int k=-1;k<=1;k++){
      float r=r0+float(k),sr=(r+.5)*P,age=fr-sr; if(age<0.) continue;
      float dir=mod(r,2.)<1.?1.:-1.,head=-270.+540.*clamp(age/46.,0.,1.);
      float dx=s-sr,c=(1.-smoothstep(hw-aa,hw+aa,abs(dx)))*(1.-smoothstep(head-4.*aa,head,dir*t));
      bool over=mod(r+j0,2.)<1.;
      if(c>cov||(over&&c>.5)){cov=max(cov,c);rel=sqrt(max(0.,1.-dx*dx/(hw*hw)));gHome=p;}
    }
  }
  return vec3(cov,rel,d);
}
'''
a = h.index('// x: coverage, y: thread shade, z: distance behind the growing edge'); b = h.index('void main(){', a)
h = h[:a] + WEAVE + h[b:]
h = h.replace('vec2 gTn,gHome;\n', 'vec2 gHome;\n')
a = h.index('<script id="fs"'); b = h.index('</script>', a); fs = h[a:b]
fs = fs.replace('if(abs(t)<best){best=abs(t); r=vec2(uCum[i]+u*L,t);}', 'if(abs(t)<best){best=abs(t); r=vec2(uCum[i]+u*L,t); gTn=tn;}').replace('float gT;\n', 'float gT; vec2 gTn;\n')
assert 'gTn=tn' in fs and 'vec2 gTn;' in fs
h = h[:a] + fs + h[b:]
a = h.index('    vec3 w=weave(p); float d=w.z,far='); b = h.index('    col=mix(col,sock,uDone);')
MAIN = r'''    vec3 w=weave(p); float d=w.z,far=smoothstep(230.,330.,abs(gT)); vec2 hm=gHome;
    float open=1.-smoothstep(0.,240.,d);                                       // 1 while the threads are still apart
    float bgIn=mix(smoothstep(DM*.6,DM+DD+110.,d),smoothstep(.35,.95,uProg),far);
    float cov=w.x*mix(m.g,m.r,smoothstep(-10.,40.,d));
    // each thread is the sock itself: the photo's own pixels, taken from where that thread comes to rest
    vec2 hu=hm/SZ; vec3 hk=texture(uMask,hu).rgb;
    vec3 thr=mix(texture(uA,hu).rgb,texture(uBlank,(hm-vec2(423.,247.))/vec2(231.,155.)).rgb,hk.b);
    thr=mix(vec3(.95,.945,.955),thr,hk.r);
    thr*=1.-.22*open*(1.-w.y);                                                 // a thread is round only while it stands alone
    thr=mix(sock,thr,open);
    vec3 bg=mix(plate,photo,bgIn*(1.-m.r));
    // threads not yet locked in stand off the backdrop and shade it: a close shadow and a softer far one
    vec3 w1=weave(p-vec2(4.,6.)), w2=weave(p-vec2(11.,16.));
    float s1=w1.x*mix(m.g,m.r,smoothstep(-10.,40.,w1.z))*(1.-smoothstep(60.,240.,w1.z));
    float s2=w2.x*mix(m.g,m.r,smoothstep(-10.,40.,w2.z))*(1.-smoothstep(60.,240.,w2.z));
    bg*=1.-(.24*s1+.1*s2);
    col=mix(bg,thr,cov);
'''
h = h[:a] + MAIN + h[b:]
sub1('<title>Written Sock Hero 3</title>', '<title>Written Sock Hero: the real sock, woven</title>')
(root / 'hero-demo-21/index.html').write_text(h)
print('ok')
