export function normalizeName(value) {
  return value
    .normalize("NFKC")
    .replaceAll("ي", "ی")
    .replaceAll("ك", "ک")
    .trim()
    .replace(/\s+/gu, " ");
}
