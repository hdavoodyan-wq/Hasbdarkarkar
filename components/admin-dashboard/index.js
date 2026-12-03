export function statusCounts(rows) {
  const counts = new Map();
  for (const row of rows)
    counts.set(row.status, (counts.get(row.status) ?? 0) + 1);
  return counts;
}
