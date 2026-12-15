import test from 'node:test';
import assert from 'node:assert/strict';
import {schedule, MAX_MONTHS} from '../assets/loan.js';

const plan = options => schedule(2500000, 8, 180, options);

test('same-month events commute and duplicate rate quotes do not alter payments', () => {
  const rate = {month: 12, rate: 9};
  const a = {month: 12, amount: 10000}, b = {month: 12, amount: 25000};
  const one = plan({rateChanges: [rate], prepayments: [{month: 12, amount: 35000}]});
  assert.deepEqual(plan({rateChanges: [rate, rate], prepayments: [b,a]}), one);
  assert.equal(one[11].interest, one[11].opening * 9 / 1200);
  assert.equal(one[11].prepaid, 35000);
});

test('the input order cannot silently decide which rate applies', () => {
  const a = {month: 12, rate: 9}, b = {month: 12, rate: 10};
  for (const rateChanges of [[a,b],[b,a]]) {
    assert.throws(() => plan({rateChanges}), /Conflicting/);
  }
});

test('reject invalid data even when early payoff hides the event', () => {
  for (const month of [0, -1, 1.5, '1', MAX_MONTHS + 1]) {
    assert.throws(() => plan({prepayments: [{month,amount: 5}]}), RangeError);
    assert.throws(() => plan({rateChanges: [{month,rate: 5}]}), RangeError);
  }
  for (const amount of [-1, NaN, Infinity, '1000']) {
    assert.throws(() => plan({prepayments: [{month: 2,amount}]}), RangeError);
    assert.throws(() => plan({extraMonthly: 3e6,rateChanges: [{month: 12, rate: amount}]}), RangeError);
  }
  assert.deepEqual(plan({prepayments: [{month: 0, amount: 0}]}),plan({}));
  assert.deepEqual(plan({prepayments: [{month: 300, amount: 5}]}),plan({}));
});
