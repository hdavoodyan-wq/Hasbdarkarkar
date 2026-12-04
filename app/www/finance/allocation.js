// Each prior open item belongs to exactly one book, project and beneficiary.
export function allocate(events, entry) {
  const result = [];
  for (const party of new Set(
    entry.lines.map((l) => l.party).filter(Boolean),
  )) {
    const delta = (e) =>
      e.lines.reduce(
        (a, l) =>
          l.party === party
            ? a +
              BigInt(l.amount) *
                (["receivable", "deposit"].includes(l.account) ? 1n : -1n)
            : a,
        0n,
      );
    const prior = events.filter((e) => e.project === entry.project);
    const reversed = new Set(
      prior.filter((e) => e.kind === "reverse").map((e) => e.values.original),
    );
    const lots = new Map();
    for (const event of prior) {
      if (event.kind === "reverse" || reversed.has(event.id)) continue;
      let remaining = delta(event);
      for (const link of event.allocations || []) {
        if (link.party !== party) continue;
        const n = BigInt(link.applied);
        lots.get(link.source).remaining += n;
        remaining -= n;
      }
      if (remaining)
        lots.set(event.id, { id: event.id, date: event.date, remaining });
    }
    let available = delta(entry);
    for (const lot of [...lots.values()].sort(
      (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id),
    )) {
      if (!available || !lot.remaining || available > 0n === lot.remaining > 0n)
        continue;
      const take =
        available > 0n
          ? available < -lot.remaining
            ? available
            : -lot.remaining
          : available > -lot.remaining
            ? available
            : -lot.remaining;
      result.push({ party, source: lot.id, applied: String(take) });
      available -= take;
    }
  }
  return result;
}
