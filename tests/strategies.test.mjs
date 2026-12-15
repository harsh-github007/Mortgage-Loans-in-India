import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emi, monthsToRepay, schedule, summarise, taxOld, taxNew, taxComparison } from '../assets/loan.js';
import { refinance, targetPayment, rateSensitivity } from '../assets/strategies.js';

const loan = { P: 5e6, rate: 7.55, months: 240 };
const offer = { ...loan, after: 36, offer: 6.9, fees: 30_000, horizon: 60, discount: 6 };
const near = (a, b, tol = 1e-5) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

// Present value of n payments of one rupee. Independent of the loan engine.
const annuity = (r, n) => r ? (1 - (1 + r) ** -n) / r : n;

test('near-zero rates and exact whole-month endpoints invert without a phantom payment', () => {
  for (const r of [0, 1e-14, 1e-6, 2.5, 7.55, 8.5, 10, 17, 25]) {
    for (const n of [1, 3, 12, 36, 59, 120, 240, 300, 360]) {
      const pay = emi(loan.P, r, n);
      assert.equal(monthsToRepay(loan.P, r, pay), n);
      assert.equal(monthsToRepay(loan.P, r, pay - 0.01), n + 1);
      const rows = schedule(loan.P, r, n);
      assert.equal(rows.length, n);
      assert.equal(rows.at(-1).closing, 0);
      near(summarise(rows).paid, pay * n);
    }
  }
  near(emi(loan.P, 1e-14, 240), loan.P / 240);
  assert.equal(monthsToRepay(loan.P, 0, 0), Infinity);
});

test('each month balances, even with a payment reset, duplicate events and a capped final prepayment', () => {
  for (const mode of ['emi', 'tenure']) {
    const rows = schedule(loan.P, loan.rate, 240, { mode,
      rateChanges: [{ month: 9, rate: 7.8 }, { month: 15, rate: 6 }],
      extraMonthly: 500,
      prepayments: [{ month: 9, amount: 250_000 }, { month: 9, amount: 250_000 }, { month: 40, amount: 1e8 }] });
    assert.equal(rows[8].prepaid, 500_500);
    assert.equal(rows.length, 40);
    assert.equal(rows.at(-1).closing, 0);
    for (const row of rows) {
      near(row.interest, row.opening * row.rate / 1200);
      near(row.emi, row.interest + row.principal);
      near(row.closing, row.opening - row.principal - row.prepaid);
      assert.ok(row.closing >= 0 && row.principal >= 0 && row.prepaid >= 0);
    }
    const s = summarise(rows);
    near(s.paid, loan.P + s.interest);
  }
});

test('interest-only and barely amortising resets recast the EMI instead of truncating principal', () => {
  const { P, rate, months } = loan;
  const opening = schedule(P, rate, months)[12].opening;
  const almostInterestOnly = (emi(P, rate, months) - 0.05) * 1200 / opening;
  assert.ok(monthsToRepay(opening, almostInterestOnly, emi(P, rate, months)) > 1200);
  for (const [shock, reason] of [[25, 'interest'], [almostInterestOnly, 'limit']]) {
    const rows = schedule(P, rate, months, { rateChanges: [{ month: 13, rate: shock }] });
    assert.equal(rows.length, months);
    assert.equal(rows[12].recast, true);
    assert.equal(rows[12].recastReason, reason);
    near(rows[12].emi, opening / annuity(shock / 1200, months - 12));
    assert.equal(rows.at(-1).closing, 0);
    near(summarise(rows).principal, P);
  }
});

test('refinancing prices both loan balances and payments at the switch date', () => {
  const r = refinance(offer);
  const oldRate = offer.rate / 1200, newRate = offer.offer / 1200;
  const discount = (1 + offer.discount / 100) ** (1 / 12) - 1;
  const oldPayment = offer.P / annuity(oldRate, offer.months);
  const balance = oldPayment * annuity(oldRate, r.remaining);
  const newPayment = balance / annuity(newRate, r.remaining);
  assert.equal(r.remaining, offer.months - offer.after);
  near(r.balance, balance);
  near(r.newEmi, newPayment);
  near(r.emiSaving, oldPayment - newPayment);
  for (const { month, netSaving, feeCeiling, oldBalance, newBalance } of r.series) {
    near(oldBalance, oldPayment * annuity(oldRate, r.remaining - month));
    near(newBalance, newPayment * annuity(newRate, r.remaining - month));
    const pv = (oldPayment - newPayment) * annuity(discount, month)
      + (oldBalance - newBalance) / (1 + discount) ** month;
    near(feeCeiling, pv);
    near(netSaving, pv - offer.fees);
  }
  assert.equal(r.series.length, r.remaining + 1);
  assert.equal(r.series.at(-1).oldBalance, 0);
  assert.equal(r.series.at(-1).newBalance, 0);
  near(r.netSaving, 91360.679398);
  near(r.feeCeiling, r.netSaving + offer.fees);
  near(r.nominalSaving, (oldPayment - newPayment) * r.remaining - offer.fees);
  assert.equal(r.breakEven, 13);
  assert.ok(r.series[r.breakEven].netSaving >= 0 && r.series.slice(0, r.breakEven).every(x => x.netSaving < 0));
  assert.ok(r.breakEven < Math.ceil(offer.fees / r.emiSaving));
});

test('refinancing treats upfront fees, no benefit, zero rates and short horizons consistently', () => {
  const atSwitch = refinance({ ...offer, horizon: 0 });
  assert.equal(atSwitch.netSaving, -offer.fees);
  assert.equal(atSwitch.feeCeiling, 0);
  const even = refinance({ ...offer, offer: offer.rate });
  assert.equal(even.netSaving, -offer.fees);
  assert.equal(even.breakEven, null);
  assert.equal(refinance({ ...offer, fees: 0 }).breakEven, 0);
  assert.equal(refinance({ ...offer, fees: 0, offer: 8 }).breakEven, null);
  assert.equal(refinance({ ...offer, fees: 1e7 }).breakEven, null);
  const last = refinance({ ...offer, after: 239, offer: 0, horizon: 600, discount: 0 });
  assert.equal(last.horizon, 1);
  near(last.netSaving, last.nominalSaving);
  near(last.newEmi, last.balance);
  const one = refinance({ P: 120_000, rate: 12, months: 1, offer: 0, fees: 1_200, horizon: 1 });
  near(one.netSaving, 0);
  assert.equal(one.breakEven, 1);
});

test('target solver returns the smallest feasible whole-rupee extra with or without a lump sum', () => {
  for (const rate of [0, 7.55, 15]) {
    for (const target of [1, 36, 180, 240]) {
      for (const [lump, lumpMonth] of [[0, 0], [5e5, 36], [1e7, 36], [5e5, 200]]) {
        const r = targetPayment({ ...loan, rate, target, lump, lumpMonth });
        const monthly = rate / 1200;
        const lumpPV = lumpMonth <= target ? lump / (1 + monthly) ** lumpMonth : 0;
        const expected = (loan.P - lumpPV) / annuity(monthly, target) - r.emi;
        assert.equal(r.extra, Math.max(0, Math.ceil(expected - 1e-6)));
        assert.ok(r.months <= target);
        assert.equal(r.rows.at(-1).closing, 0);
        if (r.extra > 0) {
          const lower = schedule(loan.P, rate, loan.months, { extraMonthly: r.extra - 1,
            prepayments: [{ month: lumpMonth, amount: lump }] });
          assert.ok(lower.length > target);
        }
      }
    }
  }
  const r = targetPayment({ ...loan, target: 180, lump: 5e5, lumpMonth: 36 });
  assert.equal(r.extra, 2351);
  near(r.interestSaved, 1502932.17711);
});

test('rate sensitivity applies shocks strictly after the requested number of completed payments', () => {
  const after = 12;
  const paths = rateSensitivity({ ...loan, after });
  assert.deepEqual(paths.map(s => s.bps), [-100, -50, 0, 50, 100, 200]);
  const base = schedule(loan.P, loan.rate, loan.months);
  for (const r of paths) {
    const balance = base[after - 1].closing;
    near(r.fixedEmi, balance / annuity(r.rate / 1200, loan.months - after));
    near(r.fixedInterestDelta, (r.fixedEmi - base[0].emi) * (loan.months - after));
    if (!r.recast) near(r.emi, base[0].emi);
    if (r.bps === 0) {
      assert.equal(r.months, loan.months);
      assert.equal(r.interestDelta, 0);
      assert.equal(r.fixedInterestDelta, 0);
    }
  }
  const longer = rateSensitivity({ ...loan, months: 360, after });
  assert.equal(longer.at(-1).recast, true);
  assert.equal(longer.at(-1).recastReason, 'interest');
  const zero = rateSensitivity({ P: 1200, rate: 0, months: 1, after: 0 });
  assert.equal(zero[0].rate, 0);
  assert.equal(zero[0].interest, 0);
  // Keeping the original payment leaves ₹2 after the first instalment.
  assert.equal(zero.at(-1).months, 2);
  near(zero.at(-1).interest, 2 + 2 * 2 / 1200);
  near(zero.at(-1).fixedInterest, 2);
});

test('invalid strategies reject unsupported time ranges and nonfinite cash flows', () => {
  assert.throws(() => refinance({ ...offer, after: offer.months }), RangeError);
  assert.throws(() => refinance({ ...offer, fees: NaN }), RangeError);
  assert.throws(() => rateSensitivity({ ...loan, after: -1 }), RangeError);
  assert.throws(() => targetPayment({ ...loan, target: 0 }), RangeError);
  assert.throws(() => targetPayment({ ...loan, target: 4, lump: 50_000 }), RangeError);
  assert.throws(() => schedule(loan.P, loan.rate, 1201), RangeError);
});

test('taxable income rounds to tens before rebates and final amounts round after cess', () => {
  assert.equal(taxOld(550004.99), 0);
  assert.equal(taxOld(550005), 13000);
  assert.equal(taxNew(1275004.99), 0);
  assert.equal(taxNew(1275005), 10);
  assert.equal(taxNew(1285045), 10450);
  assert.equal(taxNew(1285056), 10460);
  assert.equal(taxComparison(400000, { interest: 0, principal: 0 }).better, 'tie');
});
