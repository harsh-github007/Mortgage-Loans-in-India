import { $, val, grid, clearPlot, outside } from './ui.js';
import { inr, emi, schedule, summarise } from './loan.js';
import { overview, prepay, rates, repaymentFields } from './repayment.js';
import { fieldsFor, renderOther } from './other-tools.js';
import { showData } from './market.js';

const lenders = [
  ['Punjab National Bank',7.20],['State Bank of India',7.25],['Bank of Baroda',7.45],
  ['LIC Housing Finance',7.50],['ICICI Bank',7.55],['Kotak Mahindra Bank',7.70],
  ['HDFC Bank',7.90],['PNB Housing Finance',7.90],['Axis Bank',8.35]
];
const controls = [
  ['amount','Loan amount',5000000,100000,100000000,100000,'₹','rupee','₹1 lakh','₹10 crore'],
  ['rate','Annual interest rate',7.55,0,20,0.05,'%','percent','0%','20%'],
  ['years','Loan term',20,1,30,1,'yr','years','1 year','30 years']
];
const pages = {
  overview:['Home loan planner','See what you’ll pay each month and how much you could save by paying early or switching lenders.'],
  prepay:['Prepayment','Compare extra payments with a target payoff date. See how much interest each plan saves.'],
  rates:['Rate changes','See how a floating rate reset changes your monthly payment or your last payment date.'],
  refinance:['Refinance','Check whether a lower rate covers the cost of moving your loan to another lender.'],
  budget:['Affordability','Choose how much of your income can go to debt, then test the effect of a rate rise.'],
  compare:['Rent or buy','Compare home equity with the value of investing your upfront cash and monthly savings.'],
  tax:['Income tax','Estimate tax for a self-occupied home under both regimes for the 2026–27 tax year.'],
  market:['Housing credit in India','Track outstanding housing loans in RBI data from 2013 to 2026. See how much of that credit falls in the priority sector.'],
  stress:['Mortgage stress test','Test how additional loan impairments and recoveries would change losses on reported home loan balances.'],
  banks:['Bank health','Compare bad loans and capital across seven Indian banks. See how housing differs from overall lending at SBI and Bank of Baroda.']
};
const explanations = {
  overview:'The original loan has a constant rate. The chart compares it with one early payment of 10% of principal, capped at ₹5 lakh, halfway through the term or in month 36, whichever comes first.',
  prepay:'Extras reduce principal after that month’s EMI. Keep EMI shortens the term. Reduce EMI recalculates the payment over the remaining original term. The target plan finds the smallest whole-rupee extra that meets your deadline with a fixed EMI.',
  rates:'The first revised payment falls one month after the last payment at the old rate. If the EMI cannot cover interest or the term would exceed 1,200 months, the model recalculates the EMI to keep the original end date. This limit is a calculation safeguard. Your lender sets the actual options.',
  refinance:'Both loans have the same end date. The calculation discounts the monthly payment differences and the balance difference at exit. It subtracts the fee once at transfer. The monthly discount rate is (1 + annual discount as a decimal) raised to 1/12, minus one. Break-even is the first month when this net saving reaches zero or more.',
  budget:'Multiply take-home pay by the chosen income share and subtract other EMIs. The largest whole-rupee loan with an EMI within this amount is your capacity. The higher rate applies from the first month.',
  compare:'The purchase price less the down payment sets the loan amount. Home prices compound monthly at the equivalent annual growth rate. Upkeep uses the opening monthly value. Rent changes once a year. The investment earns one twelfth of the nominal annual rate each month. Break-even growth equates both final balances within −10% to 30%.',
  tax:`Assume ordinary salary up to ₹50 lakh and no special-rate income. The standard deductions are ₹50,000 and ₹75,000 under the old and new regimes. Tax includes a 4% cess and statutory rounding. The model assumes eligible purchase or construction, completion within the required period and a valid interest certificate. Check eligibility and deductions against the ${outside('https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf','Income-tax Act, 2025 as amended')} and the ${outside('https://www.indiabudget.gov.in/doc/memo.pdf#page=9','2026 budget memorandum')}.`
};
let page, split=false;
const saved=new Map();
const form=$('planner');
const navLinks=document.querySelectorAll('.tabs a');
const hashPage=()=>location.hash.slice(1);
const research=()=>page==='market'||page==='banks'||page==='stress';
function slider([id,label,initial,lo,hi,step,unit,style,start,end]) {
  return `<div class="sliderBlock" id="${id}Block">
    <div class="sliderHead"><label for="${id}">${label}</label>
    <div class="unitField"><input type="number" required class="${style}" id="${id}" value="${initial}" min="${lo}" max="${hi}" step="${id==='rate'?'0.01':1}" inputmode="decimal">
    <span class="${style==='rupee'?'left':''}">${unit}</span></div></div>
    <input type="range" id="${id}Range" data-input="${id}" min="${lo}" max="${hi}" step="${step}" value="${initial}" aria-label="${label} slider">
    <div class="ends"><span>${start}</span><span>${end}</span></div></div>`;
}
function sync() {
  for(const [id] of controls){
    const range=$(id+'Range');
    if($(id).value!=='') range.value=$(id).value;
    range.style.setProperty('--pos',(range.value-range.min)/(range.max-range.min)*100+'%');
  }
  if(!$('years').validity.valid) return;
  for(const id of ['after','lumpMonth','target']){
    const input=$(id);
    if(!input) continue;
    const max=val('years')*12-(id==='after'?1:0);
    if(Number(input.max)!==max && val(id)>max) input.value=max;
    input.max=max;
  }
}
function mount() {
  const months=$('years').validity.valid?val('years')*12:240;
  $('amountBlock').hidden=page==='compare';
  $('amount').disabled=$('amountRange').disabled=page==='compare';
  $('termsTitle').textContent=page==='compare'?'Financing':'Loan details';
  $('context').innerHTML=page==='compare'?'<p>The home price and down payment set the loan amount. Use the rate and term in Financing.</p>':'';
  $('fields').innerHTML=repaymentFields(page,months,$('amount').validity.valid?val('amount'):5000000)||fieldsFor(page,{months});
  for (const [id,value] of saved.get(page)||[]) {
    const el=$(id);
    el.value=value;
    if(['after','lumpMonth','target'].includes(id)&&Number(value)>Number(el.max)) el.value=el.max;
  }
  $('explain').innerHTML=`<p>EMI means equated monthly instalment. With principal P, monthly rate r (annual percentage divided by 1,200) and n payments, EMI = P × r ÷ [1 − (1 + r)<sup>−n</sup>]. At zero interest, EMI = P ÷ n.</p>
    <p>${explanations[page]}</p><p>The model uses monthly reducing balances. It keeps full precision until display. Actual charges and reset terms vary by lender.</p>`;
  sync();
  calculate();
}
function invalid(message) {
  $('results').hidden=$('evidence').hidden=true;
  $('save').disabled=true;
  $('error').textContent=message;
  $('error').hidden=false;
}
function calculate() {
  const bad=form.querySelector('input:invalid');
  if(bad) return invalid(`${bad.labels[0]?.firstChild.textContent.trim() || 'Input'} — enter a value from ${bad.min} to ${bad.max}${bad.step==='1'?' in whole numbers':bad.step==='0.01'?' with up to two decimal places':''}.`);
  const P=page==='compare'?val('price')*(1-val('down')/100):val('amount');
  const rate=val('rate'),months=val('years')*12;
  const frequency=$('frequency')?.value||'year';
  $('error').hidden=true;
  $('results').hidden=false;
  $('chartSwitch').hidden=page!=='overview';
  $('tableActions').innerHTML='';
  try {
    const base=schedule(P,rate,months);
    const loan={P,rate,months,base,summary:summarise(base)};
    if(page==='overview') overview(loan,split,frequency);
    else if(page==='prepay') prepay(loan,frequency);
    else if(page==='rates') rates(loan);
    else renderOther(page,loan);
  } catch(error) {
    if(!(error instanceof RangeError)) throw error;
    invalid(error.message);
  }
}

function mark(el,active){
  if(active) el.setAttribute('aria-current','page');
  else el.removeAttribute('aria-current');
}
function route(){
  if(page&&!research()) saved.set(page,Array.from($('fields').querySelectorAll('input,select'),el=>[el.id,el.value]));
  page=Object.hasOwn(pages,hashPage())?hashPage():'overview';
  const data=research();
  const [title,intro]=pages[page];
  $('headline').textContent=title;
  $('intro').textContent=intro;
  document.title=title+' · Mortgage Loans in India';
  clearPlot();
  $('save').disabled=true;
  $('dataView').hidden=$('marketTabs').hidden=!data;
  $('planner').hidden=$('loanTabs').hidden=$('method').hidden=data;
  $('navigation').setAttribute('aria-label',data?'Market data':'Calculators');
  mark($('loanMode'),!data);
  mark($('dataMode'),data);
  for(const el of navLinks) {
    const active=el.hash==='#'+page;
    mark(el,active);
    if(active) el.parentElement.scrollLeft=el.offsetLeft-el.parentElement.offsetLeft-25;
  }
  if(data) showData(page);
  else mount();
  window.scrollTo(0,0);
}
function toggleChart(view){
  split=view==='split';
  for(const el of $('chartSwitch').children) el.setAttribute('aria-pressed',el.value===view);
}
$('baseline').innerHTML=controls.map(slider).join('');
form.oninput=e=>{
  if(e.target.id==='frequency') return;
  const id=e.target.dataset.input;
  if(id) $(id).value=e.target.value;
  sync();
  calculate();
};
form.onsubmit=e=>e.preventDefault();
form.onreset=e=>{
  e.preventDefault();
  saved.clear();
  for(const [id,,defaultValue] of controls) $(id).value=defaultValue;
  toggleChart('balance');
  $('tableActions').innerHTML='';
  mount();
};
$('chartSwitch').onclick=e=>{
  if(e.target.tagName==='BUTTON'){toggleChart(e.target.value);calculate();}
};
$('ratesTable').innerHTML=grid(['Lender','Starting rate','Spread (pp)','Monthly EMI¹'],lenders.map(([name,r])=>[
  name,`<button type="button" class="linkBtn" value="${r}" aria-label="Use ${name} rate ${r}%">${r.toFixed(2)}%</button>`,
  (r-5.25).toFixed(2),inr(emi(5e6,r,240))
]));
$('rateBase').textContent='¹ EMI on ₹50 lakh for 20 years. The spread is the difference from the study’s 5.25% repo rate, in percentage points.';
$('ratesTable').onclick=e=>{
  if(e.target.tagName!=='BUTTON') return;
  $('rate').value=e.target.value;
  $('archive').close();
  if(research()) location.hash='overview';
  else {sync();calculate();}
};
$('mobileSources').onclick=$('sources').onclick=$('chooseRate').onclick=()=>$('archive').showModal();
$('close').onclick=()=>$('archive').close();
document.querySelector('.skip').onclick=e=>{
  e.preventDefault();
  $('workspace').focus();
};
window.addEventListener('hashchange',route);
route();
