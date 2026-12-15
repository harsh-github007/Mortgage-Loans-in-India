import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { creditRows, median } from '../assets/market-math.js';

const read = name => JSON.parse(readFileSync(new URL('../assets/' + name, import.meta.url), 'utf8'));
const housing = read('housing.json');
const disclosures = read('banks.json');
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-10, String(actual));

function checkSource(link, domain) {
  const url = new URL(link);
  assert.equal(url.protocol, 'https:');
  assert.equal(url.hostname.replace(/^www\./, ''), domain);
  assert.notEqual(url.pathname, '/');
}

test('each RBI observation has a unique reporting month, valid balances and a table reference', () => {
  assert.equal(housing.unit, '₹ crore');
  assert.match(housing.measure, /including priority sector housing/i);
  const months = new Set();
  for (const row of housing.observations) {
    const month = row.date.slice(0, 7);
    assert.ok(!months.has(month), month);
    months.add(month);
    const date = row.date.length === 7 ? row.date + '-01' : row.date;
    assert.equal(new Date(date).toISOString().slice(0, 10), date);
    assert.ok([row.priority, row.housing, row.personal].every(Number.isSafeInteger));
    assert.ok(0 < row.priority && row.priority <= row.housing && row.housing <= row.personal);
    if (row.housingExMerger != null) assert.ok(0 < row.housingExMerger && row.housingExMerger < row.housing);
    const source = housing.sources[row.source];
    assert.ok(source, row.date);
    checkSource(source.url, 'rbi.org.in');
    assert.match(source.title, /^RBI Table \d+/);
    assert.match(source.rows, /^4, 4\.2, 5\.[34]$/);
  }
  assert.equal(months.size, 24);
});

test('March and monthly observations use different baselines, preserving source data', () => {
  const input = { observations: [...housing.observations].reverse() };
  const original = structuredClone(input);
  const march = creditRows(input);
  const monthly = creditRows(input, true);
  assert.deepEqual(input, original);
  assert.deepEqual(march.map(r => r.date.slice(0, 7)), Array.from({ length: 14 }, (_, i) => (2013 + i) + '-03'));
  assert.deepEqual(monthly.map(r => r.date), [
    '2025-07-25', '2025-08-22', '2025-09-19', '2025-10-31', '2025-11-28', '2025-12-31',
    '2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31',
  ]);
  for (const rows of [march, monthly]) {
    assert.equal(rows[0].change, null);
    for (const [i, { change, share, adjustedChange, ...row }] of rows.entries()) {
      assert.deepEqual(row, original.observations.find(r => r.date === row.date));
      near(share, row.housing / row.personal * 100);
      if (i) near(change, (row.housing / rows[i - 1].housing - 1) * 100);
      if (!row.housingExMerger) assert.equal(adjustedChange, null);
    }
  }
  near(march.at(-1).change, 11.476121558145);
  near(monthly.at(-3).change, 1.520771300161);
  near(monthly.at(-2).change, -0.125478141446);
  near(monthly.at(-1).share, 48.025863284334);
});

test('merger-adjusted growth uses March 2023 reported and March 2024 adjusted bases', () => {
  const rows = creditRows(housing).filter(r => r.adjustedChange != null);
  assert.deepEqual(rows.map(r => r.date), ['2024-03', '2025-03']);
  near(rows[0].adjustedChange, 17.114160360473);
  near(rows[1].adjustedChange, 15.314877987594);
  near(rows[0].change, 36.538979210150);
  near(rows[1].change, 10.731614016180);
  const missing = { observations: housing.observations.filter(r => r.date !== '2024-03') };
  assert.ok(creditRows(missing).every(r => r.adjustedChange === null));
});

test('bank disclosures compare standalone ratios at common dates with bank-specific sources', () => {
  const domains = {
    AXIS: 'axis.bank.in', BOB: 'bankofbaroda.bank.in', HDFC: 'hdfc.bank.in',
    ICICI: 'icici.bank.in', KOTAK: 'kotak.bank.in', PNB: 'pnb.bank.in', SBI: 'sbi.bank.in',
  };
  assert.equal(disclosures.asOf, '2026-03-31');
  assert.match(disclosures.scope, /standalone/i);
  assert.deepEqual(disclosures.banks.map(b => b.id).sort(), Object.keys(domains).sort());
  for (const b of disclosures.banks) {
    assert.equal(b.previous.asOf, '2025-03-31');
    for (const row of [b, b.previous]) {
      assert.ok([row.gnpa, row.nnpa, row.crar].every(x => Number.isFinite(x) && x >= 0 && x <= 100));
      assert.ok(row.nnpa <= row.gnpa && row.crar > 0);
      checkSource(row.source ?? b.source, domains[b.id]);
      assert.ok((row.pages ?? b.pages).trim());
    }
    assert.ok(b.notes.trim());
    if (b.housingSource) {
      checkSource(b.housingSource, b.id==='BOB' ? 'nsearchives.nseindia.com' : domains[b.id]);
      assert.ok(b.housingPages.trim());
    }
    if (b.housingCrore === null) assert.equal(b.housingScope, null);
    else assert.ok(Number.isSafeInteger(b.housingCrore) && b.housingCrore > 0 && b.housingScope.trim());
  }
});

test('home loan disclosures are distinct from whole-bank and RBI sector figures', () => {
  const { banks, sector } = disclosures;
  const sbi = banks.find(b => b.id === 'SBI');
  const bob=banks.find(b=>b.id==='BOB');
  assert.equal(bob.housingGnpa, 1.06);
  assert.equal(bob.housingCrore, 150305);
  checkSource(bob.housingGnpaSource,'nsearchives.nseindia.com');
  assert.equal(sbi.housingGnpa, 0.60);
  assert.equal(sbi.housingPreviousGnpa, 0.72);
  assert.equal(sbi.gnpa, 1.49);
  checkSource(sbi.housingPreviousSource, 'sbi.bank.in');
  assert.equal(banks.find(b => b.id === 'KOTAK').housingCrore, null);
  assert.equal(sector.asOf, disclosures.asOf);
  assert.equal(sector.housingGnpa, 0.8);
  assert.equal(sector.allGnpa, 1.8);
  assert.match(sector.scope, /domestic operations/i);
  checkSource(sector.source, 'rbi.org.in');
  checkSource(sector.chart, 'rbi.org.in');
});

test('median handles odd and even counts numerically without sorting the input in place', () => {
  const values = [9, -1, 2, 10];
  assert.equal(median(values), 5.5);
  assert.deepEqual(values, [9, -1, 2, 10]);
  assert.equal(median([0]), 0);
  assert.equal(median(disclosures.banks.map(b => b.gnpa)), 1.4);
  assert.equal(median(disclosures.banks.map(b => b.nnpa)), 0.37);
  assert.equal(median(disclosures.banks.map(b => b.crar)), 17.18);
  for (const invalid of [[], [null, 1], [NaN], [Infinity]]) assert.throws(() => median(invalid), RangeError);
});
