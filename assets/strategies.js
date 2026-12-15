// Strategy inputs are rupees, whole months and annual rates in percent.
// Loan rates are nominal with monthly accrual. The discount is annual effective.
import { emi, schedule, summarise, MAX_MONTHS } from './loan.js';

function nonnegative(...values) {
  if (!values.every(v => Number.isFinite(v) && v >= 0)) {
    throw new RangeError('Enter finite, nonnegative rates and cash amounts.');
  }
}

function checkLoan(P, rate, months, after = 0) {
  nonnegative(P, rate);
  if (P === 0 || !Number.isInteger(months) || months < 1 || months > MAX_MONTHS ||
      !Number.isInteger(after) || after < 0 || after >= months) {
    throw new RangeError('A positive loan and at least one unpaid instalment are required.');
  }
}

/**
 * Compare a balance transfer after the requested number of completed payments.
 * Both loans end on the original date. Fees are paid in cash on the switch date.
 * At each holding period the borrower settles both hypothetical loans. Each
 * difference in closing balances is a single terminal cash flow, not cumulative.
 */
export function refinance({ P, rate, months, after = 0, offer, fees = 0, horizon = months - after, discount = 0 }) {
  checkLoan(P, rate, months, after);
  nonnegative(offer, fees, discount);
  if (!Number.isInteger(horizon) || horizon < 0) throw new RangeError('Invalid holding period.');
  const remaining = months - after;
  horizon = Math.min(horizon, remaining);
  const oldRows = schedule(P, rate, months).slice(after);
  const balance = oldRows[0].opening;
  const newRows = rate === offer ? oldRows : schedule(balance, offer, remaining);
  const oldEmi = oldRows[0].emi;
  const newEmi = newRows[0].emi;
  const series = [{ month: 0, netSaving: -fees, feeCeiling: 0, oldBalance: balance, newBalance: balance }];
  const monthlyLogDiscount = Math.log1p(discount / 100) / 12;
  let pvPayments = 0;
  let nominalSaving = -fees;
  for (let m = 1; m <= remaining; m++) {
    const old = oldRows[m - 1], next = newRows[m - 1];
    const df = Math.exp(-monthlyLogDiscount * m);
    const difference = old.emi - next.emi;
    nominalSaving += difference;
    pvPayments += difference * df;
    const feeCeiling = pvPayments + (old.closing - next.closing) * df;
    series.push({ month: m, netSaving: feeCeiling - fees, feeCeiling,
      oldBalance: old.closing, newBalance: next.closing });
  }
  const { netSaving, feeCeiling } = series[horizon];
  // Ignore the vacuous zero at time zero if the transfer only increases cost.
  const breakEven = offer > rate ? null : series.find(x => x.netSaving >= 0)?.month ?? null;
  return { balance, remaining, oldEmi, newEmi, emiSaving: oldEmi - newEmi,
    nominalSaving, horizon, netSaving, feeCeiling, breakEven, series };
}

/**
 * Smallest whole-rupee monthly extra that closes by target. A lump after
 * payoff has no effect. Interest is measured against the unmodified loan.
 */
export function targetPayment({ P, rate, months, target, lump = 0, lumpMonth = 0 }) {
  checkLoan(P, rate, months);
  nonnegative(lump);
  if (!Number.isInteger(target) || target < 1 ||
      (lump > 0 && (!Number.isInteger(lumpMonth) || lumpMonth < 1))) {
    throw new RangeError('Use positive whole months for the target and any lump sum.');
  }
  const prepayments = lump > 0 ? [{ month: lumpMonth, amount: lump }] : [];
  const plan = extraMonthly => schedule(P, rate, months, { mode: 'tenure', prepayments, extraMonthly });
  // Repayment time is nonincreasing in the monthly extra. Paying the entire
  // opening principal on top of the EMI is a guaranteed feasible upper bound.
  let lo = 0, hi = Math.ceil(P);
  if (!Number.isSafeInteger(hi)) throw new RangeError('Amount exceeds whole-rupee precision.');
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (plan(mid).length <= target) hi = mid;
    else lo = mid + 1;
  }
  const rows = plan(lo);
  const s = summarise(rows);
  const baseInterest = summarise(schedule(P, rate, months)).interest;
  return { extra: lo, emi: emi(P, rate, months), months: s.months,
    interest: s.interest, interestSaved: baseInterest - s.interest, prepaid: s.prepaid, rows };
}

/**
 * Each scenario starts after the same number of completed EMIs. The rate
 * floor is zero. fixed* fields keep the end date. The other fields keep
 * the original payment unless a recast is necessary.
 */
export function rateSensitivity({ P, rate, months, after = 0 }) {
  checkLoan(P, rate, months, after);
  const base = summarise(schedule(P, rate, months));
  return [-100, -50, 0, 50, 100, 200].map(bps => {
    const next = Math.max(0, rate + bps / 100);
    const rateChanges = [{ month: after + 1, rate: next }];
    const keepPayment = schedule(P, rate, months, { rateChanges });
    const keepTerm = schedule(P, rate, months, { mode: 'emi', rateChanges });
    const s = summarise(keepPayment);
    const fixedInterest = summarise(keepTerm).interest;
    return { bps, rate: next, emi: keepPayment[after].emi, months: s.months,
      interest: s.interest, interestDelta: s.interest - base.interest,
      fixedEmi: keepTerm[after].emi, fixedInterest, fixedInterestDelta: fixedInterest - base.interest,
      recast: keepPayment[after].recast, recastReason: keepPayment[after].recastReason };
  });
}
