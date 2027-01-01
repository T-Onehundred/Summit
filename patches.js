import {add,monday,monthStart,monthEnd,addMonths,daily,scheduled,reaching,billRows,pots,progress,balance} from './model.js'

// Sew-on patches. Each one is worked out from what's really in the tracker, so
// nobody can be given one they didn't earn, and the date on the back is true.
export const patches=[
  {id:'first',name:'First Steps',say:'Day one. You showed up.',how:'Tick a habit or log a deposit'},
  {id:'seven',name:'Seven Suns',say:'Seven days and you never missed.',how:'A 7 day streak on any habit',need:7,unit:'days'},
  {id:'camp1',name:'Camp One',say:'Tent’s up. A quarter of the way.',how:'Save 25% of your target',need:25,unit:'%'},
  {id:'mule',name:'Pack Mule',say:'Ten loads carried up by hand.',how:'Log 10 deposits',need:10,unit:'deposits'},
  {id:'clear',name:'Clear Sky',say:'A whole week with nothing left undone.',how:'Finish every habit, every day, Monday to Sunday',need:7,unit:'perfect days'},
  {id:'camp2',name:'Halfway Hut',say:'More behind you than in front.',how:'Save 50% of your target',need:50,unit:'%'},
  {id:'flask',name:'Hot Flask',say:'Ten times you said not today.',how:'Bank 10 things you skipped',need:10,unit:'skips'},
  {id:'bridge',name:'Safe Crossing',say:'Every bill that month, paid.',how:'Pay every bill in a month, three or more',need:1,unit:'month'},
  {id:'hundred',name:'Hundred Strong',say:'A hundred times you could have skipped it.',how:'100 habit check-ins',need:100,unit:'check-ins'},
  {id:'stars',name:'Night Sky',say:'Twenty perfect days. Look up.',how:'20 perfect days',need:20,unit:'perfect days'},
  {id:'camp3',name:'High Camp',say:'Thin air. You can see the top from here.',how:'Save 75% of your target',need:75,unit:'%'},
  {id:'jar',name:'Full Jar',say:'You named it, then you filled it.',how:'Fill a savings pot',need:100,unit:'%'},
  {id:'rope',name:'Iron Rope',say:'Thirty days. That holds weight now.',how:'A 30 day streak on any habit',need:30,unit:'days'},
  {id:'summit',name:'The Summit',say:'You said you would. Look at the view.',how:'Reach your savings target',need:100,unit:'%'}
]
const perfect=(data,d)=>{const a=daily(data,d);return a.list.length>0&&a.count===a.list.length}
export function perfectDays(data,from,now) {
  const start=data.habits.map(h=>h.start).sort()[0], out=[]
  if(!start)return out
  for(let d=from>start?from:start;d<=now;d=add(d,1))if(perfect(data,d))out.push(d)
  return out
}
// The day a run first got this long, and the longest run so far.
function run(data,n,now) {
  let first='',most=0
  for(const h of data.habits) {
    const done=new Set(h.done)
    let k=0
    for(let d=h.start;d<=now;d=add(d,1)) {
      if(!scheduled(h,d))continue
      if(done.has(d)){k++;most=Math.max(most,k);if(k===n&&(!first||d<first)){first=d;break}}
      else if(d!==now)k=0
    }
  }
  return {on:first,have:most}
}
export function standing(data,now) {
  const out={}, done=data.habits.flatMap(h=>h.done).filter(d=>d<=now).sort()
  const into=data.entries.filter(e=>e.amount>0).map(e=>e.date).sort(), skips=data.entries.filter(e=>e.skip).map(e=>e.date).sort()
  const begun=[done[0],into[0]].filter(Boolean).sort()[0]||''
  out.first={on:begun,have:0}
  out.seven=run(data,7,now);out.rope=run(data,30,now)
  const goal=data.goals.find(g=>g.kind==='savings'), when=goal&&reaching(data,now), part=goal?Math.floor(100*balance(data)/goal.target):0
  for(const [id,p] of [['camp1',25],['camp2',50],['camp3',75],['summit',100]]) {
    const w=goal&&data.setup?when(goal.target*p/100):null
    out[id]={on:w?.done?w.on||begun||now:'',have:Math.max(0,part)}
  }
  const loads=data.entries.filter(e=>e.amount>0&&!e.skip).map(e=>e.date).sort()
  out.mule={on:loads[9]||'',have:loads.length}
  out.flask={on:skips[9]||'',have:skips.length}
  out.hundred={on:done[99]||'',have:done.length}
  const days=perfectDays(data,'',now)
  out.stars={on:days[19]||'',have:days.length}
  const set=new Set(days)
  let week='',bestWeek=0
  for(const m of new Set(days.map(monday))) {
    const n=[0,1,2,3,4,5,6].filter(i=>set.has(add(m,i))).length
    if(n===7&&!week)week=add(m,6)
    bestWeek=Math.max(bestWeek,n)
  }
  out.clear={on:week,have:bestWeek}
  let cleared=''
  const first=data.bills.map(b=>b.start).sort()[0]
  if(first)for(let m=monthStart(first);m<=now&&!cleared;m=addMonths(m,1)) {
    const rows=billRows(data.bills,m,monthEnd(m))
    if(rows.length>=3&&rows.every(r=>r.on))cleared=rows.map(r=>r.on).sort().at(-1)
  }
  out.bridge={on:cleared,have:0}
  const filled=pots(data).filter(g=>g.value>=g.target)
  out.jar={on:filled.length?now:'',have:Math.max(0,...pots(data).map(g=>Math.floor(100*progress(data,g)/g.target)))}
  return out
}
export const earned=(data,now)=>Object.fromEntries(Object.entries(standing(data,now)).filter(([,v])=>v.on).map(([k,v])=>[k,v.on]))

// ---- Needlework. Shapes are cloth, strokes are thread.
const C={night:'#12303c',deep:'#1b4a52',teal:'#2b7a78',mint:'#7fe6bd',snow:'#f4efe0',sun:'#f5b83d',rust:'#dd6b3f',rose:'#c9485b',sky:'#8cc9d6',plum:'#4c3a66',earth:'#7a4a33',pine:'#1f4b3f'}
const shapes={
  round:'M100 15A85 85 0 1 1 99.9 15Z',
  shield:'M24 34Q100 8 176 34V104Q174 154 100 188 26 154 24 104Z',
  hex:'M100 13 176 56V144L100 187 24 144V56Z',
  arch:'M26 96A74 74 0 0 1 174 96V182H26Z',
  peak:'M100 20 186 176H14Z',
  kite:'M100 10 190 100 100 190 10 100Z',
  square:'M24 24H176V176H24Z'
}
const star=(x,y,r,c=C.snow)=>`<path fill="${c}" d="M${x} ${y-r}Q${x+r*.18} ${y-r*.18} ${x+r} ${y} ${x+r*.18} ${y+r*.18} ${x} ${y+r} ${x-r*.18} ${y+r*.18} ${x-r} ${y} ${x-r*.18} ${y-r*.18} ${x} ${y-r}Z"/>`
const range=(d,c)=>`<path d="${d}" fill="${c}"/>`
const pine=(x,y,s=1,c=C.pine)=>`<path fill="${c}" d="M${x} ${y-34*s} ${x+9*s} ${y-20*s}H${x+5*s}L${x+12*s} ${y-9*s}H${x+6*s}L${x+14*s} ${y}H${x-14*s}L${x-6*s} ${y-9*s}H${x-12*s}L${x-5*s} ${y-20*s}H${x-9*s}Z"/>`
const tent=(x,y,s=1)=>`<path fill="${C.sun}" d="M${x-34*s} ${y} ${x} ${y-44*s} ${x+34*s} ${y}Z"/><path fill="${C.rust}" d="M${x-12*s} ${y} ${x} ${y-44*s} ${x+12*s} ${y}Z"/><path fill="${C.night}" d="M${x-5*s} ${y} ${x} ${y-22*s} ${x+5*s} ${y}Z"/>`
const big=(snow=C.snow)=>`<path fill="${C.deep}" d="M0 200 100 52 200 200Z"/><path fill="${C.teal}" d="M100 52 200 200H112L124 150 104 116Z"/><path fill="${snow}" d="M100 52 128 94 115 88 108 104 97 90 86 104 74 90Z"/>`
const art={
  first:['round',C.rust,C.sun,`<circle cx="100" cy="92" r="33" fill="${C.snow}"/>${range('M0 124 46 84 82 118 120 78 200 134V200H0Z',C.teal)}${range('M0 150 60 128 130 146 200 130V200H0Z',C.pine)}<path d="M96 200C60 176 140 168 104 150S92 138 101 128" fill="none" stroke="${C.snow}" stroke-width="11" stroke-linecap="round"/>`],
  seven:['hex',C.sun,C.night,`${Array.from({length:7},(_,i)=>{const a=Math.PI*(1-i/6),x=100+50*Math.cos(a),y=102-50*Math.sin(a);return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i===6?10.5:8}" fill="${i===6?C.sun:i>3?'#efa63c':i>1?'#e18a3c':C.rust}"/>`}).join('')}${range('M0 158 40 122 72 146 104 106 142 144 168 124 200 156V200H0Z',C.teal)}${range('M104 106 118 123 110 121 103 130 96 117Z',C.snow)}${range('M0 176 70 156 200 172V200H0Z',C.pine)}`],
  camp1:['shield',C.mint,C.night,`${star(58,62,9)}${star(142,54,7)}${star(112,76,4.5)}${star(80,44,4)}${range('M0 150 52 104 86 132 128 92 200 150V200H0Z',C.deep)}${range('M0 152H200V200H0Z',C.pine)}<circle cx="100" cy="140" r="38" fill="${C.sun}" opacity=".26"/>${tent(100,156,1)}${pine(40,160,.9)}${pine(160,160,1)}`],
  mule:['square',C.earth,C.sky,`${range('M0 140 60 96 104 134 150 90 200 130V200H0Z',C.teal)}<rect x="62" y="60" width="76" height="100" rx="20" fill="${C.rust}"/><rect x="62" y="60" width="76" height="34" rx="17" fill="${C.rose}"/><rect x="72" y="112" width="56" height="38" rx="9" fill="${C.sun}"/><path d="M72 124H128" stroke="${C.earth}" stroke-width="5"/><rect x="54" y="42" width="92" height="23" rx="11.5" fill="${C.pine}"/><path d="M76 42V65M124 42V65" stroke="${C.snow}" stroke-width="5"/><path d="M84 80V100M116 80V100" stroke="${C.snow}" stroke-width="6" stroke-linecap="round"/><path d="M54 84V130M146 84V130" stroke="${C.earth}" stroke-width="9" stroke-linecap="round"/>`],
  clear:['round',C.teal,C.sky,`<circle cx="136" cy="62" r="17" fill="${C.sun}"/>${range('M0 112 44 66 72 92 104 50 152 96 176 78 200 104V112Z',C.deep)}${range('M104 50 120 68 110 66 103 76 92 66Z',C.snow)}${range('M44 66 56 78 48 77 42 84 34 77Z',C.snow)}${range('M0 112H200V200H0Z',C.teal)}<path fill="${C.deep}" opacity=".6" d="M0 112H200V120L152 128 104 166 72 130 44 152Z"/><path d="M40 138H84M112 150H164M62 166H122" stroke="${C.snow}" stroke-width="4" stroke-linecap="round" opacity=".85"/>`],
  camp2:['arch',C.rust,C.plum,`<circle cx="138" cy="64" r="15" fill="${C.snow}"/><circle cx="145" cy="59" r="13" fill="${C.plum}"/>${star(66,58,6)}${star(96,40,5)}${range('M0 152 48 96 90 140 132 92 200 156V200H0Z',C.deep)}${range('M132 92 149 109 139 107 131 117 121 104Z',C.snow)}<path fill="${C.snow}" d="M0 156Q60 142 110 156T200 152V200H0Z"/><path fill="${C.earth}" d="M62 126H130V166H62Z"/><path fill="${C.rust}" d="M50 130 96 94 142 130Z"/><path fill="${C.snow}" d="M58 124 96 94 134 124 96 106Z"/><rect x="74" y="136" width="18" height="17" fill="${C.sun}"/><rect x="104" y="136" width="15" height="30" fill="${C.night}"/><path d="M83 136V153M74 144.5H92" stroke="${C.earth}" stroke-width="2.5"/>`],
  flask:['hex',C.rose,C.deep,`<path d="M82 52C74 42 92 38 84 26M104 50C96 40 114 36 106 24" fill="none" stroke="${C.snow}" stroke-width="5" stroke-linecap="round"/><rect x="68" y="76" width="50" height="86" rx="10" fill="${C.rust}"/><rect x="68" y="98" width="50" height="11" fill="${C.snow}"/><rect x="68" y="114" width="50" height="5" fill="${C.sun}"/><rect x="74" y="58" width="38" height="22" rx="6" fill="${C.snow}"/><path d="M118 88H128Q140 88 140 102V126Q140 140 128 140H118" fill="none" stroke="${C.night}" stroke-width="8"/>${range('M0 160H200V200H0Z',C.pine)}`],
  bridge:['shield',C.sun,C.sky,`${range('M0 86 52 60 200 92V200H0Z',C.teal)}<path fill="${C.sky}" d="M70 200 84 110H122L136 200Z"/><path d="M92 136H112M88 156H118M84 174H124" stroke="${C.snow}" stroke-width="4" stroke-linecap="round"/><path fill="${C.earth}" d="M0 106H62L74 200H0ZM200 106H138L126 200H200Z"/><path fill="${C.pine}" d="M0 100H64V112H0ZM136 100H200V112H136Z"/><path d="M58 108Q100 130 142 108" fill="none" stroke="${C.rust}" stroke-width="10"/><path d="M58 108Q100 130 142 108" fill="none" stroke="${C.snow}" stroke-width="10" stroke-dasharray="3 7"/><path d="M58 78Q100 98 142 78M58 78V108M142 78V108M79 86V115M100 88V119M121 86V115" fill="none" stroke="${C.night}" stroke-width="3.5"/>${pine(34,102,1)}${pine(166,102,.9)}`],
  hundred:['peak',C.mint,C.sun,`${range('M0 200 100 46 200 200Z',C.teal)}<path fill="${C.snow}" d="M100 30 122 76 110 70 100 84 90 72 78 78Z"/><path d="M58 176H128Q146 176 146 163T128 150H84Q70 150 70 138T84 126H106Q116 126 116 116T104 104" fill="none" stroke="${C.snow}" stroke-width="8" stroke-linecap="round" stroke-dasharray="1 12"/>${pine(154,176,.7)}${pine(46,176,.6)}${pine(134,140,.5)}`],
  stars:['kite',C.sky,C.night,`<path d="M62 92 84 62 112 74 130 66M112 74 122 102 96 112" fill="none" stroke="${C.sky}" stroke-width="2.5" stroke-dasharray="4 4"/>${star(62,92,9)}${star(84,62,10)}${star(112,74,12,C.sun)}${star(131,66,8)}${star(122,102,8)}${star(96,112,7)}${star(154,92,4)}${star(48,110,4)}${star(100,34,5)}${range('M0 150 60 126 84 142 108 120 150 146 200 130V200H0Z',C.deep)}${range('M0 162 100 146 200 162V200H0Z',C.pine)}`],
  camp3:['arch',C.sky,C.rose,`<circle cx="62" cy="76" r="20" fill="${C.sun}"/>${range('M0 200 20 150 104 62 130 86 200 140V200Z',C.night)}${range('M104 62 130 86 118 88 110 104 98 92 84 100 76 92Z',C.snow)}${tent(132,136,.62)}<path d="M104 62V36" stroke="${C.snow}" stroke-width="3"/><path fill="${C.mint}" d="M104 36 124 42 104 50Z"/><path fill="${C.snow}" d="M0 166Q18 148 40 158 56 140 80 156 100 144 118 158 138 146 158 158 178 148 200 164V200H0Z"/>`],
  jar:['round',C.plum,C.deep,`<rect x="62" y="36" width="76" height="17" rx="7" fill="${C.rust}"/><path fill="${C.sky}" d="M70 54H130V64Q148 74 148 96V146Q148 166 128 166H72Q52 166 52 146V96Q52 74 70 64Z"/><path fill="${C.sun}" d="M60 90Q80 80 100 90T140 90V144Q140 158 126 158H74Q60 158 60 144Z"/>${[[80,110],[108,104],[124,126],[94,132],[74,140],[112,146]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="9.5" fill="${C.snow}"/><circle cx="${x}" cy="${y}" r="5" fill="${C.sun}"/>`).join('')}<path d="M64 84V112" stroke="${C.snow}" stroke-width="5" stroke-linecap="round"/>`],
  rope:['square',C.night,C.sun,`<path d="M62 52Q38 78 42 116T76 168H124Q160 156 158 116T138 52" fill="none" stroke="${C.rose}" stroke-width="13"/><path d="M74 56Q54 82 57 114T84 152H118Q144 144 143 114T126 56" fill="none" stroke="${C.rust}" stroke-width="12"/><path d="M86 60Q72 86 73 112T92 136H110Q128 130 127 112T114 60" fill="none" stroke="${C.rose}" stroke-width="11"/><path d="M62 52Q38 78 42 116T76 168H124Q160 156 158 116T138 52M74 56Q54 82 57 114T84 152H118Q144 144 143 114T126 56M86 60Q72 86 73 112T92 136H110Q128 130 127 112T114 60" fill="none" stroke="${C.snow}" stroke-width="12" stroke-dasharray="2.5 11" opacity=".85"/><path d="M58 60H142" stroke="${C.rose}" stroke-width="20" stroke-linecap="round"/><path d="M62 60H138" stroke="${C.snow}" stroke-width="18" stroke-dasharray="3 10" opacity=".85"/><rect x="88" y="42" width="24" height="44" rx="12" fill="none" stroke="${C.night}" stroke-width="7.5"/>`],
  summit:['shield',C.snow,C.rust,`${Array.from({length:11},(_,i)=>{const a=Math.PI*(i+.5)/11,b=.085;return `<path fill="${C.sun}" d="M100 92 ${(100+190*Math.cos(a-b)).toFixed(1)} ${(92-190*Math.sin(a-b)).toFixed(1)} ${(100+190*Math.cos(a+b)).toFixed(1)} ${(92-190*Math.sin(a+b)).toFixed(1)}Z"/>`}).join('')}<g transform="translate(0 18)">${big()}<path d="M100 54V24" stroke="${C.night}" stroke-width="4" stroke-linecap="round"/><path fill="${C.mint}" d="M101 24Q114 19 130 26V44Q114 37 101 42Z"/></g>${range('M0 176 60 158 130 172 200 156V200H0Z',C.pine)}`]
}
let made=0
// A thick overlocked edge, twill cloth underneath, and satin stitch on top.
export function patch(id,size=92,got=true) {
  const [shape,edge,cloth,scene]=art[id],d=shapes[shape],k='p'+(++made)
  if(!got)return `<svg class="patch unsewn" width="${size}" height="${size}" viewBox="0 0 200 200" aria-hidden="true"><path d="${d}" fill="#0000001f" stroke="#54656d" stroke-width="3.5" stroke-dasharray="9 8" stroke-linejoin="round" stroke-linecap="round"/><g fill="#33424a"><circle cx="100" cy="100" r="0"/></g></svg>`
  return `<svg class="patch" width="${size}" height="${size}" viewBox="0 0 200 200" aria-hidden="true"><defs>
    <clipPath id="${k}c"><path d="${d}"/></clipPath>
    <pattern id="${k}t" width="3.4" height="3.4" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><path d="M0 .8H3.4" stroke="#fff" stroke-width=".9" stroke-opacity=".17"/><path d="M0 2.5H3.4" stroke="#000" stroke-width="1" stroke-opacity=".2"/></pattern>
    <linearGradient id="${k}l" x1="0" y1="0" x2=".7" y2="1"><stop stop-color="#fff" stop-opacity=".2"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".24"/></linearGradient></defs>
    <g clip-path="url(#${k}c)"><rect width="200" height="200" fill="${cloth}"/>${scene}<rect width="200" height="200" fill="url(#${k}t)"/><path d="${d}" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="27"/><rect width="200" height="200" fill="url(#${k}l)"/></g>
    <g fill="none" stroke-linejoin="round"><path d="${d}" stroke="#000" stroke-opacity=".35" stroke-width="19"/><path d="${d}" stroke="${edge}" stroke-width="16"/><path d="${d}" stroke="#000" stroke-opacity=".3" stroke-width="16" stroke-dasharray="1.1 3"/><path d="${d}" stroke="#fff" stroke-opacity=".26" stroke-width="5"/></g></svg>`
}
// A streak of light that slides across the cloth as it turns, kept inside its edge.
export const shine=id=>`<svg class="sheen" viewBox="0 0 200 200" aria-hidden="true"><defs><clipPath id="shinecut"><path d="${shapes[art[id][0]]}"/></clipPath><linearGradient id="ray"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><g clip-path="url(#shinecut)"><g transform="rotate(18 100 100)"><rect class="ray" x="50" y="-40" width="100" height="280" fill="url(#ray)"/></g></g></svg>`
