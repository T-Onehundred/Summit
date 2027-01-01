import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {fresh,validate,migrate,add,addMonths,streak,bestStreak,habitRate,scheduled,bump,countOn,restDay,setPaused,paused,
  weekStats,daily,reaching,campsPassed,pastBalances,pots,unpotted,pace,payPeriod,budget,billCosts,billIcon,guessCategory,balance} from '../model.js'
import {icons as lines} from '../icons.js'
import {solid} from '../icons-solid.js'
const icons={...solid,...lines}
import * as model from '../model.js'
import {ticks} from '../chart.js'
import {rule,buildCalendar} from '../calendar.js'
import {fingerprint} from '../tools/stamp.js'
import {BUILD} from '../version.js'
const now='2028-02-01'
const plan={id:'pay',freq:'weekly',start:'2028-02-02',end:'2028-12-27',amount:10000,alt:null}
const account=()=>({...fresh(now),opening:100000,plans:[{...plan}]})
const entry=(id,date,amount,ref='')=>({id,date,amount,note:'',ref})
const bill={id:'b1',title:'Rent',start:'2028-01-31',end:'',freq:'monthly',category:'Rent or mortgage',autopay:false,amount:80000,currency:'GBP',note:'',paid:[]}

test('flying west never locks the tracker',()=>{
  const a=account(), ahead=add(now,1)
  a.habits[0].done=[ahead]
  a.entries=[entry('e',ahead,500)]
  a.bills=[{...bill,paid:[{due:'2028-01-31',on:ahead,amount:80000}]}]
  assert.ok(validate(a,now))
  a.entries[0].date=add(now,3)
  assert.equal(validate(a,now),false)
})
test('version 1 data opens unchanged and gains the new fields',()=>{
  const old=account()
  delete old.income;delete old.bills
  for(const h of old.habits){delete h.off;delete h.count;delete h.unit;delete h.log}
  const before=JSON.parse(JSON.stringify(old)), next=migrate(structuredClone(old))
  assert.ok(validate(next,now))
  assert.equal(next.income,null)
  assert.deepEqual(next.habits,before.habits)
  assert.deepEqual(next.goals,before.goals)
})
test('a day off or a pause keeps a streak alive',()=>{
  const h={...fresh(now).habits[0],start:'2028-01-20',done:['2028-01-28','2028-01-29','2028-01-31','2028-02-01']}
  assert.equal(streak(h,now),2)
  restDay(h,'2028-01-30',true)
  assert.equal(streak(h,now),4)
  assert.equal(bestStreak(h,now),4)
  assert.equal(scheduled(h,'2028-01-30'),false)
  restDay(h,'2028-01-30',false)
  assert.equal(streak(h,now),2)
  setPaused(h,now,true)
  assert.ok(paused(h,'2028-03-01'))
  setPaused(h,'2028-02-10',false)
  assert.deepEqual(h.off,[{from:now,to:'2028-02-09'}])
  assert.equal(scheduled(h,'2028-02-09'),false)
  assert.equal(scheduled(h,'2028-02-10'),true)
  setPaused(h,'2028-02-10',true);setPaused(h,'2028-02-10',false)
  assert.equal(h.off.length,1)
  assert.ok(validate({...account(),habits:[h],goals:[]},'2028-02-10'))
})
test('counted habits finish at their number, and go back below it',()=>{
  const h={...fresh(now).habits[1]}
  h.done=[];h.log={}
  for(let i=0;i<7;i++)bump(h,now,1)
  assert.equal(countOn(h,now),7)
  assert.deepEqual(h.done,[])
  bump(h,now,1)
  assert.deepEqual(h.done,[now])
  bump(h,now,-1)
  assert.deepEqual(h.done,[])
  bump(h,now,-50)
  assert.deepEqual(h.log,{})
  // Days ticked before counting was switched on still count in full.
  h.done=['2028-01-31']
  assert.equal(countOn(h,'2028-01-31'),8)
})
test('completion rate leaves today out until it is done',()=>{
  const h={...fresh('2028-01-30').habits[0],done:['2028-01-30']}
  assert.deepEqual(habitRate(h,now),{done:1,due:2})
  h.done.push(now)
  assert.deepEqual(habitRate(h,now),{done:2,due:3})
})
test('a week adds up habits, savings and bills',()=>{
  const a={...fresh('2028-01-31'),opening:0}
  a.habits=a.habits.slice(0,1);a.habits[0].done=['2028-01-31']
  a.entries=[entry('a','2028-01-31',5000),entry('b','2028-01-30',900)]
  a.bills=[{...bill,paid:[{due:'2028-01-31',on:now,amount:80000}]}]
  const w=weekStats(a,'2028-01-31',now)
  assert.deepEqual([w.done,w.due,w.perfect,w.saved,w.bills],[1,2,1,5000,1])
  assert.equal(daily(a,now).list.length,1)
})
test('the climb knows when each camp was reached or will be',()=>{
  const a=account()
  a.goals[0].target=200000
  a.entries=[entry('a','2028-01-10',20000)]
  const when=reaching(a,now)
  assert.deepEqual(when(100000),{on:'',by:'',done:true})
  assert.deepEqual(when(120000),{on:'2028-01-10',by:'',done:true})
  assert.deepEqual(when(130000),{on:'',by:'2028-02-02',done:false})
  assert.equal(when(200000).by,'2028-03-22')
  assert.equal(reaching(a,now,10000)(200000).by,'2028-02-23')
  assert.equal(when(9999999).by,'')
  assert.equal(campsPassed(a,a.goals[0]),2)
  // Spending back below a camp un-reaches it.
  a.entries.push(entry('b','2028-01-20',-15000),entry('c','2028-01-25',16000))
  assert.equal(reaching(a,now)(120000).on,'2028-01-25')
})
test('past balances end on today’s balance',()=>{
  const a=account()
  a.entries=[entry('a','2028-01-05',1000),entry('b','2028-01-20',2000),entry('c','2028-01-20',-500)]
  const p=pastBalances(a,'2028-01-10',now)
  assert.deepEqual(p,[{day:'2028-01-10',value:101000},{day:'2028-01-20',value:102500},{day:now,value:102500}])
  assert.equal(p.at(-1).value,balance(a))
})
test('pots divide savings without changing them',()=>{
  const a=account()
  a.goals.push({id:'p',title:'Trip',icon:'Plane',kind:'pot',target:50000,unit:'',value:30000,habit:'',due:'2028-03-28'})
  assert.ok(validate(a,now))
  assert.equal(pots(a).length,1)
  assert.equal(unpotted(a),70000)
  assert.equal(balance(a),100000)
  assert.equal(Math.round(pace(a,a.goals.at(-1),now).weekly),2456)
  a.entries=[entry('w',now,-90000)]
  assert.ok(validate(a,now),'spending is never blocked by a pot')
  assert.equal(unpotted(a),-20000)
  a.goals.at(-1).value=10.5
  assert.equal(validate(a,now),false)
})
test('payday covers the days up to the next one, and real deposits replace planned',()=>{
  const a=account()
  a.income={amount:200000,freq:'monthly',start:'2027-10-31'}
  a.bills=[{...bill,start:'2028-01-15'},{...bill,id:'b2',start:'2028-02-29',amount:5000},{...bill,id:'b3',start:'2028-02-10',currency:'AUD'}]
  assert.deepEqual(payPeriod(a.income,now),{from:'2028-01-31',to:'2028-02-29'})
  a.entries=[entry('e',now,12000,'pay:2028-02-02')]
  const b=budget(a,now)
  assert.equal(b.bills,80000)
  assert.equal(b.savings,42000)
  assert.equal(b.left,78000)
  assert.equal(b.days,29)
  assert.ok(b.others)
  a.income.start='2028-02-25'
  const soon=budget(a,now)
  assert.ok(soon.waiting)
  assert.equal(soon.from,'2028-02-25')
  assert.ok(validate(a,now))
  assert.equal(validate({...a,income:{amount:0,freq:'monthly',start:now}},now),false)
  assert.equal(validate({...a,income:{amount:5,freq:'yearly',start:now}},now),false)
})
test('yearly cost skips one-off and ended bills',()=>{
  const [g]=billCosts([bill,{...bill,id:'w',freq:'weekly',amount:1000},{...bill,id:'o',freq:'once'},{...bill,id:'x',end:'2028-01-31'}],now)
  assert.equal(g.year,80000*12+52000)
  assert.equal(g.items.length,2)
})
test('every icon the app can name exists',()=>{
  for(const i of [...model.iconList,...Object.values(model.billCategories)])assert.ok(icons[i],i)
  const app=readFileSync(new URL('../app.js',import.meta.url),'utf8')
  for(const [,n] of app.matchAll(/(?:icon|tile)\('([A-Za-z0-9]+)'/g))assert.ok(icons[n],n)
  for(const t of ['Netflix','Spotify','Xbox','iCloud','PureGym','Council tax','Car insurance','Water','Gas','Octopus Energy','Broadband','EE mobile','Petrol','Car finance','Train pass','Flights','Rent','Credit card','Food shop','Dentist','Vet','School fees','Charity','Something'])
    assert.ok(icons[billIcon({title:t,category:'Other'})],t)
  assert.equal(billIcon({title:'Car insurance',category:'Other'}),'Car')
  assert.equal(billIcon({title:'Personal trainer',category:'Fitness'}),'Dumbbell')
  assert.equal(billIcon({title:'Parents',category:'Other'}),'ReceiptText')
  assert.equal(guessCategory('Broadband'),'Internet')
})
test('chart scales use round numbers',()=>{
  assert.deepEqual(ticks(88000,760000),[250000,500000,750000])
  for(const [a,b] of [[0,100],[1234,98765],[5,7],[1e6,1e9]]){const t=ticks(a,b);assert.ok(t.length>=1&&t.length<=5,a+' '+b+' '+t)}
})
test('calendar rules fall back to the last day of short months',()=>{
  assert.equal(rule('2028-01-31','monthly'),'FREQ=MONTHLY;INTERVAL=1;BYMONTHDAY=28,29,30,31;BYSETPOS=-1')
  assert.equal(rule('2028-01-15','quarterly','2029-01-15'),'FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=15;UNTIL=20290115')
  assert.equal(rule('2028-02-02','fortnightly'),'FREQ=WEEKLY;INTERVAL=2;BYDAY=WE')
  assert.equal(rule('2028-01-15','once'),'')
})
test('calendar file is well formed, private when asked, and skips what is paid',()=>{
  const a=account()
  a.bills=[{...bill,title:'Rent, flat; 2',note:'line\nbreak',paid:[{due:'2028-02-29',on:now,amount:80000}]},{...bill,id:'gone',freq:'once',start:'2028-01-01'}]
  const made=buildCalendar(a,now,{checkin:'20:30',lead:1,stamp:'20280201T000000Z',amount:n=>'£'+n/100})
  assert.equal(made.count,3)
  assert.match(made.text,/DTSTART;VALUE=DATE:20280331/)
  assert.match(made.text,/SUMMARY:Rent\\, flat\\; 2 is due/)
  assert.match(made.text,/TRIGGER:-PT15H/)
  assert.match(made.text,/DTSTART:20280201T203000/)
  assert.ok(made.text.split('\r\n').every(l=>new TextEncoder().encode(l).length<=75))
  assert.equal(made.text.match(/BEGIN:/g).length,made.text.match(/END:/g).length)
  assert.ok(!buildCalendar(a,now,{stamp:'x',amount:()=>''}).text.includes('£'))
})
test('addMonths keeps its anchor for a payday on the 31st',()=>assert.equal(addMonths('2027-10-31',4),'2028-02-29'))
test('the build stamp matches the files (run `npm run stamp`)',()=>{
  assert.equal(BUILD,fingerprint())
  assert.ok(readFileSync(new URL('../sw.js',import.meta.url),'utf8').includes(`const build = '${BUILD}'`))
})
