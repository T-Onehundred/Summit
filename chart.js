import {diff, add} from './model.js'

// The area shows the interpolated path between paydays. The scrubber always
// reads the exact scheduled balance at the end of the selected calendar day.
export function mountChart(box, f, start, finish, fmt, short, label, masked) {
  if (!box) return
  const range = Math.max(1,diff(finish,start))
  const w=box.clientWidth, h=box.clientHeight, narrow=w<465
  const left=masked?8:narrow?48:60, right=w-12, top=16, bottom=h-31
  const span=Math.max(100,f.total-f.current)
  const lo=Math.max(0,f.current-span*.11),hi=f.total+span*.025
  const x=i=>left+(right-left)*i/range
  const y=v=>f.current===f.total?bottom:bottom-(v-lo)/(hi-lo)*(bottom-top)
  const path = f.points.map(p=>({x:x(diff(p.day,start)),y:y(p.value)}))
  if(path.length===1 || finish===start)path.push({x:right,y:y(f.total)})
  let d=`M${left} ${y(f.current)}`
  for(let i=1;i<path.length;i++) {
    const a=path[i-1], b=path[i],dx=b.x-a.x
    if(dx===0 || a.y===b.y) d+=` L${b.x} ${b.y}`
    else d+=` C${a.x+dx*.55} ${a.y} ${a.x+dx*.57} ${b.y} ${b.x} ${b.y}`
  }
  const size=w<340?3:narrow?4:w<565?5:6
  let axis=''
  for(let i=0;i<4;i++) {
    const v=f.current+((f.total-f.current)||100)*i/3
    const Y=f.total===f.current?bottom-(bottom-top)*i/3:y(v)
    axis+=`<line x1="${left}" x2="${right}" y1="${Y}" y2="${Y}" stroke="rgba(204,246,231,.15)" stroke-dasharray="3 4"/>`
    if(!masked && (f.total!==f.current||i===0))
      axis+=`<text x="0" y="${Y+4}">${short(v)}</text>`
  }
  const stops=Math.min(size,Math.max(1,Math.floor(range/3)))
  for(let i=0;i<=stops;i++) {
    const day=add(start,Math.round(range*i/stops))
    axis+=`<text x="${x(range*i/stops)}" y="${h-3}" text-anchor="${i===0?'start':i===stops?'end':'middle'}">${!i?'Today':finish===start?'Tonight':label(day,range>=365?'my':'compact')}</text>`
  }
  box.innerHTML=`<svg width="100%" height="100%" viewBox="0 0 ${w} ${h}" aria-hidden="true">
  <defs>
    <linearGradient id="wash" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#55edbb" stop-opacity=".36"/><stop offset=".95" stop-color="#43c79c" stop-opacity=".015"/></linearGradient>
    <linearGradient id="stroke"><stop stop-color="#30bd9b"/><stop offset=".63" stop-color="#63ecbf"/><stop offset="1" stop-color="#94ffcf"/></linearGradient>
  </defs>${axis}
  <path fill="url(#wash)" d="${d} L${right} ${bottom} L${left} ${bottom} Z"/>
  <path class="plot-line" fill="none" d="${d}" stroke="url(#stroke)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="${left}" cy="${y(f.current)}" r="3.8" fill="#73ebc1"/>
  <g transform="translate(${right},${y(f.total)})"><circle r="12" fill="#73ffcd" opacity=".18"/><circle r="5.5" fill="#8dffcd" stroke="#123e34" stroke-width="2"/></g>
  <g id="cursor" visibility="hidden"><path stroke="#a9e6d6" stroke-dasharray="2 3" d="M0 ${top} V${bottom}"/><circle r="5" fill="#9bffdf" stroke="#0a2620" stroke-width="2"/></g>
  </svg><div class="tip" hidden></div>`
  const tip=box.querySelector('.tip'),cursor=box.querySelector('#cursor')
  function show(i) {
    const day=add(start,Math.min(i,diff(finish,start))),v=f.at(day)
    box.setAttribute('aria-valuetext',label(day)+' · '+fmt(v))
    box.setAttribute('aria-valuenow',i)
    cursor.setAttribute('visibility','visible')
    cursor.setAttribute('transform',`translate(${x(i)},0)`)
    cursor.querySelector('circle').setAttribute('cy',y(v))
    tip.textContent=label(day,'short')+' · '+fmt(v)
    tip.hidden=false
    tip.style.left=Math.max(2,Math.min(w-tip.offsetWidth-2,x(i)-tip.offsetWidth/2))+'px'
    tip.style.top=Math.max(-24,y(v)-49)+'px'
  }
  function clear(){cursor.setAttribute('visibility','hidden');tip.hidden=true}
  box.setAttribute('aria-valuemax',range)
  box.setAttribute('aria-valuenow',range)
  box.setAttribute('aria-valuetext',label(finish)+' · '+fmt(f.total))
  box.onpointerdown=box.onpointermove=e=>{
    const offset = e.clientX-box.getBoundingClientRect().left
    show(Math.min(range,Math.max(0,Math.round((offset-left)*range/(right-left)))))
  }
  box.onpointerleave=e=>{if(e.pointerType==='mouse')clear()}
  box.onblur=clear
  box.onkeydown=e=>{
    const i=Number(box.getAttribute('aria-valuenow'))
    const index={ArrowLeft:i-1,ArrowDown:i-1,ArrowRight:i+1,ArrowUp:i+1,Home:0,End:range}[e.key]
    if(index!==undefined){e.preventDefault();show(Math.min(range,Math.max(0,index)))}
    if(e.key==='Escape')clear()
  }
}
