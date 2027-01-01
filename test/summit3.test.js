import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {fresh,validate,migrate,add,spreadsheet,skipIcons,iconList,billCategories} from '../model.js'
import {solid} from '../icons-solid.js'
import {icons} from '../icons.js'
import {patches,patch,standing,earned,perfectDays} from '../patches.js'
import {understand} from '../phrases.js'
import {moonPhase,skyAt} from '../climb.js'
const now='2027-01-14'
const base=()=>migrate({...fresh(now),opening:0,setup:true})
const entry=(id,date,amount,more={})=>({id,date,amount,note:'',ref:'',...more})
const ctx={now,habits:[{id:'h0',title:'Workout'},{id:'h1',title:'Drink 2L of water',count:8,unit:'glasses'},{id:'h2',title:'Read 10 pages'}],
  due:[{bill:{id:'r',title:'Rent'},due:'2027-01-17',amount:78000},{bill:{id:'e',title:'Electricity'},due:'2027-01-13',amount:6450}],skips:[{title:'Coffee',amount:400}]}
const hear=t=>understand(t,ctx)

test('typed money lands as deposits, withdrawals and skips',()=>{
  assert.deepEqual(hear('Saved £50 from selling my bike yesterday'),{kind:'deposit',amount:5000,note:'Selling my bike',date:'2027-01-13'})
  assert.equal(hear('put away 1,250.50').amount,125050)
  assert.equal(hear('saved 1.5k').amount,150000)
  assert.equal(hear('£20').amount,2000)
  assert.equal(hear('spent 80 on shoes').kind,'withdraw')
  assert.deepEqual(hear('skipped coffee'),{kind:'skip',title:'Coffee',amount:400,date:now})
  assert.equal(hear('skipped sushi'),null,'no price, no guess')
  assert.equal(hear('saved 50 tomorrow').date,now,'never in the future')
})
test('typed bills read the amount, the cycle and the day',()=>{
  assert.deepEqual(hear('rent 780 monthly on the 17th'),{kind:'bill',title:'Rent',amount:78000,freq:'monthly',start:'2027-01-17',dated:true})
  assert.equal(hear('netflix 10.99 a month on the 12th').start,'2027-02-12','a day already gone means next month')
  assert.equal(hear('phone bill 22 due on the 31st').start,'2027-01-31')
  assert.equal(hear('car insurance 480 yearly 3 march').freq,'yearly')
  assert.equal(hear('window cleaner 12 every 2 weeks').freq,'fortnightly')
  assert.deepEqual([hear('paid electricity 61.20').due,hear('paid electricity 61.20').amount],['2027-01-13',6120])
  assert.equal(hear('paid the piper'),null)
  assert.equal(understand('gym bill 30 on the 31st',{...ctx,now:'2027-02-10'}).start,'2027-02-28')
})
test('typed habits and goals',()=>{
  assert.deepEqual([hear('gym done').id,hear('drank 3 glasses').by,hear('read done yesterday').date],['h0',3,'2027-01-13'])
  assert.deepEqual(hear('run mon wed fri').days,[0,2,4])
  assert.deepEqual([hear('meditate 10 minutes daily').count,hear('meditate 10 minutes daily').unit],[10,'minutes'])
  const g=hear('goal read 12 books by december')
  assert.deepEqual([g.title,g.target,g.unit,g.due],['Read 12 books',12,'books','2027-12-31'])
  for(const t of ['hello there','no','','  ','<script>','saved','monthly','on the 99th'])assert.equal(hear(t),null,t)
})
test('typing never makes something the tracker would refuse',()=>{
  for(const t of ['saved 99999999999','rent 99999999999 monthly','goal x','habit '+'a'.repeat(200),'skipped '+'b'.repeat(90)+' 5']) {
    const u=hear(t)
    if(u)assert.ok(!u.title||u.title.length<=55,t),assert.ok(!u.amount||u.amount<=1e11,t)
  }
})
test('patches are only given for things that happened, on the day they happened',()=>{
  const a=base()
  assert.deepEqual(earned(a,now),{})
  a.habits=a.habits.slice(0,1);a.habits[0].start=add(now,-9)
  a.habits[0].done=[9,8,6,5,4,3,2,1,0].map(n=>add(now,-n))
  const got=earned(a,now)
  assert.equal(got.first,add(now,-9))
  assert.equal(got.seven,now,'the missed day restarts the run')
  assert.equal(got.rope,undefined)
  a.habits[0].done=a.habits[0].done.filter(d=>d!==now)
  assert.equal(earned(a,now).seven,undefined)
  assert.equal(standing(a,now).seven.have,6)
})
test('camp patches follow the savings target, and skips and deposits are counted apart',()=>{
  const a=base();a.goals[0].target=100000
  a.entries=[entry('a',add(now,-20),30000),entry('b',add(now,-3),25000),...Array.from({length:10},(_,i)=>entry('s'+i,add(now,-i),400,{skip:true}))]
  const got=earned(a,now)
  assert.equal(got.camp1,add(now,-20));assert.equal(got.camp2,add(now,-3));assert.equal(got.camp3,undefined)
  assert.equal(got.flask,now);assert.equal(got.mule,undefined)
  assert.equal(standing(a,now).mule.have,2)
  assert.ok(validate(a,now))
  a.entries[0].skip='yes';assert.equal(validate(a,now),false)
})
test('a month of bills needs three or more, all paid',()=>{
  const a=base(),bill=(id,day,paid)=>({id,title:id,start:day,end:'',freq:'monthly',category:'Other',autopay:false,amount:100,currency:'GBP',note:'',paid:paid?[{due:day,on:day,amount:100}]:[]})
  a.bills=[bill('a','2027-01-02',1),bill('b','2027-01-05',1)]
  assert.equal(earned(a,now).bridge,undefined)
  a.bills.push(bill('c','2027-01-09',0));assert.equal(earned(a,now).bridge,undefined)
  a.bills[2]=bill('c','2027-01-09',1);assert.equal(earned(a,now).bridge,'2027-01-09')
})
test('perfect days skip days with nothing due',()=>{
  const a=base();a.habits=a.habits.slice(0,1)
  a.habits[0].start='2027-01-08';a.habits[0].days=[0,1,2,3,4];a.habits[0].done=['2027-01-08','2027-01-11']
  assert.deepEqual(perfectDays(a,'',now),['2027-01-08','2027-01-11'])
})
test('every patch can be drawn, earned or not, with its own ids',()=>{
  assert.equal(patches.length,14)
  for(const p of patches) {
    const a=patch(p.id,90),b=patch(p.id,90)
    assert.ok(!/undefined|NaN/.test(a+patch(p.id,90,false)),p.id)
    assert.notEqual(a.match(/clipPath id="(\w+)"/)[1],b.match(/clipPath id="(\w+)"/)[1])
    assert.ok(Object.hasOwn(standing(base(),now),p.id),p.id)
  }
})
test('old data opens with the new extras, and bad extras are refused',()=>{
  const old={...fresh(now),version:1};delete old.skips;delete old.patches
  const next=migrate(structuredClone(old))
  assert.equal(next.skips.length,3);assert.ok(validate(next,now))
  assert.equal(validate({...next,patches:{first:'2027-02-30'}},now),false)
  assert.equal(validate({...next,patches:{'<b>':now}},now),false)
  assert.equal(validate({...next,skips:[{id:'x',title:'X',icon:'Nope',amount:100}]},now),false)
  assert.equal(validate({...next,skips:[{id:'x',title:'X',icon:'Coffee',amount:0}]},now),false)
})
test('spreadsheets hold every row and defuse formulas',()=>{
  const a=base()
  a.entries=[entry('a',now,5000,{note:'=HYPERLINK("http://x")'}),entry('b',now,-1250,{note:'Shoes, "red"'})]
  a.habits[0].done=[now]
  const csv=spreadsheet(a)
  assert.ok(csv.includes(`"'=HYPERLINK(""http://x"")"`))
  assert.ok(csv.includes('"Shoes, ""red""",-12.5,GBP'))
  assert.equal(csv.trim().split('\r\n').length,4)
})
test('the moon matches known dates',()=>{
  const near=(iso,want)=>{const p=moonPhase(Date.parse(iso)),d=Math.abs(p-want);assert.ok(Math.min(d,1-d)<.035,iso+' '+p)}
  near('2026-08-12T17:37:00Z',0);near('2026-03-03T11:38:00Z',.5);near('2027-02-06T15:56:00Z',0);near('2027-02-20T23:24:00Z',.5)
  assert.deepEqual([4,5,7,8,16,17,19,20].map(skyAt),['night','dawn','dawn','day','day','dusk','dusk','night'])
})
test('every picture the app names has a solid version',()=>{
  const app=readFileSync(new URL('../app.js',import.meta.url),'utf8')
  for(const n of [...iconList,...skipIcons,...Object.values(billCategories)])assert.ok(solid[n],n)
  for(const [,n] of app.matchAll(/(?:glyph|flip|row)\((?:'[a-z]+',)?'([A-Z][A-Za-z0-9]+)'/g))assert.ok(solid[n],n)
  for(const [,n] of app.matchAll(/[^a-z]icon\('([A-Z][A-Za-z0-9]+)'/g))assert.ok(icons[n],n)
})
