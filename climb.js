// Your savings target, drawn on the mountain. The route follows the real ridge
// in summit.webp, and height is money: half way up the ridge is half saved.
// Points are pixels in that 1962 by 801 picture, lowest first.
const ridge=[[1222,446],[1245,430],[1260,411],[1278,399],[1296,384],[1312,371],[1330,357],
  [1345,347],[1357,338],[1370,335],[1385,323],[1395,312],[1412,300],[1428,290],[1444,278],[1455,268],[1466,257],
  [1475,246],[1482,235],[1487,222],[1498,212],[1508,202],[1513,190],[1520,178],[1530,166],[1540,158]]
const FOOT=446, TOP=158, WIDTH=1962, HEIGHT=801
const clamp=n=>Math.max(0,Math.min(1,n))
function pointAt(p) {
  const y=FOOT-(FOOT-TOP)*clamp(p)
  for(let i=1;i<ridge.length;i++) {
    const a=ridge[i-1],b=ridge[i]
    if(y>=b[1])return [a[0]+(b[0]-a[0])*(a[1]-y)/(a[1]-b[1]),y]
  }
  return ridge.at(-1)
}
function routeTo(from,to) {
  const a=pointAt(from),b=pointAt(to)
  return [a,...ridge.filter(r=>r[1]<a[1]&&r[1]>b[1]),b]
}
// The light on the mountain follows the real clock.
export const skyAt=h=>h<5||h>=20?'night':h<8?'dawn':h<17?'day':'dusk'
const light={
  dawn:{top:'#5b6bb8',mid:'#ff9c8c',low:'#ffcf96',tint:.86,glow:.2},
  day:{top:'#3a9bd8',mid:'#8fd9ea',low:'#dff8ee',tint:.5,glow:.22},
  dusk:{top:'#4a3c96',mid:'#ee6a8e',low:'#ff9a5c',tint:.88,glow:.17}
}
// 0 new, .5 full. Counted from a known new moon, 6 January 2000, 18:14 UTC.
export const moonPhase=ms=>(((ms-947182440000)/86400000/29.530588853)%1+1)%1
function moon(x,y,r,phase,south) {
  const lit=Math.cos(phase*2*Math.PI),right=phase<.5
  // The lit part is half a disc plus or minus an ellipse. South of the equator
  // the moon is the other way round, so it flips.
  return `<g transform="translate(${x},${y}) scale(${south?-1:1},1)"><circle r="${r+9}" fill="url(#moonglow)"/><circle r="${r}" fill="#0c2b2c" fill-opacity=".85"/>
    <path fill="#f4f7ec" d="M0 ${-r}A${r} ${r} 0 0 ${right?1:0} 0 ${r}A${Math.abs(lit)*r} ${r} 0 0 ${(lit>0)===right?0:1} 0 ${-r}Z"/></g>`
}
const tent=lit=>`<path d="M-9 5 0-9 9 5Z" fill="${lit?'#ffc97c':'#0b2527'}" stroke="${lit?'#ffe7be':'#8fbab2'}" stroke-width="1.3" stroke-linejoin="round"/><path d="M-3 5 0-3.5 3 5Z" fill="${lit?'#a9611c':'#041415'}"/>`
const flag=up=>`<path d="M0 0V-25" stroke="${up?'#fff':'#a8cdc6'}" stroke-width="1.8" stroke-linecap="round"/><path d="M0-24.5c5.5-3 8.5 2.5 15 .3v9.4c-6.5 2.2-9.5-3-15-.3Z" fill="${up?'#70f0bd':'#0b2a2a'}" stroke="${up?'#c9ffe8':'#8fbab2'}" stroke-width="1.2" stroke-linejoin="round"/>`
// A star for each perfect day keeps its own place in the sky for good.
const spot=day=>{let h=2166136261;for(const c of day)h=Math.imul(h^c.charCodeAt(0),16777619);h^=h>>>13;h=Math.imul(h,0x5bd1e995);h^=h>>>15;return [(h>>>0)%1000/1000,(h>>>10)%1000/1000]}
const gleam=(x,y,r)=>`M${x} ${y-r}Q${x+r*.16} ${y-r*.16} ${x+r} ${y} ${x+r*.16} ${y+r*.16} ${x} ${y+r} ${x-r*.16} ${y+r*.16} ${x-r} ${y} ${x-r*.16} ${y-r*.16} ${x} ${y-r}Z`

// box: element. v: {from,now,planned,camps:[{at,lines,lit}],when(p)->text,
//   sky,time,stars:[days],caption,pull:{step,total,say(n),feel(kind,n),done(n)},hint}
export function mountClimb(box,v) {
  if(!box)return
  const w=box.clientWidth,h=box.clientHeight
  // Keep the peak clear of the headline, and the whole ridge in view.
  // The first step starts inside the card, so nobody begins off the edge.
  const narrow=w<520, peakY=narrow?108:92
  const px=Math.min(w*(narrow?.74:.68), w-92)
  const scale=Math.min((h-peakY-58)/(FOOT-TOP),(px-20)/(1540-ridge[0][0]))
  const X=x=>(x-1540)*scale+px, Y=y=>(y-TOP)*scale+peakY
  const P=p=>{const [x,y]=pointAt(p);return [X(x),Y(y)]}
  const line=(a,b)=>'M'+routeTo(a,b).map(([x,y])=>X(x).toFixed(1)+' '+Y(y).toFixed(1)).join('L')
  // The picture ends at its right edge, so never slide it further than that.
  const shift=Math.max(0,w-X(WIDTH)), L=light[v.sky]
  const camps=v.camps.map((c,i)=>{
    const [x,y]=P(c.at), top=c.at===1
    const text=c.lines.map((t,n)=>`<text class="${n?'when':'camp'}${c.lit?' lit':''}" x="${top?x+22:x-17}" y="${top?y-17+n*15:y-11+n*15}" text-anchor="${top?'start':'end'}">${t}</text>`).join('')
    return `<g class="stop"><circle class="lamp" cx="${x}" cy="${y}" r="19" fill="url(#lamp)" ${c.lit&&!top?'':'visibility="hidden"'}/><g class="mark" transform="translate(${x},${top?y+1:y})">${top?flag(c.lit):tent(c.lit)}</g>${text}</g>`
  }).join('')
  const stars=(v.stars||[]).map((d,i)=>{
    const [a,b]=spot(d)
    // Left of the ridge and above the camps, or along the top of the card.
    const x=14+a*(w-28), ceiling=x<px-30?peakY+26+(Y(FOOT)-peakY)*.5*(1-x/px):peakY-34
    const y=12+b*(ceiling-12)
    // Never on top of the headline.
    const clear=y<118&&x<200?200+a*(w-214):x
    return `<path style="--d:${(i*.37%4).toFixed(2)}s" d="${gleam(+clear.toFixed(1),+y.toFixed(1),3.1+a*1.9)}"/>`
  }).join('')
  box.innerHTML=`<svg width="100%" height="100%" viewBox="0 0 ${w} ${h}" aria-hidden="true">
  <defs><radialGradient id="lamp"><stop stop-color="#ffd797" stop-opacity=".75"/><stop offset="1" stop-color="#ffb65c" stop-opacity="0"/></radialGradient>
  <radialGradient id="moonglow"><stop offset=".4" stop-color="#e9fff2" stop-opacity=".4"/><stop offset="1" stop-color="#e9fff2" stop-opacity="0"/></radialGradient>
  <linearGradient id="skytop" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#04110f" stop-opacity="${L?.78:1}"/><stop offset="1" stop-color="#04110f" stop-opacity="0"/></linearGradient>
  ${L?`<linearGradient id="hour" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${L.top}"/><stop offset=".46" stop-color="${L.mid}"/><stop offset=".78" stop-color="${L.low}"/></linearGradient>`:''}
  <linearGradient id="foot" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#0c1a1b" stop-opacity="0"/><stop offset="1" stop-color="#0c1a1b"/></linearGradient></defs>
  <image href="./assets/summit.webp" x="${X(0)+shift}" y="${Y(0)}" width="${WIDTH*scale}" height="${HEIGHT*scale}" preserveAspectRatio="none"/>
${L?`<rect width="${w}" height="${h}" fill="url(#hour)" opacity="${L.tint}" style="mix-blend-mode:color"/><rect width="${w}" height="${h}" fill="url(#hour)" opacity="${L.glow}" style="mix-blend-mode:screen"/>`:''}
  <rect width="${w}" height="${Math.max(Y(0),0)+90}" fill="url(#skytop)"/>
  <rect y="${h-90}" width="${w}" height="91" fill="url(#foot)"/>
  <g class="earned-stars${v.sky==='night'?'':' faint'}">${stars}</g>
  ${v.sky==='night'||v.sky==='dusk'?moon(narrow?42:w*.13,peakY+(narrow?54:84),narrow?10:12,moonPhase(v.time),v.south):''}
  <path d="${line(0,1)}" class="route"/>
  <path class="planned"/><path class="walked-glow"/><path class="walked"/><path class="gain"/>
  ${camps}
  ${v.caption?`<text class="caption" x="18" y="${h-13}">${v.caption}</text>`:''}
  <g class="planned-end" visibility="hidden"><circle r="5" fill="#0a2622" stroke="#9fffdc" stroke-width="1.6" stroke-dasharray="2.5 2"/></g>
  <g class="you"><circle r="21" fill="url(#lamp)"/><circle class="pulse" r="8"/><circle class="head" r="6.5" fill="#fff" stroke="#123e34" stroke-width="2"/></g>
  <path class="rope"/><g class="ring" visibility="hidden"><path d="M-7-13a8 8 0 0 1 14 0V9a7 7 0 0 1-14 0Z"/><path class="gate" d="M7-9V7"/></g>
  <g class="probe" visibility="hidden"><circle r="6" fill="#9bffdf" stroke="#0a2620" stroke-width="2"/></g>
  </svg>${v.pull?'<button type="button" class="pull" aria-label="Log a deposit. Or pull the light up the ridge."></button>':''}<div class="tip" hidden></div>`
  const q=s=>box.querySelector(s), you=q('.you'), handle=q('.pull'), to=clamp(v.now)
  function place(p,pulled=false) {
    const [x,y]=P(p)
    you.setAttribute('transform',`translate(${x.toFixed(1)},${y.toFixed(1)})`)
    if(handle&&!pulled)handle.style.transform=`translate(${x-30}px,${y-30}px)`
    const d=(pulled?Math.min(p,to):p)>0?line(0,pulled?Math.min(p,to):p):''
    q('.walked').setAttribute('d',d);q('.walked-glow').setAttribute('d',d)
    q('.gain').setAttribute('d',pulled&&p>to?line(to,p):'')
    const end=clamp(v.planned)
    q('.planned').setAttribute('d',end>p?line(p,end):'')
    const marker=q('.planned-end'),show=end>p+.03&&end<1&&!v.camps.some(c=>Math.abs(c.at-end)<.045)
    marker.setAttribute('visibility',show?'visible':'hidden')
    if(show)marker.setAttribute('transform',`translate(${P(end).join()})`)
  }
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches||v.still
  let run=0
  // A spring with weight: it sets off, leans into the climb, and settles.
  function travel(x,goal,stiff=26,damp=9,after) {
    const mine=++run
    let s=0,last=performance.now()
    if(still||x===goal){place(goal);after?.();return}
    place(x)
    const step=t=>{
      if(!box.isConnected||mine!==run)return
      let dt=Math.min(.05,Math.max(0,(t-last)/1000));last=t
      for(;dt>0;dt-=.004){s+=((goal-x)*stiff-damp*s)*.004;x+=s*.004}
      if(Math.abs(goal-x)<.0005&&Math.abs(s)<.002){place(goal);after?.();return}
      place(x);requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }
  travel(clamp(v.from??v.now),to)
  const tip=q('.tip'),probe=q('.probe')
  function say(html,x,y) {
    tip.innerHTML=html;tip.hidden=false
    tip.style.left=Math.max(6,Math.min(w-tip.offsetWidth-6,x-tip.offsetWidth-26))+'px'
    tip.style.top=Math.max(4,y-tip.offsetHeight/2)+'px'
  }
  const at=e=>(Y(FOOT)-(e.clientY-box.getBoundingClientRect().top))/(Y(FOOT)-Y(TOP))

  // Take hold of the light and pull. The rope follows the finger and pays out in
  // notches, small ones first. The light itself only climbs by what the amount is
  // really worth, so the mountain never lies.
  if(handle&&to<1) {
    const {step,total}=v.pull, left=Math.max(step,Math.ceil(total*(1-to))), NOTCH=11, FINE=12
    const worth=n=>Math.min(left,n<=FINE?n*step:FINE*step+(n-FINE)*step*5)
    const rope=q('.rope'),ring=q('.ring')
    let grab=null,n=0,moved=false,out={x:0,y:0}
    const light=p=>v.camps.forEach((c,i)=>{
      const on=c.lit||p>=c.at-.0005, g=box.querySelectorAll('.stop')[i]
      if(g.dataset.on===String(on))return
      const first=g.dataset.on===undefined
      g.dataset.on=on
      g.querySelector('.mark').innerHTML=c.at===1?flag(on):tent(on)
      if(c.at<1)g.querySelector('.lamp').setAttribute('visibility',on?'visible':'hidden')
      if(on&&!first)v.pull.feel('camp',i)
    })
    const reel=(dx,dy)=>{
      out={x:dx,y:dy}
      const [x,y]=P(Math.min(1,to+worth(n)/total)),[sx,sy]=P(to),hx=sx+dx,hy=sy+dy,len=Math.hypot(hx-x,hy-y)
      // A short rope hangs slack. Pulled out, it goes tight.
      const sag=Math.max(0,16-len*.13)
      rope.setAttribute('d',len>7?`M${x} ${y}Q${(x+hx)/2+sag} ${(y+hy)/2+sag} ${hx} ${hy}`:'')
      ring.setAttribute('visibility',len>7?'visible':'hidden')
      ring.setAttribute('transform',`translate(${hx},${hy}) rotate(${Math.atan2(hy-y,hx-x)*180/Math.PI+90})`)
      return [hx,hy]
    }
    const above=(html,x,y)=>{
      tip.innerHTML=html;tip.hidden=false
      tip.style.left=Math.max(6,Math.min(w-tip.offsetWidth-6,x-tip.offsetWidth/2))+'px'
      tip.style.top=(y-tip.offsetHeight-30<4?y+34:y-tip.offsetHeight-30)+'px'
    }
    // Let go and the rope snaps home.
    const home=after=>{
      let {x,y}=out,vx=0,vy=0,last=performance.now()
      const mine=++run
      n=0;light(to);place(to)
      if(still){reel(0,0);after?.();return}
      const back=t=>{
        if(!box.isConnected||mine!==run)return
        let dt=Math.min(.04,Math.max(0,(t-last)/1000));last=t
        for(;dt>0;dt-=.004){vx+=(-x*340-22*vx)*.004;vy+=(-y*340-22*vy)*.004;x+=vx*.004;y+=vy*.004}
        reel(x,y)
        if(Math.hypot(x,y)<.6&&Math.hypot(vx,vy)<12){reel(0,0);after?.();return}
        requestAnimationFrame(back)
      }
      requestAnimationFrame(back)
    }
    light(to)
    handle.onpointerdown=e=>{
      if(e.button)return
      e.stopPropagation();run++;place(to)
      grab={x:e.clientX,y:e.clientY};n=0;moved=false
      try{handle.setPointerCapture(e.pointerId)}catch{}
      box.classList.add('pulling');clear()
    }
    handle.onpointermove=e=>{
      if(!grab)return
      const dx=e.clientX-grab.x,dy=e.clientY-grab.y
      if(!moved&&Math.hypot(dx,dy)<5)return
      moved=true
      const next=Math.max(0,Math.floor(-dy/NOTCH)),before=worth(n)
      if(next!==n){n=next;if(worth(n)!==before)v.pull.feel('notch',Math.min(n,24))}
      const p=Math.min(1,to+worth(n)/total)
      place(p,true);light(p)
      // Pulling down only stretches. There's nothing to save that way.
      // The ring waits at the top of the card if the finger goes on without it.
      const [hx,hy]=reel(dx,dy>0?dy*.16:Math.max(dy,30-P(to)[1]))
      above(n?`<b class="plus">${v.pull.say(worth(n))}</b><small>${worth(n)===left?'All the way to the top':'Let go to save'}</small>`:'<small>Pull up</small>',hx,hy)
    }
    const drop=e=>{
      if(!grab)return
      const amount=worth(n)
      grab=null;box.classList.remove('pulling');tip.hidden=true
      home()
      if(e.type!=='pointercancel'&&moved&&amount)v.pull.done(amount)
    }
    handle.onpointerup=handle.onpointercancel=drop
    handle.onclick=e=>{e.stopPropagation();if(!moved)v.pull.done(0);moved=false}
    if(v.hint&&!still)setTimeout(()=>{
      // One short tug shows it can move. Then it's left alone.
      if(!box.isConnected||grab)return
      const mine=++run,begin=performance.now()
      const tug=t=>{
        if(!box.isConnected||grab||mine!==run)return
        const k=Math.min(1,(t-begin)/620),e=1-(1-k)**3
        above('<small>Pull me up to save</small>',...reel(12*e,-46*e))
        if(k<1)return requestAnimationFrame(tug)
        setTimeout(()=>{if(!grab&&box.isConnected&&mine===run)home(()=>setTimeout(()=>{if(!grab)tip.hidden=true},700))},520)
      }
      requestAnimationFrame(tug)
      v.hint()
    },900)
  }
  // Slide a finger up the ridge to read any height.
  function read(p) {
    p=clamp(p)
    const [x,y]=P(p)
    probe.setAttribute('visibility','visible')
    probe.setAttribute('transform',`translate(${x},${y})`)
    say('<b></b>',x,y);tip.firstChild.textContent=v.when(p);say(tip.innerHTML,x+8,y)
    box.classList.add('reading')
    box.setAttribute('aria-valuenow',Math.round(p*100));box.setAttribute('aria-valuetext',tip.textContent)
  }
  function clear(){probe.setAttribute('visibility','hidden');tip.hidden=true;box.classList.remove('reading')}
  box.setAttribute('aria-valuenow',Math.round(to*100))
  box.setAttribute('aria-valuetext',v.when(to))
  let held=false
  box.onpointerdown=e=>{
    const r=box.getBoundingClientRect(),p=at(e)
    // Only near the ridge, so a thumb elsewhere still scrolls the page.
    if(p<-.12||p>1.12||Math.abs(e.clientX-r.left-P(p)[0])>56)return
    held=true;try{box.setPointerCapture(e.pointerId)}catch{}
    read(p)
  }
  box.onpointermove=e=>{
    if(e.target===handle||box.classList.contains('pulling'))return
    if(held||e.pointerType==='mouse'&&Math.abs(e.clientX-box.getBoundingClientRect().left-P(at(e))[0])<40)read(at(e))
    else if(e.pointerType==='mouse'&&!v.hint)clear()
  }
  box.onpointerup=box.onpointercancel=()=>{if(held){held=false;setTimeout(()=>{if(!held)clear()},900)}}
  box.onpointerleave=()=>{if(!held&&!box.classList.contains('pulling'))clear()}
  box.onblur=clear
  box.onkeydown=e=>{
    if(e.target===handle)return
    const n=Number(box.getAttribute('aria-valuenow'))
    const next={ArrowUp:n+5,ArrowRight:n+5,ArrowDown:n-5,ArrowLeft:n-5,Home:0,End:100}[e.key]
    if(next!==undefined){e.preventDefault();read(next/100)}
    if(e.key==='Escape')clear()
  }
}

// A small see-through card to drop on a photo. The real mountain, cut out along
// its own skyline, the lit camps and one number. No amounts, because this one
// leaves the phone.
const skyline=[[1560,164],[1580,180],[1600,191],[1610,203],[1625,222],[1636,240],[1645,262],[1660,272],[1680,288],[1700,300],[1720,307],[1738,306],[1755,313],[1775,322]]
export async function climbCard(ctx,size,{part,camps,name}) {
  const photo=new Image();photo.src='./assets/summit.webp';await photo.decode()
  const s=size/900,k=1.42,X=x=>(x-1190)*k+44,Y=y=>(y-FOOT)*k+655
  const along=(c,pts)=>{c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(X(x),Y(y)):c.moveTo(X(x),Y(y)))}
  const layer=document.createElement('canvas');layer.width=layer.height=size
  const m=layer.getContext('2d');m.scale(s,s);m.save()
  along(m,[[1172,500],[1196,466],...routeTo(0,1),...skyline,[1775,500]]);m.closePath();m.clip()
  m.filter='brightness(1.12) contrast(1.06)';m.drawImage(photo,X(0),Y(0),WIDTH*k,HEIGHT*k);m.restore()
  // It fades out like cloud, so it never ends in a hard edge.
  m.globalCompositeOperation='destination-out'
  for(const [a,b,c,d] of [[0,Y(400),0,Y(492)],[X(1690),0,X(1772),0],[X(1222),0,X(1180),0]]) {
    const g=m.createLinearGradient(a,b,c,d);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'#000');m.fillStyle=g;m.fillRect(0,0,900,900)
  }
  ctx.save();ctx.shadowColor='rgba(0,14,12,.5)';ctx.shadowBlur=30*s;ctx.drawImage(layer,0,0);ctx.restore()
  ctx.save();ctx.scale(s,s);ctx.lineJoin=ctx.lineCap='round'
  const line=(pts,colour,width,dash=[])=>{along(ctx,pts);ctx.strokeStyle=colour;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([])}
  const walked=routeTo(0,Math.max(.004,part))
  if(part<1)line(routeTo(part,1),'rgba(235,255,248,.85)',4,[2,11])
  line(walked,'rgba(5,40,32,.55)',19);line(walked,'#70f0bd',13);line(walked,'#fff',7)
  for(const at of camps) {
    const [x,y]=[X(pointAt(at)[0]),Y(pointAt(at)[1])],lit=part>=at
    if(lit){const g=ctx.createRadialGradient(x,y,4,x,y,54);g.addColorStop(0,'rgba(255,205,130,.85)');g.addColorStop(1,'rgba(255,190,100,0)');ctx.fillStyle=g;ctx.fillRect(x-54,y-54,108,108)}
    ctx.beginPath();ctx.moveTo(x-25,y+14);ctx.lineTo(x,y-25);ctx.lineTo(x+25,y+14);ctx.closePath()
    ctx.fillStyle=lit?'#ffc97c':'#0b2527';ctx.fill();ctx.strokeStyle=lit?'#ffe7be':'#b9dcd4';ctx.lineWidth=3.5;ctx.stroke()
    ctx.beginPath();ctx.moveTo(x-8,y+14);ctx.lineTo(x,y-8);ctx.lineTo(x+8,y+14);ctx.closePath();ctx.fillStyle=lit?'#a9611c':'#041415';ctx.fill()
  }
  const [hx,hy]=walked.at(-1)
  ctx.shadowColor='#ffd797';ctx.shadowBlur=46;ctx.beginPath();ctx.arc(X(hx),Y(hy),17,0,7);ctx.fillStyle='#fff';ctx.fill();ctx.shadowBlur=0
  ctx.lineWidth=5;ctx.strokeStyle='#123e34';ctx.stroke()
  // Lettering has a dark edge, so it reads on snow as well as at night.
  const write=(text,x,y,font,spacing,edge)=>{
    ctx.font=font;ctx.letterSpacing=spacing;ctx.strokeStyle='rgba(4,24,21,.88)';ctx.lineWidth=edge;ctx.strokeText(text,x,y);ctx.fillStyle='#fff';ctx.fillText(text,x,y)
  }
  write(Math.floor(part*100)+'%',54,206,'700 184px DM, sans-serif','-9px',20)
  write(part>=1?'The summit.':'of the way up',62,272,'700 46px DM, sans-serif','-1px',12)
  ctx.fillStyle='#70f0bd';ctx.strokeStyle='rgba(4,24,21,.88)';ctx.lineWidth=11
  ctx.beginPath();for(const poly of [[[2,31],[18.4,3.5],[25.7,15.6],[22.1,21.7],[18.4,15.4],[9.4,31]],[[15.3,31],[29.3,7.5],[43.3,31],[35.8,31],[29.4,20],[22.8,31]]]){poly.forEach(([x,y],i)=>i?ctx.lineTo(62+x*1.7,752+y*1.7):ctx.moveTo(62+x*1.7,752+y*1.7));ctx.closePath()}
  ctx.stroke();ctx.fill()
  write(name,150,800,'700 42px DM, sans-serif','-1.5px',11)
  ctx.restore()
}
