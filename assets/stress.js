// Apply an incremental impairment to the gross home loan balance.
// Recovery applies only to impaired loans. Loss bps refer to the full balance.
export function stress(housingCrore, shockBps, recoveryPct) {
  if (![housingCrore, shockBps, recoveryPct].every(Number.isFinite) ||
      housingCrore <= 0 || shockBps < 0 || shockBps > 500 ||
      recoveryPct < 0 || recoveryPct > 100) {
    throw new RangeError('Use a positive balance, a shock of 0 to 500 basis points and a recovery of 0% to 100%.');
  }
  const impaired = housingCrore * (shockBps / 10000);
  const unrecovered = (100 - recoveryPct) / 100;
  return {
    impaired,
    recovered: impaired * (recoveryPct / 100),
    loss: impaired * unrecovered,
    lossBps: shockBps * unrecovered,
  };
}
