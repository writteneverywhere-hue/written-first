#!/usr/bin/env python3
"""Builds hero-demo-20 from hero-demo-19: three weaves rendered as real cotton thread
(lit round strands in the sock's own colours, soft shadows, no drawn tools).
Run after tools/make_weaves.py: python3 tools/make_weaves2.py"""
import pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
h = (root / 'hero-demo-19/index.html').read_text()
def sub1(a, b):
    global h
    assert h.count(a) == 1, (h.count(a), a[:70]); h = h.replace(a, b)

STYLES = [
 ('Fine loom', 'Fine cotton threads run ahead of the cloth, then lock together, thread over thread.'),
 ('Knitted', 'Knitted the way the sock is made: one fine yarn, loop through loop, row after row.'),
 ('Strung, then woven', 'Every thread is drawn taut from toe to cuff, then a single pass weaves them shut.'),
]
GLSL = r'''
// ---- real-thread styles (hero-demo-20) ----
float gReal=0.,gFill=0.;
const vec2 L2=vec2(-.61,-.79);
// a round cotton strand lit from the upper left: never an outline, only light and shade
float ylit(float x,vec2 ac,float a,float w){
  float z=sqrt(max(0.,1.-x*x));
  return .85+.16*(x*dot(ac,L2)*.75+z*.66)+.02*sin(a/max(w,1.)*2.2+x*1.8);
}
vec3 rLoom(vec2 p,vec2 st,float q){
  float s=st.x,t=st.y,P=uP,aa=.6*uPx; gDM=40.; gDD=70.; gReal=1.;
  vec2 nr=vec2(-gTn.y,gTn.x);
  float fr=frontAt(q)+10.*(vnoise(vec2(t*.015,uTime*.3))-.5), d=fr-s;
  float dense=smoothstep(0.,gDM+gDD,d), hw=mix(max(1.25,.95*uPx),P*.6,dense);
  float cov=0.,shade=0.,j0=floor(t/P);
  for(int k=-1;k<=1;k++){
    float j=j0+float(k),h=hash(j),h2=hash(j+51.3),lead=22.+120.*h*h*h;
    if(d<-lead) continue;
    float loose=clamp(-d/lead,0.,1.);
    float wob=sin(s*.045+h*40.+uTime*(1.+h))*(1.2+5.*h2)*loose;
    float dx=t-((j+.5)*P+wob),w=hw*(1.-.35*loose);
    float c=(1.-smoothstep(w-aa,w+aa,abs(dx)))*smoothstep(-lead,-lead+4.*aa,d);
    if(c>cov){cov=c;shade=ylit(dx/w,nr,s,w);}
  }
  if(d>-P){
    float r0=floor(s/P);
    for(int k=-1;k<=1;k++){
      float r=r0+float(k),sr=(r+.5)*P; if(fr<sr) continue;
      float dx=s-sr,c=1.-smoothstep(hw-aa,hw+aa,abs(dx));
      bool over=mod(r+j0,2.)<1.;
      if(c>cov||(over&&c>.5)){cov=max(cov,c);shade=ylit(dx/hw,gTn,t,hw);}
      else if(c>.2) shade*=1.-.12*c;
    }
  }
  gFill=smoothstep(gDM*.4,gDM+gDD,d);
  return vec3(cov,shade,d);
}
vec3 rKnit(vec2 p,vec2 st,float q){
  float s=st.x,t=st.y,R=uP*1.35,Wc=uP*1.5,aa=.6*uPx,K=5.; gReal=1.; gClip=1.; gDM=R*8.; gDD=R*16.;
  vec2 nr=vec2(-gTn.y,gTn.x), wd=wid(s)+vec2(-10.,10.);
  float cf=clamp((t-wd.x)/(wd.y-wd.x),0.,1.);
  float rowPos=q*((1410.+gDM+gDD+200.)/R+K)-1., lp=rowPos-cf*K, d=lp*R-s;
  float cov=0.,shade=0.,r0=floor(s/R),hw=R*.215;
  float ph=fract(t/Wc),tri=abs(ph*2.-1.)*2.-1.,sg=ph<.5?-1.:1.,kk=R*2./Wc,n=sqrt(1.+kk*kk);
  vec2 ac=(gTn-nr*kk*sg)/n;
  for(int k=-1;k<=1;k++){
    float r=r0+float(k); if(r>lp) continue;
    float ds=(s-((r+.5)*R+R*.5*tri))/n;
    float c=(1.-smoothstep(hw-aa,hw+aa,abs(ds)))*smoothstep(0.,.03,lp-r);
    if(c>cov){cov=c;shade=ylit(ds/hw,ac,t*2.,hw);}
  }
  gFill=smoothstep(.1,1.1,lp-s/R+.2);
  vec2 w0=wid(rowPos*R)+vec2(-10.,10.);
  feedYarn(p,at((rowPos+.4)*R,w0.x),max(1.5,1.1*uPx),1.-smoothstep(.9,.98,q));
  gOv.rgb=vec3(.975,.97,.96)*(.9+.1*gOv.g);
  return vec3(cov,shade,d);
}
vec3 rStrung(vec2 p,vec2 st,float q){
  float s=st.x,t=st.y,P=uP,aa=.6*uPx; gDM=34.; gDD=60.; gClip=1.; gReal=1.;
  vec2 nr=vec2(-gTn.y,gTn.x);
  float qa=clamp(q/.38,0.,1.), qb=clamp((q-.4)/.6,0.,1.);
  float fr=qb>0.?frontAt(qb):-1e4, d=fr-s;
  float dense=smoothstep(0.,gDM+gDD,d), hw=mix(max(1.3,.95*uPx),P*.6,dense);
  float cov=0.,shade=0.,j0=floor(t/P);
  for(int k=-1;k<=1;k++){
    float j=j0+float(k),h=hash(j),x=clamp(qa*1.4-.4*h,0.,1.);
    float head=-40.+1560.*(1.-(1.-x)*(1.-x));
    float wob=sin(s*.03+h*40.+uTime*9.)*1.2*(1.-qa)*(1.-dense);
    float dx=t-((j+.5)*P+wob);
    float c=(1.-smoothstep(hw-aa,hw+aa,abs(dx)))*(1.-smoothstep(head-4.*aa,head,s));
    if(c>cov){cov=c;shade=ylit(dx/hw,nr,s,hw)+.05*pow(max(0.,sin(s*.012-uTime*2.6+h*6.3)),12.)*(1.-dense);}
  }
  if(d>-P){
    float r0=floor(s/P);
    for(int k=-1;k<=1;k++){
      float r=r0+float(k),sr=(r+.5)*P; if(fr<sr) continue;
      float dx=s-sr,c=1.-smoothstep(hw-aa,hw+aa,abs(dx));
      bool over=mod(r+j0,2.)<1.;
      if(c>cov||(over&&c>.5)){cov=max(cov,c);shade=ylit(dx/hw,gTn,t,hw);}
      else if(c>.2) shade*=1.-.12*c;
    }
  }
  gFill=smoothstep(gDM*.4,gDM+gDD,d);
  return vec3(cov,shade,d);
}
vec3 weave(vec2 p){
  gReal=0.; gFill=0.;'''
sub1('float gT;', 'float gT; vec2 gTn;')
sub1('if(abs(t)<best){best=abs(t); r=vec2(uCum[i]+u*L,t);}', 'if(abs(t)<best){best=abs(t); r=vec2(uCum[i]+u*L,t); gTn=tn;}')
sub1('\nvec3 weave(vec2 p){\n', GLSL + '\n')
sub1('gSet=-1.; gBg=-1.; gClip=0.; gDM=80.; gDD=120.;',
     'gSet=-1.; gBg=-1.; gClip=0.; gDM=80.; gDD=120.;\n  if(uStyle>=9){ vec2 st9=proj(p); gT=st9.y; float q9=clamp(uProg/.9,0.,1.); if(uStyle==9) return rLoom(p,st9,q9); if(uStyle==10) return rKnit(p,st9,q9); return rStrung(p,st9,q9); }')
sub1('sYarn=gYarn; vec4 sOv=gOv;', 'sYarn=gYarn,sReal=gReal,sFill=gFill; vec4 sOv=gOv;')
sub1('vec3 yarn=sYarn>0.?', 'vec3 yarn=sReal>0.?yarnBase*w.y:sYarn>0.?')
m = re.search(r'vec3 bg=mix\(plate,photo,[^;]*;', h); assert m
h = h.replace(m.group(0), m.group(0) + ' bg=mix(bg,yarnBase*.62,sFill*m.r*(1.-settle));')
sub1('vec3 ws=weave(p-vec2(7.,10.));', 'vec3 ws=weave(p-(sReal>0.?vec2(3.,4.5):vec2(7.,10.)));')
sub1('bg*=1.-(.2+.2*sYarn)*sh*(1.-cov); bg*=1.-.2*gOv.a*(1.-sOv.a);',
     'bg*=1.-(.2+.2*sYarn+.16*sReal)*sh*(1.-cov); bg*=1.-.2*gOv.a*(1.-sOv.a);\n'
     '    if(sReal>0.){ vec3 w2=weave(p-vec2(11.,16.)); float s2=max(w2.x*mix(m.g,m.r,max(sClip,smoothstep(-10.,DM,w2.z)))*(1.-smoothstep(DM*.5,DM+DD,w2.z)),gOv.a); bg*=1.-.13*s2*(1.-cov)*(1.-sOv.a); }')
# js
sub1('STYLE=i; chips', 'STYLE=i+9; chips')
sub1('s0-1:6,false', 's0-1:0,false')
sub1('var TS=STYLE>=6?1.7:1,', 'var TS=1.2,')
sub1('if(STYLE===2) q=', 'if(STYLE===11) q=')
sub1('if(STYLE===2&&k<.36||STYLE===8&&k<.18){ var kk=STYLE===2?.36:.18;', 'if(STYLE===11&&k<.36){ var kk=.36;')
sub1("STYLE===3||STYLE===6||STYLE===7?'Knitting row '", "STYLE===10?'Knitting row '")
# markup
a = h.index('    <div class="chips"'); b = h.index('    <p class="about"')
chips = '\n'.join('      <button class="chip" type="button" aria-pressed="%s" data-about="%s"><i>%s</i>%s</button>' % ('true' if i == 0 else 'false', d, 'ABC'[i], n) for i, (n, d) in enumerate(STYLES))
h = h[:a] + '    <div class="chips" role="group" aria-label="Weaving style">\n' + chips + '\n    </div>\n' + h[b:]
h = re.sub(r'<p class="about" id="about">[^<]*</p>', '<p class="about" id="about">%s</p>' % STYLES[0][1], h)
sub1('Nine ways to <em>weave</em> it.', 'Made of <em>thread</em>.')
h = re.sub(r'<p class="lede">[^<]*</p>', '<p class="lede">Three takes on the opening weave, drawn as real cotton thread: lit, shadowed, in the sock\'s own colours.</p>', h)
sub1('nine ways to weave the sock', 'the weave as real thread')
sub1('.chip:nth-child(n+7){border-style:dashed}', '')
(root / 'hero-demo-20/index.html').write_text(h)
print('ok', len(h))
