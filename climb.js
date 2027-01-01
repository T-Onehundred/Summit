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
const tent=lit=>`<path d="M-9 5 0-9 9 5Z" fill="${lit?'#ffc97c':'#0b2527'}" stroke="${lit?'#ffe7be':'#8fbab2'}" stroke-width="1.3" stroke-linejoin="round"/><path d="M-3 5 0-3.500 3 5Z" fill="${lit?'#a9611c':'#041415'}"/>`
const flag=up=>`<path d="M0 0V-25" stroke="${up?'#fff':'#a8cdc6'}" stroke-width="1.800" stroke-linecap="round"/><path d="M0-24.500c5.500-3 8.500 2.500 15 .300v9.400c-6.500 2.200-9.500-3-15-.300Z" fill="${up?'#70f0bd':'#0b2a2a'}" stroke="${up?'#c9ffe8':'#8fbab2'}" stroke-width="1.200" stroke-linejoin="round"/>`

// box: element. v: {from,now,planned,camps:[{at,lines,lit}],when(p)->text}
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
  const shift=Math.max(0,w-X(WIDTH))
  const camps=v.camps.map((c,i)=>{
    const [x,y]=P(c.at), top=c.at===1
    const text=c.lines.map((t,n)=>`<text class="${n?'when':'camp'}${c.lit?' lit':''}" x="${top?x+22:x-17}" y="${top?y-17+n*15:y-11+n*15}" text-anchor="${top?'start':'end'}">${t}</text>`).join('')
    return `<g class="stop">${c.lit&&!top?`<circle cx="${x}" cy="${y}" r="19" fill="url(#lamp)"/>`:''}<g transform="translate(${x},${top?y+1:y})">${top?flag(c.lit):tent(c.lit)}</g>${text}</g>`
  }).join('')
  box.innerHTML=`<svg width="100%" height="100%" viewBox="0 0 ${w} ${h}" aria-hidden="true">
  <defs><radialGradient id="lamp"><stop stop-color="#ffd797" stop-opacity=".75"/><stop offset="1" stop-color="#ffb65c" stop-opacity="0"/></radialGradient>
  <linearGradient id="skytop" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#04110f"/><stop offset="1" stop-color="#04110f" stop-opacity="0"/></linearGradient>
  <linearGradient id="foot" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#0c1a1b" stop-opacity="0"/><stop offset="1" stop-color="#0c1a1b"/></linearGradient></defs>
  <image href="./assets/summit.webp" x="${X(0)+shift}" y="${Y(0)}" width="${WIDTH*scale}" height="${HEIGHT*scale}" preserveAspectRatio="none"/>
  <rect width="${w}" height="${Math.max(Y(0),0)+90}" fill="url(#skytop)"/>
  <rect y="${h-90}" width="${w}" height="91" fill="url(#foot)"/>
  <path d="${line(0,1)}" class="route"/>
  <path class="planned"/><path class="walked-glow"/><path class="walked"/>
  ${camps}
  <g class="planned-end" visibility="hidden"><circle r="5" fill="#0a2622" stroke="#9fffdc" stroke-width="1.600" stroke-dasharray="2.500 2"/></g>
  <g class="you"><circle r="21" fill="url(#lamp)"/><circle class="pulse" r="8"/><circle r="6.500" fill="#fff" stroke="#123e34" stroke-width="2"/></g>
  <g class="probe" visibility="hidden"><circle r="6" fill="#9bffdf" stroke="#0a2620" stroke-width="2"/></g>
  </svg><div class="tip" hidden></div>`
  const q=s=>box.querySelector(s), you=q('.you')
  function place(p) {
    const [x,y]=P(p)
    you.setAttribute('transform',`translate(${x.toFixed(1)},${y.toFixed(1)})`)
    const d=p>0?line(0,p):''
    q('.walked').setAttribute('d',d);q('.walked-glow').setAttribute('d',d)
    const end=clamp(v.planned)
    q('.planned').setAttribute('d',end>p?line(p,end):'')
    const marker=q('.planned-end'),show=end>p+.03&&end<1&&!v.camps.some(c=>Math.abs(c.at-end)<.045)
    marker.setAttribute('visibility',show?'visible':'hidden')
    if(show)marker.setAttribute('transform',`translate(${P(end).join()})`)
  }
  const from=clamp(v.from??v.now),to=clamp(v.now)
  if(from===to||matchMedia('(prefers-reduced-motion: reduce)').matches)place(to)
  else {
    // A spring with weight: it sets off, leans into the climb, and settles.
    let x=from,s=0,last=performance.now()
    place(x)
    const step=t=>{
      if(!box.isConnected)return
      let dt=Math.min(.05,(t-last)/1000);last=t
      for(;dt>0;dt-=.004){s+=((to-x)*26-9*s)*.004;x+=s*.004}
      if(Math.abs(to-x)<.0005&&Math.abs(s)<.002)return place(to)
      place(x);requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }
  // Slide a finger up the ridge to read any height.
  const tip=q('.tip'),probe=q('.probe')
  function read(p) {
    p=clamp(p)
    const [x,y]=P(p)
    probe.setAttribute('visibility','visible')
    probe.setAttribute('transform',`translate(${x},${y})`)
    tip.textContent=v.when(p);tip.hidden=false
    tip.style.left=Math.max(6,Math.min(w-tip.offsetWidth-6,x-tip.offsetWidth-16))+'px'
    tip.style.top=Math.max(4,y-tip.offsetHeight/2)+'px'
    box.classList.add('reading')
    box.setAttribute('aria-valuenow',Math.round(p*100));box.setAttribute('aria-valuetext',tip.textContent)
  }
  function clear(){probe.setAttribute('visibility','hidden');tip.hidden=true;box.classList.remove('reading')}
  box.setAttribute('aria-valuenow',Math.round(to*100))
  box.setAttribute('aria-valuetext',v.when(to))
  const at=e=>(Y(FOOT)-(e.clientY-box.getBoundingClientRect().top))/(Y(FOOT)-Y(TOP))
  let held=false
  box.onpointerdown=e=>{
    const r=box.getBoundingClientRect(),p=at(e)
    // Only near the ridge, so a thumb elsewhere still scrolls the page.
    if(p<-.12||p>1.12||Math.abs(e.clientX-r.left-P(p)[0])>56)return
    held=true;try{box.setPointerCapture(e.pointerId)}catch{}
    read(p)
  }
  box.onpointermove=e=>{if(held||e.pointerType==='mouse'&&Math.abs(e.clientX-box.getBoundingClientRect().left-P(at(e))[0])<40)read(at(e));else if(e.pointerType==='mouse')clear()}
  box.onpointerup=box.onpointercancel=()=>{if(held){held=false;setTimeout(()=>{if(!held)clear()},900)}}
  box.onpointerleave=()=>{if(!held)clear()}
  box.onblur=clear
  box.onkeydown=e=>{
    const n=Number(box.getAttribute('aria-valuenow'))
    const next={ArrowUp:n+5,ArrowRight:n+5,ArrowDown:n-5,ArrowLeft:n-5,Home:0,End:100}[e.key]
    if(next!==undefined){e.preventDefault();read(next/100)}
    if(e.key==='Escape')clear()
  }
}
