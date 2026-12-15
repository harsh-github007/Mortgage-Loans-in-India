import { field, val, metrics, describe, notes, line, table, monthsLabel, short } from './ui.js';
import { inr, rentVsBuy, summarise, taxComparison } from './loan.js';
import { affordability, rentBreakEven } from './planning.js';
import { refinance } from './strategies.js';

const pct = n => `${Number(n.toFixed(2))}%`;
const money = n => Number(n.toFixed(2));
const controls = (...fields) => `<div class="controls">${fields.join('')}</div>`;

export function fieldsFor(page, l) {
  switch (page.replace(/^#/, '')) {
    case 'refinance':
      return controls(
        field('after', 'EMIs already paid', Math.min(36, l.months - 1), 0, l.months - 1, '', 1),
        field('offer', 'New annual rate', 6.9, 0, 30, '%'),
        field('fees', 'Total upfront costs', 30000, 0, 1e8, '₹'),
        field('horizon', 'Months after transfer', 60, 1, 360, '', 1),
        field('discount', 'Annual discount rate', 6, 0, 50, '%'));
    case 'budget':
      return controls(
        field('income', 'Monthly take-home pay', 125000, 1, 1e8, '₹'),
        field('other', 'Other monthly EMIs', 10000, 0, 1e8, '₹'),
        field('cap', 'Income limit for all EMIs', 40, 0, 100, '%'),
        field('shock', 'Rate rise (points)', 2, 0, 10));
    case 'compare':
      return controls(
        field('price', 'Home price', 7500000, 1e5, 1e9, '₹'),
        field('down', 'Down payment', 20, 0, 100, '%'),
        field('rent', 'Monthly rent', 22000, 0, 1e7, '₹'),
        field('rentGrowth', 'Annual rent growth', 5, -10, 30, '%'),
        field('appr', 'Annual home price growth', 5, -10, 30, '%'),
        field('ret', 'Investment return per year', 10, -10, 30, '%'),
        field('yearsHeld', 'Years to compare', 15, 1, 30, '', 1),
        field('upkeep', 'Annual upkeep', 0.5, 0, 2, '%'),
        field('buyCosts', 'Purchase costs', 7, 0, 30, '%'));
    case 'tax':
      return controls(
        field('salary', 'Gross annual salary', 2500000, 0, 5000000, '₹'),
        field('savings', 'Other eligible savings', 0, 0, 150000, '₹'));
    default: return '';
  }
}

function transfer({ P, rate, months }) {
  const after = val('after'), offer = val('offer'), fees = val('fees');
  const horizon = val('horizon'), discount = val('discount');
  const r = refinance({ P, rate, months, after, offer, fees, horizon, discount });
  const even = r.breakEven === null ? 'Never' : r.breakEven === 0 ? 'Now' : `Month ${r.breakEven}`;
  const saving = Math.round(r.emiSaving);
  metrics([
    [r.netSaving < 0 ? 'Net cost' : 'Net saving', short(Math.abs(r.netSaving)), `For an exit in ${monthsLabel(r.horizon)}`],
    ['New EMI', inr(r.newEmi), saving ? `${inr(Math.abs(saving))} ${saving > 0 ? 'less' : 'more'} per month` : 'Same monthly payment'],
    ['Break-even', even, 'From the transfer date'],
  ]);
  const feeTest = r.feeCeiling < 0
    ? 'The new loan costs more even with no transfer fee.'
    : `For an exit in month ${r.horizon} after the transfer, both options cost the same at an upfront fee of <b>${inr(r.feeCeiling)}</b>.`;
  describe(`Both loans start this comparison with <b>${inr(r.balance)}</b> left to repay over ${monthsLabel(r.remaining)}. `
    + `${horizon > r.remaining ? 'The selected period ends after payoff, so the calculation stops at payoff. ' : ''}${feeTest}`);
  line('Net saving by month after transfer', r.series.map(s => String(s.month)),
    [{ label: 'Discounted saving after fees', values: r.series.map(s => s.netSaving), fill: true }]);
  notes(`Each point includes the difference in outstanding balances if both loans close that month. `
    + `At full term, the transfer ${r.nominalSaving < 0 ? 'costs' : 'saves'} <b>${inr(Math.abs(r.nominalSaving))}</b> `
    + `${r.nominalSaving < 0 ? 'more ' : ''}after fees, before discounting. The CSV includes every month.`);
  const checkpoints = r.series.filter(s => s.month % 12 === 0 || [r.horizon, r.remaining, r.breakEven].includes(s.month));
  const values = s => [s.oldBalance, s.newBalance, s.feeCeiling, s.netSaving];
  table('Transfer checkpoints', ['Month', 'Original balance', 'New balance', 'Value before fees', 'Net saving'],
    checkpoints.map(s => [s.month, ...values(s).map(x => inr(x))]),
    r.series.map(s => [s.month, ...values(s).map(money)]), checkpoints.findIndex(s => s.month === r.horizon));
}

function budget({ P, rate, months }) {
  const income = val('income'), other = val('other'), cap = val('cap'), shock = val('shock');
  const input = { P, rate, months, income, other, cap, shock };
  const a = affordability(input);
  const stressed = rate + shock;
  metrics([
    ['Loan capacity', short(a.capacity), `At ${pct(rate)} per year`],
    ['Monthly budget', inr(a.budget), 'After other EMIs'],
    ['Stressed capacity', short(a.stressedCapacity), `At ${pct(stressed)} per year`],
  ]);
  const over = other - income * cap / 100;
  const available = a.budget - a.emi;
  const comparison = over > 0
    ? `Your other EMIs already exceed your limit by <b>${inr(over)}</b> per month.`
    : `Your EMI of <b>${inr(a.emi)}</b> is ${Math.abs(available) < 0.5 ? 'at your limit' :
      `<b>${inr(Math.abs(available))}</b> ${available < 0 ? 'over' : 'under'} your monthly budget`}.`;
  describe(`${comparison} All EMIs take <b>${pct(a.share)}</b> of income at the starting rate and <b>${pct(a.stressedShare)}</b> at ${pct(stressed)}.`);
  // A category axis needs equally spaced rate steps. Show an off-grid
  // user stress in the table as well, without distorting the chart scale.
  const start = Math.max(-4, -Math.floor(rate * 2));
  const end = Math.max(6, Math.ceil(2 * shock));
  const atRate = r => ({ rate: r, ...affordability({ ...input, rate: r, shock: 0 }) });
  const data = Array.from({ length: end - start + 1 }, (_, i) => atRate(rate + (start + i) / 2));
  line('Loan capacity by annual rate', data.map(r => pct(r.rate)), [
    { label: 'Maximum principal', values: data.map(r => r.capacity) },
    { label: 'Requested principal', values: data.map(() => P), dash: true },
  ]);
  notes(`The capacity uses your income limit of ${pct(cap)} and the same term at each rate. It excludes living costs and lender eligibility checks.`);
  if (!data.some(r => r.rate === stressed)) data.push(atRate(stressed));
  data.sort((x, y) => x.rate - y.rate);
  table('Income and payments', ['Annual rate (%)', 'Loan EMI', 'Total EMIs', 'Income share (%)', 'Loan capacity'],
    data.map(r => [pct(r.rate), inr(r.emi), inr(r.emi + other), pct(r.share), inr(r.capacity)]),
    data.map(r => [r.rate, money(r.emi), money(r.emi + other), money(r.share), r.capacity]),
    data.findIndex(r => r.rate === stressed));
}

function compare({ rate, months }) {
  const inputs = { price: val('price'), downPct: val('down'), rent: val('rent'), rentGrowth: val('rentGrowth'),
    appreciation: val('appr'), investReturn: val('ret'), years: val('yearsHeld'), upkeepPct: val('upkeep'),
    buyCostsPct: val('buyCosts'), rate, tenureYears: months / 12 };
  const r = rentVsBuy(inputs);
  const growth = rentBreakEven(inputs);
  const gap = r.buyWealth - r.rentWealth;
  const upfront = inputs.price * (inputs.downPct + inputs.buyCostsPct) / 100;
  metrics([
    ['Home equity', short(r.buyWealth), 'Home value less debt'],
    ['Renter’s balance', short(r.rentWealth), 'After rent and investments'],
    ['Break-even growth', growth === null ? 'Outside range' : pct(growth), 'Home price per year'],
  ]);
  const result = Math.abs(gap) < 0.5 ? 'Both paths finish level' :
    `${gap > 0 ? 'Buying' : 'Renting'} finishes ahead by <b>${inr(Math.abs(gap))}</b>`;
  describe(`${result} at the end of year ${inputs.years}. The purchase needs <b>${inr(upfront)}</b> upfront and an EMI of <b>${inr(r.emi)}</b>.`);
  line('Net wealth by year', r.path.map(y => String(y.year)), [
    { label: 'Home equity', values: r.path.map(y => y.buy), points: r.path.length < 4 },
    { label: 'Renter’s balance', values: r.path.map(y => y.rent), points: r.path.length < 4 },
  ]);
  notes((growth === null ? 'The model found no crossing between −10% and 30% annual home price growth. ' : '')
    + 'The renter invests the upfront cash and the monthly difference between ownership costs and rent. '
    + 'A negative balance represents a funding gap. Taxes and selling costs are excluded.');
  table('Year-end wealth', ['Year', 'Home equity', 'Renter’s balance', 'Buy minus rent'],
    r.path.map(y => [y.year, inr(y.buy), inr(y.rent), inr(y.buy - y.rent)]),
    r.path.map(y => [y.year, money(y.buy), money(y.rent), money(y.buy - y.rent)]));
}

function tax({ base }) {
  const first = summarise(base.slice(0, 12));
  const other80C = val('savings');
  const interest = Math.min(200000, first.interest);
  const principal = Math.min(150000 - other80C, first.principal);
  const t = taxComparison(val('salary'), { interest, principal, other80C });
  metrics([
    ['Old regime', inr(t.oldWithLoan), 'With eligible loan payments'],
    ['New regime', inr(t.newTax), 'Self-occupied home'],
    ['Loan tax saving', inr(t.loanSaving), 'Within the old regime'],
  ]);
  const result = t.better === 'tie' ? 'The estimated tax is the same under both regimes.' :
    `The ${t.better} regime gives a lower estimated tax by <b>${inr(t.difference)}</b>.`;
  describe(`${result} Without the loan, estimated tax under the old regime is <b>${inr(t.oldWithout)}</b>.`);
  notes('Illustration for a salaried resident under 60 in a self-occupied home. The model treats the first 12 payments as eligible in one tax year. '
    + 'Other eligible savings share the ₹1.5 lakh limit with principal. Interest has a separate ₹2 lakh limit.');
  const values = [
    ['Old without loan', 0, 0, t.oldWithout],
    ['Old with loan', interest, principal, t.oldWithLoan],
    ['New', 0, 0, t.newTax],
  ];
  table('Tax comparison', ['Regime', 'Interest deduction', 'Principal deduction', 'Tax with cess'],
    values.map(([name, ...amounts]) => [name, ...amounts.map(x => inr(x))]),
    values.map(([name, ...amounts]) => [name, ...amounts.map(money)]));
}

export function renderOther(page, l) {
  const render = { refinance: transfer, budget, compare, tax }[page.replace(/^#/, '')];
  if (render) render(l);
}
