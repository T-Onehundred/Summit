// All money is stored in minor units. Use local dates for "today", UTC for
// date-only arithmetic, so changing clocks never adds or drops a pay day.
const DAY = 86400000
export const frequencies = {weekly:'Weekly', fortnightly:'Fortnightly', monthly:'Monthly', once:'Once'}
export const currencies = { GBP:'£', AUD:'A$', USD:'$', EUR:'€', NZD:'NZ$', CAD:'C$' }
export const weekdays = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
export const iconList = ['Dumbbell','Droplets','BookOpen','Footprints','PiggyBank','Plane','Target','Heart','Brain','Moon','Laptop','Salad','Bike','Camera','Flower2','Star','BriefcaseBusiness','Flame','House','Car','GraduationCap','Coffee','Music','Trophy']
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
  ].map(([title,icon],i)=>({id:'h'+i,title,icon,days:[0,1,2,3,4,5,6],done:[],start:now}))
  const goals = [
    {id:'s',title:'Savings target',icon:'PiggyBank',kind:'savings',target:preset?.target||500000,unit:'',value:0,habit:'',due},
    {id:'w',title:'100 workouts',icon:'Dumbbell',kind:'habit',target:100,unit:'workouts',value:0,habit:'h0',due:now.slice(0,4)+'-12-31'},
    {id:'b',title:'Read 12 books',icon:'BookOpen',kind:'manual',target:12,unit:'books',value:0,habit:'',due:now.slice(0,4)+'-12-31'}
  ]
  return {version:1,bills:[],name:preset?.name||'',currency:preset?.currency||'GBP',hidden:false,setup:!!preset,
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
export const scheduled = (h,date) => date>=h.start && h.days.includes(weekday(date))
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
export function validate(data,now) {
  const id=s=>typeof s==='string' && /^[A-Za-z0-9_-]{1,64}$/.test(s)
  const str=(s,max=65)=>typeof s==='string' && s.length<=max
  const money=n=>Number.isSafeInteger(n)&&Math.abs(n)<=1e13
  const group=(a,max)=>Array.isArray(a)&&a.length<=max&&a.every(i=>i && id(i.id))&&new Set(a.map(i=>i.id)).size===a.length
  try {
    if(data.version!==1 || !validBills(data.bills,now) || !str(data.name,32) || !Object.hasOwn(currencies,data.currency) ||
       typeof data.hidden!=='boolean' || typeof data.setup!=='boolean' || !money(data.opening)|| data.opening<0 ||
       !validDay(data.until) || !group(data.plans,50)|| !group(data.habits,100)|| !group(data.goals,200)||
       !group(data.entries,25000))return false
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
    }
    return data.goals.every(g=>str(g.title)&&iconList.includes(g.icon)&&
       ['savings','manual','habit'].includes(g.kind)&& str(g.unit,24)&&
       Number.isFinite(g.value)&&g.value>=0&&g.value<=1e13&&Number.isFinite(g.target)&&g.target>0&&g.target<=1e13&&
       (g.kind!=='savings'||money(g.target))&& (g.kind!=='habit'||data.habits.some(h=>h.id===g.habit))&&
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
  if(d?.version===1 && d.bills===undefined)d.bills=[]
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
