import assert from 'node:assert/strict'
import test from 'node:test'
import {fresh,forecast,balance,add,addMonths,occurrences,validate,payments,weekday,
  streak,daily,progress,percent,validDay} from '../model.js'
const now='2028-02-01'
const plan={id:'pay',freq:'weekly',start:'2028-02-02',end:'2028-03-01',amount:12345,alt:20000}
const account=()=>({...fresh(now),opening:100000,plans:[plan]})
const deposit=(amount,ref='')=>({id:'e',date:now,amount,note:'',ref})
test('alternating Wednesdays include both boundaries and preserve pennies',()=>{
  const f=forecast(account(),now,'2028-03-01')
  assert.equal(f.rows.length,5)
  assert.equal(f.current,100000)
  assert.equal(f.total,177035)
  assert.equal(f.at('2028-02-01'),100000)
  assert.equal(f.at('2028-02-02'),112345)
  assert.equal(f.at('2028-02-08'),112345)
  assert.equal(f.at('2028-02-09'),132345)
  assert.equal(f.at('2028-02-29'),164690)
  assert.equal(f.at('2028-04-01'),177035)
  assert.ok(f.rows.every(p=>weekday(p.day)===2))
})
test('late or unlogged payments do not inflate actual balance',()=>{
  const f=forecast(account(),'2028-02-09','2028-02-29')
  assert.equal(f.rows[0].amount,20000)
  assert.equal(f.current,100000)
  assert.equal(f.total,152345)
  assert.equal(f.at('2028-02-09'),120000)
})
test('early deposit replaces its plan even at a different amount',()=>{
  const a=account()
  a.entries=[deposit(15000,'pay:2028-02-02')]
  assert.equal(balance(a),115000)
  assert.equal(forecast(a,now,'2028-03-01').total,179690)
  assert.equal(forecast(a,now,'2028-02-02').total,115000)
  a.entries[0].amount=0
  assert.equal(forecast(a,now,'2028-02-02').total,100000)
})
test('withdrawals and extra deposits move forecasts and savings goals',()=>{
  const a=account()
  a.entries=[deposit(-2045),{...deposit(5),id:'x'}]
  assert.equal(forecast(a,now,now).current,97960)
  assert.equal(progress(a,a.goals[0]),97960)
  assert.equal(validate(a,now),true)
  a.entries[0].amount=-200000
  assert.equal(validate(a,now),false)
})
test('fortnightly and one-off deposits work together on the same day',()=>{
  const a=account()
  a.plans[0]={...plan,freq:'fortnightly'}
  a.plans.push({...plan,id:'bonus',freq:'once',amount:35000})
  const f=forecast(a,now,'2028-04-30')
  assert.equal(f.rows.length,4)
  assert.equal(f.at('2028-02-02'),147345)
  assert.equal(f.total,179690)
})
test('two consecutive payment schedules stop on the last configured date',()=>{
  const a=account()
  a.plans.push({...plan,id:'p2',amount:9000,alt:null,start:'2028-03-08',end:'2028-03-29'})
  const f=forecast(a,now,'2029-03-01')
  assert.equal(f.rows.length,9)
  assert.equal(f.at('2028-03-08'),186035)
  assert.equal(f.total,213035)
  assert.deepEqual(payments(a,'2028-03-30','2028-04-28'),[])
})
test('monthly dates clamp to the month and return to the original anchor',()=>{
  const p={...plan,freq:'monthly',start:'2028-01-31',end:'2028-04-30'}
  assert.deepEqual(occurrences(p,p.start,p.end).map(p=>p.day),['2028-01-31','2028-02-29','2028-03-31','2028-04-30'])
  assert.equal(addMonths('2028-02-29',12),'2029-02-28')
  assert.equal(add('2028-12-31',1),'2029-01-01')
  assert.ok(!validDay('2027-02-29'))
})
test('scheduled days, streaks, a rest day, a missed day, and linked goals',()=>{
  const a=account(),h=a.habits[0]
  h.days=[2,4]
  h.done=['2028-02-02','2028-02-04']
  assert.equal(daily(a,'2028-02-02').count,1)
  assert.equal(daily(a,'2028-02-05').list.length,3)
  assert.equal(streak(h,'2028-02-09'),2)
  assert.equal(streak(h,'2028-02-10'),0)
  assert.equal(progress(a,a.goals[1]),2)
  assert.equal(percent(12,12),100)
  assert.equal(percent(10,0),0)
})
test('backup round trips and rejects corrupt dates, injected IDs and duplicate claims',()=>{
  const a=account()
  assert.ok(validate(JSON.parse(JSON.stringify(a)),now))
  assert.equal(validate({...a,until:'2028-02-32'},now),false)
  assert.equal(validate({...a,plans:[{...plan,id:'bad<'}]},now),false)
  const e=deposit(100,'pay:2028-02-02')
  assert.equal(validate({...a,entries:[e,{...e,id:'other'}]},now),false)
  assert.equal(validate({...a,entries:[{...e,amount:1.75}]},now),false)
})


import {billDates,billRows,billStats,markBill,migrate,monthEnd} from '../model.js'
const bill={id:'b1',title:'Gym',start:'2028-01-31',end:'',freq:'monthly',category:'Fitness',
  autopay:false,amount:1499,currency:'GBP',note:'',paid:[]}
test('monthly bills clamp to leap day and return to the 31st',()=>{
  assert.deepEqual(billDates(bill,now,'2028-03-31'),['2028-02-29','2028-03-31'])
  assert.equal(monthEnd(now),'2028-02-29')
  assert.equal(monthEnd('2027-02-07'),'2027-02-28')
})
test('weekly, fortnightly and one-off bills only appear on due dates',()=>{
  assert.equal(billDates({...bill,freq:'weekly'},now,monthEnd(now)).length,4)
  assert.deepEqual(billDates({...bill,freq:'fortnightly'},now,monthEnd(now)),['2028-02-14','2028-02-28'])
  assert.deepEqual(billDates({...bill,freq:'once'},now,monthEnd(now)),[])
  assert.deepEqual(billDates({...bill,freq:'once'},'2028-01-01',monthEnd(now)),['2028-01-31'])
})
test('quarterly and annual bills follow end dates inclusive',()=>{
  assert.deepEqual(billDates({...bill,freq:'quarterly',end:'2028-07-31'},now,'2029-04-30'),['2028-04-30','2028-07-31'])
  assert.deepEqual(billDates({...bill,freq:'yearly',start:'2028-02-29'},'2029-01-01','2030-12-31'),['2029-02-28','2030-02-28'])
})
test('payment history keeps actual costs and is separate from savings',()=>{
  const a=account()
  const b=structuredClone(bill);a.bills=[b]
  const before=forecast(a,now,a.until)
  markBill(b,'2028-02-29',now,1200)
  b.amount=1600
  const rows=billRows(a.bills,now,'2028-03-31')
  assert.equal(rows[0].amount,1200)
  assert.equal(rows[1].amount,1600)
  assert.deepEqual(billStats(rows),[{currency:'GBP',total:2800,paid:1200,count:2,cleared:1}])
  assert.equal(forecast(a,now,a.until).total,before.total)
  assert.equal(validate(a,now),true)
  markBill(b,'2028-02-29','')
  assert.equal(b.paid.length,0)
})
test('currency totals are separate for overlapping bills',()=>{
  const other={...bill,id:'b2',currency:'AUD',amount:9900}
  const rows=billRows([bill,other],now,monthEnd(now))
  assert.deepEqual(billStats(rows).map(g=>[g.currency,g.total]),[['GBP',1499],['AUD',9900]])
})
test('old backups migrate without losses and invalid bill data is rejected',()=>{
  const a=account()
  delete a.bills
  assert.ok(validate(migrate(a),now))
  assert.equal(a.opening,100000)
  assert.deepEqual(a.bills,[])
  a.bills=[{...bill,currency:'BAD'}]
  assert.equal(validate(a,now),false)
  a.bills=[{...bill,paid:[{due:'2028-02-20',on:now,amount:1100}]}]
  assert.equal(validate(a,now),false)
})
