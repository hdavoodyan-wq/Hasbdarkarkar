import { kinds, toman } from "./ledger.js";
export const faDate = (s) =>
  new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeZone: "Asia/Tehran",
  }).format(new Date(s + "T12:00:00Z"));
export function node(tag, text, cls) {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  if (cls) n.className = cls;
  return n;
}
export function action(text, fn, cls = "secondary") {
  const b = node("button", text, cls);
  b.type = "button";
  b.onclick = fn;
  return b;
}
export function download(data, type, filename) {
  const a = node("a");
  const url = URL.createObjectURL(new Blob([data], { type }));
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function numberWords(n) {
  const small =
    "صفر یک دو سه چهار پنج شش هفت هشت نه ده یازده دوازده سیزده چهارده پانزده شانزده هفده هجده نوزده".split(
      " ",
    );
  const tens = [
    "",
    "",
    "بیست",
    "سی",
    "چهل",
    "پنجاه",
    "شصت",
    "هفتاد",
    "هشتاد",
    "نود",
  ];
  const hundreds = [
    "",
    "صد",
    "دویست",
    "سیصد",
    "چهارصد",
    "پانصد",
    "ششصد",
    "هفتصد",
    "هشتصد",
    "نهصد",
  ];
  const scales = [
    "",
    "هزار",
    "میلیون",
    "میلیارد",
    "تریلیون",
    "کوادریلیون",
    "کوینتیلیون",
  ];
  if (n < 0n) return "منفی " + numberWords(-n);
  if (!n) return small[0];
  const parts = [];
  for (let i = 0; n; i++, n /= 1000n) {
    const k = Number(n % 1000n);
    if (!k) continue;
    const r = k % 100;
    const part = [
      hundreds[Math.floor(k / 100)],
      r < 20 ? (r ? small[r] : "") : tens[Math.floor(r / 10)],
      r >= 20 && r % 10 ? small[r % 10] : "",
    ]
      .filter(Boolean)
      .join(" و ");
    parts.unshift([part, scales[i]].filter(Boolean).join(" "));
  }
  return parts.join(" و ");
}
export function receiptText(e) {
  const n = BigInt(e.amount);
  return [
    "رسید " + kinds[e.kind],
    e.bookName,
    "شناسه: " + e.id,
    faDate(e.date),
    e.partyName,
    e.projectName,
    e.kind === "work" && e.values.rate
      ? "نرخ روزانه: " + e.values.rate + " تومان"
      : "",
    e.kind === "work" && e.values.quantity
      ? "مقدار: " +
        e.values.quantity +
        " " +
        e.values.unit +
        " × " +
        e.values.pieceRate +
        " تومان"
      : "",
    e.kind === "work" && e.values.bonus
      ? "پاداش: " + e.values.bonus + " تومان"
      : "",
    e.kind === "work" && e.values.deduction
      ? "کسری: " + e.values.deduction + " تومان"
      : "",
    e.values.method ? "روش: " + e.values.method : "",
    "مبلغ: " + toman(n) + " تومان",
    numberWords(n) + " ریال",
    "ماندهٔ این حساب در پروژه هنگام صدور: " + toman(e.remaining) + " تومان",
    e.values.reference ? "شماره پیگیری: " + e.values.reference : "",
  ]
    .filter(Boolean)
    .join("\n");
}
export function receipt(e, host) {
  const d = node("dialog");
  host.append(d);
  d.onclose = () => d.remove();
  const article = node("article", null, "print-document");
  article.append(
    node("h2", "حساب‌یار کارگر"),
    node("pre", receiptText(e)),
    node("p", "امضای دریافت‌کننده                       امضای مسئول"),
  );
  d.append(
    article,
    action("چاپ / ذخیره PDF", () => window.print()),
    action("ذخیره متن رسید", () =>
      download(
        receiptText(e),
        "text/plain;charset=utf-8",
        "receipt-" + e.id + ".txt",
      ),
    ),
  );
  if (navigator.share)
    d.append(
      action("اشتراک‌گذاری", async () => {
        try {
          await navigator.share({ text: receiptText(e) });
        } catch (err) {
          if (err.name !== "AbortError")
            d.append(node("p", "اشتراک‌گذاری انجام نشد."));
        }
      }),
    );
  d.append(action("بستن", () => d.close()));
  d.showModal();
}
export async function exportWorkbook(sheets) {
  const { default: Excel } = await import("exceljs");
  const wb = new Excel.Workbook();
  for (const [title, rows] of Object.entries(sheets)) {
    const sheet = wb.addWorksheet(title, { views: [{ rightToLeft: true }] });
    sheet.addRows(rows);
    sheet.getRow(1).font = { bold: true };
    sheet.columns.forEach((c) => (c.width = 24));
  }
  download(
    await wb.xlsx.writeBuffer(),
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "hesabyar.xlsx",
  );
}
