"""The liquid-glass section used by hero-demo-18: a glass lens you drag across four tabs.
What is under the lens is really bent and magnified (drawn per pixel on a canvas, so it works in every browser),
the lens stretches with speed and settles with a spring, and the sock photo travels to the detail under it."""
HTML = """  <section class="sec sec--studio lgsec" id="build" aria-labelledby="build-h">
    <div class="wrap lg">
      <div class="lg__stage rv" id="lgStage">
        <img class="lg__img" id="lgImg" src="/hero-demo-13/sock-final.webp" alt="The Written crew sock, close up" width="1120" height="1400">
        <div class="lg__bar" id="lgBar" role="tablist" aria-label="Details of the sock">
          <i class="lg__lens" id="lgLens" aria-hidden="true"></i>
          <canvas class="lg__cv" id="lgCv" aria-hidden="true"></canvas>
          <button class="lg__tab" type="button" role="tab" data-i="0" aria-selected="true">Cuff</button>
          <button class="lg__tab" type="button" role="tab" data-i="1" aria-selected="false">Rib</button>
          <button class="lg__tab" type="button" role="tab" data-i="2" aria-selected="false">Heel</button>
          <button class="lg__tab" type="button" role="tab" data-i="3" aria-selected="false">Toe</button>
        </div>
      </div>
      <div class="lg__copy">
        <p class="kick rv">The build</p>
        <h2 class="h2 rv" id="build-h">Made to be <em>worn out.</em></h2>
        <p class="sub rv">Slide the glass across the four details.</p>
        <div class="lg__facts rv" id="lgFacts" aria-live="polite">
          <div class="lg__fact is-on"><b>01</b><strong>A cuff that stays up</strong><span>A double-layer welt with elastane holds the leg without leaving a mark.</span></div>
          <div class="lg__fact"><b>02</b><strong>Combed cotton rib</strong><span>Long fibres only, so it is soft from the first wear and stays smooth.</span></div>
          <div class="lg__fact"><b>03</b><strong>Reinforced heel</strong><span>Extra yarn where socks usually wear through first.</span></div>
          <div class="lg__fact"><b>04</b><strong>Hand-linked toe</strong><span>A flat seam you cannot feel inside a shoe.</span></div>
        </div>
        <div class="specs rv"><span class="pill">80% combed cotton</span><span class="pill">17% recycled polyamide</span><span class="pill">3% elastane</span><span class="pill">200-needle knit</span></div>
        <div class="buy rv" style="margin-top:1.6rem"><button class="btn btn--line" type="button" data-buy="add">Add to cart</button><button class="btn btn--fill" type="button" data-buy="now">Buy now</button></div>
      </div>
    </div>
  </section>

"""
CSS = """/* ==== the liquid-glass section ==== */
.lg{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(1.5rem,6vw,6rem);align-items:center}
.lg__stage{position:relative;aspect-ratio:4/5;width:min(100%,34rem);justify-self:center;border-radius:1.6rem;overflow:hidden;background:#e0dce8;box-shadow:0 40px 70px -40px rgba(17,17,20,.55),0 0 0 1px rgba(17,17,20,.06)}
.lg__img{position:absolute;left:0;top:0;width:100%;height:100%;max-width:none;transform-origin:0 0;will-change:transform;user-select:none;-webkit-user-drag:none;pointer-events:none}
.lg__bar{position:absolute;left:50%;bottom:1.1rem;transform:translateX(-50%);width:min(calc(100% - 2rem),25rem);height:4.1rem;border-radius:999px;background:rgba(18,18,23,.62);-webkit-backdrop-filter:blur(20px) saturate(1.6);backdrop-filter:blur(20px) saturate(1.6);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16),inset 0 1px 0 rgba(255,255,255,.28),0 22px 40px -18px rgba(17,17,20,.7);display:grid;grid-template-columns:repeat(4,1fr);touch-action:pan-y;cursor:grab;-webkit-tap-highlight-color:transparent;user-select:none}
.lg__bar.is-drag{cursor:grabbing}
.lg__tab{appearance:none;border:0;background:none;color:transparent;font-size:0;cursor:inherit;border-radius:999px;position:relative;z-index:3}
.lg__tab:focus-visible{outline:2px solid #fff;outline-offset:-5px}
.lg__cv{position:absolute;left:-16px;top:-16px;width:calc(100% + 32px);height:calc(100% + 32px);pointer-events:none;z-index:2}
.lg__lens{position:absolute;z-index:1;left:0;top:50%;border-radius:999px;pointer-events:none;will-change:transform,width,height;
  background:linear-gradient(180deg,rgba(255,255,255,calc(.3 - .06*var(--p,0))),rgba(255,255,255,calc(.16 - .04*var(--p,0))));
  -webkit-backdrop-filter:brightness(calc(1.15 + .35*var(--p,0))) saturate(1.6);backdrop-filter:brightness(calc(1.15 + .35*var(--p,0))) saturate(1.6);
  box-shadow:inset 0 0 0 1px rgba(255,255,255,calc(.3 + .5*var(--p,0))),inset 2px 3px 6px -2px rgba(255,255,255,calc(.35 + .6*var(--p,0))),inset -2px -5px 9px -4px rgba(0,0,0,calc(.2 + .3*var(--p,0))),inset 0 0 calc(2px + 12px*var(--p,0)) rgba(255,255,255,calc(.3*var(--p,0))),
   inset 2px 0 0 -.5px rgba(110,205,255,calc(.7*var(--p,0))),inset -2px 0 0 -.5px rgba(255,120,190,calc(.65*var(--p,0))),0 calc(4px + 14px*var(--p,0)) calc(10px + 22px*var(--p,0)) -8px rgba(0,0,0,.6)}
.lg__facts{position:relative;min-height:8.2rem;margin:1.8rem 0 1.4rem;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.lg__fact{position:absolute;inset:0;display:grid;grid-template-columns:auto 1fr;gap:.25rem 1.3rem;align-content:center;opacity:0;transform:translateY(10px);transition:opacity .45s,transform .45s cubic-bezier(.2,.8,.2,1);pointer-events:none}
.lg__fact.is-on{opacity:1;transform:none}
.lg__fact b{grid-row:1/3;align-self:center;font-family:var(--display);font-weight:400;font-size:2.6rem;line-height:1;color:var(--muted)}
.lg__fact strong{font-weight:500;font-size:1.15rem}.lg__fact span{color:var(--muted);font-size:.98rem}
@media (max-width:820px){.lg{grid-template-columns:minmax(0,1fr)}.lg__stage{width:100%;border-radius:1.2rem}.lg__facts{min-height:9.5rem}}
"""
JS = r"""(function(){
  var bar=document.getElementById('lgBar'); if(!bar) return;
  var lens=document.getElementById('lgLens'),cv=document.getElementById('lgCv'),ctx=cv.getContext('2d',{willReadFrequently:true}),img=document.getElementById('lgImg'),stage=document.getElementById('lgStage');
  var tabs=[].slice.call(bar.querySelectorAll('.lg__tab')),facts=[].slice.call(document.querySelectorAll('#lgFacts .lg__fact'));
  var LABEL=['Cuff','Rib','Heel','Toe'];
  var ICON=['M7.5 4h9v7h-9zM7.5 7.5h9','M8 4v16M12 4v16M16 4v16','M8.5 4v6.5c0 4.5 3 7.5 7.5 7.5','M4.5 14.5c0-4 3.5-6.5 7.5-6.5h7.5v6c0 3-2 5.500-5 5.500H9.500c-3 0-5-2-5-5z'];
  var FOCUS=[[.45,.12],[.52,.36],[.63,.66],[.25,.86]];      /* where each detail is on the photo */
  var PAD=16,N=4,reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  var W=0,H=0,tw=0,dpr=1,B=null,Bd=null,x=0,target=0,vel=0,press=0,pressT=0,drag=false,sel=0,raf=0,last=0;
  function size(){
    var r=bar.getBoundingClientRect(); W=r.width; H=r.height; tw=W/N; dpr=Math.min(2,window.devicePixelRatio||1);
    cv.width=Math.round((W+2*PAD)*dpr); cv.height=Math.round((H+2*PAD)*dpr);
    B=document.createElement('canvas'); B.width=cv.width; B.height=cv.height; var b=B.getContext('2d'); b.scale(dpr,dpr); b.translate(PAD,PAD);
    b.lineWidth=1.7; b.lineCap='round'; b.lineJoin='round'; b.textAlign='center'; b.textBaseline='alphabetic'; b.font='500 11.5px "Hanken Grotesk","Helvetica Neue",Arial,sans-serif';
    for(var i=0;i<N;i++){ var cx=tw*(i+.5); b.strokeStyle=b.fillStyle='#ffffff'; b.save(); b.translate(cx-12,H/2-20); b.stroke(new Path2D(ICON[i])); b.restore(); b.fillText(LABEL[i],cx,H/2+19); }
    Bd=b.getImageData(0,0,B.width,B.height).data; x=target=tw*(sel+.5); draw(0);
  }
  function place(){   /* the photo travels to the detail under the lens */
    var p=Math.max(0,Math.min(N-1,x/tw-.5)),i=Math.floor(p),f=p-i,j=Math.min(N-1,i+1),e=f*f*(3-2*f);
    var fx=FOCUS[i][0]+(FOCUS[j][0]-FOCUS[i][0])*e,fy=FOCUS[i][1]+(FOCUS[j][1]-FOCUS[i][1])*e;
    var S=stage.clientWidth,T=stage.clientHeight,Z=2.25-.35*press-.25*Math.sin(Math.PI*f);
    var tx=Math.min(0,Math.max(S-S*Z,S/2-fx*S*Z)),ty=Math.min(0,Math.max(T-T*Z,T*.44-fy*T*Z));
    img.style.transform='translate('+tx.toFixed(1)+'px,'+ty.toFixed(1)+'px) scale('+Z.toFixed(3)+')';
    var n=Math.round(p); if(n!==sel){ sel=n; facts.forEach(function(el,k){el.classList.toggle('is-on',k===n)}); tabs.forEach(function(t,k){t.setAttribute('aria-selected',k===n?'true':'false')}); }
  }
  function draw(){
    var st=Math.min(.34,Math.abs(vel)*.011),bw=(tw-10)*(1+.2*press)*(1+st),bh=(H-10)*(1+.16*press)*(1-.3*st);
    lens.style.width=bw.toFixed(1)+'px'; lens.style.height=bh.toFixed(1)+'px'; lens.style.transform='translate('+(x-bw/2).toFixed(1)+'px,-50%)'; lens.style.setProperty('--p',press.toFixed(3));
    ctx.clearRect(0,0,cv.width,cv.height); ctx.drawImage(B,0,0);
    var m=1+.36*press+.5*st; if(m<1.012){ place(); return; }
    /* bend what is under the lens: magnified in the middle, squeezed towards the rim, with a little colour fringe */
    var r=bh/2*dpr,a=bw/2*dpr,Cx=(x+PAD)*dpr,Cy=(H/2+PAD)*dpr,x0=Math.max(0,Math.floor(Cx-a)),x1=Math.min(cv.width,Math.ceil(Cx+a)),y0=Math.max(0,Math.floor(Cy-r)),y1=Math.min(cv.height,Math.ceil(Cy+r));
    var w=x1-x0,h=y1-y0; if(w<2||h<2){ place(); return; }
    var out=ctx.getImageData(x0,y0,w,h),o=out.data,BW=B.width,BH=B.height,half=a-r,im=1/m,k=1-im;
    function samp(sx,sy,ch){ if(sx<0||sy<0||sx>=BW-1||sy>=BH-1) return 0; var ix=sx|0,iy=sy|0,fx=sx-ix,fy=sy-iy,p=(iy*BW+ix)*4+ch; return (Bd[p]*(1-fx)+Bd[p+4]*fx)*(1-fy)+(Bd[p+BW*4]*(1-fx)+Bd[p+BW*4+4]*fx)*fy; }
    for(var yy=0;yy<h;yy++){ for(var xx=0;xx<w;xx++){
      var px=x0+xx+.5-Cx,py=y0+yy+.5-Cy,cxn=px<-half?-half:(px>half?half:px),vx=px-cxn,vy=py,d=Math.sqrt(vx*vx+vy*vy),q=d/r; if(q>=1) continue;
      var q2=q*q,q6=q2*q2*q2,g=im+k*q6,f=im+k*q2*q2,sxc=Cx+cxn*g,syc=Cy,idx=(yy*w+xx)*4,ca=.05*q2*press;
      var aA=samp(sxc+vx*f,syc+vy*f,3); if(aA<1&&ca===0){ o[idx+3]=0; continue; }
      var aR=samp(sxc+vx*(f+ca),syc+vy*(f+ca),3),aB=samp(sxc+vx*(f-ca),syc+vy*(f-ca),3),mx=Math.max(aA,aR,aB);
      if(mx<1){ o[idx+3]=0; continue; }
      /* white ink: each colour channel sees a slightly different picture, which gives the fringe at the rim */
      o[idx]=255*aR/mx; o[idx+1]=255*aA/mx; o[idx+2]=255*aB/mx; o[idx+3]=mx;
    }}
    ctx.putImageData(out,x0,y0); place();
  }
  function tick(t){
    var dt=Math.min(32,t-(last||t))/16.67; last=t;
    if(reduce){ x=target; vel=0; press=pressT; }
    else { vel+=((target-x)*.2-vel*.34)*dt; x+=vel*dt; press+=(pressT-press)*Math.min(1,.22*dt); }
    draw();
    if(drag||Math.abs(target-x)>.15||Math.abs(vel)>.08||Math.abs(pressT-press)>.004) raf=requestAnimationFrame(tick); else { raf=0; last=0; x=target; vel=0; press=pressT; draw(); }
  }
  function go(){ if(!raf) raf=requestAnimationFrame(tick); }
  function at(e){ var r=bar.getBoundingClientRect(); return Math.max(tw*.5,Math.min(W-tw*.5,e.clientX-r.left)); }
  bar.addEventListener('pointerdown',function(e){ drag=true; pressT=1; target=at(e); bar.classList.add('is-drag'); try{bar.setPointerCapture(e.pointerId)}catch(_){ } go(); });
  bar.addEventListener('pointermove',function(e){ if(!drag) return; target=at(e); go(); });
  function up(){ if(!drag) return; drag=false; pressT=0; bar.classList.remove('is-drag'); target=tw*(Math.max(0,Math.min(N-1,Math.round(target/tw-.5)))+.5); go(); }
  bar.addEventListener('pointerup',up); bar.addEventListener('pointercancel',up); bar.addEventListener('lostpointercapture',up);
  tabs.forEach(function(t,i){ t.addEventListener('keydown',function(e){ var d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0; if(e.key==='Enter'||e.key===' '){ target=tw*(i+.5); go(); e.preventDefault(); } if(d){ var n=Math.max(0,Math.min(N-1,sel+d)); target=tw*(n+.5); tabs[n].focus(); go(); e.preventDefault(); } }); });
  addEventListener('resize',size); if(document.fonts&&document.fonts.ready) document.fonts.ready.then(size); size();
  /* a small hello the first time it comes into view: the lens glides to the second detail and back */
  if('IntersectionObserver' in window&&!reduce){ var seen=false; new IntersectionObserver(function(es){ if(seen||!es[0].isIntersecting) return; seen=true; setTimeout(function(){ if(drag) return; pressT=1; target=tw*1.5; go(); setTimeout(function(){ if(drag) return; target=tw*.5; go(); setTimeout(function(){ if(!drag){ pressT=0; go(); } },520); },700); },500); },{threshold:.55}).observe(bar); }
})();"""
