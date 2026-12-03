export function reportTable(doc, rows) {
  const table = doc.createElement("table");
  for (const row of rows) {
    const tr = table.insertRow();
    for (const value of row) tr.insertCell().textContent = String(value);
  }
  return table;
}
