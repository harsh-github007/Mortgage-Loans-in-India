import { inr } from './loan.js';

export const $ = id => document.getElementById(id);
export const val = id => Number($(id).value);
export const short = n => inr(n, true);
export const monthsLabel = n => n < 12 ? n + (n === 1 ? ' month' : ' months') :
  [Math.floor(n / 12) + ' yr', n % 12 ? n % 12 + ' mo' : ''].filter(Boolean).join(' ');
export const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export const outside = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)} ↗</a>`;
export const colors = ['#007667','#b25932','#5268a3','#7a8580'];
export const describe = s => $('description').innerHTML = s;
export const notes = s => $('notes').innerHTML = s;
export const field = (id,label,value,min,max,unit='',step='any') =>
  `<label class="control">${label}<div class="unitField">
  <input type="number" required id="${id}" min="${min}" max="${max}" value="${value}" step="${step}" inputmode="decimal"
  class="${unit==='₹'?'rupee':unit?'percent':''}">
  <span class="${unit==='₹'?'left':''}">${unit}</span></div></label>`;
export const select = (id,label,options,value) =>
  `<label class="control">${label}<select id="${id}">${options.map(([k,v])=>`<option value="${k}" ${String(k)===String(value)?'selected':''}>${v}</option>`).join('')}</select></label>`;
export const indicators = data => `<div class="metricRow">${data.map(([label,value,note])=>
  `<div class="metric"><span>${label}</span><b>${value}</b><small>${note || ''}</small></div>`).join('')}</div>`;
export const metrics = data => { $('numbers').innerHTML = indicators(data); };
export const grid = (headers,rows,active=-1) => `<div class="scroll" role="region" aria-label="Data table" tabindex="0"><table><thead><tr>${headers.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((row,i)=>`<tr class="${i===active?'active':''}">${row.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
export function csv(name,headers,rows) {
  const cell = x => '"'+String(x ?? '').replaceAll('"','""')+'"';
  $('save').disabled=false;
  $('save').onclick=()=>{
    const text = [headers,...rows].map(r=>r.map(cell).join(',')).join('\r\n');
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob(['\ufeff',text], {type:'text/csv;charset=utf-8'}));
    a.download=name+'.csv';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  };
}
export function table(title,headers,rows,csvRows,active=-1) {
  $('evidence').hidden=false;
  $('tableTitle').textContent=title;
  $('table').innerHTML=grid(headers,rows,active);
  csv('home-loan-'+(location.hash.substring(1).replace(/[^a-z]/g,'')||'overview'),headers,csvRows??rows);
}
export const key=(label,color,dashed=false)=>`<span class="key ${dashed?'dash':''}" style="--key:${color}">${label}</span>`;

let current;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
export function clearPlot(){
  current?.destroy();current=null;
  $('plot').hidden=true;
}
function moneyTick(n) {
  const a=Math.abs(n);
  return a>=10000000?'₹'+ +(n/1e7).toFixed(2)+'Cr':
         a>=100000?'₹'+ +(n/1e5).toFixed(2)+'L':inr(n);
}
export function plot(id,labels,series,{unit='₹',type='line',stack=false,legend='legend',zero=false,tooltip,tick,animate=true,horizontal=false,categoryStep}={}) {
  current?.destroy();
  current=null;
  const canvas=$(id);
  $(legend).innerHTML=series.map((s,i)=>key(s.label,s.color||colors[i],s.dash)).join('');
  if(!window.Chart){canvas.parentNode.innerHTML='The chart library could not load. Use the table below.';return;}
  const fmt=tooltip||(n=>unit==='₹'?inr(n):n.toFixed(2)+unit);
  const datasets=series.map((s,i)=>{
    const color=s.color||colors[i];
    return {data:s.values,label:s.label,borderColor:color,backgroundColor:s.bars || (s.fill?color+'10':color),
      borderWidth:type==='bar'?0:2.6,borderRadius:type==='bar'?3:0,pointRadius:type==='bar'?0:s.points?3.5:0,
      pointHoverRadius:5,pointHoverBorderColor:'#fff',pointHoverBorderWidth:2,
      pointBackgroundColor:color,borderDash:s.dash?[7,5]:[],fill:!!s.fill,tension:0,
      spanGaps:false,maxBarThickness:44,categoryPercentage:.78,barPercentage:.90};
  });
  const numeral={beginAtZero:zero||type==='bar',stacked:stack,border:{display:false},grid:{color:'#dfe7e1'},
    ticks:{maxTicksLimit:6,padding:6,callback:tick||(n=>unit==='₹'?moneyTick(n):+n.toFixed(2)+unit)}};
  const category={stacked:stack,grid:{display:false},border:{display:false},ticks:{padding:6,maxRotation:0,
    autoSkip:!horizontal,maxTicksLimit:horizontal?labels.length:canvas.parentElement.clientWidth<500?5:10}};
  if(categoryStep) {
    // Keep year labels on whole-year boundaries, without changing monthly tooltips.
    category.ticks.autoSkip=false;
    category.ticks.maxTicksLimit=labels.length;
    category.afterBuildTicks=scale=>{
      const last=labels.length-1;
      const step=categoryStep(canvas.parentElement.clientWidth);
      scale.ticks=scale.ticks.filter(({value})=>value===last || (value%step===0 && last-value>=step*.6));
    };
  }
  current=new Chart(canvas,{type,data:{labels,datasets},options:{
    indexAxis:horizontal?'y':'x',responsive:true,maintainAspectRatio:false,resizeDelay:40,
    color:'#516866',font:{family:'system-ui',size:11},
    animation:reduce.matches||!animate?false:{duration:460,easing:'easeOutCubic'},
    interaction:{mode:'index',axis:horizontal?'y':'x',intersect:false},
    plugins:{legend:{display:false},tooltip:{displayColors:true,boxPadding:5,padding:12,
      backgroundColor:'#133937',callbacks:{label:c=>c.dataset.label+'  '+fmt(c.raw)}}},
    scales:{x:horizontal?numeral:category,y:horizontal?category:numeral}
  }});
}
export function line(title,labels,series,unit='₹',options={}){
  $('plot').hidden=false;
  $('chartTitle').textContent=title;
  plot('chart',labels,series,{unit,animate:!$('planner').matches(':focus-within'),...options});
}
