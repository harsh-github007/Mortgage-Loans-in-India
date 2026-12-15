import { $, esc, indicators, grid, outside, csv } from './ui.js';
import { stress } from './stress.js';

let chosen='SBI', shock=50, recovery=60;
const crore=n=>'₹'+n.toLocaleString('en-IN',{maximumFractionDigits:2})+' cr';
const sortedWith=(base,value)=>[...new Set([...base,value])].sort((a,b)=>a-b);
const round=n=>Number(n.toFixed(6));
const control=(id,name,value,max,unit,step)=>`<div class="sliderBlock">
  <div class="sliderHead"><label for="${id}">${name}</label><output for="${id}" id="${id}Value">${value}${unit}</output></div>
  <input type="range" id="${id}" min="0" max="${max}" step="${step}" value="${value}">
  <div class="ends"><span>0${unit}</span><span>${max}${unit}</span></div></div>`;

export function stressView(data) {
  const banks=data.banks.filter(b=>b.housingCrore!=null);
  const view=$('dataView');
  view.innerHTML=`<div class="research scenario">
    <aside class="terms">
      <div class="row"><h2>Assumptions</h2><button id="restoreStress" class="textBtn">↺ Reset</button></div>
      <label for="stressBank">Home loan portfolio</label>
      <select id="stressBank">${banks.map(b=>`<option value="${b.id}" ${b.id===chosen?'selected':''}>${esc(b.name)}</option>`).join('')}</select>
      <div id="sourceAmount"></div>
      ${control('impairment','New impairment',shock,500,' bp',5)}
      ${control('recovery','Amount recovered',recovery,100,'%',5)}
      <p class="note">The inputs are hypothetical. One basis point (bp) equals 0.01% of the home loan balance.</p>
      <p class="note" id="scope"></p>
    </aside>
    <div class="figure"><div id="outcomes" aria-live="polite"></div>
      <div class="row tableHeader"><h2>Unrecovered amount · ₹ crore</h2></div>
      <p class="note">Rows show new impairment. Columns show recovery. Select a cell to test both assumptions.</p>
      <div id="matrix"></div>
    </div>
    </div>
    <div class="row tableHeader"><h2>Same shock across lenders</h2><small>Home loans at 31 March 2026 · ₹ crore</small></div>
    <div id="stressRows"></div>
    <p class="note">Only banks with a separate home loan balance in this dataset appear here. The size and scope of each portfolio differ. The amounts do not rank lenders.</p>
    <section class="sourceList"><h2>What the test measures</h2>
    <p>Hold the disclosed balance fixed. Multiply it by the assumed new impairment in basis points and divide by 10,000.
    Apply the recovery percentage to this amount. The remainder is the hypothetical loss before provisions or tax. The calculation excludes existing impaired loans from the new loss.</p>
    <p>The CSV includes all scenarios for each bank. The rows marked “Selected” use your assumptions.</p>
    <p>This is a single shock with no time horizon. The model assumes enough performing loans remain for the shock.
    It excludes interest, recovery delays, provisions, collateral revaluation and changes in risk weights.
    It cannot estimate regulatory capital, predict defaults or reproduce a supervisory stress test.</p>
    <a class="marketLink" href="#banks">Review published bank ratios →</a></section>`;

  function update(){
    const bank=banks.find(b=>b.id===chosen);
    for(const [id,value,unit] of [['impairment',shock,' bp'],['recovery',recovery,'%']]) {
      const input=$(id);
      input.value=value;
      input.style.setProperty('--pos',100*value/input.max+'%');
      input.setAttribute('aria-valuetext',value+unit);
      $(id+'Value').value=value+unit;
    }
    $('stressBank').value=chosen;
    $('sourceAmount').innerHTML=`<p><b>${crore(bank.housingCrore)}</b> outstanding</p><small>31 March 2026 · ${outside(bank.housingSource||bank.source,'Bank disclosure')}</small>`;
    $('scope').textContent=bank.housingScope;
    const selected=stress(bank.housingCrore,shock,recovery);
    $('outcomes').innerHTML=indicators([
      ['Newly impaired',crore(selected.impaired),shock+' bp of '+chosen+' home loans'],
      ['Recovered',crore(selected.recovered),recovery+'% of new impairment'],
      ['Unrecovered',crore(selected.loss),round(selected.lossBps)+' bp of the portfolio']
    ]);
    const shocks=sortedWith([0,25,50,100,200,500],shock);
    const rates=sortedWith([0,25,50,60,75,100],recovery);
    const maximum=stress(bank.housingCrore,500,0).loss;
    const matrix=shocks.map(s=>[s+' bp',...rates.map(r=>{
      const loss=stress(bank.housingCrore,s,r).loss;
      return `<button type="button" data-shock="${s}" data-recovery="${r}" aria-pressed="${s===shock&&r===recovery}"
        aria-label="${s} basis points, ${r}% recovery, ${crore(loss)} unrecovered"
        style="--level:${Math.sqrt(loss/maximum)*.45}">${loss.toLocaleString('en-IN',{maximumFractionDigits:2})}</button>`;
    })]);
    const previous=$('matrix').firstElementChild?.scrollLeft||0;
    $('matrix').innerHTML=grid(['Shock',...rates.map(r=>r+'%')],matrix);
    $('matrix').firstElementChild.scrollLeft=previous;
    const book=banks.map(b=>({...b,...stress(b.housingCrore,shock,recovery)}));
    $('stressRows').innerHTML=grid(['Lender','Home loans','New impairment','Recovered','Unrecovered','Source'],
      book.map(b=>[esc(b.name),...[b.housingCrore,b.impaired,b.recovered,b.loss].map(n=>n.toLocaleString('en-IN',{maximumFractionDigits:2})),outside(b.housingSource||b.source,'Report')]),banks.indexOf(bank));
    csv('mortgage-stress',['Bank','Balance date','Home loans (INR crore)','New impairment (bp)','Recovery (%)','Impaired (INR crore)','Recovered (INR crore)','Unrecovered (INR crore)','Loss (bp)','Scenario','Source'],
      banks.flatMap(b=>shocks.flatMap(s=>rates.map(r=>{
        const t=stress(b.housingCrore,s,r);
        return [b.name,data.asOf,b.housingCrore,s,r,round(t.impaired),round(t.recovered),round(t.loss),round(t.lossBps),s===shock&&r===recovery?'Selected':'Sensitivity',b.housingSource||b.source];
      }))));
  }
  $('stressBank').onchange=e=>{chosen=e.target.value;update();};
  $('impairment').oninput=e=>{shock=Number(e.target.value);update();};
  $('recovery').oninput=e=>{recovery=Number(e.target.value);update();};
  $('matrix').onclick=e=>{
    if(!e.target.dataset.shock) return;
    shock=Number(e.target.dataset.shock);
    recovery=Number(e.target.dataset.recovery);
    update();
    $('matrix').querySelector('[aria-pressed="true"]').focus({preventScroll:true});
  };
  $('restoreStress').onclick=()=>{chosen='SBI';shock=50;recovery=60;update();};
  update();
}
