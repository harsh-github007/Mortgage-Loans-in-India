import { $, csv, esc, grid, indicators, outside, plot, clearPlot } from './ui.js';
import { stressView } from './stress-view.js';
import { creditRows, median } from './market-math.js';

const percent = n => n == null ? '—' : n.toFixed(2) + '%';
const delta = (n, unit='%') => n == null ? '—' : (n>0?'+':'') + n.toFixed(2) + unit;
const fmt = n => n.toLocaleString('en-IN');
const point = (label,value) => `<div class="kv"><span>${label}</span><b>${value}</b></div>`;
const toDate = date => new Date(date.length===7 ? date+'-01T00:00Z' : date+'T00:00Z');
const stamp = date => toDate(date).toLocaleString('en-GB',{timeZone:'UTC',day:date.length===7?undefined:'numeric',month:'short',year:'numeric'});
const periods = {march:'March history',month:'Monthly'};
const ratios = {gnpa:'Gross NPA',nnpa:'Net NPA',crar:'Capital adequacy'};
let period='march', ratio='gnpa', bankId='SBI';
const buttons = (options,current,label) => `<div class="seg" role="group" aria-label="${label}">${Object.entries(options).map(([k,v])=>
  `<button type="button" data-view="${k}" aria-pressed="${k===current}">${v}</button>`).join('')}</div>`;
const figure = (title, body, caption) => `<div class="research">
  <div class="figure"><div class="row plotHeader"><h2 id="graphName">${title}</h2></div>
  <div id="dataLegend" class="keys"></div>
  <div class="chart"><canvas id="dataChart" role="img" aria-labelledby="graphName"></canvas></div>
  <p class="note">${caption}</p></div><aside class="terms">${body}</aside></div>`;

function industry(s) {
  const pct = v => v.toFixed(1)+'%';
  return `<section class="sector">
  <h2>Non-performing housing loans by bank group</h2>
  <p>In March 2026, gross non-performing assets (NPAs) accounted for <b>${pct(s.housingGnpa)}</b> of outstanding housing loans.
  The ratio was <b>${pct(s.personalGnpa)}</b> for all personal loans and <b>${pct(s.allGnpa)}</b> across all advances.</p>
  <div class="sectorSplit">${[['Public sector banks',s.publicHousingGnpa],['Private banks',s.privateHousingGnpa],['Foreign banks',s.foreignHousingGnpa]].map(([name,n])=>
    `<div><span>${name}</span><b>${pct(n)}</b><small>Housing GNPA</small></div>`).join('')}</div>
  <p class="note">${esc(s.scope)} These ratios measure impaired balances. They do not predict a borrower’s chance of default.
  The RBI uses a different bank sample for its credit series. Keep the two measures separate.</p>
  <div class="refs">${outside(s.source,'RBI Financial Stability Report · June 2026, chapter II')}${outside(s.chart,'Chart 2.3')}</div>
  </section>`;
}

function market(data, sector) {
  const monthly=period==='month';
  const items=creditRows(data,monthly);
  const last=items.at(-1), prior=items.at(-2);
  const growth=monthly?'Monthly change':'Annual change';
  const [fy24,fy25]=creditRows(data).filter(r=>r.adjustedChange!=null);
  const note = monthly ? `<h2>Inside the latest month</h2>
    <p>Bank housing credit rose by <b>₹${fmt(last.housing-prior.housing)} crore</b> in May, after a decline in April.</p>
    ${point('Priority sector housing','₹'+fmt(last.priority)+' crore')}
    ${point('Share of housing credit',percent(100*last.priority/last.housing))}
    <p class="note">The RBI changed its reporting dates in December 2025. The time between observations varies.</p>` :
    `<h2>Why the jump in 2024?</h2>
    <p>A bank merger in July 2023 changed the reporting base. Compare growth in housing credit before and after the RBI’s adjustment.</p>
    ${point('Year to March','Reported / adjusted')}
    ${[fy24,fy25].map(r=>point(r.date.slice(0,4),percent(r.change)+' &nbsp;/&nbsp; '+percent(r.adjustedChange))).join('')}
    <p class="note">The adjusted comparison excludes the effect of the merger. This series has no adjusted value for 2026.</p>`;
  const headers=['As of','Housing','Priority housing','Personal loans','Housing share',growth,...(monthly?[]:['Ex-merger growth']),'RBI source'];
  const rows=items.slice().reverse();
  $('dataView').innerHTML=`<div class="dataHead row"><h2>Housing loans outstanding</h2>${buttons(periods,period,'Observation frequency')}</div>
    ${indicators([
      ['Housing credit','₹'+(last.housing/1e5).toFixed(2)+' lakh crore',stamp(last.date)+' · selected banks'],
      [growth,delta(last.change),'Since '+stamp(prior.date)],
      ['Share of personal loans',percent(last.share),'Housing credit ÷ personal loans']
    ])}
    ${figure('Outstanding credit · ₹ lakh crore', note+`<a class="marketLink" href="#banks">Compare seven banks →</a>`,
      'Priority sector housing is part of the housing total. The balances include existing loans. They do not measure new lending.')}
    ${industry(sector)}
    <div class="row tableHeader"><h2>Credit balances in ₹ crore</h2><small>${rows.length} observations · newest first</small></div>
    ${grid(headers,rows.map(r=>[stamp(r.date),fmt(r.housing),fmt(r.priority),fmt(r.personal),percent(r.share),delta(r.change),...(monthly?[]:[delta(r.adjustedChange)]),outside(data.sources[r.source].url,'Table '+data.sources[r.source].title.split(' ')[2])]))}
    <p class="note">A dash means there is no comparison in this series. One lakh crore equals 1,00,000 crore.
      The CSV includes the underlying balances, changes and source links.</p>
    <div class="sourceList"><h2>Data coverage</h2>
    <p>RBI sectoral deployment of bank credit. The recent sample accounts for about 95% of non-food bank credit. It excludes lending by independent housing finance companies.
    Historical coverage and classifications can change. Reporting corrections from December 2021 and the July 2023 merger affect comparisons. Recent figures are provisional.</p>
    ${data.sources.map(s=>`<p>${outside(s.url,s.title)} &nbsp; Rows ${esc(s.rows)}</p>`).join('')}
    <p><a href="assets/housing.json" download>Download housing data (JSON)</a></p></div>`;
  const series=[{label:'All housing',values:items.map(r=>r.housing/1e5),fill:true,points:true}];
  if(!monthly) series.push({label:'Of which, priority sector',values:items.map(r=>r.priority/1e5),points:true});
  plot('dataChart',items.map(r=>monthly?stamp(r.date).split(' ')[1]:r.date.slice(0,4)),series,
    {unit:'',legend:'dataLegend',zero:!monthly,categoryStep:width=>width>660?1:width>480?2:3,tick:n=>+n.toFixed(2),tooltip:n=>'₹'+fmt(Math.round(n*1e5))+' crore'});
  csv('rbi-housing-'+period,['As of','Housing (INR crore)','Priority housing (INR crore)','Personal loans (INR crore)','Housing share (%)',growth+' (%)','Ex-merger growth (%)','Ex-merger housing (INR crore)','Source','Source rows'],
    rows.map(r=>[r.date,r.housing,r.priority,r.personal,r.share,r.change,r.adjustedChange,r.housingExMerger,data.sources[r.source].url,data.sources[r.source].rows]));
}

function banks(data) {
  const list=data.banks;
  const bank=list.find(b=>b.id===bankId);
  const sampleMedian=median(list.map(b=>b[ratio]));
  const choice=`<label for="bankSelect">Bank to inspect</label>
    <select id="bankSelect">${list.map(b=>`<option value="${b.id}" ${b===bank?'selected':''}>${esc(b.name)}</option>`).join('')}</select>`;
  const detail=`<h2>Peer comparison</h2>
    ${point(esc(bank.id)+' · '+ratios[ratio],percent(bank[ratio]))}
    ${point('Seven-bank median',percent(sampleMedian))}
    ${point('Gap to median',delta(bank[ratio]-sampleMedian,' pp'))}
    ${point('Home loans',bank.housingCrore==null?'—':'₹'+fmt(bank.housingCrore)+' crore')}
    ${bank.housingGnpa!=null?point('Home loan gross NPA',percent(bank.housingGnpa)):''}
    <p class="note">${esc(bank.housingScope || 'No separate home loan amount in this dataset.')} ${esc(bank.notes)}</p>
    <p class="note">${outside(bank.source,bank.id+' disclosure')} · ${esc(bank.pages)}</p>
    ${bank.previous.source?`<p class="note">${outside(bank.previous.source,bank.id+' · prior year')}</p>`:''}
    ${bank.housingSource?`<p class="note">${outside(bank.housingSource,bank.housingPages)}</p>`:''}`;
  const bob=list.find(b=>b.id==='BOB');
  const sbi=list.find(b=>b.id==='SBI');
  $('dataView').innerHTML=`<div class="row dataHead"><h2>Bank ratios · 31 March 2026</h2><div class="bankPick">${choice}</div></div>
    ${indicators(Object.entries(ratios).map(([k,label])=>[bank.id+' '+label.toLowerCase().replace('npa','NPA'),percent(bank[k]),delta(bank[k]-bank.previous[k],' pp')+' from March 2025']))}
    <div class="row plotHeader bankFilter"><h2>All seven banks</h2>${buttons(ratios,ratio,'Ratio to compare')}</div>
    ${figure(ratios[ratio]+' (%)',detail,`${esc(data.definitions[ratio])} The median gives each bank equal weight. Changes are in percentage points (pp). Select a bank above or in the table to inspect it.`)}
    <div class="row tableHeader"><h2>Standalone bank disclosures</h2><small>31 March 2026 · change from 31 March 2025</small></div>
    ${grid(['Bank','Gross NPA','Change (pp)','Net NPA','Change (pp)','Capital ratio','Change (pp)','Home loans (₹ cr)','Home GNPA','Report'],list.map(b=>[
      `<button class="linkBtn" data-bank="${b.id}">${esc(b.name)}</button>`,
      ...Object.keys(ratios).flatMap(k=>[percent(b[k]),delta(b[k]-b.previous[k],'')]),
      b.housingCrore===null?'—':fmt(b.housingCrore),b.housingGnpa==null?'—':outside(b.housingGnpaSource||b.housingSource,percent(b.housingGnpa)),outside(b.source,'Source')
    ]),list.indexOf(bank))}
    <p class="note">A dash means this dataset has no comparable amount. ${esc(data.definitions.housingCrore)}</p>
    <div class="sourceList"><h2>Home loans and the full loan book</h2>
    <p>At SBI, the gross NPA ratio for home loans fell from <b>${percent(sbi.housingPreviousGnpa)}</b> in March 2025 to <b>${percent(sbi.housingGnpa)}</b> in March 2026.
    The bank’s overall ratio was <b>${percent(sbi.gnpa)}</b> in March 2026. Using the overall ratio for mortgages would overstate distress in this loan book.</p>
    <p>${outside(sbi.housingPreviousSource,'SBI annual report, p. 52')} &nbsp; ${outside(sbi.housingSource,'SBI analyst presentation, p. 10')}</p></div>
    <p>Bank of Baroda reported a housing gross NPA ratio of ${percent(bob.housingGnpa)}, excluding purchased pools. Its overall ratio was ${percent(bob.gnpa)}. ${outside(bob.housingGnpaSource,'Bank of Baroda presentation, p. 24')}</p>
    ${industry(data.sector)}
    <div class="sourceList"><h2>How to read the ratios</h2>
    <p>${esc(data.scope)}</p>
    ${Object.entries(ratios).map(([k,label])=>`<p><b>${label} (${k.toUpperCase()})</b> &nbsp; ${esc(data.definitions[k])}</p>`).join('')}
    <p>All figures are historical. Loan mix, provisions and capital adjustments vary by bank. The comparison does not rank lenders.</p>
    <p><a href="assets/banks.json" download>Download bank and sector data (JSON)</a></p>
    <a class="marketLink" href="#stress">Test losses on home loan balances →</a></div>`;
  plot('dataChart',list.map(b=>b.id),[
    {label:'31 Mar 2025',values:list.map(b=>b.previous[ratio]),color:'#aabdb5'},
    {label:'31 Mar 2026',values:list.map(b=>b[ratio]),color:'#007667',bars:list.map(b=>b===bank?'#a14b2c':'#007667')}
  ],{type:'bar',unit:'%',legend:'dataLegend',horizontal:true});
  $('dataLegend').insertAdjacentHTML('beforeend',`<span class="key" style="--key:#a14b2c">${esc(bank.id)} · 2026</span>`);
  csv('bank-health-india',['Bank','As of','Gross NPA (%)','Net NPA (%)','CRAR (%)','Prior date','Prior gross NPA (%)','Prior net NPA (%)','Prior CRAR (%)','Home loans (INR crore)','Home loan GNPA (%)','Prior home loan GNPA (%)','Scope','Source','Prior source','Housing source','Prior housing source','Housing GNPA source','Notes'],
    list.map(b=>[b.name,data.asOf,b.gnpa,b.nnpa,b.crar,b.previous.asOf,b.previous.gnpa,b.previous.nnpa,b.previous.crar,b.housingCrore,b.housingGnpa,b.housingPreviousGnpa,b.housingScope,b.source,b.previous.source||b.source,b.housingSource||(b.housingCrore!=null?b.source:null),b.housingPreviousSource,b.housingGnpaSource||(b.housingGnpa!=null?b.housingSource:null),b.notes]));
}

async function read(name) {
  const res=await fetch(new URL(name+'.json',import.meta.url));
  if(!res.ok) throw new Error('Missing '+name);
  return res.json();
}
let loading;
export async function showData(page, focus) {
  const container=$('dataView');
  if(!loading) {
    container.textContent='Loading the published figures…';
    loading=Promise.all([read('housing'),read('banks')]).catch(e=>{ loading=null; throw e; });
  }
  try {
    const [housing,bankData]=await loading;
    if(location.hash!=='#'+page || container.hidden) return;
    clearPlot();
    if(page==='market') market(housing,bankData.sector);
    else if(page==='stress') stressView(bankData);
    else banks(bankData);
    if(focus) container.querySelector(focus)?.focus({preventScroll:true});
    container.onclick=e=>{
      const {view,bank}=e.target.dataset;
      if(bank) {
        bankId=bank;
        showData(page,'#bankSelect');
        container.scrollIntoView({block:'start'});
      } else if(view) {
        if(page==='market') period=view;
        else ratio=view;
        showData(page,`[data-view="${view}"]`);
      }
    };
    container.onchange=e=>{
      if(e.target.id==='bankSelect') {
        bankId=e.target.value;
        showData(page,'#bankSelect');
      }
    };
  } catch(err) {
    if(location.hash!=='#'+page) return;
    console.error(err);
    container.innerHTML='<p class="warn">Could not load the bank data. Serve this folder over HTTP and reload the page.</p>';
    $('save').disabled=true;
  }
}
