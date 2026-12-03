export function excelCsv(rows) {
  const cell = (value) => {
    let s = String(value);
    if (/^\s*[=+@-]|^[\t\r\n]/.test(s)) s = "'" + s;
    return (
      String.fromCharCode(34) +
      s.replaceAll(String.fromCharCode(34), String.fromCharCode(34, 34)) +
      String.fromCharCode(34)
    );
  };
  return "\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n");
}
