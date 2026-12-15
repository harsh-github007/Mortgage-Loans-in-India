import { test } from 'node:test';
import assert from 'node:assert/strict';
import { affordability, rentBreakEven } from '../assets/planning.js';
import { emi, rentVsBuy } from '../assets/loan.js';

const borrower = { income: 125000, other: 10000, cap: 40, rate: 7.55, months: 240, P: 5e6, shock: 2 };
const housing = { price: 7500000, downPct: 20, rate: 7.55, tenureYears: 20, years: 15,
  rent: 22000, rentGrowth: 5, appreciation: 5, investReturn: 10 };
const near = (x, y, tol = 1e-5) => assert.ok(Math.abs(x - y) < tol, `${x} vs ${y}`);

test('income cap includes other payments and handles a day-one rate shock', () => {
  const a = affordability(borrower);
  assert.equal(a.budget, 40000);
  assert.equal(a.capacity, 4946495);
  assert.equal(a.stressedCapacity, 4276251);
  near(a.share, 40.34613116752);
  near(a.stressedShare, 45.41594740883);
  near(a.emi, 40432.663959);
  near(a.stressedEmi, 46769.934261);
  assert.equal(affordability({ ...borrower, other: 55000 }).capacity, 0);
  assert.equal(affordability({ ...borrower, cap: 0 }).stressedCapacity, 0);
});

test('capacity is the largest affordable whole rupee across rates and payment terms', () => {
  for (const rate of [0, 1e-12, 5, 7.55, 20]) {
    for (const months of [1, 24, 180, 360]) {
      const a = affordability({ ...borrower, rate, months, shock: -1 });
      for (const [r, p] of [[rate, a.capacity], [Math.max(rate - 1, 0), a.stressedCapacity]]) {
        assert.ok(Number.isInteger(p));
        assert.ok(emi(p, r, months) <= a.budget);
        assert.ok(emi(p + 1, r, months) > a.budget);
      }
    }
  }
  assert.equal(affordability({ ...borrower, rate: 0, months: 240 }).capacity, 9600000);
});

test('rent break-even corresponds to equal wealth and revalues upkeep at each trial', () => {
  near(rentBreakEven(housing), 7.29401600949);
  for (const input of [housing, { ...housing, years: 1 }, { ...housing, years: 30, upkeepPct: 2 }]) {
    const appreciation = rentBreakEven(input);
    assert.ok(Number.isFinite(appreciation));
    const { buyWealth, rentWealth } = rentVsBuy({ ...input, appreciation });
    near(buyWealth, rentWealth);
  }
  assert.ok(rentBreakEven({ ...housing, upkeepPct: 1 }) > rentBreakEven(housing));
});

test('rent break-even solves a cash purchase independently using nominal monthly investment returns', () => {
  const cash = { ...housing, rent: 0, downPct: 100, upkeepPct: 0, buyCostsPct: 0 };
  near(rentBreakEven(cash), 100 * ((1 + cash.investReturn / 1200) ** 12 - 1));
  assert.equal(rentBreakEven({ ...cash, investReturn: 0 }), 0);
});

test('rent comparison returns null without a bracket in either direction', () => {
  assert.equal(rentBreakEven({ ...housing, years: 1, buyCostsPct: 40 }), null);
  assert.equal(rentBreakEven({ ...housing, price: 1e5, rent: 1e5, downPct: 100 }), null);
});

test('invalid income, comparison horizons and upkeep are rejected', () => {
  assert.throws(() => affordability({ ...borrower, income: 0 }), RangeError);
  assert.throws(() => affordability({ ...borrower, cap: 120 }), RangeError);
  assert.throws(() => rentBreakEven({ ...housing, upkeepPct: 2.1 }), RangeError);
  for (const years of [0, 1.5, 31]) assert.throws(() => rentBreakEven({ ...housing, years }), RangeError);
});
