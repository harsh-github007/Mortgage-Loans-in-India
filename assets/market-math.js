const growth = (current, previous) => 100 * (current - previous) / previous;

// Both YYYY-MM and YYYY-MM-DD occur in the RBI tables. March 2026
// belongs to both series, with a different reference date in each.
export function creditRows(data, monthly = false) {
  return data.observations
    .filter(({ date }) => {
      const month = date.slice(0, 7);
      return monthly ? month >= '2025-07' && month <= '2026-05' : month.endsWith('-03');
    })
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((row, i, rows) => {
      const previous = rows[i - 1];
      // Only the two observations with a separate merger adjustment
      // support comparable growth. March 2023 predates the merger.
      let adjustedChange = null;
      const period = row.date.slice(0, 7);
      const prior = previous?.date.slice(0, 7);
      if (period === '2024-03' && prior === '2023-03' && row.housingExMerger != null) {
        adjustedChange = growth(row.housingExMerger, previous.housing);
      } else if (period === '2025-03' && prior === '2024-03' &&
                 row.housingExMerger != null && previous.housingExMerger != null) {
        adjustedChange = growth(row.housingExMerger, previous.housingExMerger);
      }
      return {
        ...row,
        change: previous ? growth(row.housing, previous.housing) : null,
        share: 100 * row.housing / row.personal,
        adjustedChange,
      };
    });
}

export function median(values) {
  if (!values.length || !values.every(Number.isFinite)) {
    throw new RangeError('A median requires at least one value and all values must be finite.');
  }
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}
