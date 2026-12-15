import { emi, rentVsBuy, MAX_MONTHS } from './loan.js';

// Maximum whole rupees with the exact (unrounded) EMI within budget.
function capacityFor(budget, rate, months) {
  const amount = Math.floor(budget / emi(1, rate, months));
  if (!Number.isSafeInteger(amount) || amount >= Number.MAX_SAFE_INTEGER) {
    throw new RangeError('Budget exceeds whole-rupee precision.');
  }
  // Division by the unit EMI may round across a whole-rupee boundary.
  if (emi(amount, rate, months) > budget) return amount - 1;
  if (emi(amount + 1, rate, months) <= budget) return amount + 1;
  return amount;
}

/**
 * User-defined monthly debt service cap. Income and other commitments are
 * monthly rupees. Shares include all EMIs and are expressed as percentages.
 * The shock is a rate change in percentage points, applied from month one.
 */
export function affordability({ income, other = 0, cap, rate, months, P, shock = 0 }) {
  if (![income, other, cap, rate, P, shock].every(Number.isFinite) ||
      income <= 0 || other < 0 || P < 0 || cap < 0 || cap > 100 || rate < 0 ||
      !Number.isInteger(months) || months < 1 || months > MAX_MONTHS) {
    throw new RangeError('Check monthly income, commitments, loan terms and the percentage cap.');
  }
  const budget = Math.max(0, income * (cap / 100) - other);
  const stressedRate = Math.max(0, rate + shock);
  const payment = emi(P, rate, months);
  const stressedEmi = emi(P, stressedRate, months);
  return {
    budget,
    capacity: capacityFor(budget, rate, months),
    stressedCapacity: capacityFor(budget, stressedRate, months),
    emi: payment,
    stressedEmi,
    share: 100 * (payment + other) / income,
    stressedShare: 100 * (stressedEmi + other) / income,
  };
}

/**
 * Solve for equal terminal wealth. Every trial revalues upkeep with the
 * home and uses the same monthly return convention as the comparison.
 * A null result means the endpoints do not bracket a crossing.
 */
export function rentBreakEven(inputs) {
  const { years, upkeepPct = 0.5, price } = inputs;
  if (!Number.isInteger(years) || years < 1 || years > 30 ||
      !Number.isFinite(upkeepPct) || upkeepPct < 0 || upkeepPct > 2 ||
      !Number.isFinite(price) || price <= 0) {
    throw new RangeError('Use a positive price, 1 to 30 whole years and 0% to 2% annual upkeep.');
  }
  function gap(appreciation) {
    const { buyWealth, rentWealth } = rentVsBuy({ ...inputs, appreciation });
    const value = buyWealth - rentWealth;
    if (!Number.isFinite(value)) throw new RangeError('Check rent and investment assumptions.');
    return value;
  }
  let lo = -10, hi = 30;
  const low = gap(lo), high = gap(hi);
  if (low === 0) return lo;
  if (high === 0) return hi;
  if (Math.sign(low) === Math.sign(high)) return null;
  for (let i = 0; i < 52; i++) {
    const mid = (lo + hi) / 2;
    const value = gap(mid);
    if (value === 0) return mid;
    if (Math.sign(value) === Math.sign(low)) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
