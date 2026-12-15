import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stress } from '../assets/stress.js';

const { banks } = JSON.parse(readFileSync(new URL('../assets/banks.json', import.meta.url), 'utf8'));
const near = (n, expected) => assert.ok(Math.abs(n - expected) < 1e-10, n + ' vs ' + expected);

test('a 100 bp shock and 40% recovery give a 60 bp loss on each disclosed balance', () => {
  for (const [id, impaired, recovered, loss] of [
    ['SBI', 9442.10, 3776.84, 5665.26],
    ['PNB', 1298.32, 519.328, 778.992],
    ['AXIS', 1735.80, 694.32, 1041.48],
  ]) {
    const { housingCrore } = banks.find(b => b.id === id);
    const result = stress(housingCrore, 100, 40);
    near(result.impaired, impaired);
    near(result.recovered, recovered);
    near(result.loss, loss);
    near(result.lossBps, 60);
  }
});

test('zero shock and the maximum shock with no recovery or full recovery', () => {
  assert.deepEqual(stress(1000, 0, 40), { impaired: 0, recovered: 0, loss: 0, lossBps: 0 });
  assert.deepEqual(stress(1000, 500, 0), { impaired: 50, recovered: 0, loss: 50, lossBps: 500 });
  assert.deepEqual(stress(1000, 500, 100), { impaired: 50, recovered: 50, loss: 0, lossBps: 0 });
});

test('loss increases with impairment and falls with recovery without rounding small amounts', () => {
  const balance = 53.125;
  for (const shock of [0.01, 1, 87.5, 250, 500]) {
    for (const recovery of [0, 12.5, 50, 99.99]) {
      const s = stress(balance, shock, recovery);
      assert.ok(s.loss > stress(balance, shock / 2, recovery).loss);
      assert.ok(s.loss > stress(balance, shock, (recovery + 100) / 2).loss);
      near(s.recovered + s.loss, s.impaired);
      near(10000 * s.loss / balance, s.lossBps);
      near(stress(2 * balance, shock, recovery).loss, 2 * s.loss);
    }
  }
});

test('missing disclosures, invalid ranges and nonnumeric inputs are rejected', () => {
  for (const value of [undefined, null, '', '10', NaN, Infinity, -Infinity, false]) {
    assert.throws(() => stress(value, 100, 40), RangeError);
    assert.throws(() => stress(1000, value, 40), RangeError);
    assert.throws(() => stress(1000, 100, value), RangeError);
  }
  for (const args of [[], [10], [10, 0], [0, 100, 10], [-1, 100, 10],
    [10, -1, 10], [10, 500.01, 10], [10, 100, -1], [10, 100, 100.01]]) {
    assert.throws(() => stress(...args), RangeError);
  }
});
