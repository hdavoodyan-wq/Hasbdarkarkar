const key = (s) =>
  String(s)
    .normalize("NFKC")
    .replaceAll("ي", "ی")
    .replaceAll("ك", "ک")
    .toLocaleLowerCase("fa")
    .trim();
export const search = (rows, query, label) =>
  rows.filter((row) => key(label(row)).includes(key(query)));
