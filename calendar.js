import {add,weekday,billDates,occurrences} from './model.js'

// Builds a calendar file. A web app on an iPhone can't ring at a set time by
// itself, but the phone's own Calendar can, with Summit closed and offline.
const compact=d=>d.replaceAll('-','')
const text=s=>String(s).replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n')
function fold(line) {
  const bytes=new TextEncoder(), out=[]
  let part='',size=0
  for(const ch of line) {
    const n=bytes.encode(ch).length
    if(size+n>73){out.push(part);part=' ';size=1}
    part+=ch;size+=n
  }
  return [...out,part].join('\r\n')
}
const names=['MO','TU','WE','TH','FR','SA','SU']
// Dates that don't exist in every month fall back to the month's last day,
// exactly as Summit shows them.
export function rule(start,freq,end='') {
  const day=Number(start.slice(8)), until=end?';UNTIL='+compact(end):''
  const late=day>28?';BYMONTHDAY='+Array.from({length:day-27},(_,i)=>28+i).join()+';BYSETPOS=-1':';BYMONTHDAY='+day
  if(freq==='weekly'||freq==='fortnightly')return 'FREQ=WEEKLY;INTERVAL='+(freq==='weekly'?1:2)+';BYDAY='+names[weekday(start)]+until
  if(freq==='monthly'||freq==='quarterly')return 'FREQ=MONTHLY;INTERVAL='+(freq==='monthly'?1:3)+late+until
  if(freq==='yearly')return 'FREQ=YEARLY;BYMONTH='+Number(start.slice(5,7))+(start.slice(5)==='02-29'?';BYMONTHDAY=28,29;BYSETPOS=-1':';BYMONTHDAY='+day)+until
  return ''
}
export function buildCalendar(data,now,{bills=true,deposits=true,checkin='',lead=0,stamp,amount}) {
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Summit//Daily tracker//EN','CALSCALE:GREGORIAN','X-WR-CALNAME:Summit']
  let count=0
  const event=(id,title,note,body,trigger)=>{
    count++
    lines.push('BEGIN:VEVENT','UID:summit-'+id+'@summit.local','DTSTAMP:'+stamp,...body,'SUMMARY:'+text(title),
      ...(note?['DESCRIPTION:'+text(note)]:[]),'TRANSP:TRANSPARENT',
      'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+text(title),'TRIGGER:'+trigger,'END:VALARM','END:VEVENT')
  }
  // All-day events. Nine in the morning on the day, or that many days before.
  const at9=lead?'-PT'+(24*lead-9)+'H':'PT9H'
  const allDay=(d,r)=>['DTSTART;VALUE=DATE:'+compact(d),'DTEND;VALUE=DATE:'+compact(add(d,1)),...(r?['RRULE:'+r]:[])]
  if(bills)for(const b of data.bills) {
    const paid=new Set(b.paid.map(p=>p.due))
    const next=billDates(b,now,b.freq==='once'?'2199-12-31':add(now,800)).find(d=>!paid.has(d))
    if(!next)continue
    // The rule keeps the bill's own day of the month, even when next is a short month.
    let r=rule(b.start,b.freq,b.end)
    event('bill-'+b.id,b.title+(b.autopay?' goes out':' is due'),[amount(b.amount,b.currency),b.note].filter(Boolean).join('. '),allDay(next,r),at9)
  }
  if(deposits)for(const p of data.plans) {
    const logged=new Set(data.entries.map(e=>e.ref))
    const next=occurrences(p,now,p.end).find(o=>!logged.has(o.ref))
    if(!next)continue
    event('plan-'+p.id,'Savings deposit',[amount(p.amount,data.currency),p.alt?amount(p.alt,data.currency):''].filter(Boolean).join(' or '),
      allDay(next.day,p.freq==='once'?'':rule(p.start,p.freq,p.end)),at9)
  }
  if(/^\d\d:\d\d$/.test(checkin)) {
    const t='T'+checkin.replace(':','')+'00'
    event('checkin','Summit check-in','Tick off today’s habits.',['DTSTART:'+compact(now)+t,'DURATION:PT5M','RRULE:FREQ=DAILY'],'PT0S')
  }
  lines.push('END:VCALENDAR')
  return {count,text:lines.map(fold).join('\r\n')+'\r\n'}
}
