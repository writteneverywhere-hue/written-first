#!/usr/bin/env python3
"""Builds hero-demo-19: the hero's weave (from hero-demo-3) in six selectable styles.
Run from the repo root: python3 tools/make_weaves.py"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = (root / 'hero-demo-3/index.html').read_text()

def sub1(s, a, b):
    assert s.count(a) == 1, (s.count(a), a[:70])
    return s.replace(a, b)

STYLES = [
 ('Original', 'The weave as it is on the site today: loose threads drift in and tighten.'),
 ('Crisp loom', 'Same idea, tightened: straight, fine threads and a clean edge that closes fast.'),
 ('Strung, then woven', 'Every thread is strung toe to cuff first, then one pass locks them into fabric.'),
 ('Knit rows', 'Knitted the way a sock really is: row after row of small V stitches.'),
 ('Cross-wound', 'Two sets of threads wind across each other and close into cloth.'),
 ('Stitch by stitch', 'The sock arrives one stitch at a time, row by row.'),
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
vec3 weave(vec2 p){
  gSet=-1.; gBg=-1.; gClip=0.; gDM=80.; gDD=120.;
  if(uStyle==0) return weave0(p);
  vec2 st=proj(p); gT=st.y; float q=clamp(uProg/.9,0.,1.);
  if(uStyle==1) return wLoom(st,q);
  if(uStyle==2) return wStrung(st,q);
  if(uStyle==3) return wKnit(st,q);
  if(uStyle==4) return wCross(st,q);
  return wStitch(st,q);
}
void main(){'''

h = src
h = h.replace('/hero-demo-3/', '/hero-demo-3/')
h = sub1(h, '<title>Written Sock Hero 3</title>', '<title>Written: six ways to weave the sock</title>')
# shader
h = sub1(h, 'vec3 weave(vec2 p){', 'vec3 weave0(vec2 p){')
h = sub1(h, 'void main(){\n  // the stage can move in', GLSL + '\n  // the stage can move in')
h = sub1(h, 'vec3 w=weave(p); float d=w.z,far=smoothstep(230.,330.,abs(gT));',
            'vec3 w=weave(p); float d=w.z,far=smoothstep(230.,330.,abs(gT)),DM=gDM,DD=gDD,sSet=gSet,sBg=gBg,sClip=gClip;')
h = sub1(h, 'const float DM=80.,DD=120.;', '')
h = sub1(h, 'float dense=smoothstep(DM*.3,DM+DD,d);', 'float DM=80.,DD=120.; float dense=smoothstep(DM*.3,DM+DD,d);')
h = sub1(h, 'float settle=smoothstep(DM+DD*.25,DM+DD+50.,d);', 'float settle=sSet>=0.?sSet:smoothstep(DM+DD*.25,DM+DD+50.,d);')
h = sub1(h, 'float bgIn=mix(smoothstep(DM*.6,DM+DD+110.,d),', 'float bgIn=mix(sBg>=0.?sBg:smoothstep(DM*.6,DM+DD+110.,d),')
h = sub1(h, 'float allow=mix(m.g,m.r,smoothstep(-10.,DM*.9,d));', 'float allow=mix(m.g,m.r,max(sClip,smoothstep(-10.,DM*.9,d)));')
h = sub1(h, 'float sh=ws.x*mix(m.g,m.r,smoothstep(-10.,DM,ws.z))', 'float sh=ws.x*mix(m.g,m.r,max(sClip,smoothstep(-10.,DM,ws.z)))')
# js
h = sub1(h, "'uProg','uView'", "'uProg','uStyle','uView'")
h = sub1(h, "gl.uniform1f(U.uPx,scalePx);", "gl.uniform1i(U.uStyle,STYLE); gl.uniform1f(U.uPx,scalePx);")
h = sub1(h, "var WEAVE=5.6, F0=-90,", "var STYLE=0, DEMO_END=6.0, WEAVE=5.6, F0=-90,")
h = sub1(h, "st.stitch=e<=0?0:e>=1?1.02:pace(e);", "st.stitch=1.02; e=-1;")
h = sub1(h, "view.k=ease((t-ZIN_AT)/ZIN)*(1-ease((t-ZOUT_AT)/ZOUT));\n    if(st.done>=1) setHi(true);", "view.k=0;\n    if(st.done>=1) setHi(true);")
h = sub1(h, "if(t<ZIN_AT){ loomText.textContent='Weaving row '+row+' of '+rowsTotal();",
  "if(STYLE){ var q=Math.min(1,k/.9); if(STYLE===2) q=Math.max(0,(q-.4)/.6); row=Math.round(q*rowsTotal()); }\n"
  "    if(STYLE===2&&k<.36){ loomText.textContent='Stringing the threads'; bar.style.setProperty('--p',(k/.36).toFixed(3)); }\n"
  "    else if(t<DEMO_END){ loomText.textContent=(STYLE===3?'Knitting row ':STYLE===5?'Stitching row ':'Weaving row ')+row+' of '+rowsTotal();")
h = sub1(h, "if(t>=EMB_AT-IN&&t<END){", "if(false){")
h = sub1(h, "if(t<END) again=true; else { mode='idle';", "if(t<DEMO_END) again=true; else { mode='idle';")
h = sub1(h, "t0=performance.now(); mode='weave'; st.done=0; st.stitch=0;", "t0=performance.now(); mode='weave'; st.done=0; st.stitch=1.02;")
h = sub1(h, "document.getElementById('cta').addEventListener('click',function(e){ e.preventDefault(); });",
  "var chips=document.querySelectorAll('.chip'), about=document.getElementById('about');\n"
  "function pick(i,go){ STYLE=i; chips.forEach(function(c,n){ c.setAttribute('aria-pressed',n===i?'true':'false'); }); about.textContent=chips[i].dataset.about;\n"
  "  try{ history.replaceState(null,'','?s='+(i+1)); }catch(e){}\n"
  "  if(go&&gl&&mode!=='none'){ diaA=diaB; play(); } }\n"
  "chips.forEach(function(c,n){ c.addEventListener('click',function(){ pick(n,true); }); });\n"
  "var s0=parseInt((location.search.match(/[?&]s=(\\d)/)||[])[1],10); if(s0>=1&&s0<=chips.length) pick(s0-1,false);")
# markup
chips = '\n'.join('        <button class="chip" type="button" aria-pressed="%s" data-about="%s"><i>%d</i>%s</button>' % ('true' if i == 0 else 'false', d, i + 1, n) for i, (n, d) in enumerate(STYLES))
a = h.index('  <div class="copy">'); b = h.index('  <div class="stage" id="stage">')
copy = '''  <div class="copy">
    <p class="eyebrow"><i aria-hidden="true"></i>Written &middot; Weaving styles</p>
    <h1 id="hero-title">Six ways to <em>weave</em> it.</h1>
    <p class="lede">The same sock, woven from nothing, in six different styles. Tap one to watch it.</p>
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
.about{margin:0;color:var(--muted);min-height:3em;max-width:27rem}
.note{font-size:.8125rem;color:var(--muted);max-width:17rem}
@media (max-width:820px){
 .stage{width:min(100%,46vh)!important;margin-bottom:1.4rem!important}
 .hero h1,.hero .lede,.hero .eyebrow{display:none}
 .copy{gap:.7rem!important;width:100%}
 .chip{padding:.55rem .65rem;font-size:.9rem}
 .about{font-size:.9rem;min-height:2.9em}
}
</style>'''
i = h.index('</style>', h.index('.hero{min-height'))
h = h[:i] + CSS + h[i + len('</style>'):]
assert "getElementById('cta')" not in h
(root / 'hero-demo-19/index.html').write_text(h)
print('ok', len(h))
