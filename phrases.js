import {add,addMonths,weekday,validDay,monthEnd} from './model.js'

// Turns a line someone types, or says into their keyboard, into something
// Summit can do. It only ever suggests. Nothing is saved until they agree.
const months=['january','february','march','april','may','june','july','august','september','october','november','december']
const dayNames=['monday','tuesday','wednesday','thursday','friday','saturday','sunday']
const monthRe='(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const dayRe='(mon|tue|tues|wed|wednes|thu|thur|thurs|fri|sat|satur|sun)(?:day)?s?'
const monthNo=s=>months.findIndex(m=>m.startsWith(s.slice(0,3)))+1
const dayNo=s=>dayNames.findIndex(d=>d.startsWith(s.slice(0,3)))
const two=n=>String(n).padStart(2,'0')
// A day of the month lands on the last day in months too short to hold it.
const onDay=(ym,d)=>{const last=monthEnd(ym+'-01');return d>Number(last.slice(8))?last:ym+'-'+two(d)}

function takeDate(s,now,past) {
  let m
  const cut=()=>s=(s.slice(0,m.index)+' '+s.slice(m.index+m[0].length)).replace(/\s+/g,' ').trim()
  const lead='(?:\\b(?:on|by|due|from|starting|before|every)\\s+)?(?:the\\s+)?'
  if(m=s.match(/\b(today|yesterday|tomorrow)\b/))return cut(),[s,add(now,{today:0,yesterday:-1,tomorrow:1}[m[1]])]
  if((m=s.match(new RegExp(lead+'\\b(\\d{1,2})(?:st|nd|rd|th)?(?: of)? '+monthRe+'(?: (20\\d\\d))?\\b')))||
     (m=s.match(new RegExp(lead+'\\b'+monthRe+' (\\d{1,2})(?:st|nd|rd|th)?(?:,? (20\\d\\d))?\\b')))) {
    const first=/^\d/.test(m[1]),d=Number(first?m[1]:m[2]),mo=monthNo(first?m[2]:m[1])
    if(d<1||d>31)return [s,'']
    let y=Number(m[3]||now.slice(0,4)),day=onDay(y+'-'+two(mo),d)
    if(!m[3]&&!past&&day<now)day=onDay(y+1+'-'+two(mo),d)
    if(!m[3]&&past&&day>now)day=onDay(y-1+'-'+two(mo),d)
    return cut(),[s,validDay(day)?day:'']
  }
  if(m=s.match(new RegExp(lead+'\\b(\\d{1,2})(?:st|nd|rd|th)\\b(?: of (?:the|each|every) month)?'))) {
    const d=Number(m[1]);if(d<1||d>31)return [s,'']
    let day=onDay(now.slice(0,7),d)
    if(!past&&day<now)day=onDay(addMonths(now.slice(0,7)+'-01',1).slice(0,7),d)
    if(past&&day>now)day=onDay(addMonths(now.slice(0,7)+'-01',-1).slice(0,7),d)
    return cut(),[s,day]
  }
  if(m=s.match(new RegExp('\\b(?:on|due|next|last)\\s+'+dayRe+'\\b'))) {
    const diff=(dayNo(m[1])-weekday(now)+7)%7
    return cut(),[s,past?add(now,diff?diff-7:0):add(now,diff)]
  }
  if(m=s.match(new RegExp('\\bby (?:the end of )?'+monthRe+'(?: (20\\d\\d))?\\b'))) {
    let y=Number(m[2]||now.slice(0,4)),day=monthEnd(y+'-'+two(monthNo(m[1]))+'-01')
    if(!m[2]&&day<now)day=monthEnd(y+1+day.slice(4,8)+'01')
    return cut(),[s,day]
  }
  return [s,'']
}
const money=/(?:a\$|nz\$|c\$|[£$€])\s?(\d[\d,]*(?:\.\d{1,2})?)(k)?|\b(\d[\d,]*(?:\.\d{1,2})?)(k)?\s*(?:pounds?|quid|dollars?|bucks|euros?)\b|\b(\d[\d,]*(?:\.\d{1,2})?)(k)?\b/
function takeMoney(s) {
  const signed=s.match(/(?:a\$|nz\$|c\$|[£$€])\s?\d[\d,]*(?:\.\d{1,2})?k?/)
  const m=signed?signed[0].match(money):s.match(money)
  if(!m)return [s,0]
  const n=Math.round(Number((m[1]||m[3]||m[5]).replaceAll(',',''))*(m[2]||m[4]||m[6]?1000:1)*100)
  return [s.replace(signed?signed[0]:m[0],' ').replace(/\s+/g,' ').trim(),n>0&&n<=1e11?n:0]
}
const cycles=[[/\b(?:fortnightly|every (?:2|two|other) weeks?|(?:a|per|every) fortnight)\b/,'fortnightly'],[/\b(?:weekly|(?:a|per|every|each) week|pw)\b/,'weekly'],
  [/\b(?:quarterly|every (?:3|three) months|(?:a|per) quarter)\b/,'quarterly'],[/\b(?:monthly|(?:a|per|every|each) month|pm|pcm)\b/,'monthly'],
  [/\b(?:yearly|annual(?:ly)?|(?:a|per|every|each) year|pa)\b/,'yearly'],[/\b(?:one[- ]off|once)\b/,'once']]
function takeCycle(s) {
  for(const [r,f] of cycles)if(r.test(s))return [s.replace(r,' ').replace(/\s+/g,' ').trim(),f]
  return [s,'']
}
function takeDays(s) {
  let m
  if(m=s.match(/\b(?:every ?day|daily|each day)\b/))return [s.replace(m[0],' ').trim(),[0,1,2,3,4,5,6]]
  if(m=s.match(/\b(?:every |on )?weekdays\b/))return [s.replace(m[0],' ').trim(),[0,1,2,3,4]]
  if(m=s.match(/\b(?:every |on |at )?weekends?\b/))return [s.replace(m[0],' ').trim(),[5,6]]
  const r=new RegExp('\\b(?:every |on )?'+dayRe+'(?:\\s*(?:,|and|&)?\\s*'+dayRe+')*\\b')
  if((m=s.match(r))&&(/\bevery /.test(m[0])||(m[0].match(new RegExp(dayRe,'g'))||[]).length>1)) {
    const days=[...new Set([...m[0].matchAll(new RegExp('\\b'+dayRe+'\\b','g'))].map(x=>dayNo(x[1])))].sort()
    return [s.replace(m[0],' ').replace(/\s+/g,' ').trim(),days]
  }
  return [s,null]
}
const tidy=s=>{
  s=s.replace(/^(?:(?:and|for|from|on|of|to|by|the|a|an|my|bill|is|at|with)\b\s*)+/,'').replace(/(?:\s*\b(?:and|for|from|on|of|to|by|bill|is|at|due|costs?|with|into savings|to savings|in savings|savings))+$/,'').replace(/^[\s,.-]+|[\s,.-]+$/g,'').slice(0,55)
  return s?s[0].toUpperCase()+s.slice(1):''
}
const stop=new Set(['a','an','the','my','of','and','i','to','for','on','in','is','it','done','did','do','finished','ticked','tick','complete','completed','went','had','have','today','yesterday','more','another','new'])
const stem=w=>w.replace(/(?:ing|ed|s)$/,'').replace(/(.)\1$/,'$1')
const words=s=>s.toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w&&!stop.has(w)&&!/^\d+[a-z]?$/.test(w)).map(stem)
const same=(a,b)=>a===b||a.length>3&&b.length>3&&(a.startsWith(b)||b.startsWith(a))
const near={gym:'workout',lift:'workout',train:'workout',drank:'drink',ran:'run',walk:'step',step:'walk'}
function best(text,list,name) {
  const w=words(text).flatMap(x=>near[x]?[x,stem(near[x])]:[x])
  let top=null,score=0
  for(const item of list) {
    const hit=words(name(item)).filter(a=>w.some(b=>same(a,b))).length
    if(hit>score){score=hit;top=item}
  }
  return top
}
export function understand(raw,{now,habits=[],due=[],skips=[]}) {
  let s=raw.toLowerCase().replace(/[’']/g,"'").replace(/[.!?]+$/,'').replace(/\s+/g,' ').trim()
  if(s.length<2)return null
  let m,date,n,rest
  if(m=s.match(/^(?:i )?(?:skip(?:ped)?|didn't (?:buy|get|have)|said no to|no)\b/)) {
    [rest,date]=takeDate(s.slice(m[0].length).trim(),now,true);[rest,n]=takeMoney(rest)
    const known=best(rest,skips,x=>x.title)
    const title=tidy(rest)||known?.title
    if(!n&&known)n=known.amount
    return n&&title&&(!date||date<=now)?{kind:'skip',title:title.replace(/^(?:buying|a|an|the) /i,''),amount:n,date:date||now}:null
  }
  if(m=s.match(/^(?:i )?(?:paid|pay)\b/)) {
    [rest,date]=takeDate(s.slice(m[0].length).trim(),now,true);[rest,n]=takeMoney(rest)
    const row=best(rest,due,r=>r.bill.title)
    return row?{kind:'paid',bill:row.bill.id,due:row.due,title:row.bill.title,amount:n||row.amount,date:date&&date<=now?date:now}:null
  }
  if(m=s.match(/^(?:i )?(?:withdr[ae]w|took out|take out|taken out|spent)\b/)) {
    [rest,date]=takeDate(s.slice(m[0].length).trim(),now,true);[rest,n]=takeMoney(rest)
    return n?{kind:'withdraw',amount:n,note:tidy(rest),date:date&&date<=now?date:now}:null
  }
  if(m=s.match(/^(?:i )?(?:sav(?:ed|e|ing)|deposit(?:ed)?|bank(?:ed)?|put(?: away| aside| in)?|stash(?:ed)?|add(?:ed)?)\b/)) {
    [rest,date]=takeDate(s.slice(m[0].length).trim(),now,true);[rest,n]=takeMoney(rest)
    rest=rest.replace(/\b(?:away|aside|to savings|into savings|in savings)\b/g,' ').trim()
    if(n)return {kind:'deposit',amount:n,note:tidy(rest),date:date&&date<=now?date:now}
  }
  if(m=s.match(/^(?:new |set a |my )?goal(?: is)?(?: to)?\b:?/)) {
    [rest,date]=takeDate(s.slice(m[0].length).trim(),now,false)
    const q=rest.match(/\b(\d[\d,]*(?:\.\d+)?)(k)?\s*([a-z]+)?/)
    const title=tidy(rest)
    return title?{kind:'goal',title,target:q?Number(q[1].replaceAll(',',''))*(q[2]?1000:1)||1:1,unit:q?.[3]&&!['by','in'].includes(q[3])?q[3].slice(0,24):'',due:date}:null
  }
  const habitWord=s.match(/^(?:new |add a? ?|start a? ?)?habit(?: of)?\b:?/)
  if(habitWord)s=s.slice(habitWord[0].length).trim()
  const [noDays,days]=takeDays(s), sign=/[£$€]|\b(?:bill|quid|pounds?|dollars?)\b/.test(s)
  const [noCycle,freq]=takeCycle(s)
  if(habitWord||days&&!sign&&!/^(?:done|did|finished)\b/.test(s)) {
    const q=noDays.match(/\b(\d[\d,]*)(k)?\s+([a-z]+)/)
    const count=q?Number(q[1].replaceAll(',',''))*(q[2]?1000:1):0
    const title=tidy(noDays)
    return title?{kind:'habit',title,days:days||[0,1,2,3,4,5,6],count:count>1&&count<=1e6?count:0,unit:count>1?q[3].slice(0,24):''}:null
  }
  if(freq||/\bbill\b|\bdue\b/.test(s)) {
    [rest,date]=takeDate(noCycle,now,false);[rest,n]=takeMoney(rest)
    const title=tidy(rest)
    if(n&&title)return {kind:'bill',title,amount:n,freq:freq||'monthly',start:date||now,dated:!!date}
  }
  const q=s.match(/\b(\d[\d,]*)(k)?\b/), [plain,when]=takeDate(s,now,true)
  const habit=best(plain,habits,h=>h.title+' '+(h.unit||''))
  if(habit)return {kind:'done',id:habit.id,title:habit.title,by:habit.count&&q?Number(q[1].replaceAll(',',''))*(q[2]?1000:1):0,date:when&&when<=now?when:now}
  ;[rest,n]=takeMoney(s)
  if(n&&!words(rest).length)return {kind:'deposit',amount:n,note:'',date:now}
  return null
}
