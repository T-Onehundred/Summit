import {diff, add} from './model.js'

// Round numbers a person would pick for a scale: 1, 2, 2.5 or 5 times a power of ten.
export function ticks(lo,hi,count=3) {
  const raw=Math.max(1,(hi-lo)/count), unit=10**Math.floor(Math.log10(raw))
  const step=[1,2,2.5,5,10].map(n=>n*unit).find(n=>n>=raw)
  const list=[]
  for(let v=Math.ceil(lo/step)*step;v<=hi+1e-6;v+=step)list.push(v)
  return list
}
// The pale line is money that happened. The bright one joins scheduled deposits
// from today on. The scrubber reads the exact balance at the end of any day.
export function mountChart(box, {f,past,now,end}, fmt, short, label, masked) {
  if (!box) return
  const start=past?past[0].day:now, finish=end
  const range=Math.max(1,diff(finish,start)), nowAt=diff(now,start)
  const w=box.clientWidth, h=box.clientHeight, narrow=w<465
  const left=masked?8:narrow?44:56, right=w-12, top=16, bottom=h-31
  const all=[...(past||[]),...f.points].map(p=>p.value), high=Math.max(...all), low=Math.min(...all)
  const flat=high===low, span=Math.max(100,high-low)
  const lo=Math.max(0,low-span*.13),hi=high+span*.04
  const x=i=>left+(right-left)*i/range
  const y=v=>flat?bottom-(bottom-top)*.35:bottom-(v-lo)/(hi-lo)*(bottom-top)
  const at=p=>({x:x(diff(p.day,start)),y:y(p.value)})
  const path=f.points.map(at)
  if(path.length===1 || finish===now)path.push({x:right,y:y(f.total)})
  // Curves must never dip below a balance that only ever rose, so each step
  // leaves and arrives level.
  const join=pts=>pts.slice(1).reduce((d,b,i)=>{
    const a=pts[i],dx=b.x-a.x
    return d+(dx===0||a.y===b.y?` L${b.x} ${b.y}`:` C${a.x+dx*.55} ${a.y} ${a.x+dx*.57} ${b.y} ${b.x} ${b.y}`)
  },`M${pts[0].x} ${pts[0].y}`)
  const ahead=join(path), behind=past?join(past.map(at)):''
  let axis=''
  for(const v of ticks(lo,hi)) {
    const Y=y(v)
    if(flat||Y>bottom+1||Y<top-6)continue
    axis+=`<line x1="${left}" x2="${right}" y1="${Y}" y2="${Y}" stroke="rgba(204,246,231,.13)" stroke-dasharray="3 4"/>`
    if(!masked)axis+=`<text x="0" y="${Y+4}">${short(v)}</text>`
  }
  const days=diff(finish,now), stops=Math.min(w<340?2:narrow?(past?2:3):w<565?4:5,Math.max(1,Math.floor(days/3)))
  const form=day=>label(day,range>=365?'my':'compact')
  if(past&&x(nowAt)-left>76)axis+=`<text x="${left}" y="${h-3}">${form(start)}</text>`
  for(let i=0;i<=stops;i++) {
    const day=add(now,Math.round(days*i/stops)),X=x(nowAt+days*i/stops)
    axis+=`<text x="${X}" y="${h-3}" text-anchor="${i===stops?'end':i||past?'middle':'start'}" ${i?'':'class="today"'}>${!i?'Today':finish===now?'Tonight':form(day)}</text>`
  }
  const nx=x(nowAt),ny=y(f.current)
  box.innerHTML=`<svg width="100%" height="100%" viewBox="0 0 ${w} ${h}" aria-hidden="true">
  <defs>
    <linearGradient id="wash" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#55edbb" stop-opacity=".36"/><stop offset=".95" stop-color="#43c79c" stop-opacity=".015"/></linearGradient>
    <linearGradient id="been" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#dff7ee" stop-opacity=".17"/><stop offset=".95" stop-color="#dff7ee" stop-opacity="0"/></linearGradient>
    <linearGradient id="stroke"><stop stop-color="#30bd9b"/><stop offset=".63" stop-color="#63ecbf"/><stop offset="1" stop-color="#94ffcf"/></linearGradient>
  </defs>${axis}
  ${past?`<path fill="url(#been)" d="${behind} L${nx} ${bottom} L${left} ${bottom} Z"/><path d="${behind}" fill="none" stroke="#dff7ee" stroke-opacity=".82" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
  <line x1="${nx}" x2="${nx}" y1="${ny+8}" y2="${bottom+6}" stroke="#dff7ee" stroke-opacity=".3"/>`:''}
  <path fill="url(#wash)" d="${ahead} L${right} ${bottom} L${nx} ${bottom} Z"/>
  <path class="plot-line" fill="none" d="${ahead}" stroke="url(#stroke)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="${nx}" cy="${ny}" r="${past?5:3.8}" fill="${past?'#fff':'#73ebc1'}" stroke="#123e34" stroke-width="${past?2:0}"/>
  <g transform="translate(${right},${y(f.total)})"><circle r="12" fill="#73ffcd" opacity=".18"/><circle r="5.5" fill="#8dffcd" stroke="#123e34" stroke-width="2"/></g>
  <g id="cursor" visibility="hidden"><path stroke="#a9e6d6" stroke-dasharray="2 3" d="M0 ${top} V${bottom}"/><circle r="5" fill="#9bffdf" stroke="#0a2620" stroke-width="2"/></g>
  </svg><div class="tip" hidden></div>`
  const tip=box.querySelector('.tip'),cursor=box.querySelector('#cursor')
  const value=day=>{
    if(day>=now||!past)return f.at(day)
    return past.findLast(p=>p.day<=day).value
  }
  let fade
  function show(i) {
    clearTimeout(fade)
    const day=add(start,Math.min(i,diff(finish,start))),v=value(day)
    box.setAttribute('aria-valuetext',label(day)+', '+fmt(v)+(day>now?' projected':''))
    box.setAttribute('aria-valuenow',i)
    cursor.setAttribute('visibility','visible')
    cursor.setAttribute('transform',`translate(${x(i)},0)`)
    cursor.querySelector('circle').setAttribute('cy',y(v))
    tip.innerHTML=`<small></small><b></b>`
    tip.firstChild.textContent=day===now?'Today':label(day,'short')
    tip.lastChild.textContent=fmt(v)
    tip.hidden=false
    tip.style.left=Math.max(2,Math.min(w-tip.offsetWidth-2,x(i)-tip.offsetWidth/2))+'px'
    tip.style.top=Math.max(-30,y(v)-tip.offsetHeight-14)+'px'
  }
  function clear(){cursor.setAttribute('visibility','hidden');tip.hidden=true}
  box.setAttribute('aria-valuemax',range)
  box.setAttribute('aria-valuenow',range)
  box.setAttribute('aria-valuetext',label(finish)+', '+fmt(f.total)+' projected')
  box.onpointerdown=box.onpointermove=e=>{
    const offset = e.clientX-box.getBoundingClientRect().left
    show(Math.min(range,Math.max(0,Math.round((offset-left)*range/(right-left)))))
  }
  box.onpointerleave=e=>{if(e.pointerType==='mouse')clear()}
  box.onpointerup=box.onpointercancel=e=>{if(e.pointerType!=='mouse')fade=setTimeout(clear,1200)}
  box.onblur=clear
  box.onkeydown=e=>{
    const i=Number(box.getAttribute('aria-valuenow'))
    const index={ArrowLeft:i-1,ArrowDown:i-1,ArrowRight:i+1,ArrowUp:i+1,PageDown:i-7,PageUp:i+7,Home:0,End:range}[e.key]
    if(index!==undefined){e.preventDefault();show(Math.min(range,Math.max(0,index)))}
    if(e.key==='Escape')clear()
  }
}
