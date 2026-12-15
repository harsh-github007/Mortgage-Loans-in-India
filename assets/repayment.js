import { $, val, field, select, line, metrics, describe, notes, table, monthsLabel, short } from './ui.js';
import { inr, schedule, summarise, yearly } from './loan.js';
import { targetPayment, rateSensitivity } from './strategies.js';

const money=n=>Number(n.toFixed(2));
const time=n=>n===0?'0 months':monthsLabel(n);
const pct=n=>+n.toFixed(2)+'%';
const prepDefaults=months=>({lump:500000,lumpMonth:Math.max(1,Math.min(36,Math.floor(months/2)))});

export function repaymentFields(page,months,P) {
  const {lump,lumpMonth}=prepDefaults(months);
  if(page==='prepay') return `<div class="controls">
    ${field('lump','One-time payment',Math.min(lump,Math.round(P/10)),0,1e9,'₹')}
    ${field('lumpMonth','Payment month',lumpMonth,1,months,'',1)}
    ${field('extra','Extra each month',0,0,1e8,'₹')}
    ${select('mode','After prepayment',[['tenure','Keep EMI'],['emi','Reduce EMI']],'tenure')}
    ${field('target','Pay off by month',Math.floor(months*.75),1,months,'',1)}
  </div>`;
  if(page==='rates') return `<div class="controls">
    ${field('after','EMIs already paid',Math.min(12,months-1),0,months-1,'',1)}
    ${field('shift','Rate change (points)',1,-30,10)}
  </div>`;
  return '';
}

function plotBalances(P,paths){
  const length=Math.max(...paths.map(p=>p.rows.length));
  const labels=Array.from({length:length+1},(_,i)=>i===0?'Start':time(i));
  line('Outstanding balance',labels,paths.map(({rows,...style})=>({
    ...style,values:[P,...rows.map(r=>r.closing),...Array(length-rows.length).fill(0)]
  })),'₹',{categoryStep:width=>{
    const spacing=length/(width<500?4:9);
    return [3,6,12,24,36,48,60,72,120,180,240,300].find(n=>n>=spacing)||300;
  }});
}

function repaymentTable(items,frequency) {
  const monthly=frequency==='month';
  const data=monthly?items:yearly(items);
  const amounts=r=>[r.principal+r.interest,r.principal,r.interest,r.prepaid,r.closing];
  const index=r=>monthly?r.month:r.year;
  $('tableActions').innerHTML=`<select aria-label="Schedule frequency" id="frequency">
    <option value="year" ${monthly?'':'selected'}>Yearly</option>
    <option value="month" ${monthly?'selected':''}>Monthly</option></select>`;
  table('Repayment schedule',[monthly?'Month':'Year',monthly?'EMI':'EMIs paid','Principal','Interest','Prepayment','Closing balance'],
    data.map(r=>[index(r),...amounts(r).map(n=>inr(n))]),
    data.map(r=>[index(r),...amounts(r).map(money)]));
  $('frequency').onchange=e=>{
    repaymentTable(items,e.target.value);
    $('frequency').focus({preventScroll:true});
  };
}

export function overview({P,rate,months,base,summary},split,frequency) {
  const {lump,lumpMonth}=prepDefaults(months);
  const amount=Math.min(lump,Math.round(P/10));
  const example=schedule(P,rate,months,{prepayments:[{month:lumpMonth,amount}]});
  const savings=summary.interest-summarise(example).interest;
  metrics([
    ['Monthly EMI',inr(base[0].emi),months+' instalments'],
    ['Total interest',short(summary.interest),pct(100*summary.interest/P)+' of principal'],
    ['Total repayment',short(summary.paid),'Principal and interest']
  ]);
  describe(`Paying <b>${inr(amount)}</b> extra in month ${lumpMonth} saves <b>${inr(savings)}</b> in interest and ends the loan <b>${time(months-example.length)}</b> earlier. <a href="#prepay">Try it →</a>`);
  if(split) {
    const years=yearly(base);
    line('Where your EMIs go',years.map(r=>'Yr '+r.year),[
      {label:'Principal',values:years.map(r=>r.principal)},
      {label:'Interest',values:years.map(r=>r.interest)}
    ],'₹',{type:'bar',stack:true});
  } else {
    plotBalances(P,[{label:'Original loan',rows:base,fill:true},
      {label:inr(amount)+' extra in month '+lumpMonth,rows:example,dash:true}]);
  }
  const first=summarise(base.slice(0,12));
  notes(`In year one, <b>${inr(first.interest)}</b> goes to interest and <b>${inr(first.principal)}</b> reduces the principal. The schedule below shows the original loan.`);
  repaymentTable(base,frequency);
}

export function prepay({P,rate,months,base,summary},frequency) {
  const lump=val('lump'),lumpMonth=val('lumpMonth'),target=val('target');
  const mode=$('mode').value;
  const rows=schedule(P,rate,months,{mode,prepayments:[{month:lumpMonth,amount:lump}],extraMonthly:val('extra')});
  const result=summarise(rows);
  const goal=targetPayment({P,rate,months,target,lump,lumpMonth});
  metrics([
    ['Interest saved',short(Math.max(0,summary.interest-result.interest)),inr(result.interest)+' interest left'],
    ['New term',time(rows.length),time(months-rows.length)+' saved'],
    ['Target monthly extra',inr(goal.extra),'To finish by month '+target]
  ]);
  describe(`To meet the target, keep the original EMI of ${inr(goal.emi)} and add <b>${inr(goal.extra)} per month</b> from month one. This replaces the monthly extra above. ${lump?goal.months<lumpMonth?'The loan closes before the one-time payment.':'The calculation includes the planned one-time payment, up to the balance due.':''}`);
  plotBalances(P,[{label:'Original loan',rows:base,fill:true},{label:'Your plan',rows},{label:'Target plan',rows:goal.rows,dash:true}]);
  const revised=mode==='emi'&&lump&&rows[lumpMonth]?` The next EMI after month ${lumpMonth} is ${inr(rows[lumpMonth].emi)}, before any monthly extra.`:'';
  notes(`The schedule shows your plan. You prepay <b>${inr(result.prepaid)}</b> in total.${revised} Prepayments stop at payoff. No penalty or investment return is assumed.`);
  repaymentTable(rows,frequency);
}

export function rates({P,rate,months,base,summary}) {
  const after=val('after');
  const changed=Math.max(0,rate+val('shift'));
  const rateChanges=[{month:after+1,rate:changed}];
  const payment=schedule(P,rate,months,{rateChanges});
  const term=schedule(P,rate,months,{rateChanges,mode:'emi'});
  const recast=payment[after].recastReason;
  const diff=summarise(payment).interest-summary.interest;
  metrics([
    ['New annual rate',pct(changed),'From month '+(after+1)],
    ['EMI to keep end date',inr(term[after].emi),'Original EMI '+inr(base[0].emi)],
    [recast?'Revised term':'Term at original EMI',time(payment.length),'Includes months paid']
  ]);
  describe(recast ? `The original EMI ${recast==='interest'?'would not cover interest':'would take the loan beyond the 1,200-month model limit'}. Both plans use <b>${inr(term[after].emi)}</b> from the reset to finish on time.` :
    `Keeping the EMI changes total interest by <b>${inr(diff)}</b>. Keeping the end date changes it by <b>${inr(summarise(term).interest-summary.interest)}</b>.`);
  plotBalances(P,[{label:'Original loan',rows:base,fill:true},
    {label:recast?'Revised payment':'Keep EMI',rows:payment},{label:'Keep end date',rows:term,dash:true}]);
  notes('The change is permanent. Rates cannot fall below zero. The table tests six shifts after the same number of payments. A shift of 100 basis points equals one percentage point.');
  const data=rateSensitivity({P,rate,months,after});
  table('Rate sensitivity',['Shift (bp)','New rate (%)','EMI at reset','Months','Interest','EMI for fixed date','Interest for fixed date','Recast'],
    data.map(r=>[r.bps,pct(r.rate),inr(r.emi),r.months,inr(r.interest),inr(r.fixedEmi),inr(r.fixedInterest),r.recast?'Yes':'No']),
    data.map(r=>[r.bps,money(r.rate),money(r.emi),r.months,money(r.interest),money(r.fixedEmi),money(r.fixedInterest),r.recast?'Yes':'No']),
    data.findIndex(r=>r.bps===val('shift')*100));
}
