import {icons} from './icons.js'
import {today,add,addMonths,weekday,weekdays,monday,diff,validDay,iconList,frequencies,currencies,
  billCategories,billCycles,billDates,billRows,billStats,markBill,monthStart,monthEnd,migrate,
  fresh,validate,forecast,payments,sum,balance,daily,streak,scheduled,progress,percent,key,
  pastBalances,reaching,campsPassed,pots,unpotted,pace,budget,payPeriod,billCosts,billIcon,guessCategory,
  bestStreak,habitRate,countOn,bump,restDay,resting,setPaused,paused,weekStats} from './model.js'
import {mountChart} from './chart.js'
import {mountClimb} from './climb.js'
import {buildCalendar} from './calendar.js'
import {VERSION,BUILD} from './version.js'
import preset from './starter.js'

const $=s=>document.querySelector(s), app=$('#app'), sheet=$('#sheet')
const STORE='summit.daily.v1', SAFETY=STORE+'.safety', META=STORE+'.meta'
const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
const buzz=ms=>{try{navigator.vibrate?.(ms)}catch{}}
let now=today(), day=now, month=now.slice(0,7)+'-01'
let data, locked=false, raw=null, filter='All', extra=0, week=monday(now), undoRaw=null
// Small facts about this device, kept apart from the tracker and its backups.
let meta={}
try{meta=JSON.parse(localStorage.getItem(META))||{}}catch{}
function remember(values){
  Object.assign(meta,values)
  try{localStorage.setItem(META,JSON.stringify(meta))}catch{}
}
const pages={overview:['Peaks','Overview'],savings:['Wallet','Savings'],bills:['ReceiptText','Bills'],habits:['CircleCheckBig','Habits'],goals:['FlagPeak','Goals']}
const page=()=>Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'overview'
function warn(msg){$('#storage').hidden=false;$('#storage').textContent=msg}
try {
  raw=localStorage.getItem(STORE)
  if(raw) {
    data=migrate(JSON.parse(raw))
    if(!validate(data,now))throw Error('Check saved data')
  } else {
    data=fresh(now,structuredClone(preset))
    raw=JSON.stringify(data)
    localStorage.setItem(STORE,raw)
  }
} catch {
  data=fresh(now)
  if(raw) {
    locked=true
    warn('Your saved data could not be opened, so changes are paused. Nothing has been deleted. Open Settings, then Backup and restore.')
  } else warn('Storage is unavailable. Changes will only last until you close this page. Export a backup in Settings.')
}
let noticeTimeout
function toast(msg,undo=false) {
  const b=$('#notice')
  b.innerHTML=`<span>${esc(msg)}</span>${undo?`<button type="button" data-action="undo">${icon('Undo2',17)}Undo</button>`:''}`
  b.classList.toggle('has-undo',undo)
  b.classList.add('show')
  clearTimeout(noticeTimeout)
  noticeTimeout=setTimeout(()=>b.classList.remove('show'),undo?6500:2900)
}
function error(msg) {
  const e=sheet.querySelector('.err')
  if(sheet.open&&e){e.textContent=msg;e.scrollIntoView({block:'nearest'})}
  else toast(msg)
}
function save(nextRaw,force=false) {
  try {
    const saved=localStorage.getItem(STORE)
    if(saved!==raw && saved && !force){error('This tracker changed in another window. Reload before editing.');return false}
    // Before the first change of a day, keep yesterday's finished copy.
    if(raw&&!locked&&meta.safety!==now){
      try{localStorage.setItem(SAFETY,raw);remember({safety:now})}catch{}
    }
    localStorage.setItem(STORE,nextRaw)
    $('#storage').hidden=true
    locked=false
  }catch {warn('This change is in memory only. Export a backup in Settings before leaving.')}
  raw=nextRaw
  return true
}
function change(mutator,msg,{restore=false,keep=false,quiet=false}={}) {
  if(locked && !restore) return error('Restore a valid backup in Settings first.')
  const next=structuredClone(data)
  mutator(next)
  if(!validate(next,now))return error(balance(next)<0?'That would make your balance negative.':'Check the amounts, dates and names before saving.')
  const before=raw, goal=data.goals.find(g=>g.kind==='savings'), camps=goal?campsPassed(data,goal):0
  if(!save(JSON.stringify(next),restore))return
  undoRaw=before
  data=next
  if(!keep&&sheet.open)sheet.close()
  render()
  navigator.storage?.persist?.().catch(()=>{})
  const after=data.goals.find(g=>g.kind==='savings'&&g.id===goal?.id)
  const reached=after&&after.target===goal.target?campsPassed(data,after):0
  if(reached>camps&&camps>=0&&!restore) {
    toast(reached===4?'You made the summit. '+money(after.target)+' saved.':`Camp ${reached} reached. ${money(after.target*reached/4)} saved.`,true)
    celebrate()
  } else if(msg)toast(msg,!quiet)
  return true
}
function undo() {
  if(!undoRaw)return
  try {
    const previous=migrate(JSON.parse(undoRaw))
    if(!validate(previous,now)||!save(undoRaw))return
    data=previous;undoRaw=null
    if(sheet.open)sheet.close()
    render()
    toast('Undone')
  }catch{toast('That change can no longer be undone.')}
}
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
// Lucide leaves some closed outlines without a closing Z. Name them so the
// two-tone fill can find them.
const closed=new Set(['Heart','HeartPulse','Flame','Moon','House','Laptop','ReceiptText','Smartphone','Flag','Bell','Leaf','Brain'])
const icon=(name,size=20)=>`<svg class="ic${closed.has(name)?' solid-first':''}" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" fill="none">${icons[name]||icons.Target}</svg>`
const palette={ReceiptText:'sky',Lightbulb:'gold',Zap:'gold',Wifi:'sky',Tv:'purple',Smartphone:'purple',CreditCard:'pink',Dumbbell:'purple',Droplets:'sky',Footprints:'pink',BookOpen:'gold',Moon:'purple',Flame:'gold',Heart:'pink',HeartPulse:'pink',Plane:'sky',Car:'gold',Bike:'purple',Coffee:'gold',Laptop:'sky',Music:'pink',GraduationCap:'sky',House:'gold',
  Gamepad2:'purple',TrainFront:'sky',PawPrint:'gold',Landmark:'purple',ShoppingCart:'pink',BedDouble:'purple',Apple:'pink',Utensils:'gold',Sun:'gold',Smile:'gold',Timer:'sky',NotebookPen:'sky',Headphones:'pink',Flag:'pink',Pill:'pink',CigaretteOff:'sky',Guitar:'gold',Paintbrush:'purple',Waves:'sky',Gift:'pink',Wrench:'sky',Tent:'gold',Fuel:'gold',Camera:'sky',Brain:'pink',Star:'gold',Trophy:'gold',BriefcaseBusiness:'sky',Flower2:'pink'}
const tone=i=>palette[i]||'mint'
const tile=(i,n=21)=>`<span class="tile ${tone(i)}">${icon(i,n)}</span>`
// A tile that fills from the bottom as its goal does.
const fillTile=(g,p)=>`<span class="tile filling ${goalTone(g)}" style="--level:${p}%">${icon(g.icon,21)}</span>`
const plural=(n,one,many=one+'s')=>number(n)+' '+(n===1?one:many)
const counted=(n,unit)=>number(n)+(unit?' '+(n===1?unit.replace(/([^s])s$/,'$1'):unit):'')
const btn=(action,title,markup,css='iconbtn',attr='')=>`<button type="button" data-action="${esc(action)}" aria-label="${esc(title)}" class="${css}" ${attr}>${markup}</button>`
const circle=(action,label,i,size=20)=>btn(action,label,icon(i,size))
const addBtn=(action,title,css='button solid')=>btn(action,title,icon('Plus',19)+title,css)
const link=(target,label)=>`<a class="textlink" href="#${target}">${label}${icon('ChevronRight',16)}</a>`
const dateFmt={
  long:{weekday:'long',day:'numeric',month:'long',year:'numeric'},
  short:{weekday:'short',day:'numeric',month:'short'},
  compact:{day:'numeric',month:'short'}, my:{month:'short',year:'2-digit'},
  month:{month:'long',year:'numeric'},full:{day:'numeric',month:'short',year:'numeric'}
}
const dates=Object.fromEntries(Object.entries(dateFmt).map(([k,opt])=>[k,new Intl.DateTimeFormat('en-GB',{...opt,timeZone:'UTC'})]))
function date(d,fmt='full'){return dates[fmt].format(new Date(d))}
const sym=()=>currencies[data.currency]
const units=v=>Number(v/100).toFixed(v%100===0?0:2)
const number=v=>v.toLocaleString('en-GB',{maximumFractionDigits:2})
const money=v=>data.hidden?'•••••':sym()+(v/100).toLocaleString('en-GB',{minimumFractionDigits:v%100===0?0:2,maximumFractionDigits:2})
const abbr=v=>data.hidden?'•••':sym()+(v/100).toLocaleString('en-GB',{notation:'compact',maximumFractionDigits:1}).toLowerCase()
const pctRing=(p,centre,dim=43)=>`<span class="ring" style="--size:${dim}px;--progress:${p*3.6}deg"><b>${centre}</b></span>`
const bar=(p,id='')=>`<div class="track"><i style="width:${p}%" ${id?`data-bar="${esc(id)}" data-to="${p}"`:''}></i></div>`
function brand() {
  const billAlert=outstanding(now).length>0
  const items=Object.entries(pages).map(([hash,[i,name]])=>`<a href="#${hash}" ${hash===page()?'aria-current="page"':''}>${icon(i,19)}${name}${hash==='bills'&&billAlert?'<i class="bill-alert" aria-label="Payments due"></i>':''}</a>`).join('')
  return `<header><div class="wrap nav">
    <a class="wordmark" href="#overview"><img src="./assets/logo.svg" alt="" width="39" height="30">Summit</a>
    <nav aria-label="Main">${items}</nav>
    <div class="profile">${circle('mask',data.hidden?'Show amounts':'Hide amounts',data.hidden?'EyeOff':'Eye',20)}
    ${btn('settings','Settings',data.name?esc([...data.name][0].toUpperCase()):icon('Settings',20),'avatar')}</div>
  </div></header>`
}
function heading() {
  const t=new Date().getHours(),welcome=t<12?'Good morning':t<18?'Good afternoon':'Good evening'
  const [title,sub,action,text]={
    overview:[esc(welcome)+(data.name?', '+esc(data.name):''),date(now,'long'),'quick','Quick add'],
    savings:['Savings','Balance, deposits and projections',data.setup?'entry':'setup',data.setup?'Log deposit':'Set up savings'],
    bills:['Bills','Monthly payments and due dates','bill','New bill'],
    goals:['My goals','Track each goal at your own pace','goal','New goal'],
    habits:['Habits',date(now,'long'),'habit','New habit']
  }[page()]
  return `<div class="intro"><div><h1>${title}<span class="dot">.</span></h1>
  <div class="subtitle">${['overview','habits'].includes(page())?icon('CalendarDays',16):''}${sub}</div></div>
  ${btn(action,text,icon('Plus',19)+'<span>'+text+'</span>','button solid top-add')}</div>`
}
function welcome() {
  return `<section class="hero card welcome">
    <div class="scene"><div class="balance-label">${icon('Wallet',20)}Savings</div>
    <h2>Where will you<br>be in six months?</h2>
    <p>See how each deposit adds up, from your next payday to your target date.</p>
    <div>${btn('setup','Set up savings','Set up savings','button solid')}</div></div>
    <div class="herofoot row"><small>Already tracking in Summit?</small>${btn('restore','Restore backup',icon('Upload',16)+'Restore backup','textlink')}</div>
  </section>`
}
const dateButton=end=>btn('horizon','Projection date, by '+date(end),'By '+date(end)+icon('ChevronDown',15),'datebtn')
const roll=(id,v,css='')=>`<span class="${css}" data-roll="${id}" data-value="${v}">${money(v)}</span>`
function hero(f,end) {
  if (!data.setup) return welcome()
  const next=f.rows[0]||payments(data,now,'2199-12-31')[0]
  return `<section class="hero card">
    <div class="scene">
    <div class="row herohead"><div class="balance-label">${icon('Wallet',20)}Total savings</div>${dateButton(end)}</div>
    <div>${roll('current',f.current,'amount'+(money(f.current).length>11?' smaller':''))}</div>
    <div class="outlook">${icon('TrendingUp',19)}<strong>${money(f.total)}</strong> projected${data.hidden||f.total===f.current?'':`<span class="gain">+${money(f.total-f.current)}</span>`}</div>
    <div class="plot" tabindex="0" role="slider" aria-label="Savings by day, past and projected" aria-valuemin="0"></div>
    </div>
    <div class="herofoot row">
    <div class="next">${tile('CalendarClock',20)}<div><small>${next?'Next deposit':'Savings plan'}</small>
    <strong>${next?money(next.amount)+' <span>·</span> '+(next.day===now?'Today':date(next.day,'short')):'No upcoming deposits'}</strong></div></div>
    ${next?addBtn('entry|'+next.ref,'Log deposit','button light'):addBtn('plan','Add plan','button light')}
    </div></section>`
}
// The day in one line: what's left to tick, pay and put away.
function glance(f) {
  const info=daily(data,now),left=info.list.length-info.count
  const due=outstanding(now), check=due.filter(needsConfirm), owed=due.filter(r=>!needsConfirm(r))
  const soon=outstanding(add(now,31)).find(r=>r.due>now), next=f.rows[0]
  const clear=!left&&!due.length&&next?.day!==now
  const seg=(action,pic,top,bottom,css='')=>btn(action,bottom+', '+top,pic+`<span><b>${top}</b><small>${bottom}</small></span>`,'seg '+css)
  return `<section class="card glance${clear?' clear':''}" aria-label="Today">
    ${seg('jump|habits',`<span class="ring" style="--size:34px;--progress:${percent(info.count,info.list.length)*3.6}deg">${left?'':icon('Check',17)}</span>`,
      !info.list.length?'None':left?left+' left':'Done','Habits')}
    ${owed.length?seg(owed.some(r=>r.due<now)?'overdue':'page|bills',tile('ReceiptText',18),owed.length+' due','Bills','late'):
      check.length?seg('overdue',tile('ReceiptText',18),check.length+' to check','Bills','check-auto'):
      seg('page|bills',tile('ReceiptText',18),soon?date(soon.due,'compact'):'Clear',soon?'Next bill':'Bills')}
    ${!data.setup?seg('setup',tile('Coins',18),'Set up','Savings'):
      next?seg('entry|'+next.ref,tile('Coins',18),next.day===now?'Today':date(next.day,'compact'),'Deposit',next.day===now?'check-auto':''):
      seg('plan',tile('Coins',18),'Add','Deposit plan')}
  </section>`
}
const stepFor=h=>h.count<=20?1:h.count<100?5:h.count<1000?10:h.count<5000?250:1000
function habitRows(info) {
  const off=data.habits.filter(h=>day>=h.start&&h.days.includes(weekday(day))&&resting(h,day)&&!h.done.includes(day))
  const rest=off.length?`<p class="resting">${icon('Moon',15)}Off ${day===now?'today':'that day'}: ${esc(off.map(h=>h.title).join(', '))}</p>`:''
  if(!info.list.length)return `<div class="empty">${icon('CircleCheck',30)}<p>${day<now?'No habits were due this day.':off.length?'Everything is off today. Enjoy it.':'No habits due today.'}</p>${day===now&&!off.length?addBtn('habit','Add habit','button ghost'):''}</div>${rest}`
  return info.list.map(h=>{
    const done=h.done.includes(day), n=streak(h,day), has=countOn(h,day)
    const mark=h.count&&!done?`<span class="tally" style="--progress:${Math.min(360,360*has/h.count)}deg">${icon('Plus',15)}</span>`:`<span class="check">${icon('Check',18)}</span>`
    return `<div class="task ${done?'checked':''}">
      ${btn('habitinfo|'+h.id,h.title+' history',tile(h.icon),'edit-tile')}
      ${btn('tick|'+h.id,h.title+(h.count?`, ${number(has)} of ${number(h.count)} ${h.unit}`:''),`<span class="taskname">${esc(h.title)}${h.count?`<small>${number(has)} of ${number(h.count)} ${esc(h.unit)}</small>`:''}</span>${n?`<span class="streak">${icon('Flame',15)}${n}</span>`:''}${mark}`,'task-toggle',h.count&&!done?'':`aria-pressed="${done}"`)}
    </div>`
  }).join('')+rest
}
function habitPanel(full=false) {
  const info=daily(data,day), t=info.list.length
  const dates=Array.from({length:7},(_,i)=>add(monday(day),i))
  return `<section class="card habits" id="habits-card">
    <div class="row habithead"><h2>${day===now?"Today’s habits":date(day,'short')}</h2><div class="inline">
    <span class="count">${info.count} of ${t}</span>${pctRing(percent(info.count,t),'',28)}
    </div></div>
    ${full?`<div class="row weeknav">${circle('week|-7','Previous week','ChevronLeft',18)}
      ${btn('today',day===now?'This week':'Back to today',day===now?'This week':'Back to today','textlink')}
      ${btn('week|7','Next week',icon('ChevronRight',18),'iconbtn',monday(day)>=monday(now)?'disabled':'')}</div>`:''}
    <div class="week">${dates.map((d,i)=>{
      const a=daily(data,d), done=a.count&&a.count===a.list.length
      return btn('day|'+d,date(d,'long')+(d<=now?`, ${a.count} of ${a.list.length} done`:''),`<span>${weekdays[i].slice(0,3)}</span><b>${Number(d.slice(-2))}</b>`,
        'day'+(d===day?' selected':'')+(done?' finished':''),`aria-pressed="${d===day}" ${d>now?'disabled':''}`)
    }).join('')}</div>
    <div class="tasks">${habitRows(info)}</div>
    ${full?'':`<div class="row habfoot">${addBtn('habit','Add habit','textlink')}${link('habits','View all')}</div>`}
  </section>`
}
function paceText(g) {
  if(progress(data,g)>=g.target)return {text:g.kind==='pot'?'Full':'Done',good:true}
  const p=pace(data,g,now)
  if(g.kind==='pot')return p&&p.weekly?{text:money(Math.ceil(p.weekly/100)*100)+' a week fills it by '+date(g.due,'compact')}:{text:g.due?'Was due '+date(g.due,'compact'):money(g.target-g.value)+' to go'}
  if(!p)return {text:g.due&&g.due<now?'Was due '+date(g.due):'No deadline',good:g.due&&g.due<now?false:null}
  if(g.kind==='savings'&&!payments(data,now,'2199-12-31').length)return {text:'Add a deposit plan to see a date'}
  if(g.kind==='savings')return p.good&&p.by?{text:'On track for '+date(p.by),good:true}:
    p.short?{text:money(p.short)+' short on '+date(g.due,'compact'),good:false}:{text:'Add a deposit plan to see a date'}
  // Less than one a week reads better as one every few weeks.
  const rate=!p.weekly?'':p.weekly>.75?counted(g.kind==='habit'?Math.ceil(p.weekly):Math.ceil(p.weekly*10)/10,g.unit)+' a week':counted(1,g.unit)+` every ${Math.floor(1/p.weekly)} weeks`
  if(p.good===true)return {text:'On track for '+date(p.by),good:true}
  if(p.good===false)return {text:'Needs '+rate,good:false}
  return {text:p.by?'At this pace, '+date(p.by):rate?'Needs '+rate:'No deadline',good:null}
}
const paceLine=g=>{
  const p=paceText(g)
  return `<span class="pace ${p.good===true?'good':p.good===false?'behind':''}">${icon(p.good===true?'TrendingUp':p.good===false?'Clock3':'Flag',15)}${esc(p.text)}</span>`
}
const potTones=['sky','gold','purple','pink','mint']
const goalTone=g=>g.kind==='pot'?potTones[Math.max(0,pots(data).findIndex(p=>p.id===g.id))%5]:tone(g.icon)
const isMoney=g=>g.kind==='savings'||g.kind==='pot'
function displayGoal(g) {
  const v=progress(data,g), p=percent(v,g.target), done=p===100, cash=isMoney(g)
  const label=cash?money(v):number(v)
  return `<button type="button" class="card goal ${goalTone(g)}" data-action="detail|${g.id}" aria-label="${esc(g.title)}, ${p}%">
    <span class="row"><span class="goal-title">${fillTile(g,p)}<span><b>${esc(g.title)}</b>
    <small class="${!done&&g.due&&g.due<now?'red':''}">${done?'Completed':g.due?(g.due<now?'Overdue, ':'')+date(g.due):g.kind==='pot'?'Pot':'No deadline'}</small></span></span>${icon('ChevronRight',18)}</span>
    <span class="row metric"><span><b>${label}</b> of ${cash?money(g.target):number(g.target)+' '+esc(g.unit)}</span><strong>${p}%</strong></span>
    ${bar(p,g.id)}${done?'':paceLine(g)}
  </button>`
}
function goalRow(g) {
  const p=percent(progress(data,g),g.target),t=paceText(g)
  return btn('detail|'+g.id,`${g.title}, ${p}%`,`${fillTile(g,p)}<span class="grow"><b>${esc(g.title)}</b><small class="${t.good===false?'gold-text':''}">${esc(t.text)}</small></span>
    <strong class="${goalTone(g)} tint">${p}%</strong>${icon('ChevronRight',17)}`,'list-item')
}
function goalSection(full=false) {
  const active=data.goals.filter(g=>progress(data,g)<g.target),done=data.goals.filter(g=>progress(data,g)>=g.target)
  if(!full) {
    const some=[...active,...done].slice(0,4)
    return `<section class="goals-area"><div class="row sectionhead"><h2>My goals</h2>${link('goals','View all')}</div>
      <div class="card goal-list">${some.map(goalRow).join('')||`<div class="billstart"><span class="grow"><b>Pick your first summit</b><small>A trip, a distance, a number of books.</small></span>${addBtn('goal','Add goal','button light')}</div>`}</div></section>`
  }
  const all={All:data.goals,Active:active,Completed:done}[filter]
  return `<section class="goals-area">
    <div class="row sectionhead"><div class="segments">${['All','Active','Completed'].map(k=>btn('filter|'+k,k,k,filter===k?'chosen':'',`aria-pressed="${filter===k}"`)).join('')}</div>
    <span class="subtle">${done.length} of ${data.goals.length} complete</span></div>
    <div class="goals">${all.map(displayGoal).join('')||`<div class="card empty-card">${icon('FlagPeak',34)}<p>${filter==='Completed'?'Nothing finished yet. Your first one will plant its flag here.':'No goals here yet.'}</p></div>`}</div></section>`
}

function historyPanel() {
  const first=monday(month),last=addMonths(month,1), n=diff(last,first)
  const cells=Array.from({length:Math.ceil(n/7)*7},(_,i)=>add(first,i))
  let possible=0,done=0,perfect=0
  const calendar=cells.map(d=>{
    if(d<month||d>=last)return '<span></span>'
    const a=daily(data,d),p=percent(a.count,a.list.length)
    if(d<=now) {possible+=a.list.length;done+=a.count;if(p===100)perfect++}
    return btn('day|'+d,date(d)+', '+a.count+' completed',Number(d.slice(-2)),(d===day?'picked ':'')+(p===100?'complete':p>0?'partial':''),d>now?'disabled':'')
  }).join('')
  return `<section class="card pad history">
    <div class="row"><h2>${date(month,'month')}</h2>
    <div class="inline">${circle('month|-1','Previous month','ChevronLeft')}
    ${btn('month|1','Next month',icon('ChevronRight'),'iconbtn',month.slice(0,7)>=now.slice(0,7)?'disabled':'')}</div></div>
    <div class="calendar">${weekdays.map(n=>`<small>${n}</small>`).join('')}${calendar}</div>
    <div class="summary"><div><b>${done}</b><small>Check-ins</small></div><div><b>${perfect}</b><small>Perfect days</small></div><div><b>${percent(done,possible)}%</b><small>Completion</small></div></div>
  </section>`
}
const daysText=h=>h.days.length===7?'Every day':h.days.length===5&&!h.days.includes(5)&&!h.days.includes(6)?'Weekdays':h.days.slice().sort().map(d=>weekdays[d]).join(', ')
function weeksCard() {
  const first=data.habits.map(h=>h.start).sort()[0]
  if(!first)return ''
  const list=Array.from({length:8},(_,i)=>weekStats(data,add(monday(now),-7*(7-i)),now))
  const pick=list.find(w=>w.start===week)||list[7], before=weekStats(data,add(pick.start,-7),now)
  const rate=w=>percent(w.done,w.due), change=rate(pick)-rate(before)
  return `<section class="card pad weeks"><div class="row"><h2>Your weeks</h2><span class="count">${rate(pick)}%</span></div>
    <div class="bars">${list.map(w=>btn('pickweek|'+w.start,`Week of ${date(w.start,'compact')}, ${w.due?rate(w)+'%':'nothing due'}`,
      `<span class="bar"><i style="height:${w.due?Math.max(4,rate(w)):0}%"></i></span><small>${date(w.start,'compact').replace(' ','<br>')}</small>`,w.start===pick.start?'chosen':'',`aria-pressed="${w.start===pick.start}"`)).join('')}</div>
    <div class="weekfacts"><p><b>${pick.start===monday(now)?'This week so far':date(pick.start,'compact')+' to '+date(pick.end,'compact')}</b></p>
      <p>${pick.due?`${pick.done} of ${pick.due} habits done${before.due?change===0?', level with the week before':`, ${Math.abs(change)} ${Math.abs(change)===1?'point':'points'} ${change>0?'up':'down'} on the week before`:''}.`:'No habits were due.'}</p>
      <p>${[pick.perfect?plural(pick.perfect,'perfect day'):'',pick.saved>0?money(pick.saved)+' saved':pick.saved<0?money(-pick.saved)+' taken out':'',pick.bills?plural(pick.bills,'bill')+' paid':''].filter(Boolean).join(', ')}</p></div>
  </section>`
}
function habitsView(){
  return `<div class="split habitpage">${habitPanel(true)}${historyPanel()}</div>
  <div class="cols habitcols">${weeksCard()}
  <section class="card pad"><div class="row"><h2>Your habits</h2>${data.habits.length>1?btn('manage','Reorder habits',icon('GripVertical',16)+'Reorder','textlink'):''}</div>
  ${data.habits.map(h=>{
    const n=streak(h,now),off=paused(h,now)
    return btn('habitinfo|'+h.id,h.title,tile(h.icon)+`<span class="grow"><b>${esc(h.title)}</b><small>${off?'Paused':daysText(h)+(h.count?`, ${number(h.count)} ${esc(h.unit)}`:'')}</small></span>${off?icon('Pause',17):n?`<span class="streak">${icon('Flame',17)}${plural(n,'day')}</span>`:''}${icon('ChevronRight',17)}`,'list-item')
  }).join('')||'<p class="subtle">Add a habit to start your first streak.</p>'}</section></div>`
}
function planRows(){
  return data.plans.slice().sort((a,b)=>a.start.localeCompare(b.start)).map(p=>btn('plan|'+p.id,
    'Edit '+frequencies[p.freq]+' plan from '+date(p.start),`${tile('CalendarRange')}<span class="grow"><b>${frequencies[p.freq]}, ${money(p.amount)}${p.alt?' then '+money(p.alt):''}</b>
    <small>${date(p.start,'compact')}${p.freq==='once'?'':' – '+date(p.end)}${p.end<now?', ended':''}</small></span>${icon('Pencil',17)}`,'list-item')).join('')||'<p class="subtle">Add your first deposit schedule to see your forecast.</p>'
}
function transactionRows(entries) {
  return entries.map(e=>btn('transaction|'+e.id,(e.note||(!e.amount?'Skipped deposit':e.amount<0?'Withdrawal':'Deposit'))+', '+money(Math.abs(e.amount))+', '+date(e.date),`${tile(e.amount<0?'CircleMinus':e.amount?'CirclePlus':'Calendar')}
    <span class="grow"><b>${esc(e.note)||(!e.amount?'Skipped deposit':e.amount<0?'Withdrawal':'Deposit')}</b><small>${date(e.date)}${e.ref?', planned':''}</small></span>
    <strong class="${e.amount<0?'red':'accent'}">${e.amount?(e.amount<0?'−':'+')+money(Math.abs(e.amount)):'Skipped'}</strong>${icon('ChevronRight',17)}`,'list-item')).join('') || '<p class="subtle">Your logged deposits and withdrawals will appear here.</p>'
}
function gainText(f) {
  const goal=data.goals.find(g=>g.kind==='savings')
  const estimate=f.total+Math.round(extra*100)*f.rows.length
  let line=extra?money(estimate-f.total)+' more than your plan':'Slide to add to each deposit'
  if(goal&&goal.target>f.current) {
    const a=reaching(data,now)(goal.target).by,b=reaching(data,now,extra*100)(goal.target).by
    const days=a&&b?diff(a,b):0
    line=b?'Summit on '+date(b)+(days>0?`, ${days<14?plural(days,'day'):plural(Math.round(days/7),'week')} sooner`:!a?'. Your plan alone stops short.':''):
      money(goal.target-estimate>0?goal.target-estimate:0)+' short of '+esc(goal.title)+' by then'
  }
  return `<small>By ${date(horizon())}</small><strong>${money(estimate)}</strong><p>${line}</p>`
}
function climbCard(f,end,goal) {
  const passed=campsPassed(data,goal), when=reaching(data,now), next=passed<4?goal.target*(passed+1)/4:0
  const at=when(next), deposit=f.rows[0]||payments(data,now,'2199-12-31')[0]
  return `<section class="hero card climb">
    <div class="scene">
      <div class="row herohead"><button type="button" class="balance-label" data-action="detail|${goal.id}">${esc(goal.title)}${icon('ChevronRight',17)}</button>${dateButton(end)}</div>
      <div class="climbtext"><div>${roll('current',f.current,'amount'+(money(f.current).length>10?' smaller':''))}</div>
      <div class="outlook">of ${money(goal.target)}</div></div>
      <div class="mountain" tabindex="0" role="slider" aria-orientation="vertical" aria-label="Your climb to ${esc(goal.title)}" aria-valuemin="0" aria-valuemax="100"></div>
    </div>
    <div class="herofoot row"><div class="next">${tile(passed<4?(passed===3?'FlagPeak':'Tent'):'FlagPeak',20)}<div><small>${passed<4?(passed===3?'The summit':'Camp '+(passed+1))+(at.by?', around '+date(at.by,'compact'):''):'You made the summit'}</small>
      <strong>${passed<4?money(next-f.current)+' to go':'Pick the next one'}</strong></div></div>
      ${passed===4?addBtn('goal','New target','button light'):deposit?addBtn('entry|'+deposit.ref,'Log deposit','button light'):addBtn('plan','Add plan','button light')}</div>
  </section>`
}
let lastClimb=null
function drawClimb() {
  const goal=data.goals.find(g=>g.kind==='savings'), box=$('.mountain')
  if(!box||!goal)return
  const f=getForecast(),when=reaching(data,now)
  // Long amounts shrink to £250k so they never run off the card.
  const short=v=>money(v).length>7?abbr(v):money(v)
  const camps=[.25,.5,.75,1].map((at,i)=>{
    const amount=goal.target*at,w=when(amount)
    return {at,lit:w.done,lines:[data.hidden?(at===1?'Summit':'Camp '+(i+1)):short(Math.round(amount/100)*100),
      w.done?(w.on?date(w.on,'compact'):'Day one'):w.by?date(w.by,w.by.slice(0,4)===now.slice(0,4)?'compact':'my'):'']}
  })
  const to=f.current/goal.target
  mountClimb(box,{from:lastClimb??to,now:to,planned:f.total/goal.target,camps,
    when(p){
      const amount=Math.round(goal.target*p/100)*100,w=when(amount)
      return (data.hidden?Math.round(p*100)+'%':money(amount))+(w.done?w.on?', '+date(w.on,'compact'):', already there':w.by?', around '+date(w.by,'compact'):', beyond your plan')
    }})
  lastClimb=to
}
const potNeed=g=>{
  const p=pace(data,g,now)
  return g.value>=g.target?'Full':p?.weekly?money(Math.ceil(p.weekly/100)*100)+' a week needed':money(g.target-g.value)+' to go'
}
function potsCard() {
  const list=pots(data), free=unpotted(data), total=Math.max(1,balance(data))
  const head=`<div class="row"><h2>Pots</h2>${addBtn('pot','New pot','textlink')}</div>`
  if(!list.length)return `<section class="card pad pots">${head}<p class="subtle">Split your savings by what they’re for: a holiday, the car, a rainy day. Nothing moves in your bank, it just gives each pound a job.</p></section>`
  return `<section class="card pad pots">${head}
    <div class="potbar" aria-hidden="true">${list.map((g,i)=>`<i class="${potTones[i%5]}" style="flex:${g.value/total}"></i>`).join('')}<i class="free" style="flex:${Math.max(0,free)/total}"></i></div>
    <p class="subtle potfree ${free<0?'red':''}">${free<0?'Your pots hold '+money(-free)+' more than you have saved. Take some out.':free?money(free)+' not in a pot yet':'Every pound has a job'}</p>
    ${list.map(g=>{const p=percent(g.value,g.target);return btn('detail|'+g.id,`${g.title}, ${p}%`,`${fillTile(g,p)}<span class="grow"><b>${esc(g.title)}</b><small>${esc(potNeed(g))}</small></span><strong>${money(g.value)}<small>of ${money(g.target)}</small></strong>${icon('ChevronRight',17)}`,'list-item')}).join('')}
  </section>`
}
function moneyView(f,end) {
  const entries=data.entries.slice().reverse().sort((a,b)=>b.date.localeCompare(a.date))
  const overdue=payments(data,add(now,-60),add(now,-1))
  const goal=data.goals.find(g=>g.kind==='savings')
  if(!data.setup)return `<div class="split">${welcome()}</div>`
  return `<div class="split">
    ${goal?climbCard(f,end,goal):hero(f,end)}
    <section class="card pad scenario">
    <div class="row"><h2>What if?</h2><b id="extra-value">+${money(extra*100)}</b></div>
    <p class="subtle">${f.rows.length?'Add a little more to each of your '+f.rows.length+' planned deposits.':'Add a future deposit or a later date to try different amounts.'}</p>
    <input type="range" min="0" max="500" step="5" id="extra" aria-label="Extra per deposit" value="${extra}" style="--fill:${extra/5}%" ${!f.rows.length?'disabled':''}>
    <div class="estimate" id="scenario" aria-live="polite">${gainText(f)}</div>
    <div class="scenario-actions">${btn('applyextra','Add this to my plan','Add it to my plan','button solid','id="apply-extra" '+(extra?'':'disabled'))}
    ${btn('breakdown','Month by month',icon('ChartSpline',18)+'Month by month','button ghost')}</div>
    </section>
    </div>
    ${goal?'':`<button type="button" class="card banner" data-action="newtarget">${tile('FlagPeak')}<span class="grow"><b>Choose your summit</b><small>Set a savings target to see your climb, camp by camp.</small></span>${icon('ChevronRight',18)}</button>`}
    <div class="cols"><div class="stack">
    ${potsCard()}
    <section class="card pad"><div class="row"><h2>Deposit plans</h2>${addBtn('plan','Add plan','textlink')}</div>
    ${planRows()}
    ${btn('opening','Edit opening balance, '+money(data.opening),`<span>Opening balance</span><b>${money(data.opening)}</b>${icon('Pencil',16)}`,'opening')}
    ${overdue.length?btn('missed','Review unlogged deposits',icon('Clock3',17)+plural(overdue.length,'past deposit')+' to review','textlink gold'):''}
    </section></div>
    <section class="card pad"><div class="row"><h2>Activity</h2>${btn('withdraw','Log withdrawal',icon('Minus',17)+'Withdraw','textlink')}</div>
    ${transactionRows(entries.slice(0,5))}
    ${entries.length>5?btn('activity','View all transactions','View all '+entries.length,'textlink'):''}
    </section></div>`
}
const horizon=()=>data.until<now?addMonths(now,6):data.until
const getForecast=()=>forecast(data,now,horizon())
function draw() {
  const f=getForecast(),end=horizon()
  if($('.plot')) {
    // Show where the money has been as well as where it's going.
    const first=data.entries.map(e=>e.date).sort()[0]
    const back=first&&first<now?Math.min(120,Math.round(diff(end,now)*.55),diff(now,first)+1):0
    mountChart($('.plot'),{f,past:back>6?pastBalances(data,add(now,-back),now):null,now,end},money,abbr,date,data.hidden)
  }
  drawClimb()
}

let billingMonth=monthStart(now),billFilter='All'
const billMoney=(amount,currency)=>data.hidden?'•••••':currencies[currency]+(amount/100).toLocaleString('en-GB',{minimumFractionDigits:amount%100===0?0:2,maximumFractionDigits:2})
const needsConfirm=r=>r.bill.autopay&&r.due<now
function dueLabel(r) {
  const n=diff(r.due,now)
  if(r.on)return 'Paid '+date(r.on,'compact')
  if(needsConfirm(r))return 'Went out '+date(r.due,'compact')+'?'
  if(n<0)return 'Overdue, '+date(r.due,r.due.slice(0,4)===now.slice(0,4)?'compact':'full')
  if(!n)return 'Due today'
  if(n===1)return 'Due tomorrow'
  return 'Due '+date(r.due,'short')
}
function outstanding(end) {
  if(!data.bills.length)return []
  const start=data.bills.map(b=>b.start).sort()[0]
  return billRows(data.bills,start,end).filter(r=>!r.on)
}
function billRow(r) {
  const b=r.bill, check=!r.on&&needsConfirm(r), late=!r.on&&r.due<now&&!check, ref=b.id+'|'+r.due
  const label=b.title+', '+billMoney(r.amount,r.currency)+', '+dueLabel(r)
  return `<div class="billrow ${r.on?'checked':''}">
    ${btn('billdetail|'+ref,label,`${tile(billIcon(b),20)}<span class="grow"><b>${esc(b.title)}</b><small class="${r.on?'accent':late?'red':check?'gold-text':''}">${dueLabel(r)}${b.autopay&&!check&&!r.on?`<span class="auto">${icon('Repeat2',13)}auto</span>`:''}</small></span><strong>${billMoney(r.amount,r.currency)}</strong>`,'billopen')}
    ${btn('billpaid|'+ref,(r.on?'Mark unpaid, ':'Mark paid, ')+b.title,`<span class="check">${icon('Check',17)}</span>`,'billcheck',`aria-pressed="${!!r.on}"`)}
    </div>`
}
// Every day of the month along one line. Taller means a bigger bill.
function monthStrip(rows) {
  const days=diff(monthEnd(billingMonth),billingMonth)+1, most=Math.max(...rows.map(r=>r.amount),1)
  const payday=data.income?billDates({start:data.income.start,end:'',freq:data.income.freq},billingMonth,monthEnd(billingMonth)):[]
  return `<div class="strip" role="img" aria-label="${esc(rows.map(r=>r.bill.title+' on the '+Number(r.due.slice(8))).join(', '))}">${Array.from({length:days},(_,i)=>{
    const d=add(billingMonth,i),due=rows.filter(r=>r.due===d)
    return `<span class="${d===now?'now':''}${payday.includes(d)?' payday':''}"${payday.includes(d)?` data-sym="${sym().slice(-1)}"`:''}>${due.map(r=>`<i class="${r.on?'paid':r.due<now&&!needsConfirm(r)?'late':''}" style="height:${Math.round(7+27*Math.sqrt(r.amount/most))}px"></i>`).join('')}</span>`
  }).join('')}</div><div class="striplabels"><small>1</small><small>${Math.round(days/2)}</small><small>${days}</small></div>`
}
function paydayCard(small=false) {
  if(!data.income)return small?'':btn('income','Add your payday',`${tile('Banknote')}<span class="grow"><b>What’s left after bills?</b><small>Add your payday to see what you can spend.</small></span>${icon('ChevronRight',18)}`,'card banner')
  const b=budget(data,now), part=n=>Math.max(0,n)/Math.max(b.income,b.bills+b.savings,1)
  const daily=Math.floor(b.left/b.days/100)*100
  return `<section class="card pad payday"><div class="row"><h2>${b.waiting?'From your first payday':'Until payday'}</h2>${btn('income','Edit payday',b.waiting?date(b.from,'short'):date(b.to,'short')+icon('Pencil',15),'textlink muted')}</div>
    <div class="leftover ${b.left<0?'red':''}"><strong>${b.left<0?'−':''}${money(Math.abs(b.left))}</strong><span>${b.left<0?'over your pay':'left to spend'}${b.left>0&&daily>0?`<small>about ${money(daily)} a day</small>`:''}</span></div>
    <div class="paybar" aria-hidden="true"><i class="sky" style="flex:${part(b.bills)}"></i><i class="mint" style="flex:${part(b.savings)}"></i><i class="free" style="flex:${part(b.left)}"></i></div>
    <div class="paykey"><span class="sky"><i></i>Bills<b>${money(b.bills)}</b></span><span class="mint"><i></i>Savings<b>${money(b.savings)}</b></span><span class="whole">Pay<b>${money(b.income)}</b></span></div>
    ${small||!b.unpaid.length?'':`<p class="subtle">${plural(b.unpaid.length,'bill')} still to go out: ${esc([...new Set(b.unpaid.map(r=>r.bill.title))].join(', '))}.</p>`}
    ${b.others?`<p class="subtle">Only ${data.currency} bills are counted.</p>`:''}
  </section>`
}
function costCard() {
  const groups=billCosts(data.bills,now)
  if(!groups.length)return ''
  return `<section class="card pad costs"><div class="row"><h2>What bills cost you</h2>${groups.reduce((n,g)=>n+g.items.length,0)>3?btn('costs','See every bill','See all','textlink'):''}</div>
    ${groups.map(g=>`<p class="costline"><strong>${billMoney(Math.round(g.year/12/100)*100,g.currency)}</strong> a month, <b>${billMoney(Math.round(g.year/100)*100,g.currency)}</b> a year</p>${costRows(g,3)}`).join('')}
  </section>`
}
const costRows=(g,limit=999)=>g.items.slice(0,limit).map(({bill,year})=>`<div class="costrow">${tile(billIcon(bill),18)}<div class="grow"><div class="row"><b>${esc(bill.title)}</b><span>${billMoney(Math.round(year/100)*100,g.currency)} a year</span></div><div class="track ${tone(billIcon(bill))}"><i style="width:${Math.max(2,100*year/g.items[0].year)}%"></i></div></div></div>`).join('')
function billSummary(rows){
  return billStats(rows).map(g=>`<div class="billtotal">
    ${pctRing(percent(g.paid,g.total),percent(g.paid,g.total)+'%',77)}
    <div class="grow"><small>Left to pay${billStats(rows).length>1?' in '+g.currency:''}</small>
      <strong>${billMoney(g.total-g.paid,g.currency)}</strong>
      <small>${billMoney(g.paid,g.currency)} paid of ${billMoney(g.total,g.currency)}</small>
    </div>
    <span class="paidcount">${g.cleared} of ${g.count} paid</span>
  </div>`).join('')
}
const lateSplit=()=>{
  const past=outstanding(add(now,-1))
  return {check:past.filter(needsConfirm),late:past.filter(r=>!needsConfirm(r))}
}
function autoCard(check) {
  if(!check.length)return ''
  const names=[...new Set(check.map(r=>r.bill.title))]
  return `<section class="card autocheck">${tile('Repeat2')}<div class="grow"><b>${names.length<3?'Did '+esc(names.join(' and '))+' go out?':'Did '+check.length+' automatic payments go out?'}</b><small>${check.length===1?billMoney(check[0].amount,check[0].currency)+', due '+date(check[0].due,'compact'):billStats(check).map(g=>billMoney(g.total,g.currency)).join(' and ')+' in total'}</small></div>
    ${btn('confirmauto','Yes, mark paid','Yes','button light')}</section>`
}
function dashboardBills() {
  const {check}=lateSplit(), upcoming=outstanding(add(now,31)).filter(r=>!needsConfirm(r)), late=upcoming.filter(r=>r.due<now)
  return `<section class="upcoming"><div class="row sectionhead"><h2>Upcoming bills</h2>${link('bills','View all')}</div>
    ${autoCard(check)}
    <div class="card billstrip">
      ${!data.bills.length?`<div class="billstart">${tile('ReceiptText')}<div class="grow"><b>Track your bills</b><small>Add a due date and how often it repeats.</small></div>${addBtn('bill','Add bill','button light')}</div>`:
      upcoming.length?`${late.length>3?btn('overdue','Review overdue bills',icon('Clock3',17)+late.length+' overdue','textlink red'):''}
      ${upcoming.slice(0,3).map(billRow).join('')}`:
      `<div class="billstart">${tile('Check')}<span class="grow">All clear for the next 31 days.</span>${addBtn('bill','Add bill','textlink')}</div>`}
    </div></section>`
}
function billsView() {
  const rows=billRows(data.bills,billingMonth,monthEnd(billingMonth))
  const {check,late:past}=lateSplit()
  const paid=rows.filter(r=>r.on),unpaid=rows.filter(r=>!r.on)
  const filtered=billFilter==='Paid'?paid:billFilter==='Unpaid'?unpaid:rows
  const current=billingMonth===monthStart(now)
  const overview=`<div class="monthbar row">${circle('billmonth|-1','Previous billing month','ChevronLeft')}<h2>${date(billingMonth,'month')}</h2>${circle('billmonth|1','Next billing month','ChevronRight')}</div>
    ${!current?btn('billmonth|0','Back to this month','Back to this month','textlink current-link'):''}
    ${rows.length?monthStrip(rows)+billSummary(rows):`<div class="billblank">${tile('ReceiptText',27)}<h3>${data.bills.length?'No bills due this month':'Add your first bill'}</h3>
      <p class="subtle">Track due dates, repeat payments and what’s left to pay.</p>
      ${addBtn('bill','Add bill','button light')}</div>`}`
  const picks=[['Rent or mortgage','Rent'],['Utilities','Electricity'],['Phone','Phone'],['Internet','Internet'],['Insurance','Insurance'],['Subscription','Subscription']]
  const quick=`<section class="card pad billpicks"><h2>Common bills</h2><div class="pick-grid">${picks.map(([category,title])=>btn('billtemplate|'+category+'|'+title,'Add '+title,icon(billCategories[category],20)+title,'pick')).join('')}</div></section>`
  return `<div class="billgrid">
    <div class="billAside">
      <section class="card monthly">${overview}</section>
      ${autoCard(check)}
      ${past.length?btn('overdue','Review overdue bills',icon('Clock3',20)+`<span class="grow">${past.length} overdue ${past.length===1?'bill':'bills'}</span>${icon('ChevronRight',18)}`,'card past warning'):''}
      ${paydayCard()}
      ${data.bills.length?btn('reminders','Get reminders',`${tile('Bell')}<span class="grow"><b>Get reminded</b><small>Put due dates in your phone’s calendar.</small></span>${icon('ChevronRight',18)}`,'card banner remind'):''}
      <p class="hint billnote">${icon('Info',16)}Bills are tracked separately from savings. Mark a bill paid once the money has gone out.</p>
    </div>
    <div class="billMain">${data.bills.length?`<section class="card pad bill-list"><div class="row"><h2>Payments</h2>
       ${btn('billmanage','Manage bills',icon('SlidersHorizontal',16)+'Manage','textlink')}</div>
       <div class="segments">${['All','Unpaid','Paid'].map(k=>btn('billfilter|'+k,k,k,billFilter===k?'chosen':'',`aria-pressed="${billFilter===k}"`)).join('')}</div>
       ${filtered.map(billRow).join('')||`<div class="empty">${icon('ReceiptText',26)}<p>${billFilter==='Unpaid'&&paid.length?'All bills paid this month.':'No matching bills this month.'}</p></div>`}
       </section>${costCard()}`:quick}
    </div>
  </div>`
}
function billEditor(id,category='Other',title='') {
  const start=monthStart(now)===billingMonth||page()!=='bills'?now:billingMonth
  const b=item('bills',id)||{id:key(),title,category,start,end:'',freq:'monthly',autopay:false,
    currency:data.bills.at(-1)?.currency||data.currency,paid:[],note:'',amount:''}
  const currencyOptions=Object.fromEntries(Object.entries(currencies).map(([k,v])=>[k,k+' '+v]))
  const cats=Object.fromEntries(Object.keys(billCategories).map(k=>[k,k]))
  modal(id?'Edit bill':'New bill',
    `<div class="named"><span id="bill-tile">${tile(billIcon(b))}</span>${input('title','Bill name',b.title,'required maxlength="60" placeholder="e.g. Phone bill"')}</div>`+
    pair(num('amount','Amount',b.amount?units(b.amount):'',.01),select('currency','Currency',currencyOptions,b.currency))+
    pair(dateBox('start','First due date',b.start,'required'),select('freq','Repeat',billCycles,b.freq))+
    pair(select('category','Category',cats,b.category),`<div id="last-bill">${dateBox('end','End date (optional)',b.end)}</div>`)+
    `<label class="autopay" id="earlier" hidden><input type="checkbox" name="earlier" checked><span><span id="earlier-text"></span><small>Otherwise they’ll show as overdue.</small></span></label>`+
    `<label class="autopay"><input type="checkbox" name="autopay" ${b.autopay?'checked':''}><span>Goes out automatically<small>Summit asks you to confirm it after the date.</small></span></label>`+
    input('note','Note',b.note,'maxlength="100" placeholder="Optional"')+
    (b.paid.length?helper('Paid amounts stay in your history. To change the schedule or currency, set an end date and add a new bill.'):'')+
    (id?remove('bill',id):''),'Save bill',v=>{
      if(!v.title.trim())return error('Enter the bill name.')
      const freq=v.freq||b.freq,due=v.start||b.start
      const end=freq==='once'?'':v.end||''
      if(end&&(end<due||b.paid.some(p=>p.due>end)))return error('Choose an end date on or after the first and last paid due dates.')
      const obj={...b,title:v.title.trim(),category:v.category,amount:moneyVal(v.amount),note:v.note.trim(),currency:v.currency||b.currency,
        start:due,end,freq,autopay:!!v.autopay}
      billFilter='All'
      if(!id && (monthStart(due)>billingMonth||freq==='once'||end&&end<billingMonth))billingMonth=monthStart(due)
      if(!id&&v.earlier)for(const d of billDates(obj,due,add(now,-1)))markBill(obj,d,d)
      saveItem('bills',obj,'Bill saved')
    })
  const form=sheet.querySelector('form')
  let chosen=!!id||category!=='Other'
  const refresh=()=>{
    const f=form.elements
    if(!chosen)f.category.value=guessCategory(f.title.value)||'Other'
    $('#bill-tile').innerHTML=tile(billIcon({title:f.title.value,category:f.category.value}))
    const late=!id&&validDay(f.start.value)&&f.start.value>'1999'?billDates({start:f.start.value,end:f.freq.value==='once'?'':f.end.value,freq:f.freq.value},f.start.value,add(now,-1)).length:0
    $('#earlier').hidden=!late
    f.earlier.disabled=!late
    $('#earlier-text').textContent=late===1?'The earlier payment is already paid':`The ${late} earlier payments are already paid`
  }
  form.elements.category.onchange=()=>{chosen=true}
  form.oninput=refresh
  if(b.paid.length)for(const name of ['currency','freq','start'])form.elements[name].disabled=true
  form.elements.freq.onchange=()=>{
    const once=form.elements.freq.value==='once'
    $('#last-bill').hidden=once
    form.elements.end.disabled=once
    refresh()
  }
  form.elements.freq.onchange()
}
function billDetail(id,due) {
  const b=item('bills',id),paid=b.paid.find(p=>p.due===due)
  modal(b.title,`<div class="estimate"><small>Due ${date(due)}, ${billCycles[b.freq].toLowerCase()}</small><strong>${billMoney(b.amount,b.currency)}</strong>
    <p>${paid?'Paid on '+date(paid.on):due<now?(b.autopay?'Should have gone out automatically':'Overdue'):b.autopay?'Goes out automatically':'Not paid yet'}</p></div>
    ${b.note?helper(esc(b.note)):''}
    ${pair(num('amount','Paid ('+b.currency+')',units(paid?.amount??b.amount),.01),dateBox('on','Date paid',paid?.on||(b.autopay&&due<now?due:now),`required max="${latest(paid?.on)}"`))}
    ${helper('This records a payment in Summit only. It does not transfer money.')}
    ${btn('bill|'+id,'Edit bill',icon('Pencil',17)+'Edit bill','button ghost wide')}
    ${paid?btn('billpaid|'+id+'|'+due,'Mark unpaid',icon('RotateCcw',16)+'Mark unpaid','textlink delete'):''}`,
    paid?'Update payment':'Mark as paid',v=>change(d=>markBill(d.bills.find(o=>o.id===id),due,v.on,moneyVal(v.amount)),'Payment saved'))
}
function billToggle(id,due) {
  const b=item('bills',id), paid=b.paid.some(p=>p.due===due)
  buzz(8)
  change(d=>markBill(d.bills.find(o=>o.id===id),due,paid?'':b.autopay&&due<now?due:now),b.title+(paid?' marked unpaid':' paid'))
}
function manageBills(){
  modal('Manage bills',`<div class="menu">${data.bills.map(b=>choice('bill|'+b.id,billIcon(b),b.title,
    (b.end&&b.end<now?'Ended · ':'')+billCycles[b.freq]+' · '+billMoney(b.amount,b.currency))).join('')}</div>${addBtn('bill','Add bill','button solid wide')}`)
}
function overdue(){
  const {check,late}=lateSplit()
  modal(late.length?'Overdue bills':'Check these went out',
    (late.length?helper('Tap the circle once it’s paid, or the bill to change the amount or date.')+late.map(billRow).join(''):'')+
    (check.length?(late.length?'<h3>Went out automatically?</h3>':'')+check.map(billRow).join('')+btn('confirmauto','Mark all as paid',check.length>1?'They all went out':'Yes, it went out','button solid wide'):''))
}
function confirmAuto() {
  const rows=lateSplit().check
  change(d=>{for(const r of rows)markBill(d.bills.find(b=>b.id===r.bill.id),r.due,r.due)},plural(rows.length,'payment')+' marked paid')
}
function costsSheet() {
  modal('What bills cost you',billCosts(data.bills,now).map(g=>`<div class="estimate"><small>Every year</small><strong>${billMoney(Math.round(g.year/100)*100,g.currency)}</strong><p>${billMoney(Math.round(g.year/12/100)*100,g.currency)} a month on average</p></div><div>${costRows(g)}</div>`).join('')+helper('One-off and ended bills are left out.'))
}
function incomeEditor() {
  const i=data.income||{amount:'',freq:'monthly',start:now}
  const upcoming=data.income?payPeriod(i,now):null
  modal(data.income?'Your payday':'Add your payday',
    helper('Summit takes off the bills and savings due before your next payday and shows what’s left. It stays on this device.')+
    pair(cash('amount','Take-home pay',i.amount,.01),select('freq','How often',{weekly:'Weekly',fortnightly:'Fortnightly',monthly:'Monthly'},i.freq))+
    dateBox('start','A payday, last or next',upcoming?upcoming.from:i.start,'required')+
    (data.income?btn('noincome','Remove payday',icon('Trash2',17)+'Remove payday','textlink red delete'):''),
    'Save payday',v=>change(d=>{d.income={amount:moneyVal(v.amount),freq:v.freq,start:v.start}},'Payday saved'))
}
// Saves through the share sheet on a phone, where a plain download from a
// Home Screen app can go missing, and as a download everywhere else.
async function saveFile(name,text,type) {
  const file=new File([text],name,{type})
  if(matchMedia('(pointer: coarse)').matches&&navigator.canShare?.({files:[file]})) {
    try{await navigator.share({files:[file]});return true}
    catch(e){if(e.name==='AbortError')return false}
  }
  const url=URL.createObjectURL(file),a=document.createElement('a')
  a.href=url;a.download=name
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
  return true
}
function reminders() {
  const saved=meta.reminders||{bills:true,deposits:true,lead:'0',checkin:''}
  const box=(name,title,sub,on)=>`<label class="autopay"><input type="checkbox" name="${name}" ${on?'checked':''}><span>${title}<small>${sub}</small></span></label>`
  modal('Get reminded',helper('Your phone’s own Calendar does the reminding, so it works with Summit closed and with no signal.')+
    box('bills','Bills','Each due date, repeating',saved.bills)+box('deposits','Savings deposits','The days you plan to put money away',saved.deposits)+
    box('evening','Daily habit check-in','A nudge to tick off the day',saved.checkin)+
    pair(select('lead','Remind me',{0:'9am on the day',1:'9am the day before',2:'9am two days before'},String(saved.lead)),`<div id="checkin-time">${input('checkin','Check-in at',saved.checkin||'20:00','type="time" required')}</div>`)+
    helper(data.hidden?'Amounts are hidden, so they’ll be left out of the calendar too.':'Amounts go in the event notes. Hide amounts first if you’d rather leave them out.')+
    helper('On iPhone, pick Calendar if it’s offered. Otherwise save it to Files, tap the file, then Add All. Added it before? Delete the old Summit events first so you don’t get two.'),
    'Create calendar file',async v=>{
      const options={bills:!!v.bills,deposits:!!v.deposits,lead:Number(v.lead),checkin:v.evening?v.checkin:''}
      const made=buildCalendar(data,now,{...options,stamp:new Date().toISOString().replace(/[-:]|\.\d+/g,''),amount:(n,c)=>data.hidden?'':billMoney(n,c)})
      if(!made.count)return error('Nothing to add yet. Pick at least one, or add a bill with a date still to come.')
      remember({reminders:options})
      if(await saveFile('Summit reminders.ics',made.text,'text/calendar')){sheet.close();toast(plural(made.count,'reminder')+' ready for your calendar')}
    })
  const form=sheet.querySelector('form')
  form.onchange=()=>{const on=form.elements.evening.checked;$('#checkin-time').hidden=!on;form.elements.checkin.disabled=!on}
  form.onchange()
}


let rendered='', rolled={}, bars={}
function render() {
  const name=page(), same=rendered===name
  const active=document.activeElement?.closest?.('#app [data-action]')?.dataset.action
  const scroll=$('.tasks')?.scrollTop||0
  rendered=name
  document.title='Summit, '+pages[name][1]
  const f=getForecast()
  const views={overview:()=>`${nudge()}${glance(f)}<div class="split">${hero(f,horizon())}${habitPanel()}</div>${data.income?`<div class="cols overpay">${paydayCard(true)}<div>${dashboardBills()}</div></div>`:dashboardBills()}${goalSection()}`,
    savings:()=>moneyView(f,horizon()),bills:billsView,habits:habitsView,goals:()=>goalSection(true)}
  app.innerHTML=`${brand()}<main class="wrap page-${name}">${heading()}${views[name]()}</main>`
  draw()
  settle(same)
  if(same) {
    if($('.tasks'))$('.tasks').scrollTop=scroll
    if(active&&!sheet.open)document.querySelector(`#app [data-action="${CSS.escape(active)}"]`)?.focus({preventScroll:true})
  }
  const slider=$('#extra')
  if(slider)slider.oninput=()=>{
    extra=Number(slider.value)
    slider.style.setProperty('--fill',extra/5+'%')
    $('#extra-value').textContent='+'+money(extra*100)
    $('#scenario').innerHTML=gainText(f)
    $('#apply-extra').disabled=!extra
  }
}
// The page is redrawn on every change, so numbers and bars pick up from where
// they were and travel to where they are now.
function settle(same) {
  const seen={}
  for(const el of document.querySelectorAll('#app [data-bar]')) {
    const id=el.dataset.bar,to=Number(el.dataset.to)
    if(same&&bars[id]!==undefined&&bars[id]!==to&&!calm()){el.style.width=bars[id]+'%';el.getBoundingClientRect();el.style.width=to+'%'}
    seen[id]=to
  }
  Object.assign(bars,seen)
  for(const el of document.querySelectorAll('#app [data-roll]')) {
    const id=el.dataset.roll,to=Number(el.dataset.value),from=rolled[id]
    rolled[id]=to
    if(!same||from===undefined||from===to||data.hidden||calm())continue
    const begin=performance.now()
    const tick=t=>{
      if(!el.isConnected)return
      const x=Math.min(1,(t-begin)/750),e=1-(1-x)**4
      el.textContent=money(x===1?to:Math.round((from+(to-from)*e)/100)*100)
      if(x<1)requestAnimationFrame(tick)
    }
    tick(begin)
  }
}
// One quiet line at the top of Overview, and only when it matters.
function nudge() {
  const size=data.entries.length+data.habits.reduce((n,h)=>n+h.done.length,0)+data.bills.length*3
  const age=meta.backup?diff(now,meta.backup):null
  if(locked||size<25||(age!==null&&age<30)||(meta.snooze&&meta.snooze>now))return ''
  return `<section class="nudge">${icon('ShieldCheck',20)}<span class="grow"><b>${age===null?'Not backed up yet':'Last backup was '+plural(age,'day')+' ago'}</b><small>It all lives on this device.</small></span>${btn('backup','Back up','Back up','textlink')}${circle('snooze','Remind me later','X',17)}</section>`
}
let resizeTimer
window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(draw,80)})
window.addEventListener('hashchange',()=>{
  sheet.close()
  if(page()==='overview')day=now
  if(page()==='habits')month=day.slice(0,7)+'-01'
  filter='All';billFilter='All';extra=0;week=monday(now)
  render()
  window.scrollTo(0,0)
})


// Modal forms are rebuilt from committed data. Dismissing one never saves a draft.
const input=(name,label,value='',attr='')=>`<label class="field">${esc(label)}<input name="${name}" value="${esc(value)}" ${attr}></label>`
const num=(name,label,value,min=0,step='.01')=>input(name,label,value,`type="number" inputmode="decimal" min="${min}" max="1000000000" step="${step}" required`)
const cash=(name,label,v,min=0)=>num(name,label+' ('+sym()+')',v===''?'':units(v),min)
const dateBox=(name,label,v,attr='')=>input(name,label,v,`type="date" ${attr}`)
const select=(name,label,map,v)=>`<label class="field">${esc(label)}<select name="${name}">${Object.entries(map).map(([k,text])=>`<option value="${esc(k)}" ${v===k?'selected':''}>${esc(text)}</option>`).join('')}</select></label>`
const pair=(a,b)=>`<div class="pair">${a}${b}</div>`
const helper=s=>`<p class="hint">${s}</p>`
const remove=(type,id)=>btn('delete|'+type+'|'+id,'Delete '+type,icon('Trash2',17)+'Delete '+type,'textlink red delete')
const latest=d=>d&&d>now?d:now
const moneyVal=s=>Math.round(Number(s)*100)
const item=(type,id)=>data[type].find(x=>x.id===id)
function saveItem(type,obj,msg) {
  return change(d=>{
    const index=d[type].findIndex(x=>x.id===obj.id)
    if(index<0)d[type].push(obj)
    else d[type][index]=obj
    if(type==='plans'||type==='entries') d.setup=true
  },msg)
}
function modal(title,body,submit='',onSave=null) {
  sheet.innerHTML=`<div class="modal-head row"><i class="grab" aria-hidden="true"></i><h2 id="sheet-title" tabindex="-1">${esc(title)}</h2>${circle('close','Close','X',21)}</div>
    <form autocomplete="off"><div class="formbody">${body}</div><p class="err" role="alert"></p>
    ${submit?`<button type="submit" class="button solid wide submit">${esc(submit)}</button>`:''}</form>`
  sheet.querySelector('form').onsubmit=e=>{
    e.preventDefault()
    const f=new FormData(e.target)
    onSave?.(Object.fromEntries(f),f)
  }
  if(!sheet.open)sheet.showModal()
  sheet.scrollTop=0
  $('#sheet-title').focus({preventScroll:true})
}
function choice(action,i,title,sub='') {
  return btn(action,title,tile(i)+`<span class="grow"><b>${esc(title)}</b>${sub?`<small>${esc(sub)}</small>`:''}</span>${icon('ChevronRight',17)}`,'list-item')
}
function settings() {
  modal('Settings',`<div class="menu">
    ${choice('profile','UserRound','Profile and currency', (data.name||'Set your name')+', '+data.currency)}
    ${choice('income','Banknote','Payday',data.income?money(data.income.amount)+' '+data.income.freq:'See what’s left after bills')}
    ${choice('reminders','Bell','Reminders','Bills, deposits and habits in your calendar')}
    ${choice('opening','Wallet','Opening balance',money(data.opening))}
    ${choice('backups','ShieldCheck','Backup and restore',meta.backup?'Last backup '+date(meta.backup):'Not backed up yet')}
    ${choice('install','Smartphone','Add to Home Screen','Open it like any other app')}
    </div>
    <p class="hint version">Summit ${VERSION}, build ${BUILD}</p>`)
}
function backups() {
  let copy=''
  try{copy=meta.safety&&localStorage.getItem(SAFETY)}catch{}
  modal('Backup and restore',`<div class="menu">
    ${choice('backup','Download',locked?'Export the stored copy':'Back up now','Save everything to one file')}
    ${choice('restore','Upload','Restore from a file','Use a Summit backup')}
    ${copy?choice('safety','History','Go back to the copy from '+date(meta.safety,'compact'),'Kept automatically before that day’s first change'):''}
    </div>
    <div class="info">${icon('HardDriveDownload',22)}<p>Entries stay in this browser on this device. Back up before switching browsers, clearing website data or moving to your Home Screen. Backups contain your personal figures, so keep them somewhere private.</p></div>`)
}
function restoreFrom(copy,title) {
  modal(title,helper(`${plural(copy.bills.length,'bill')}, ${plural(copy.habits.length,'habit')}, ${plural(copy.goals.length,'goal')} and ${plural(copy.entries.length,'transaction')}. This replaces what’s in Summit now.`)+
    btn('backup','Back up what’s here first','Back up what’s here first','button ghost wide'),'Restore and replace',()=>{
      filter='All';billFilter='All';billingMonth=monthStart(now);day=now;month=now.slice(0,7)+'-01'
      change(d=>{for(const k of Object.keys(d)) delete d[k];Object.assign(d,copy)},'Backup restored',{restore:true})
    })
}
function useSafety() {
  try{
    const copy=migrate(JSON.parse(localStorage.getItem(SAFETY)))
    if(!validate(copy,now))throw Error()
    restoreFrom(copy,'Go back to '+date(meta.safety,'compact')+'?')
  }catch{error('That copy can’t be opened. Try a backup file instead.')}
}
function profile() {
  modal('Profile & currency',
    input('name','First name or nickname',data.name,'maxlength="32" placeholder="Your name"')+
    select('currency','Currency',Object.fromEntries(Object.entries(currencies).map(([code,s])=>[code,code+'   '+s])),data.currency)+
    helper('Changing the currency changes the symbol only. Your amounts stay the same.'),'Save profile',v=>change(d=>{d.name=v.name.trim();d.currency=v.currency},'Profile updated'))
}
function setup() {
  const w=add(now,(2-weekday(now)+7)%7)
  modal('Set up savings',helper('Enter your balance and first deposit. You can add more schedules at any time.')+
    select('currency','Currency',currencies,data.currency)+
    pair(num('opening','Already saved',0),num('target','Target',5000,.01))+
    pair(num('amount','Weekly deposit',100,.01),input('alt','Alternate amount','','type="number" inputmode="decimal" min=".01" step=".01" placeholder="Optional"'))+
    pair(dateBox('start','First payment',w,'required min="'+now+'"'),dateBox('end','Project to',addMonths(now,6),'required min="'+now+'"'))+
    helper('An alternate amount applies every second payment. You can edit the frequency in Savings.'),
    'Start tracking',v=>{
      if(v.end<v.start || diff(v.end,v.start)>3660)return error('Choose a date within ten years of the first deposit.')
      change(d=>{
        d.opening=moneyVal(v.opening); d.currency=v.currency; d.until=v.end;d.setup=true
        const g=d.goals.find(g=>g.kind==='savings')
        if(g){g.target=moneyVal(v.target);g.due=v.end}
        else d.goals.unshift({id:key(),kind:'savings',icon:'PiggyBank',title:'Savings target',target:moneyVal(v.target),due:v.end,unit:'',value:0,habit:''})
        d.plans.push({id:key(),start:v.start,end:v.end,amount:moneyVal(v.amount),alt:v.alt?moneyVal(v.alt):null,freq:'weekly'})
      },'Savings plan created')
    })
}
function setHorizon(){
  modal('Project my savings',`<div class="quickdates">${[1,3,6,12].map(n=>btn('period|'+n,n+(n===1?' month':' months'),n===12?'1 year':n+' mo','button ghost')).join('')}</div>
    ${dateBox('end','Projection date',horizon(),`required min="${now}" max="${addMonths(now,120)}"`)}
    <div class="estimate" id="preview"></div>
    ${helper('Includes each unlogged deposit from today through your chosen date. No interest or investment returns are assumed. Schedules stop at their end date.')}`,
    'Apply date',v=>change(d=>d.until=v.end,'Forecast updated'))
  const field=sheet.querySelector('[name=end]')
  field.oninput=()=>{
    if(!field.validity.valid)return
    const f=forecast(data,now,field.value)
    $('#preview').innerHTML=`<small>Projected by ${date(field.value)}</small><strong>${money(f.total)}</strong><p>${f.rows.length} planned deposits · +${money(sum(f.rows))}</p>`
  }
  field.oninput()
}
function planEditor(id){
  const p=item('plans',id)||{id:key(),start:add(now,(2-weekday(now)+7)%7),end:horizon(),amount:'',alt:null,freq:'weekly'}
  modal(id?'Edit deposit plan':'Add deposit plan',select('freq','Repeats',frequencies,p.freq)+
    pair(dateBox('start','First deposit',p.start,'required'),`<div id="endBox">${dateBox('end','Last date',p.end,'required')}</div>`)+
    cash('amount','Deposit amount',p.amount,.01)+
    `<div id="altBox">${input('alt','Every second deposit ('+sym()+')',p.alt===null?'':units(p.alt),'type="number" step=".01" inputmode="decimal" min=".01" max="1000000000" placeholder="Optional"')}
    ${helper('Leave this blank for a fixed amount. Overlapping plans are added together.')}</div>
    <div id="planpreview" class="hint"></div>`+
    (id?helper('Changes affect upcoming dates. Logged money stays in Activity. If a date moves, check any early deposits.')+remove('plan',id):''),
    'Save plan',v=>{
      const obj=make(v)
      if(obj.end<obj.start||diff(obj.end,obj.start)>3660)return error('Choose an end date within 10 years after the first payment.')
      change(d=>{
        const idx=d.plans.findIndex(z=>z.id===obj.id)
        if(idx<0)d.plans.push(obj);else d.plans[idx]=obj
        if(!d.setup||d.until<now)d.until=obj.end<now?addMonths(now,6):obj.end
        d.setup=true
      },'Plan saved')
    })
  function make(v) {
    return {id:p.id,start:v.start,end:v.freq==='once'?v.start:v.end,amount:moneyVal(v.amount),
      alt:v.freq!=='once'&&v.alt?moneyVal(v.alt):null,freq:v.freq}
  }
  const form=sheet.querySelector('form')
  form.oninput=()=>{
    const single=form.elements.freq.value==='once'
    for(const name of ['alt','end']) {
      $('#'+name+'Box').hidden=single
      form.elements[name].disabled=single
    }
    const v=make(Object.fromEntries(new FormData(form)))
    $('#planpreview').textContent=''
    if(validDay(v.start)&&validDay(v.end)&&diff(v.end,v.start)<=3660&&v.amount>0){
      const left=payments({plans:[v],entries:data.entries},now,v.end)
      $('#planpreview').textContent=left.length+' planned deposits · '+money(sum(left))+(v.end>horizon()?' · Extends past the current forecast date':'')
    }
  }
  form.oninput()
}
function logEntry(withdraw=false,ref='',id='') {
  const existing=item('entries',id)
  if(existing) {withdraw=existing.amount<0;ref=existing.ref}
  const unpaid=payments(data,add(now,-60),'2199-12-31')
  const selected=unpaid.find(o=>o.ref===ref)
  const choices={'':'Extra deposit · keep all planned payments'}
  for(const o of unpaid.slice(0,300))choices[o.ref]=date(o.day)+' · '+money(o.amount)
  if(ref&&!choices[ref])choices[ref]=date(ref.split(':')[1])+' · Matched payment'
  if(!ref&&!id&&!withdraw)ref=unpaid.find(p=>p.day===now)?.ref||''
  const prefill=existing?Math.abs(existing.amount):unpaid.find(o=>o.ref===ref)?.amount??''
  const skipped=existing?.amount===0
  modal(skipped?'Skipped deposit':id?'Edit transaction':withdraw?'Log withdrawal':'Log deposit',
    skipped?helper('This planned payment is excluded. Delete this record to put a future payment back in the forecast.'):
    (!withdraw?select('ref','Apply to',choices,ref):'')+
    pair(cash('amount','Amount',prefill,.01),dateBox('date','Date',existing?.date||now,`required max="${latest(existing?.date)}"`))+
    input('note','Note',existing?.note||'','maxlength="100" placeholder="Optional"')+
    helper(withdraw?'Available balance · '+money(balance(data)):'Log money you have already saved. Matching a planned payment removes it from the remaining forecast.')+
    (selected&&!id?btn('skip|'+selected.ref,'Skip this deposit','Skip this deposit','textlink gold delete'):''),
    skipped?'Remove skip':id?'Save changes':withdraw?'Log withdrawal':'Log deposit',
    v=>{
      if(skipped)return confirmDelete('transaction',id)
      saveItem('entries',{id:id||key(),amount:moneyVal(v.amount)*(withdraw?-1:1),date:v.date,note:v.note.trim(),ref:v.ref||''},id?'Transaction updated':withdraw?'Withdrawal logged':'Deposit logged')
    })
  if(id&&!skipped)sheet.querySelector('.formbody').insertAdjacentHTML('beforeend',remove('transaction',id))
  const sel=sheet.querySelector('[name=ref]')
  if(sel)sel.onchange=()=>{
    const o=unpaid.find(p=>p.ref===sel.value)
    if(o)sheet.querySelector('[name=amount]').value=units(o.amount)
    const skip=sheet.querySelector('.delete.gold')
    if(skip)skip.hidden=sel.value!==selected?.ref
  }
}
function breakdown(missed=false){
  const f=getForecast()
  const rows=missed ? payments(data,add(now,-60),add(now,-1)) : f.rows
  const totals={}
  for(const r of rows)(totals[r.day.slice(0,7)]??=[]).push(r)
  let total=f.current
  modal(missed?'Unlogged deposits':'Projection breakdown',
    (missed?helper('Past 60 days. These payments have dropped out of the forecast. Log any that you made or mark them skipped.'):
    `<div class="estimate"><small>Projected by ${date(horizon())}</small><strong>${money(f.total)}</strong><p>${money(f.current)} + ${money(sum(rows))} over ${rows.length} deposits</p></div>`)+
    Object.entries(totals).map(([m,list],i)=>{
      const group=sum(list)
      total+=group
      return `<details ${i===0?'open':''}><summary>${date(m+'-01','month')}<b>${money(missed?group:total)}</b></summary>
      ${list.map(o=>choice('entry|'+o.ref,'Calendar',date(o.day,'short'),money(o.amount))).join('')}</details>`
    }).join('')+(!rows.length?helper('No deposits scheduled in this period.'):'')+
    (missed?'':helper('Each month shows its projected closing balance. Select a payment to log it early or skip it. No interest is included.')))
}

function iconPicker(selected) {
  const one=name=>`<label class="${tone(name)}"><input type="radio" name="icon" value="${name}" aria-label="${name.replace(/([a-z])([A-Z0-9])/g,'$1 $2')}" ${name===selected?'checked':''}><span>${icon(name,21)}</span></label>`
  const first=iconList.slice(0,16)
  if(!first.includes(selected))first[15]=selected
  return `<fieldset class="iconset"><legend>Icon</legend><div class="icons">${first.map(one).join('')}</div>
    <details><summary>More icons</summary><div class="icons">${iconList.filter(n=>!first.includes(n)).map(one).join('')}</div></details></fieldset>`
}
function habitEditor(id) {
  const h=item('habits',id)||{days:[0,1,2,3,4,5,6],start:day,done:[],off:[],icon:'Dumbbell'}
  modal(id?'Edit habit':'New habit',
    input('title','Habit name',h.title,'required maxlength="55" placeholder="e.g. Morning walk"')+
    `<fieldset><legend>Repeat on</legend><div class="repeat">${weekdays.map((d,i)=>`<label><input type="checkbox" name="days" value="${i}" aria-label="${d}" ${h.days.includes(i)?'checked':''}><span>${d.slice(0,2)}</span></label>`).join('')}</div></fieldset>`+
    `<label class="autopay"><input type="checkbox" name="counting" ${h.count?'checked':''}><span>Count towards a daily number<small>Like 8 glasses or 10,000 steps.</small></span></label>`+
    `<div id="counter">${pair(input('count','Number a day',h.count||8,'type="number" inputmode="numeric" min="2" max="1000000" step="1" required'),input('unit','What you’re counting',h.unit||'','maxlength="24" placeholder="e.g. glasses"'))}</div>`+
    iconPicker(h.icon)+
    dateBox('start','Track from',h.start,`required max="${[latest(h.start),...h.done].sort()[0]}"`)+
    (id?remove('habit',id):''),'Save habit',(v,form)=>{
      if(!v.title.trim())return error('Enter a habit name.')
      const days=form.getAll('days').map(Number)
      if(!days.length)return error('Select at least one day.')
      const obj={...h,id:id||key(),days,start:v.start,icon:v.icon,title:v.title.trim()}
      if(v.counting)Object.assign(obj,{count:Number(v.count),unit:v.unit.trim(),log:h.log||{}})
      else {delete obj.count;delete obj.unit;delete obj.log}
      saveItem('habits',obj,'Habit saved')
    })
  const form=sheet.querySelector('form')
  form.onchange=()=>{const on=form.elements.counting.checked;$('#counter').hidden=!on;$('#counter').querySelectorAll('input').forEach(i=>i.disabled=!on)}
  form.onchange()
}
function heatmap(h) {
  const weeks=17, first=add(monday(now),-7*(weeks-1))
  return `<div class="heat" role="img" aria-label="The last ${weeks} weeks">${Array.from({length:weeks*7},(_,i)=>{
    const d=add(first,i), done=h.done.includes(d)
    const part=!done&&h.log?.[d]
    return `<i class="${d>now?'later':d<h.start?'before':done?'done':part?'part':!scheduled(h,d)?'rest':d===now?'open':'miss'}"></i>`
  }).join('')}</div><div class="heatkey"><span><i class="done"></i>Done</span><span><i class="miss"></i>Missed</span><span><i class="rest"></i>Day off</span></div>`
}
function habitInfo(id) {
  const h=item('habits',id), off=paused(h,now), today=resting(h,now)&&!off
  const r=habitRate(h,now), has=countOn(h,day), goals=data.goals.filter(g=>g.habit===id)
  const due=h.days.includes(weekday(now))&&now>=h.start&&!h.done.includes(now)
  modal(h.title,`<div class="habit-top ${tone(h.icon)}">${tile(h.icon,24)}<p>${off?'Paused. Your streak is safe.':daysText(h)+(h.count?`, ${number(h.count)} ${esc(h.unit)}`:'')}</p></div>
    <div class="summary"><div><b>${streak(h,now)}</b><small>Streak</small></div><div><b>${Math.max(bestStreak(h,now),streak(h,now))}</b><small>Best</small></div><div><b>${percent(r.done,r.due)}%</b><small>Last 30 days</small></div><div><b>${number(h.done.length)}</b><small>All time</small></div></div>
    ${h.count&&scheduled(h,day)?`<div class="stepper"><button type="button" data-step="-1" aria-label="Less">${icon('Minus',20)}</button><label><input name="amount" type="number" inputmode="numeric" min="0" max="1000000" step="1" value="${has}" aria-label="${esc(h.unit||'Count')}"><small>${esc(h.unit)} ${day===now?'today':'on '+date(day,'compact')}</small></label><button type="button" data-step="1" aria-label="More">${icon('Plus',20)}</button></div>`:''}
    ${heatmap(h)}
    ${goals.length?helper('Counts towards '+esc(goals.map(g=>g.title).join(' and '))+'.'):''}
    <div class="duo-actions">${off?btn('resume|'+id,'Start again',icon('Play',17)+'Start again','button light'):`${due||today?btn('rest|'+id,today?'I’m doing it today':'Take today off',icon('Moon',17)+(today?'I’m doing it today':'Take today off'),'button ghost'):''}${btn('pause|'+id,'Pause',icon('Pause',17)+'Pause','button ghost')}`}
</div>
    ${off?'':helper('Days off and pauses don’t break your streak.')}
    ${btn('habit|'+id,'Edit habit',icon('Pencil',17)+'Edit habit','textlink delete')}`,
    h.count&&scheduled(h,day)?'Save count':'',v=>change(d=>{const t=d.habits.find(x=>x.id===id);bump(t,day,Number(v.amount)-countOn(t,day))},'Count saved'))
  const field=sheet.querySelector('.stepper input')
  for(const b of sheet.querySelectorAll('[data-step]'))hold(b,()=>{field.value=Math.max(0,Math.min(1e6,Number(field.value)+Number(b.dataset.step)*stepFor(h)));buzz(4)})
}
// Hold a plus or minus and it repeats, getting quicker.
function hold(button,act) {
  let timer
  const stop=()=>clearTimeout(timer)
  button.onpointerdown=e=>{
    if(e.button)return
    act()
    let wait=420
    const again=()=>{act();wait=Math.max(45,wait*.8);timer=setTimeout(again,wait)}
    timer=setTimeout(again,wait)
  }
  button.onpointerup=button.onpointerleave=button.onpointercancel=stop
  button.onclick=e=>{if(!e.detail)act()}
  button.oncontextmenu=e=>e.preventDefault()
}
function manageHabits() {
  modal('Your order',helper('Drag to put the ones that matter first.')+`<div class="sortable">${data.habits.map(h=>`<div class="sortrow" data-id="${h.id}">${tile(h.icon,19)}<b class="grow">${esc(h.title)}</b><button type="button" class="grip" aria-label="Move ${esc(h.title)}. Use the up and down arrow keys.">${icon('GripVertical',20)}</button></div>`).join('')}</div>`)
  const list=sheet.querySelector('.sortable'), rows=()=>[...list.children]
  const commit=()=>{
    const order=rows().map(r=>r.dataset.id)
    if(order.join()!==data.habits.map(h=>h.id).join())change(d=>d.habits.sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id)),'',{keep:true})
  }
  for(const grip of list.querySelectorAll('.grip')) {
    const row=grip.parentNode
    grip.onkeydown=e=>{
      const to=e.key==='ArrowUp'?row.previousElementSibling:e.key==='ArrowDown'?row.nextElementSibling:null
      if(!to)return
      e.preventDefault()
      e.key==='ArrowUp'?to.before(row):to.after(row)
      grip.focus();commit()
    }
    grip.onpointerdown=e=>{
      e.preventDefault()
      const all=rows(),from=all.indexOf(row),size=row.offsetHeight,start=e.clientY
      let to=from
      try{grip.setPointerCapture(e.pointerId)}catch{}
      row.classList.add('lifted');buzz(8)
      grip.onpointermove=m=>{
        const min=-from*size,max=(all.length-1-from)*size
        let y=m.clientY-start
        if(y<min)y=min+(y-min)*.25
        if(y>max)y=max+(y-max)*.25
        row.style.transform=`translateY(${y}px) scale(1.02)`
        const spot=Math.max(0,Math.min(all.length-1,from+Math.round(y/size)))
        if(spot!==to){to=spot;buzz(4)}
        all.forEach((r,i)=>{if(r!==row)r.style.transform=i>from&&i<=to?`translateY(${-size}px)`:i<from&&i>=to?`translateY(${size}px)`:''})
      }
      grip.onpointerup=grip.onpointercancel=()=>{
        grip.onpointermove=grip.onpointerup=grip.onpointercancel=null
        row.classList.remove('lifted')
        all.forEach(r=>{r.style.transition='none';r.style.transform=''})
        if(to>from)all[to].after(row)
        else if(to<from)all[to].before(row)
        list.getBoundingClientRect()
        all.forEach(r=>r.style.transition='')
        commit()
      }
    }
  }
}
function goalEditor(id,kind='manual') {
  const g=item('goals',id)||{icon:kind==='manual'?'Target':'PiggyBank',kind,value:0,target:'',unit:'',due:'',habit:''}
  const options={manual:'Log my own progress',savings:'My whole savings balance',pot:'A pot inside my savings'}
  if(data.habits.length)options.habit='Count habit check-ins'
  const word=g.kind==='pot'?'pot':'goal'
  modal(id?'Edit '+word:'New '+word,
    input('title',g.kind==='pot'?'Pot name':'Goal name',g.title,`required maxlength="55" placeholder="${g.kind==='pot'?'e.g. Holiday':'e.g. Read 12 books'}"`)+
    `<div ${g.kind==='pot'?'hidden':''}>${select('kind','Track progress',options,g.kind)}</div>`+
    `<div id="whichHabit">${select('habit','Habit',Object.fromEntries(data.habits.map(h=>[h.id,h.title])),g.habit)}${helper('Counts all completed days for this habit, including earlier check-ins.')}</div>`+
    pair(num('target','Target',isMoney(g)&&g.target?units(g.target):g.target,.01),
      dateBox('due',g.kind==='pot'?'Needed by (optional)':'Deadline (optional)',g.due))+
    `<div id="manual">${pair(num('value','Current progress',g.kind==='manual'?g.value:0),input('unit','Unit',g.unit,'maxlength="24" placeholder="e.g. km"'))}</div>`+
    iconPicker(g.icon)+(id?remove('goal',id):''),'Save '+word,v=>{
      if(!v.title.trim())return error('Enter a name for your goal.')
      const obj={id:id||key(),title:v.title.trim(),kind:v.kind,icon:v.icon,
        target:isMoney(v)?moneyVal(v.target):Number(v.target),due:v.due,
        unit:v.kind==='manual'?v.unit.trim():v.kind==='habit'?(g.kind==='habit'?g.unit:'days'):'',
        habit:v.kind==='habit'?v.habit:'', value:v.kind==='manual'?Number(v.value):v.kind==='pot'&&g.kind==='pot'?g.value:0}
      filter='All'
      saveItem('goals',obj,obj.kind==='pot'?'Pot saved':'Goal saved')
    })
  const sel=sheet.querySelector('[name=kind]')
  sel.onchange=()=>{
    $('#whichHabit').hidden=sel.value!=='habit';$('#manual').hidden=sel.value!=='manual'
    $('#manual').querySelectorAll('input').forEach(i=>i.disabled=$('#manual').hidden)
    const target=sheet.querySelector('[name=target]')
    target.parentNode.firstChild.textContent=isMoney({kind:sel.value})?'Target ('+sym()+')':'Target'
    target.step=sel.value==='habit'?'1':'.01'
    target.min=sel.value==='habit'?'1':'.01'
  }
  sel.onchange()
}
function goalDetail(id) {
  const g=item('goals',id), v=progress(data,g),p=percent(v,g.target), cashGoal=isMoney(g), pot=g.kind==='pot'
  const value=n=>cashGoal?money(n):number(n)
  const manual=g.kind==='manual', free=Math.max(0,unpotted(data))
  const text=g.kind==='habit'?'Counts '+esc(item('habits',g.habit).title)+' check-ins':g.kind==='savings'?'Follows your whole savings balance':''
  modal(g.title,`<div class="goal-info ${goalTone(g)}">${pctRing(p,p+'%',105)}
    <h3>${value(v)} of ${value(g.target)} ${esc(g.unit)}</h3>
    ${bar(p)}<p class="subtle">${p===100?(pot?'This pot is full':'Goal complete'):value(Math.round((g.target-v)*100)/100)+' to go'}</p>${p===100?'':paceLine(g)}
    ${text?helper(text):''}</div>
    ${pot?cash('value','Amount to move','',.01)+`<div class="duo-actions">${btn('potmove|'+id+'|1','Put in',icon('Plus',17)+'Put in','button solid')}${btn('potmove|'+id+'|-1','Take out',icon('Minus',17)+'Take out','button ghost')}</div>${helper(money(free)+' of your savings isn’t in a pot yet. Moving money here changes nothing in your bank.')}`:
    manual?num('value','Progress so far',v)+`<div class="quickdates">${[-1,1,5,10].map(i=>btn('increment|'+i,'Change by '+i,(i>0?'+':'')+i,'button ghost')).join('')}</div>`:
      btn(cashGoal?'page|savings':'page|habits',cashGoal?'Open savings':'Open habits',cashGoal?'Open savings':'Open habits','button solid wide')}
    ${btn('goal|'+id,pot?'Edit pot':'Edit goal',icon('Pencil',17)+(pot?'Edit pot':'Edit goal'),'textlink delete')}`,
    manual?'Update progress':'',v=>{
      const completed=Number(v.value)>=g.target&&g.value<g.target
      if(saveItem('goals',{...g,value:Number(v.value)},completed?'Goal reached!':'Progress saved') && completed)celebrate()
    })
}
function potMove(id,sign) {
  const g=item('goals',id), field=sheet.querySelector('[name=value]'), n=moneyVal(field.value)
  if(!(n>0)){field.focus();return error('Enter an amount to move.')}
  if(sign>0&&n>unpotted(data))return error('Only '+money(Math.max(0,unpotted(data)))+' of your savings is free to move.')
  if(sign<0&&n>g.value)return error('This pot holds '+money(g.value)+'.')
  const full=sign>0&&g.value<g.target&&g.value+n>=g.target
  if(saveItem('goals',{...g,value:g.value+n*sign},full?g.title+' is full!':money(n)+(sign>0?' put in ':' taken out of ')+g.title)&&full)celebrate()
}
function applyExtra() {
  const add=Math.round(extra*100)
  if(!add)return
  const active=data.plans.filter(p=>p.end>=now).map(p=>p.id)
  change(d=>{for(const p of d.plans)if(active.includes(p.id)){p.amount+=add;if(p.alt!==null)p.alt+=add}},money(add)+' added to every deposit')&&(extra=0,render())
}
function confirmDelete(type,id) {
  const pot=type==='goal'&&item('goals',id).kind==='pot'
  const group={bill:'bills',habit:'habits',goal:'goals',plan:'plans',transaction:'entries'}[type]
  const desc={bill:'This removes the bill and its payment history. To keep past payments, edit the end date instead.',habit:'This will delete its check-ins. Linked goals keep their progress and switch to manual tracking.',
    goal:pot?'The money in it goes back to being unsorted. Your balance stays the same.':'This removes the goal. Your savings and habit history will be kept.',plan:'This removes future payments in this plan. Deposits already logged will be kept.',
    transaction:'Your balance will be recalculated. A linked payment that is still due will return to the forecast.'}
  const word=pot?'pot':type
  modal('Delete '+word+'?',helper(desc[type])+btn('close','Cancel','Cancel','button ghost wide'),'Delete '+word,()=>{
    change(d=>{
      if(type==='habit')d.goals.filter(g=>g.habit===id).forEach(g=>{g.value=progress(d,g);g.kind='manual';g.habit=''})
      d[group]=d[group].filter(o=>o.id!==id)
    },'Deleted')
  })
  sheet.querySelector('.submit').classList.add('danger')
}
async function backup() {
  const text=locked?raw:JSON.stringify(data,null,2)
  if(!await saveFile('Summit-'+now+'.json',text,'application/json'))return
  if(!locked)remember({backup:now})
  if(sheet.open&&sheet.querySelector('.menu'))sheet.close()
  render()
  toast('Backup saved')
}
$('#import').onchange=async e=>{
  const file=e.target.files?.[0];e.target.value=''
  if(!file)return
  try{
    if(file.size>6000000)throw Error()
    const copy=migrate(JSON.parse(await file.text()))
    if(!validate(copy,now))throw Error()
    restoreFrom(copy,'Restore this backup?')
  }catch{error('This file is not a valid Summit backup. Your data is unchanged.')}
}
function celebrate(){
  if(calm())return
  buzz([12,60,20])
  for(let i=0;i<30;i++){
    const dot=document.createElement('i')
    dot.className='confetti'
    dot.style.background=['#74f2c1','#ffaa68','#aea2ff','#93d7ff'][i%4]
    document.body.append(dot)
    dot.animate([{transform:'translate(-50%,-50%)',opacity:1},{transform:`translate(${(Math.random()-.5)*620}px,${-Math.random()*320}px) rotate(190deg)`,offset:.47,opacity:1},{transform:`translate(${(Math.random()-.5)*780}px,240px) rotate(650deg)`,opacity:0}],{duration:1100+Math.random()*650,easing:'ease-out'}).onfinish=()=>dot.remove()
  }
}
function selectDay(d) {
  if(d>now||!validDay(d))return
  day=d;month=day.slice(0,7)+'-01'
  render()
}
function toggle(id) {
  const current=item('habits',id),checked=current.done.includes(day)
  if(day>now||!checked&&!scheduled(current,day))return
  const adds=current.count?stepFor(current):0
  const finishes=!checked&&(!current.count||countOn(current,day)+adds>=current.count)
  const a=daily(data,day), perfect=finishes&&a.count+1===a.list.length
  const saved=change(d=>{
    const h=d.habits.find(z=>z.id===id)
    if(h.count)bump(h,day,checked?-countOn(h,day):adds)
    else if(checked)h.done=h.done.filter(x=>x!==day)
    else h.done.push(day)
  },perfect?'Every habit done. Nice one.':checked&&current.count?current.title+' set back to 0':'',{quiet:perfect})
  if(!saved)return
  buzz(finishes?12:6)
  if(perfect)celebrate()
  const control=document.querySelector(`#app [data-action="tick|${id}"]`)
  control?.querySelector(finishes?'.check':'.tally')?.classList.add('pop')
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-action]')
  if(!el)return
  const [a,id,other]=el.dataset.action.split('|')
  const actions={
    close:()=>sheet.close(), undo, backups, income:incomeEditor, reminders, costs:costsSheet, confirmauto:confirmAuto, safety:useSafety, update:applyUpdate,
    noincome:()=>change(d=>{d.income=null},'Payday removed'), snooze:()=>{remember({snooze:add(now,14)});render()},
    pot:()=>goalEditor('','pot'), newtarget:()=>goalEditor('','savings'), potmove:()=>potMove(id,Number(other)), applyextra:applyExtra,
    habitinfo:()=>habitInfo(id), rest:()=>change(d=>{const h=d.habits.find(h=>h.id===id);restDay(h,now,!resting(h,now))},resting(item('habits',id),now)?'Back on for today':'Off today. Your streak is safe.'),
    pause:()=>change(d=>setPaused(d.habits.find(h=>h.id===id),now,true),item('habits',id).title+' paused'),
    resume:()=>change(d=>setPaused(d.habits.find(h=>h.id===id),now,false),item('habits',id).title+' is back on'),
    pickweek:()=>{week=id;render()},
    jump:()=>{const t=$('#'+id+'-card');t?.scrollIntoView({block:'center',behavior:calm()?'auto':'smooth'})},
    quick:()=>modal('Quick add',`<div class="menu">
    ${choice(data.setup?'entry':'setup','Wallet',data.setup?'Log deposit':'Set up savings')}
    ${data.setup?choice('withdraw','CircleMinus','Log withdrawal'):''}
    ${choice('bill','ReceiptText','New bill')}${choice('habit','CircleCheckBig','New habit')+choice('goal','FlagPeak','New goal')+(data.setup?choice('pot','Jar','New savings pot')+choice('plan','CalendarDays','Deposit plan'):'')}</div>`),
    settings,profile,setup,backup,restore:()=>$('#import').click(),
    install:()=>modal('Add to Home Screen',`<h3>iPhone or iPad</h3><p>Open Summit in Safari. In the Share menu choose Add to Home Screen, then Add. Open it from the new icon each day.</p>
      <h3>Android</h3><p>Open Summit in Chrome. Choose Add to Home screen from the menu.</p>
      ${helper('Your installed app may use separate storage. If you have started tracking here, export your backup first. Restore it inside the installed app.')}${choice('backup','Download','Export backup')}`),
    bill:()=>billEditor(id),billtemplate:()=>billEditor('',id,other),billdetail:()=>billDetail(id,other),
    billpaid:()=>billToggle(id,other),billmanage:manageBills,overdue,
    billmonth:()=>{billingMonth=Number(id)?addMonths(billingMonth,Number(id)):monthStart(now);billFilter='All';render()},
    billfilter:()=>{billFilter=id;render()},
    mask:()=>change(d=>{d.hidden=!d.hidden},'',{keep:true}),horizon:setHorizon,
    period:()=>{const b=sheet.querySelector('[name=end]');b.value=addMonths(now,Number(id));b.oninput()},
    opening:()=>modal('Opening balance',cash('amount','Starting balance',data.opening)+helper('This is the amount you had before your first logged transaction. Your existing entries are added to it.'),'Save balance',v=>change(d=>{d.opening=moneyVal(v.amount);d.setup=true},'Balance updated')),
    entry:()=>logEntry(false,id),withdraw:()=>logEntry(true),transaction:()=>logEntry(false,'',id),
    skip:()=>modal('Skip this payment?',helper('It will be left out of the forecast. You can undo this in Activity.'),'Skip payment',()=>saveItem('entries',{id:key(),date:now,amount:0,note:'',ref:id},'Payment skipped')),
    missed:()=>breakdown(true),breakdown:()=>breakdown(),activity:()=>modal('Activity',transactionRows(data.entries.slice().reverse().sort((a,b)=>b.date.localeCompare(a.date)))),
    plan:()=>planEditor(id),habit:()=>habitEditor(id),goal:()=>goalEditor(id),detail:()=>goalDetail(id),
    increment:()=>{const field=sheet.querySelector('[name=value]');field.value=Math.max(0,Math.round((Number(field.value)+Number(id))*100)/100)},
    delete:()=>confirmDelete(id,other),
    page:()=>{sheet.close();location.hash=id},
    day:()=>selectDay(id),today:()=>selectDay(now),tick:()=>toggle(id),
    week:()=>{const d=add(day,Number(id));selectDay(d>now?now:d)},
    month:()=>{month=addMonths(month,Number(id));render()},
    manage:manageHabits,
    filter:()=>{filter=id;render()}
  }
  actions[a]?.()
})
sheet.addEventListener('click',e=>{
  if(e.target!==sheet)return
  const r=sheet.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)sheet.close()
})
// Pull a sheet down by its header to put it away.
sheet.addEventListener('pointerdown',e=>{
  if(!e.target.closest('.modal-head')||e.target.closest('button')||innerWidth>780)return
  const start=e.clientY;let y=0,t=e.timeStamp,speed=0
  const move=m=>{
    const to=m.clientY-start,next=to<0?to*.15:to
    speed=(next-y)/Math.max(1,m.timeStamp-t);t=m.timeStamp;y=next
    sheet.style.transform=`translateY(${y}px)`
  }
  const end=u=>{
    if(u.timeStamp-t>90)speed=0
    removeEventListener('pointermove',move);removeEventListener('pointerup',end);removeEventListener('pointercancel',end)
    const away=y>120||y>24&&speed>.6
    const run=sheet.animate([{transform:`translateY(${y}px)`},{transform:away?'translateY(100%)':'none'}],{duration:calm()?0:away?190:260,easing:'cubic-bezier(.2,.9,.3,1)'})
    sheet.style.transform=''
    if(away)run.onfinish=()=>sheet.close()
  }
  addEventListener('pointermove',move);addEventListener('pointerup',end);addEventListener('pointercancel',end)
})
function refreshDay(){
  if(sheet.open)return
  const actual=today()
  if(actual!==now){
    if(billingMonth===monthStart(now))billingMonth=monthStart(actual)
    now=day=actual;month=day.slice(0,7)+'-01';week=monday(now);render()
  }
}
setInterval(refreshDay,30000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDay()})
sheet.addEventListener('close',refreshDay)
window.addEventListener('storage',e=>{
  if(e.key!==STORE||!e.newValue||sheet.open)return
  try{const update=migrate(JSON.parse(e.newValue));if(validate(update,now)){data=update;raw=e.newValue;undoRaw=null;render()}}catch{}
})
render()
// Shortcuts from the app icon, like ?do=entry.
const wanted=new URLSearchParams(location.search).get('do')
if(wanted){
  history.replaceState(null,'',location.pathname+location.hash)
  ;({entry:()=>data.setup?logEntry():setup(),bill:()=>billEditor(''),backup:backups})[wanted]?.()
}
// A saved copy opens instantly with no signal. New versions download quietly,
// then wait for a tap so nothing changes under your thumb.
let waiting=null, updating=false
function applyUpdate(){
  updating=true
  waiting?.postMessage('activate')
  setTimeout(()=>location.reload(),2500)
}
function offer(worker) {
  const channel=new MessageChannel()
  channel.port1.onmessage=e=>{
    if(e.data===BUILD)return worker.postMessage('activate')
    waiting=worker
    const b=$('#update')
    b.innerHTML=`${icon('Sparkles',19)}<span class="grow">A new version of Summit is ready</span>${btn('update','Update','Update','button light')}`
    b.hidden=false
  }
  worker.postMessage('build',[channel.port2])
}
if(!preset && 'serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(updating)location.reload()})
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
    const ready=()=>{if(reg.waiting&&navigator.serviceWorker.controller)offer(reg.waiting)}
    ready()
    reg.addEventListener('updatefound',()=>{const w=reg.installing;w?.addEventListener('statechange',()=>{if(w.state==='installed')ready()})})
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)reg.update().catch(()=>{})})
  }).catch(()=>{})
}
