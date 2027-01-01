// All money is stored in minor units. Use local dates for "today", UTC for
// date-only arithmetic, so changing clocks never adds or drops a pay day.
const DAY = 86400000
export const frequencies = {weekly:'Weekly', fortnightly:'Fortnightly', monthly:'Monthly', once:'Once'}
export const currencies = { GBP:'£', AUD:'A$', USD:'$', EUR:'€', NZD:'NZ$', CAD:'C$' }
export const weekdays = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
export const iconList = ['Dumbbell','Droplets','BookOpen','Footprints','PiggyBank','Plane','Target','Heart','Brain','Moon','Laptop','Salad','Bike','Camera','Flower2','Star','BriefcaseBusiness','Flame','House','Car','GraduationCap','Coffee','Music','Trophy',
  'HeartPulse','BedDouble','Apple','Utensils','Leaf','Sun','Smile','Timer','NotebookPen','Headphones','Smartphone','Banknote','Landmark','ShoppingCart','Mountain','Flag',
  'Pill','CigaretteOff','Sprout','Guitar','Paintbrush','Waves','PawPrint','Gift','Wrench','Tent']
// Clocks go backwards when you fly west. A check-in made on the 2nd in Perth is
// still the 1st in London, so saved dates may run up to two days ahead.
export const SLACK = 2
export const skipIcons = ['Coffee','Burger','Taxi','Wine','Shirt','Bag','Popcorn','Gamepad2','Car','Music','ShoppingCart','Gift']
export function today(now = new Date()) {
  return iso(new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())))
}
const iso = d => d.toISOString().slice(0,10)
export const add = (d,n) => iso(new Date(Date.parse(d)+DAY*n))
export const diff = (a,b) => Math.round((Date.parse(a)-Date.parse(b))/DAY)
export const weekday = d => (new Date(d).getUTCDay()+6)%7
export const monday = d => add(d,-weekday(d))
export function addMonths(d,n) {
  let t = new Date(d), anchor=t.getUTCDate()
  t.setUTCDate(1)
  t.setUTCMonth(t.getUTCMonth()+n+1,0)
  t.setUTCDate(Math.min(anchor,t.getUTCDate()))
  return iso(t)
}
export const key = () => crypto.randomUUID ? crypto.randomUUID() :
  Date.now().toString(36)+Math.random().toString(36).slice(2)
export function fresh(now,preset=null) {
  const due = preset?.until || addMonths(now,6)
  const habits = [
    ['Workout','Dumbbell'], ['Drink 2L of water','Droplets'],
    ['Read 10 pages','BookOpen'], ['Walk 10,000 steps','Footprints']
  ].map(([title,icon],i)=>({id:'h'+i,title,icon,days:[0,1,2,3,4,5,6],done:[],start:now,off:[]}))
  Object.assign(habits[1],{count:8,unit:'glasses',log:{}})
  const goals = [
    {id:'s',title:'Savings target',icon:'PiggyBank',kind:'savings',target:preset?.target||500000,unit:'',value:0,habit:'',due},
    {id:'w',title:'100 workouts',icon:'Dumbbell',kind:'habit',target:100,unit:'workouts',value:0,habit:'h0',due:now.slice(0,4)+'-12-31'},
    {id:'b',title:'Read 12 books',icon:'BookOpen',kind:'manual',target:12,unit:'books',value:0,habit:'',due:now.slice(0,4)+'-12-31'}
  ]
  return {version:1,bills:[],income:null,name:preset?.name||'',currency:preset?.currency||'GBP',hidden:false,setup:!!preset,
    opening:preset?.opening||0,until:due,plans:preset?.plans||[],entries:[],goals,habits}
}

export const balance = data => data.entries.reduce((a,b)=>a+b.amount,data.opening)
export const sum = items => items.reduce((a,b)=>a+b.amount,0)
export function occurrences(plan,from,to) {
  const result = []
  if (to<plan.start || from>plan.end) return result
  const max = to<plan.end ? to:plan.end
  let d=plan.start,i=0
  while (d<=max) {
    if (d>=from) result.push({day:d,ref:plan.id+':'+d,amount:i%2?(plan.alt??plan.amount):plan.amount})
    i++
    if(plan.freq==='once') break
    d = plan.freq==='monthly'? addMonths(plan.start,i) : add(d,plan.freq==='weekly'?7:14)
  }
  return result
}
// Matched transactions replace scheduled amounts even if the real amount
// differs or the payment was logged early. Overdue entries aren't money.
export function payments(data,from,to) {
  const paid = new Set(data.entries.map(t=>t.ref).filter(Boolean))
  return data.plans.flatMap(p=>occurrences(p,from,to))
    .filter(o=>!paid.has(o.ref)).sort((a,b)=>a.day.localeCompare(b.day))
}
export function forecast(data,now,end) {
  const rows = payments(data,now,end)
  const current = balance(data)
  let total=current
  const points = [{day:now,value:current}]
  for (const row of rows) {
    total+=row.amount
    const last=points.at(-1)
    if(last.day===row.day && points.length>1) last.value=total
    else points.push({day:row.day,value:total})
  }
  if (points.at(-1).day<end) points.push({day:end,value:total})
  const at = date => {
    let l=0,r=points.length
    while(l+1<r){const j=(l+r)>>1; if(points[j].day>date)r=j;else l=j}
    return points[l].value
  }
  return {rows,current,total,points,at}
}
// Days off and pauses are ranges where a habit isn't expected. An open range has
// an empty end. Streaks step over them, so a holiday never breaks a run.
export const resting = (h,date) => (h.off||[]).some(r=>date>=r.from && (!r.to || date<=r.to))
export const paused = (h,now) => (h.off||[]).some(r=>!r.to && now>=r.from)
export const scheduled = (h,date) => date>=h.start && h.days.includes(weekday(date)) && !resting(h,date)
export function streak(h,at) {
  const checks = new Set(h.done)
  let n=0
  for (let d=at; d>=h.start; d=add(d,-1)) {
    if(!scheduled(h,d))continue
    if(checks.has(d))n++
    else if(d!==at) break
  }
  return n
}
export function bestStreak(h,now) {
  const checks=new Set(h.done)
  let best=0,n=0
  for(let d=h.start;d<=now;d=add(d,1)) {
    if(checks.has(d)&&(scheduled(h,d)))best=Math.max(best,++n)
    else if(scheduled(h,d)&&d!==now)n=0
  }
  return best
}
// Today only counts once it's done. It isn't a miss until the day is over.
export function habitRate(h,now,days=30) {
  let done=0,due=0
  for(let i=0;i<days;i++) {
    const d=add(now,-i),did=h.done.includes(d)
    if(d<h.start)break
    if(!scheduled(h,d)||(i===0&&!did))continue
    due++
    if(did)done++
  }
  return {done,due}
}
export const countOn = (h,d) => h.log?.[d] ?? (h.done.includes(d)?h.count||1:0)
export function bump(h,d,by) {
  const n=Math.max(0,Math.min(1e6,countOn(h,d)+by)), had=h.done.includes(d)
  h.log??={}
  if(n)h.log[d]=n
  else delete h.log[d]
  if(n>=h.count&&!had)h.done.push(d)
  if(n<h.count&&had)h.done=h.done.filter(x=>x!==d)
}
export function restDay(h,d,on) {
  h.off=(h.off||[]).filter(r=>!(r.from===d&&r.to===d))
  if(on)h.off.push({from:d,to:d})
}
export function setPaused(h,now,on) {
  h.off=(h.off||[]).flatMap(r=>r.to?[r]:r.from<now?[{from:r.from,to:add(now,-1)}]:[])
  if(on)h.off.push({from:now,to:''})
}
export function weekStats(data,start,now) {
  let done=0,due=0,perfect=0
  for(let i=0;i<7;i++) {
    const d=add(start,i)
    if(d>now)break
    const a=daily(data,d)
    done+=a.count;due+=a.list.length
    if(a.list.length&&a.count===a.list.length)perfect++
  }
  const end=add(start,6), inside=d=>d>=start&&d<=end
  return {start,end,done,due,perfect,
    saved:data.entries.reduce((n,e)=>n+(inside(e.date)?e.amount:0),0),
    bills:data.bills.reduce((n,b)=>n+b.paid.filter(p=>inside(p.on)).length,0)}
}
export function daily(data,d) {
  const list=data.habits.filter(h=>scheduled(h,d) || h.done.includes(d))
  return {list,count:list.filter(h=>h.done.includes(d)).length}
}
export const progress = (data,g) => g.kind==='savings' ? balance(data) :
  g.kind==='habit' ? (data.habits.find(h=>h.id===g.habit)?.done.length||0) : g.value
export const percent = (v,t) => t<=0?0:Math.min(100,Math.max(0,Math.floor(100*v/t)))
export function validDay(d) {
  return typeof d==='string' && /^(19|20|21)\d\d-\d\d-\d\d$/.test(d) && Number.isFinite(Date.parse(d)) && add(d,0)===d
}
export function validate(data,today) {
  const now=add(today,SLACK)
  const id=s=>typeof s==='string' && /^[A-Za-z0-9_-]{1,64}$/.test(s)
  const str=(s,max=65)=>typeof s==='string' && s.length<=max
  const money=n=>Number.isSafeInteger(n)&&Math.abs(n)<=1e13
  const group=(a,max)=>Array.isArray(a)&&a.length<=max&&a.every(i=>i && id(i.id))&&new Set(a.map(i=>i.id)).size===a.length
  try {
    if(data.version!==1 || !validBills(data.bills,now) || !validIncome(data.income) || !validExtras(data,now) || !str(data.name,32) || !Object.hasOwn(currencies,data.currency) ||
       typeof data.hidden!=='boolean' || typeof data.setup!=='boolean' || !money(data.opening)|| data.opening<0 ||
       !validDay(data.until) || !group(data.plans,50)|| !group(data.habits,100)|| !group(data.goals,200)||
       !group(data.entries,25000))return false
    if(data.entries.some(e=>e.skip!==undefined&&e.skip!==true))return false
    const refs=new Set()
    for(const e of data.entries) {
      if(!money(e.amount)||!validDay(e.date)||e.date>now|| !str(e.note,100) || !str(e.ref,80))return false
      if(e.ref) {
        if(refs.has(e.ref)||!/^[-\w]+:\d{4}-\d{2}-\d{2}$/.test(e.ref))return false
        refs.add(e.ref)
      }
    }
    for(const p of data.plans) {
      if(!validDay(p.start)||!validDay(p.end)|| p.start>p.end||diff(p.end,p.start)>3660 ||
        !Object.hasOwn(frequencies,p.freq)|| !money(p.amount)||p.amount<=0||p.amount>1e11||
        (p.alt!==null&&(!money(p.alt)||p.alt<=0||p.alt>1e11)))return false
    }
    for(const h of data.habits) {
      if(!str(h.title)||!iconList.includes(h.icon)||!Array.isArray(h.days)||!h.days.length||h.days.length>7||
         !h.days.every(d=>Number.isInteger(d)&&d>=0&&d<7)|| !validDay(h.start)||
         !Array.isArray(h.done)||new Set(h.done).size!==h.done.length||
         !h.done.every(d=>validDay(d)&&d>=h.start&&d<=now))return false
      if(h.count!==undefined&&!(Number.isInteger(h.count)&&h.count>1&&h.count<=1e6&&str(h.unit,24)))return false
      if(h.log!==undefined&&!(h.log&&typeof h.log==='object'&&!Array.isArray(h.log)&&
         Object.entries(h.log).every(([d,n])=>validDay(d)&&d<=now&&Number.isInteger(n)&&n>0&&n<=1e6)))return false
      if(h.off!==undefined&&!(Array.isArray(h.off)&&h.off.length<=4000&&h.off.filter(r=>!r.to).length<2&&
         h.off.every(r=>validDay(r.from)&&(r.to===''||validDay(r.to)&&r.to>=r.from))))return false
    }
    return data.goals.every(g=>str(g.title)&&iconList.includes(g.icon)&&
       ['savings','manual','habit','pot'].includes(g.kind)&& str(g.unit,24)&&
       Number.isFinite(g.value)&&g.value>=0&&g.value<=1e13&&Number.isFinite(g.target)&&g.target>0&&g.target<=1e13&&
       (g.kind!=='savings'||money(g.target)) && (g.kind!=='pot'||money(g.target)&&money(g.value))&& (g.kind!=='habit'||data.habits.some(h=>h.id===g.habit))&&
       (!g.due||validDay(g.due))) && money(balance(data)) && balance(data)>=0
  }catch{return false}
}

// A bill's nominal due date identifies the occurrence. Confirming a payment
// freezes its amount independently of future price changes to the series.
export const billCycles = {...frequencies,quarterly:'Quarterly',yearly:'Yearly'}
export const billCategories = {
  Other:'ReceiptText','Rent or mortgage':'House',Utilities:'Lightbulb',Phone:'Smartphone',
  Internet:'Wifi',Transport:'Car',Subscription:'Tv',Insurance:'ShieldCheck',
  Fitness:'Dumbbell','Loan or credit':'CreditCard',Shopping:'ShoppingCart'
}
export const monthStart = day=>day.slice(0,7)+'-01'
export const monthEnd = day=>add(addMonths(monthStart(day),1),-1)
export function billDates(b,from,through) {
  const last=b.end&&b.end<through?b.end:through
  if(last<b.start || last<from)return []
  if(b.freq==='once')return b.start>=from?[b.start]:[]
  const days=({weekly:7,fortnightly:14})[b.freq]
  const months=({monthly:1,quarterly:3,yearly:12})[b.freq]
  if(!days&&!months)return []
  const offset=days?Math.ceil(diff(from,b.start)/days):
    Math.floor(((Number(from.slice(0,4))-Number(b.start.slice(0,4)))*12+
      Number(from.slice(5,7))-Number(b.start.slice(5,7)))/months)
  const list=[]
  for(let i=Math.max(offset,0);;i++) {
    const d=days?add(b.start,i*days):addMonths(b.start,i*months)
    if(d>last)break
    if(d>=from)list.push(d)
  }
  return list
}
export function billRows(bills,from,through) {
  return bills.flatMap(b=>{
    const paid=new Map(b.paid.map(p=>[p.due,p]))
    return billDates(b,from,through).map(due=>{
      const payment=paid.get(due)
      return {bill:b,due,on:payment?.on||'',amount:payment?.amount??b.amount,currency:b.currency}
    })
  }).sort((a,b)=>a.due.localeCompare(b.due)||a.bill.title.localeCompare(b.bill.title))
}
export function billStats(rows) {
  const groups=new Map()
  for(const row of rows){
    if(!groups.has(row.currency))groups.set(row.currency,{currency:row.currency,total:0,paid:0,count:0,cleared:0})
    const g=groups.get(row.currency)
    g.total+=row.amount;g.count++
    if(row.on){g.paid+=row.amount;g.cleared++}
  }
  return [...groups.values()]
}
export function markBill(b,due,on,amount=b.amount) {
  b.paid=b.paid.filter(p=>p.due!==due)
  if(on)b.paid.push({due,on,amount})
}
export function migrate(d) {
  if(d?.version===1) {
    d.bills??=[]
    d.income??=null
    d.skips??=[{id:'coffee',title:'Coffee',icon:'Coffee',amount:400},{id:'takeaway',title:'Takeaway',icon:'Burger',amount:1500},{id:'taxi',title:'Taxi',icon:'Taxi',amount:1200}]
  }
  return d
}
function validBills(bills,now) {
  if (!Array.isArray(bills)||bills.length>250||new Set(bills.map(b=>b.id)).size!==bills.length)return false
  const cost=n=>Number.isSafeInteger(n)&&n>0&&n<=1e11
  return bills.every(b=>{
    if(typeof b.id!=='string'|| !/^[\w-]{1,64}$/.test(b.id) ||typeof b.title!=='string'||!b.title.trim()||b.title.length>60||
      !cost(b.amount)||!validDay(b.start)|| (b.end!==''&&(!validDay(b.end)||b.end<b.start))||
      !Object.hasOwn(billCycles,b.freq)||!Object.hasOwn(billCategories,b.category)||
      !Object.hasOwn(currencies,b.currency)|| typeof b.autopay!=='boolean'||typeof b.note!=='string'||b.note.length>100||
      !Array.isArray(b.paid)||b.paid.length>15000||new Set(b.paid.map(p=>p.due)).size!==b.paid.length)return false
    return b.paid.every(p=>cost(p.amount)&&validDay(p.due)&&validDay(p.on)&&p.on<=now&&billDates(b,p.due,p.due).includes(p.due))
  })
}

const validIncome=i=>i===null||!!i&&Number.isSafeInteger(i.amount)&&i.amount>0&&i.amount<=1e11&&
  validDay(i.start)&&['weekly','fortnightly','monthly'].includes(i.freq)

// Savings: history, the climb to a target, and pots.
const byDate=data=>data.entries.slice().sort((a,b)=>a.date.localeCompare(b.date))
export function pastBalances(data,from,now) {
  let v=data.opening
  const points=[{day:from,value:v}]
  for(const e of byDate(data)) {
    v+=e.amount
    const day=e.date>now?now:e.date
    if(day<=points.at(-1).day)points.at(-1).value=v
    else points.push({day,value:v})
  }
  if(points.at(-1).day<now)points.push({day:now,value:v})
  return points
}
// When was an amount reached, or when will the plan get there? A balance that
// dropped back below an amount hasn't reached it. Extra is added per deposit.
export function reaching(data,now,extra=0) {
  const past=byDate(data), rows=payments(data,now,add(now,3660)), current=balance(data)
  return amount=>{
    if(current>=amount) {
      let v=data.opening,on=''
      for(const e of past) {
        const was=v
        v+=e.amount
        if(was<amount&&v>=amount)on=e.date
      }
      return {on,by:'',done:true}
    }
    let v=current
    for(const r of rows){v+=r.amount+extra;if(v>=amount)return {on:'',by:r.day,done:false}}
    return {on:'',by:'',done:false}
  }
}
export const campsPassed=(data,g)=>Math.min(4,Math.floor(4*balance(data)/g.target))
export const pots=data=>data.goals.filter(g=>g.kind==='pot')
export const unpotted=data=>balance(data)-pots(data).reduce((n,g)=>n+g.value,0)
export function pace(data,g,now) {
  const v=progress(data,g), left=g.target-v
  if(left<=0)return null
  const days=g.due?diff(g.due,now)+1:0
  if(g.kind==='savings') {
    const by=reaching(data,now)(g.target).by
    if(!g.due)return by?{by,good:true}:null
    if(days<=0)return null
    const at=forecast(data,now,g.due).total
    return {by,good:at>=g.target,short:Math.max(0,g.target-at)}
  }
  const weekly=days>0?left/(days/7):0
  if(g.kind==='habit') {
    const h=data.habits.find(h=>h.id===g.habit)
    const window=Math.min(28,diff(now,h.start)+1)
    const recent=h.done.filter(d=>d<=now&&d>add(now,-window)).length/window
    const by=recent&&window>=7?add(now,Math.ceil(left/recent)):''
    return {weekly,by,good:g.due&&by?by<=g.due:null}
  }
  return days>0?{weekly,good:null}:null
}

// Payday: what's coming out between one payday and the next.
export function payPeriod(income,now) {
  const series={start:income.start,end:'',freq:income.freq}
  const from=billDates(series,add(now,-32),now).at(-1)||income.start
  return {from,to:billDates(series,add(from,1),add(from,62))[0]}
}
export function budget(data,now) {
  const {from,to}=payPeriod(data.income,now), last=add(to,-1)
  const mine=b=>b.currency===data.currency
  const rows=billRows(data.bills.filter(mine),from,last)
  const logged=new Map(data.entries.filter(e=>e.ref).map(e=>[e.ref,e.amount]))
  const savings=data.plans.flatMap(p=>occurrences(p,from,last)).reduce((n,o)=>n+(logged.get(o.ref)??o.amount),0)
  const bills=sum(rows)
  return {from,to,income:data.income.amount,bills,savings,left:data.income.amount-bills-savings,
    days:diff(to,from),waiting:from>now,unpaid:rows.filter(r=>!r.on),
    others:data.bills.some(b=>!mine(b))}
}
const perYear={weekly:52,fortnightly:26,monthly:12,quarterly:4,yearly:1,once:0}
export function billCosts(bills,now) {
  const groups=new Map()
  for(const b of bills) {
    const year=b.amount*perYear[b.freq]
    if(!year||(b.end&&b.end<now))continue
    if(!groups.has(b.currency))groups.set(b.currency,{currency:b.currency,year:0,items:[]})
    const g=groups.get(b.currency)
    g.year+=year;g.items.push({bill:b,year})
  }
  for(const g of groups.values())g.items.sort((a,b)=>b.year-a.year)
  return [...groups.values()]
}
// Pick a sensible picture and category from what the bill is called.
const hints=[
  [/netflix|disney|prime|stream|tv\b|now tv|binge|\bstan\b|youtube|hbo|paramount/i,'Tv','Subscription'],
  [/spotify|music|audible|tidal|deezer/i,'Music','Subscription'],
  [/game|xbox|playstation|nintendo|steam/i,'Gamepad2','Subscription'],
  [/icloud|cloud|storage|adobe|claude|software|microsoft|google one|dropbox/i,'Laptop','Subscription'],
  [/gym|fitness|sport|yoga|pool|climb/i,'Dumbbell','Fitness'],
  [/council|\btax\b|\brates\b|rego|licen[cs]e|strata/i,'Landmark','Other'],
  [/car ins|van ins/i,'Car','Insurance'],[/insur|cover\b/i,'ShieldCheck','Insurance'],
  [/water/i,'Droplets','Utilities'],[/gas\b|heating/i,'Flame','Utilities'],
  [/electric|power|energy|synergy|octopus/i,'Zap','Utilities'],
  [/internet|broadband|wi-?fi|nbn|fibre/i,'Wifi','Internet'],
  [/phone|mobile|\bsim\b|vodafone|telstra|optus|\bo2\b|\bee\b/i,'Smartphone','Phone'],
  [/petrol|fuel|diesel/i,'Fuel','Transport'],[/\bcar\b|vehicle|parking|finance/i,'Car','Transport'],
  [/\btrain\b|\bbus\b|rail|travel|transperth|tube/i,'TrainFront','Transport'],[/flight|plane|holiday/i,'Plane','Other'],
  [/\brent\b|mortgage|house|home/i,'House','Rent or mortgage'],
  [/loan|credit|klarna|afterpay|\bcard\b/i,'CreditCard','Loan or credit'],
  [/\bfood|grocer|shop|tesco|coles|woolworths|aldi/i,'ShoppingCart','Shopping'],
  [/dentist|doctor|health|medical|optic/i,'HeartPulse','Other'],[/\bdog|\bcat\b|\bvet\b|\bpets?\b/i,'PawPrint','Other'],
  [/school|course|uni\b|tuition/i,'GraduationCap','Other'],[/gift|charity|donat/i,'Heart','Other']
]
export const guessCategory=title=>hints.find(([r])=>r.test(title))?.[2]||''
export const billIcon=b=>hints.find(([r])=>r.test(b.title))?.[1]||billCategories[b.category]

const validExtras=(data,now)=>{
  if(data.skips!==undefined&&!(Array.isArray(data.skips)&&data.skips.length<=12&&new Set(data.skips.map(s=>s.id)).size===data.skips.length&&
    data.skips.every(s=>/^[\w-]{1,64}$/.test(s.id)&&typeof s.title==='string'&&s.title.trim()&&s.title.length<=24&&skipIcons.includes(s.icon)&&
      Number.isSafeInteger(s.amount)&&s.amount>0&&s.amount<=1e9)))return false
  return data.patches===undefined||!!data.patches&&typeof data.patches==='object'&&!Array.isArray(data.patches)&&
    Object.entries(data.patches).length<=60&&Object.entries(data.patches).every(([k,d])=>/^[a-z0-9]{1,16}$/.test(k)&&validDay(d)&&d<=now)
}
// A spreadsheet of everything that moved. Cells starting with a symbol get a
// quote mark in front, so no spreadsheet app treats a note as a formula.
export function spreadsheet(data) {
  const cell=v=>{const s=/^[=+\-@\t\r]/.test(String(v))&&typeof v==='string'?"'"+v:String(v);return /[",\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s}
  const rows=[['Date','Type','Name','Amount','Currency']]
  for(const e of data.entries)if(e.amount)rows.push([e.date,e.amount<0?'Withdrawal':e.skip?'Skipped it':'Deposit',e.note,e.amount/100,data.currency])
  for(const b of data.bills)for(const p of b.paid)rows.push([p.on,'Bill',b.title,-p.amount/100,b.currency])
  for(const h of data.habits)for(const d of h.done)rows.push([d,'Habit',h.title,h.log?.[d]??'',''])
  return '\ufeff'+[rows[0],...rows.slice(1).sort((a,b)=>a[0].localeCompare(b[0]))].map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n'
}
