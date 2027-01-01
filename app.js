import {icons} from './icons.js'
import {today,add,addMonths,weekday,weekdays,monday,diff,validDay,iconList,frequencies,currencies,
  billCategories,billCycles,billDates,billRows,billStats,markBill,monthStart,monthEnd,migrate,
  fresh,validate,forecast,payments,sum,balance,daily,streak,scheduled,progress,percent,key} from './model.js'
import {mountChart} from './chart.js'
import preset from './starter.js'

const $=s=>document.querySelector(s), app=$('#app'), sheet=$('#sheet')
const STORE='summit.daily.v1'
let now=today(), day=now, month=now.slice(0,7)+'-01'
let data, locked=false, raw=null, filter='All', extra=0
const pages={overview:['LayoutGrid','Overview'],savings:['Wallet','Savings'],bills:['ReceiptText','Bills'],habits:['CircleCheckBig','Habits'],goals:['Target','Goals']}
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
    warn('Saved data could not be opened. Changes are paused. Use Settings to export the stored copy or restore a backup.')
  } else warn('Storage is unavailable. Changes will only last until you close this page. Export a backup in Settings.')
}
let noticeTimeout
function toast(msg) {
  let b=$('#notice')
  b.textContent=msg
  b.classList.add('show')
  clearTimeout(noticeTimeout)
  noticeTimeout=setTimeout(()=>b.classList.remove('show'),2900)
}
function error(msg) {
  const e=sheet.querySelector('.err')
  if(sheet.open&&e){e.textContent=msg;e.scrollIntoView({block:'nearest'})}
  else toast(msg)
}
function change(mutator,msg,restore=false) {
  if(locked && !restore) return error('Restore a valid backup in Settings first.')
  const next=structuredClone(data)
  mutator(next)
  if(!validate(next,now))return error(balance(next)<0?'That would make your balance negative.':'Check the amounts, dates and names before saving.')
  const nextRaw=JSON.stringify(next)
  try {
    const saved=localStorage.getItem(STORE)
    if(saved!==raw && saved && !restore)return error('This tracker changed in another window. Reload before editing.')
    localStorage.setItem(STORE,nextRaw)
    $('#storage').hidden=true
    raw=nextRaw
    locked=false
  }catch {warn('This change is in memory only. Export a backup in Settings before leaving.')}
  data=next
  if(sheet.open)sheet.close()
  render()
  if(msg)toast(msg)
  return true
}
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
const icon=(name,size=20)=>`<svg class="ic" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" fill="none">${icons[name]||icons.Target}</svg>`
const palette={ReceiptText:'sky',Lightbulb:'gold',Wifi:'sky',Tv:'purple',Smartphone:'purple',CreditCard:'pink',Dumbbell:'purple',Droplets:'sky',Footprints:'pink',BookOpen:'gold',Moon:'purple',Flame:'gold',Heart:'pink',Plane:'sky',Car:'gold',Bike:'purple',Coffee:'gold',Laptop:'sky',Music:'pink',GraduationCap:'sky',House:'gold'}
const tone=i=>palette[i]||'mint'
const tile=(i,n=21)=>`<span class="tile ${tone(i)}">${icon(i,n)}</span>`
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
const bar=p=>`<div class="track"><i style="width:${p}%"></i></div>`
function brand() {
  const billAlert=outstanding(now).length>0
  const items=Object.entries(pages).map(([hash,[i,name]])=>`<a href="#${hash}" ${hash===page()?'aria-current="page"':''}>${icon(i,19)}${name}${hash==='bills'&&billAlert?'<i class="bill-alert" aria-label="Payments due"></i>':''}</a>`).join('')
  return `<header><div class="wrap nav">
    <a class="wordmark" href="#overview"><img src="./assets/logo.svg" alt="" width="39" height="30">Summit</a>
    <nav aria-label="Main">${items}</nav>
    <div class="profile">${circle('settings','Settings','Settings',21)}<span class="vert"></span>
    ${btn('profile','Edit profile',data.name?esc([...data.name][0].toUpperCase()):icon('UserRound',19),'avatar')}</div>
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
function hero(f,end) {
  if (!data.setup) return `<section class="hero card welcome">
    <div class="scene"><div class="balance-label">${icon('Wallet',20)}Savings</div>
    <h2>Where will you<br>be in six months?</h2>
    <p>See how each deposit adds up, from your next payday to your target date.</p>
    <div>${btn('setup','Set up savings','Set up savings','button solid')}</div></div>
    <div class="herofoot row"><small>Already tracking in Summit?</small>${btn('restore','Restore backup',icon('Upload',16)+'Restore backup','textlink')}</div>
  </section>`
  const next=f.rows[0]||payments(data,now,'2199-12-31')[0]
  return `<section class="hero card">
    <div class="scene">
    <div class="row herohead"><div class="balance-label">${icon('Wallet',20)}Total savings
    ${circle('mask',data.hidden?'Show amounts':'Hide amounts',data.hidden?'EyeOff':'Eye',18)}</div>
    ${btn('horizon','Change projection date',icon('CalendarDays',15)+'By '+date(end)+icon('ChevronDown',15),'datebtn')}</div>
    <div class="amount ${money(f.current).length>11?'smaller':''}">${money(f.current)}</div>
    <div class="outlook">${icon('TrendingUp',19)}<strong>${money(f.total)}</strong> projected${data.hidden?'':`<span class="gain">+${money(f.total-f.current)}</span>`}</div>
    <div class="plot" tabindex="0" role="slider" aria-label="Projected savings by day" aria-valuemin="0"></div>
    </div>
    <div class="herofoot row">
    <div class="next">${tile('CalendarClock',20)}<div><small>${next?'Next deposit':'Savings plan'}</small>
    <strong>${next?money(next.amount)+' <span>·</span> '+(next.day===now?'Today':date(next.day,'short')):'No upcoming deposits'}</strong></div></div>
    ${next?addBtn('entry|'+next.ref,'Log deposit','button light'):addBtn('plan','Add plan','button light')}
    </div></section>`
}
function habitRows(info) {
  if(!info.list.length)return `<div class="empty">${icon('CircleCheck',30)}<p>${day<now?'No habits scheduled for this day.':'No habits scheduled today.'}</p>${day===now?addBtn('habit','Add habit','button ghost'):''}</div>`
  return info.list.map(h=>{
    const done=h.done.includes(day), n=streak(h,day)
    return `<div class="task ${done?'checked':''}">
      ${btn('habit|'+h.id,'Edit '+h.title,tile(h.icon),'edit-tile')}
      ${btn('tick|'+h.id,h.title,`<span class="taskname">${esc(h.title)}</span>${n?`<span class="streak">${icon('Flame',15)}${n}</span>`:''}<span class="check">${icon('Check',18)}</span>`,'task-toggle',`aria-pressed="${done}"`)}
    </div>`
  }).join('')
}
function habitPanel(full=false) {
  const info=daily(data,day), t=info.list.length
  const dates=Array.from({length:7},(_,i)=>add(monday(day),i))
  return `<section class="card habits">
    <div class="row habithead"><h2>${day===now?"Today’s habits":date(day,'short')}</h2><div class="inline">
    <span class="count">${info.count} / ${t}</span>${pctRing(percent(info.count,t),'',28)}
    </div></div>
    ${full?`<div class="row weeknav">${circle('week|-7','Previous week','ChevronLeft',18)}
      ${btn('today','Go to today',day===now?'This week':'Back to today','textlink')}
      ${btn('week|7','Next week',icon('ChevronRight',18),'iconbtn',monday(day)>=monday(now)?'disabled':'')}</div>`:''}
    <div class="week">${dates.map((d,i)=>{
      const a=daily(data,d), done=a.count&&a.count===a.list.length
      return btn('day|'+d,date(d,'long'),`<span>${weekdays[i].slice(0,3)}</span><b>${Number(d.slice(-2))}</b>`,
        'day'+(d===day?' selected':'')+(done?' finished':''),`aria-pressed="${d===day}" ${d>now?'disabled':''}`)
    }).join('')}</div>
    <div class="tasks">${habitRows(info)}</div>
    <div class="row habfoot">${addBtn('habit','Add habit','textlink')}
    ${full?btn('manage','Manage habits',icon('SlidersHorizontal',16)+'Manage','textlink muted'):link('habits','View all')}</div>
  </section>`
}
function displayGoal(g) {
  const v=progress(data,g), p=percent(v,g.target), done=p===100, isMoney=g.kind==='savings'
  const end=g.due?(g.due<now?'Overdue · ':'')+date(g.due):'No deadline'
  const label=isMoney?money(v):number(v)
  return `<button class="card goal ${tone(g.icon)}" data-action="detail|${g.id}" aria-label="${esc(g.title)} · ${p}%">
    <span class="row"><span class="goal-title">${tile(g.icon)}<span><b>${esc(g.title)}</b>
    <small class="${!done&&g.due&&g.due<now?'red':''}">${done?'Completed':end}</small></span></span>${icon('ChevronRight',18)}</span>
    <span class="row metric"><span><b>${label}</b> / ${isMoney?money(g.target):number(g.target)+' '+esc(g.unit)}</span><strong>${p}%</strong></span>
    ${bar(p)}
  </button>`
}
function goalSection(full=false) {
  const active=data.goals.filter(g=>progress(data,g)<g.target),done=data.goals.filter(g=>progress(data,g)>=g.target)
  const all=full?({All:data.goals,Active:active,Completed:done}[filter]):[...active,...done].slice(0,3)
  return `<section class="goals-area">
    <div class="row sectionhead">${full?
    `<div class="segments">${['All','Active','Completed'].map(k=>btn('filter|'+k,k,k,filter===k?'chosen':'')).join('')}</div>`:
    `<h2>My goals</h2>`}
    ${full?`<span class="subtle">${done.length} of ${data.goals.length} complete</span>`:link('goals','View all')}</div>
    <div class="goals">${all.map(displayGoal).join('')}
    ${full||!all.length?addBtn('goal','New goal','card goal new'):''}</div></section>`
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
function habitsView(){
  return `<div class="split habitpage">${habitPanel(true)}${historyPanel()}</div>
  <section class="list-section"><div class="row sectionhead"><h2>Current streaks</h2>${btn('manage','Manage habits','Manage','textlink')}</div>
  <div class="goals">${data.habits.map(h=>{
    let n=streak(h,now)
    return btn('habit|'+h.id,'Edit '+h.title,tile(h.icon)+`<span class="grow"><b>${esc(h.title)}</b><small>${h.days.length===7?'Every day':h.days.map(d=>weekdays[d]).join(' · ')}</small></span><span class="streak">${icon('Flame',17)}${n} ${n===1?'day':'days'}</span>`,'card list-item')
  }).join('')}</div></section>`
}
function planRows(){
  return data.plans.slice().sort((a,b)=>a.start.localeCompare(b.start)).map(p=>btn('plan|'+p.id,
    'Edit '+frequencies[p.freq]+' plan from '+date(p.start),`${tile('CalendarRange')}<span class="grow"><b>${frequencies[p.freq]} · ${money(p.amount)}${p.alt?' / '+money(p.alt):''}</b>
    <small>${date(p.start,'compact')}${p.freq==='once'?'':' – '+date(p.end)}${p.end<now?' · Ended':''}</small></span>${icon('Pencil',17)}`,'list-item')).join('')||'<p class="subtle">Add your first deposit schedule to see your forecast.</p>'
}
function transactionRows(entries) {
  return entries.map(e=>btn('transaction|'+e.id,'Review '+date(e.date)+' transaction',`${tile(e.amount<0?'CircleMinus':e.amount?'CirclePlus':'Calendar')}
    <span class="grow"><b>${esc(e.note)||(!e.amount?'Skipped deposit':e.amount<0?'Withdrawal':'Deposit')}</b><small>${date(e.date)}${e.ref?' · Scheduled':''}</small></span>
    <strong class="${e.amount<0?'red':'accent'}">${e.amount?(e.amount<0?'−':'+')+money(Math.abs(e.amount)):'Skipped'}</strong>${icon('ChevronRight',17)}`,'list-item')).join('') || '<p class="subtle">Your logged deposits and withdrawals will appear here.</p>'
}
function gainText(f) {
  const target=data.goals.find(g=>g.kind==='savings')
  const estimate=f.total+Math.round(extra*100)*f.rows.length
  const outcome=target ? estimate-target.target : 0
  return `<small>Projected with extra deposits</small><strong>${money(estimate)}</strong>
    <p>${target?money(Math.abs(outcome))+(outcome<0?' short of ':' above ')+esc(target.title):'Including '+money(estimate-f.total)+' in extra deposits'}</p>`
}
function moneyView(f,end) {
  const entries=data.entries.slice().reverse().sort((a,b)=>b.date.localeCompare(a.date))
  const overdue=payments(data,add(now,-60),add(now,-1))
  const savings=data.goals.find(g=>g.kind==='savings')
  const target=savings?.target||0
  const reached=f.current>=target?now:f.points.find(p=>p.value>=target)?.day
  const per=f.rows.length?Math.ceil(Math.max(0,target-f.total)/f.rows.length):0
  return `<div class="split">
    ${hero(f,end)}
    <section class="card pad scenario">
    <div class="row"><h2>What if?</h2>${tile('SlidersHorizontal')}</div>
    <p class="subtle">${f.rows.length?'Try adding a little more to each of your '+f.rows.length+' planned deposits by '+date(end)+'.':'Add a future deposit or extend your forecast to try different amounts.'}</p>
    <div class="row"><label for="extra">Extra per deposit</label><b id="extra-value">${money(extra*100)}</b></div>
    <input type="range" min="0" max="500" step="5" id="extra" value="${extra}" ${!f.rows.length?'disabled':''}>
    <div class="estimate" id="scenario" aria-live="polite">${gainText(f)}</div>
    ${btn('breakdown','View projection breakdown',icon('ChartSpline',18)+'Projection breakdown','button ghost wide')}
    </section>
    </div>
    ${savings?`<div class="banner card">${tile('Target')}<div class="grow"><b>${esc(savings.title)} · ${money(target)}</b><small>${f.current>=target?'Target reached':reached?'On your current plan you’ll reach this on '+date(reached)+'.':per?'You’d need '+money(per)+' more per deposit to reach this by '+date(end)+'.':'Add deposits or extend the projection date.'}</small></div>
      ${circle('detail|'+savings.id,'Savings goal details','ChevronRight')}</div>`:''}
    <div class="cols">
    <section class="card pad"><div class="row"><h2>Deposit plans</h2>${addBtn('plan','Add plan','textlink')}</div>
    ${planRows()}
    ${btn('opening','Edit opening balance',`<span>Opening balance</span><b>${money(data.opening)}</b>${icon('Pencil',16)}`,'opening')}
    ${overdue.length?btn('missed','Review unlogged deposits',icon('Clock3',17)+overdue.length+' past deposits to review','textlink gold'):''}
    </section>
    <section class="card pad"><div class="row"><h2>Activity</h2>${btn('withdraw','Log withdrawal',icon('Minus',17)+'Withdraw','textlink')}</div>
    ${transactionRows(entries.slice(0,5))}
    ${entries.length>5?btn('activity','View all transactions','View all','textlink'):''}
    </section></div>`
}
const horizon=()=>data.until<now?addMonths(now,6):data.until
const getForecast=()=>forecast(data,now,horizon())
function draw() {
  if($('.plot'))mountChart($('.plot'),getForecast(),now,horizon(),money,abbr,date,data.hidden)
}

let billingMonth=monthStart(now),billFilter='All'
const billMoney=(amount,currency)=>data.hidden?'•••••':currencies[currency]+(amount/100).toLocaleString('en-GB',{minimumFractionDigits:amount%100===0?0:2,maximumFractionDigits:2})
const billIcon=b=>billCategories[b.category]
function dueLabel(r) {
  const n=diff(r.due,now)
  if(r.on)return 'Paid '+date(r.on,'compact')
  if(n<0)return 'Overdue · '+date(r.due,r.due.slice(0,4)===now.slice(0,4)?'compact':'full')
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
  const b=r.bill, late=!r.on&&r.due<now, ref=b.id+'|'+r.due
  const text=dueLabel(r)+(b.autopay?' · Auto-pay':'')
  const label=b.title+' · '+date(r.due)
  return `<div class="billrow ${r.on?'checked':''}">
    ${btn('billdetail|'+ref,label,`${tile(billIcon(b))}<span class="grow"><b>${esc(b.title)}</b><small class="${r.on?'accent':late?'red':''}">${text}</small></span><strong>${billMoney(r.amount,r.currency)}</strong>`,'billopen')}
    ${btn('billpaid|'+ref,(r.on?'Mark unpaid · ':'Mark paid · ')+label,`<span class="check">${icon('Check',17)}</span>`,'billcheck',`aria-pressed="${!!r.on}"`)}
    </div>`
}
function billSummary(rows){
  return billStats(rows).map(g=>`<div class="billtotal">
    ${pctRing(percent(g.paid,g.total),percent(g.paid,g.total)+'%',77)}
    <div class="grow"><small>Left to pay · ${g.currency}</small>
      <strong>${billMoney(g.total-g.paid,g.currency)}</strong>
      <small>${billMoney(g.paid,g.currency)} paid of ${billMoney(g.total,g.currency)}</small>
    </div>
    <span class="paidcount">${g.cleared} / ${g.count} paid</span>
  </div>`).join('')
}
function dashboardBills() {
  const upcoming=outstanding(add(now,31)), late=upcoming.filter(r=>r.due<now)
  return `<section class="upcoming"><div class="row sectionhead"><h2>Upcoming bills</h2>${link('bills','View all')}</div>
    <div class="card billstrip">
      ${!data.bills.length?`<div class="billstart">${tile('ReceiptText')}<div class="grow"><b>Track your bills</b><small>Add a due date and repeat schedule.</small></div>${addBtn('bill','Add bill','button light')}</div>`:
      upcoming.length?`${late.length?btn('overdue','Review overdue bills',icon('Clock3',17)+late.length+' overdue','textlink red'):''}
      ${upcoming.slice(0,3).map(billRow).join('')}`:
      `<div class="billstart">${tile('Check')}<span class="grow">All clear for the next 31 days.</span>${addBtn('bill','Add bill','textlink')}</div>`}
    </div></section>`
}
function billsView() {
  const rows=billRows(data.bills,billingMonth,monthEnd(billingMonth))
  const past=outstanding(add(now,-1))
  const paid=rows.filter(r=>r.on),unpaid=rows.filter(r=>!r.on)
  const filtered=billFilter==='Paid'?paid:billFilter==='Unpaid'?unpaid:rows
  const current=billingMonth===monthStart(now)
  const recent=outstanding(add(now,7)).filter(r=>r.due>=now)
  const overview=`<div class="monthbar row">${circle('billmonth|-1','Previous billing month','ChevronLeft')}<h2>${date(billingMonth,'month')}</h2>${circle('billmonth|1','Next billing month','ChevronRight')}</div>
    ${!current?btn('billmonth|0','Back to this month','Back to this month','textlink current-link'):''}
    ${rows.length?billSummary(rows):`<div class="billblank">${tile('ReceiptText',27)}<h3>${data.bills.length?'No bills due this month':'Add your first bill'}</h3>
      <p class="subtle">Track due dates, repeat payments and what’s left to pay.</p>
      ${addBtn('bill','Add bill','button light')}</div>`}`
  const picks=[['Rent or mortgage','Rent'],['Utilities','Electricity'],['Phone','Phone'],['Internet','Internet'],['Insurance','Insurance'],['Subscription','Subscription']]
  const quick=`<section class="card pad billpicks"><h2>Common bills</h2><div class="pick-grid">${picks.map(([category,title])=>btn('billtemplate|'+category+'|'+title,'Add '+title,icon(billCategories[category],20)+title,'pick')).join('')}</div></section>`
  return `<div class="billgrid">
    <div class="billAside">
      <section class="card monthly">${overview}</section>
      ${past.length?btn('overdue','Review overdue bills',icon('Clock3',20)+`<span class="grow">${past.length} overdue ${past.length===1?'bill':'bills'}</span>${icon('ChevronRight',18)}`,'card past warning'):''}
      ${data.bills.length?`<div class="card pad lookahead"><div class="row"><h2>Next 7 days</h2>${icon('CalendarClock',21)}</div>
       ${recent.length?`<p class="subtle">${recent.length} unpaid ${recent.length===1?'bill':'bills'} through ${date(add(now,7),'compact')}</p>
         <strong class="duevalue">${billStats(recent).map(g=>billMoney(g.total,g.currency)).join(' · ')}</strong>
         ${recent.slice(0,3).map(billRow).join('')}`:`<p class="subtle">No payments due in the next seven days.</p>`}
      </div>`:''}
      <p class="hint billnote">${icon('Info',16)}Bills are tracked separately from savings. Mark a bill paid once the money has gone out.</p>
    </div>
    <div class="billMain">${data.bills.length?`<section class="card pad bill-list"><div class="row"><h2>Payments</h2>
       ${btn('billmanage','Manage bills',icon('SlidersHorizontal',16)+'Manage','textlink')}</div>
       <div class="segments">${['All','Unpaid','Paid'].map(k=>btn('billfilter|'+k,k,k,billFilter===k?'chosen':'')).join('')}</div>
       ${filtered.map(billRow).join('')||`<div class="empty">${icon('ReceiptText',26)}<p>${billFilter==='Unpaid'&&paid.length?'All bills paid this month.':'No matching bills this month.'}</p></div>`}
       ${addBtn('bill','Add bill','textlink bill-add')}</section>`:quick}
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
    input('title','Bill name',b.title,'required maxlength="60" placeholder="e.g. Phone bill"')+
    pair(num('amount','Amount',b.amount?units(b.amount):'',.01),select('currency','Currency',currencyOptions,b.currency))+
    pair(dateBox('start','First due date',b.start,'required'),select('freq','Repeat',billCycles,b.freq))+
    pair(select('category','Category',cats,b.category),`<div id="last-bill">${dateBox('end','End date (optional)',b.end)}</div>`)+
    `<label class="autopay"><input type="checkbox" name="autopay" ${b.autopay?'checked':''}><span>Automatic payment<small>Still needs your confirmation when paid.</small></span></label>`+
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
      saveItem('bills',obj,'Bill saved')
    })
  const form=sheet.querySelector('form')
  if(b.paid.length)for(const name of ['currency','freq','start'])form.elements[name].disabled=true
  form.elements.freq.onchange=()=>{
    const once=form.elements.freq.value==='once'
    $('#last-bill').hidden=once
    form.elements.end.disabled=once
  }
  form.elements.freq.onchange()
}
function billDetail(id,due) {
  const b=item('bills',id),paid=b.paid.find(p=>p.due===due)
  modal(b.title,`<div class="estimate"><small>Due ${date(due)} · ${billCycles[b.freq]}</small><strong>${billMoney(b.amount,b.currency)}</strong>
    <p>${b.autopay?'Auto-pay · ':''}${paid?'Paid on '+date(paid.on):due<now?'Overdue':'Unpaid'}</p></div>
    ${b.note?helper(esc(b.note)):''}
    ${pair(num('amount','Paid ('+b.currency+')',units(paid?.amount??b.amount),.01),dateBox('on','Date paid',paid?.on||now,`required max="${now}"`))}
    ${helper('This records a payment in Summit only. It does not transfer money.')}
    ${btn('bill|'+id,'Edit bill',icon('Pencil',17)+'Edit bill','button ghost wide')}
    ${paid?btn('billpaid|'+id+'|'+due,'Mark unpaid',icon('RotateCcw',16)+'Mark unpaid','textlink delete'):''}`,
    paid?'Update payment':'Mark as paid',v=>change(d=>markBill(d.bills.find(o=>o.id===id),due,v.on,moneyVal(v.amount)),'Payment saved'))
}
function billToggle(id,due) {
  const b=item('bills',id), paid=b.paid.some(p=>p.due===due)
  change(d=>markBill(d.bills.find(o=>o.id===id),due,paid?'':now),paid?'Marked unpaid':'Marked paid')
}
function manageBills(){
  modal('Manage bills',`<div class="menu">${data.bills.map(b=>choice('bill|'+b.id,billIcon(b),b.title,
    (b.end&&b.end<now?'Ended · ':'')+billCycles[b.freq]+' · '+billMoney(b.amount,b.currency))).join('')}</div>${addBtn('bill','Add bill','button solid wide')}`)
}
function overdue(){
  const rows=outstanding(add(now,-1))
  modal('Overdue bills',helper('These payments are past their due dates. Tap a bill to enter the amount and payment date.')+
    rows.map(billRow).join(''))
}


function render() {
  const name=page()
  document.title='Summit · '+pages[name][1]
  const f=getForecast()
  const views={overview:()=>`<div class="split">${hero(f,horizon())}${habitPanel()}</div>${goalSection()}${dashboardBills()}`,
    savings:()=>moneyView(f,horizon()),bills:billsView,habits:habitsView,goals:()=>goalSection(true)}
  app.innerHTML=`${brand()}<main class="wrap page-${name}">${heading()}${views[name]()}</main>`
  draw()
  const slider=$('#extra')
  if(slider)slider.oninput=()=>{
    extra=Number(slider.value)
    $('#extra-value').textContent=money(extra*100)
    $('#scenario').innerHTML=gainText(f)
  }
}
let resizeTimer
window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(draw,80)})
window.addEventListener('hashchange',()=>{
  sheet.close()
  if(page()==='overview')day=now
  if(page()==='habits')month=day.slice(0,7)+'-01'
  filter='All';billFilter='All';extra=0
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
  sheet.innerHTML=`<div class="modal-head row"><h2 id="sheet-title">${esc(title)}</h2>${circle('close','Close','X',21)}</div>
    <form autocomplete="off"><div class="formbody">${body}</div><p class="err" role="alert"></p>
    ${submit?`<button type="submit" class="button solid wide submit">${esc(submit)}</button>`:''}</form>`
  sheet.querySelector('form').onsubmit=e=>{
    e.preventDefault()
    const f=new FormData(e.target)
    onSave?.(Object.fromEntries(f),f)
  }
  if(!sheet.open)sheet.showModal()
  sheet.scrollTop=0
  sheet.querySelector('.modal-head button').focus({preventScroll:true})
}
function choice(action,i,title,sub='') {
  return btn(action,title,tile(i)+`<span class="grow"><b>${esc(title)}</b>${sub?`<small>${esc(sub)}</small>`:''}</span>${icon('ChevronRight',17)}`,'list-item')
}
function settings() {
  modal('Settings',`<div class="menu">
    ${choice('profile','UserRound','Profile & currency', (data.name||'Set your name')+' · '+data.currency)}
    ${choice('opening','Wallet','Opening balance',money(data.opening))}
    ${choice('mask','EyeOff','Hide amounts',data.hidden?'On · Editing forms still show amounts':'Off')}
    ${choice('backup','Download','Export backup','Save a copy of all entries and plans')}
    ${choice('restore','Upload','Restore backup','Import a Summit JSON file')}
    ${choice('install','Smartphone','Add to Home Screen','Set up daily access')}
    </div>
    <div class="info">${icon('HardDriveDownload',22)}<p>Entries stay in this browser on this device. Back up before switching browsers, clearing website data or moving to your Home Screen. Backups contain your personal figures.</p></div>`)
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
    pair(cash('amount','Amount',prefill,.01),dateBox('date','Date',existing?.date||now,`required max="${now}"`))+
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
  return `<fieldset><legend>Icon</legend><div class="icons">${iconList.map(name=>`<label class="${tone(name)}"><input type="radio" name="icon" value="${name}" aria-label="${name}" ${name===selected?'checked':''}><span>${icon(name,21)}</span></label>`).join('')}</div></fieldset>`
}
function habitEditor(id) {
  const h=item('habits',id)||{days:[0,1,2,3,4,5,6],start:day,done:[],icon:'Dumbbell'}
  modal(id?'Edit habit':'New habit',
    input('title','Habit name',h.title,'required maxlength="55" placeholder="e.g. Morning walk"')+
    `<fieldset><legend>Repeat on</legend><div class="repeat">${weekdays.map((d,i)=>`<label><input type="checkbox" name="days" value="${i}" aria-label="${d}" ${h.days.includes(i)?'checked':''}><span>${d.slice(0,2)}</span></label>`).join('')}</div></fieldset>`+
    dateBox('start','Track from',h.start,`required max="${[now,...h.done].sort()[0]}"`)+
    iconPicker(h.icon)+(id?remove('habit',id):''),'Save habit',(v,form)=>{
      if(!v.title.trim())return error('Enter a habit name.')
      const days=form.getAll('days').map(Number)
      if(!days.length)return error('Select at least one day.')
      saveItem('habits',{...h,id:id||key(),days,start:v.start,icon:v.icon,title:v.title.trim()},'Habit saved')
    })
}
function goalEditor(id) {
  const g=item('goals',id)||{icon:'Target',kind:'manual',value:0,target:'',unit:'',due:'',habit:''}
  const options={manual:'Log my own progress',savings:'Use my savings balance'}
  if(data.habits.length)options.habit='Count habit check-ins'
  modal(id?'Edit goal':'New goal',
    input('title','Goal name',g.title,'required maxlength="55" placeholder="e.g. Trip to Japan"')+
    select('kind','Track progress',options,g.kind)+
    `<div id="whichHabit">${select('habit','Habit',Object.fromEntries(data.habits.map(h=>[h.id,h.title])),g.habit)}${helper('Counts all completed days for this habit, including earlier check-ins.')}</div>`+
    pair(num('target','Target',g.kind==='savings'?units(g.target):g.target,.01),
      dateBox('due','Deadline',g.due))+
    `<div id="manual">${pair(num('value','Current progress',g.value),input('unit','Unit',g.unit,'maxlength="24" placeholder="e.g. km"'))}</div>`+
    iconPicker(g.icon)+(id?remove('goal',id):''),'Save goal',v=>{
      if(!v.title.trim())return error('Enter a name for your goal.')
      const obj={id:id||key(),title:v.title.trim(),kind:v.kind,icon:v.icon,
        target:v.kind==='savings'?moneyVal(v.target):Number(v.target),due:v.due,
        unit:v.kind==='manual'?v.unit.trim():v.kind==='habit'?(g.kind==='habit'?g.unit:'days'):'',
        habit:v.kind==='habit'?v.habit:'', value:v.kind==='manual'?Number(v.value):0}
      filter='All'
      saveItem('goals',obj,'Goal saved')
    })
  const sel=sheet.querySelector('[name=kind]')
  sel.onchange=()=>{
    $('#whichHabit').hidden=sel.value!=='habit';$('#manual').hidden=sel.value!=='manual'
    $('#manual').querySelectorAll('input').forEach(i=>i.disabled=$('#manual').hidden)
    const target=sheet.querySelector('[name=target]')
    target.parentNode.firstChild.textContent=sel.value==='savings'?'Target ('+sym()+')':'Target'
    target.step=sel.value==='habit'?'1':'.01'
    target.min=sel.value==='habit'?'1':'.01'
  }
  sel.onchange()
}
function goalDetail(id) {
  const g=item('goals',id), v=progress(data,g),p=percent(v,g.target), cashGoal=g.kind==='savings'
  const value=n=>cashGoal?money(n):number(n)
  const manual=g.kind==='manual'
  const text=g.kind==='habit'?'Linked to '+esc(item('habits',g.habit).title):cashGoal?'Linked to your savings balance':''
  modal(g.title,`<div class="goal-info ${tone(g.icon)}">${pctRing(p,p+'%',105)}
    <h3>${value(v)} of ${value(g.target)} ${esc(g.unit)}</h3>
    ${bar(p)}<p class="subtle">${p===100?'Goal complete':value(Math.round((g.target-v)*100)/100)+' remaining'}${g.due?' · '+date(g.due):''}</p>
    ${text?helper(text):''}</div>
    ${manual?num('value','Progress so far',v)+`<div class="quickdates">${[-1,1,5,10].map(i=>btn('increment|'+i,'Change by '+i,(i>0?'+':'')+i,'button ghost')).join('')}</div>`:
      btn(cashGoal?'page|savings':'page|habits',cashGoal?'Open savings':'Open habits',cashGoal?'Open savings':'Open habits','button solid wide')}
    ${btn('goal|'+id,'Edit goal',icon('Pencil',17)+'Edit goal','textlink delete')}`,
    manual?'Update progress':'',v=>{
      const completed=Number(v.value)>=g.target&&g.value<g.target
      if(saveItem('goals',{...g,value:Number(v.value)},completed?'Goal reached!':'Progress saved') && completed)celebrate()
    })
}
function confirmDelete(type,id) {
  const group={bill:'bills',habit:'habits',goal:'goals',plan:'plans',transaction:'entries'}[type]
  const desc={bill:'This removes the bill and its payment history. To keep past payments, edit the end date instead.',habit:'This will delete its check-ins. Linked goals keep their progress and switch to manual tracking.',
    goal:'This removes the goal. Your savings and habit history will be kept.',plan:'This removes future payments in this plan. Deposits already logged will be kept.',
    transaction:'Your balance will be recalculated. A linked payment that is still due will return to the forecast.'}
  modal('Delete '+type+'?',helper(desc[type])+btn('close','Cancel','Cancel','button ghost wide'),'Delete '+type,()=>{
    change(d=>{
      if(type==='habit')d.goals.filter(g=>g.habit===id).forEach(g=>{g.value=progress(d,g);g.kind='manual';g.habit=''})
      d[group]=d[group].filter(o=>o.id!==id)
    },'Deleted')
  })
  sheet.querySelector('.submit').classList.add('danger')
}
function backup() {
  const text=locked?raw:JSON.stringify(data,null,2)
  const url=URL.createObjectURL(new Blob([text],{type:'application/json'}))
  const a=document.createElement('a')
  a.href=url;a.download='Summit-'+now+'.json'
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
$('#import').onchange=async e=>{
  const file=e.target.files?.[0];e.target.value=''
  if(!file)return
  try{
    if(file.size>6000000)throw Error()
    const copy=migrate(JSON.parse(await file.text()))
    if(!validate(copy,now))throw Error()
    modal('Restore this backup?',helper(`${copy.bills.length} bills, ${copy.habits.length} habits, ${copy.goals.length} goals and ${copy.entries.length} transactions. This replaces the data in this browser. Export a backup first if you want to keep it.`)+
      btn('backup','Export current data','Export current data','button ghost wide'),'Restore and replace',()=>{
        filter='All';billFilter='All';billingMonth=monthStart(now);day=now;month=now.slice(0,7)+'-01'
        change(d=>{for(const k of Object.keys(d)) d[k]=copy[k]},'Backup restored',true)
      })
  }catch{error('This file is not a valid Summit backup. Your data is unchanged.')}
}
function celebrate(){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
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
  const a=daily(data,day), perfect=!checked&&a.count+1===a.list.length
  const saved=change(d=>{
    const h=d.habits.find(z=>z.id===id)
    if(checked)h.done=h.done.filter(x=>x!==day)
    else h.done.push(day)
  },perfect?'All habits complete!':'')
  if(!saved)return
  if(perfect)celebrate()
  const control=document.querySelector(`[data-action="tick|${id}"]`)
  control?.focus({preventScroll:true})
  if(!checked)control?.querySelector('.check')?.classList.add('pop')
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-action]')
  if(!el)return
  const [a,id,other]=el.dataset.action.split('|')
  const actions={
    close:()=>sheet.close(), quick:()=>modal('Quick add',`<div class="menu">
    ${choice(data.setup?'entry':'setup','Wallet',data.setup?'Log deposit':'Set up savings')}
    ${data.setup?choice('withdraw','CircleMinus','Log withdrawal'):''}
    ${choice('bill','ReceiptText','New bill')}${choice('habit','CircleCheckBig','New habit')+choice('goal','Target','New goal')+choice('plan','CalendarDays','Deposit plan')}</div>`),
    settings,profile,setup,backup,restore:()=>$('#import').click(),
    install:()=>modal('Add to Home Screen',`<h3>iPhone or iPad</h3><p>Open Summit in Safari. In the Share menu choose Add to Home Screen, then Add. Open it from the new icon each day.</p>
      <h3>Android</h3><p>Open Summit in Chrome. Choose Add to Home screen from the menu.</p>
      ${helper('Your installed app may use separate storage. If you have started tracking here, export your backup first. Restore it inside the installed app.')}${choice('backup','Download','Export backup')}`),
    bill:()=>billEditor(id),billtemplate:()=>billEditor('',id,other),billdetail:()=>billDetail(id,other),
    billpaid:()=>billToggle(id,other),billmanage:manageBills,overdue,
    billmonth:()=>{billingMonth=Number(id)?addMonths(billingMonth,Number(id)):monthStart(now);billFilter='All';render()},
    billfilter:()=>{billFilter=id;render()},
    mask:()=>change(d=>d.hidden=!d.hidden),horizon:setHorizon,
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
    manage:()=>modal('Manage habits',data.habits.map(h=>choice('habit|'+h.id,h.icon,h.title,h.days.length===7?'Every day':h.days.map(i=>weekdays[i]).join(' · '))).join('')+addBtn('habit','New habit','button solid wide')),
    filter:()=>{filter=id;render()}
  }
  actions[a]?.()
})
sheet.addEventListener('click',e=>{
  if(e.target!==sheet)return
  const r=sheet.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)sheet.close()
})
function refreshDay(){
  if(sheet.open)return
  const actual=today()
  if(actual!==now){
    if(billingMonth===monthStart(now))billingMonth=monthStart(actual)
    now=day=actual;month=day.slice(0,7)+'-01';render()
  }
}
setInterval(refreshDay,30000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDay()})
sheet.addEventListener('close',refreshDay)
window.addEventListener('storage',e=>{
  if(e.key!==STORE||!e.newValue||sheet.open)return
  try{const update=migrate(JSON.parse(e.newValue));if(validate(update,now)){data=update;raw=e.newValue;render()}}catch{}
})
render()
if(!preset && 'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})
