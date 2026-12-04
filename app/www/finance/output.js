import { printControls } from "./print-options.js";
import { credit, validLogo } from "./letterhead.js";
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
    e.letterhead?.title,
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
    credit,
  ]
    .filter(Boolean)
    .join("\n");
}
function documentShell(title, head, book, date) {
  const article = node("article", null, "print-document paper-doc"),
    header = node("div", null, "doc-head"),
    identity = node("div");
  if (validLogo(head?.logo)) {
    const img = node("img");
    img.src = head.logo;
    img.alt = "لوگوی مجموعه";
    header.append(img);
  }
  identity.append(
    node("strong", head?.title || book),
    node("small", head?.title ? book : "دفتر کار و دستمزد"),
  );
  header.append(identity);
  article.append(header);
  const line = node("div", null, "doc-title");
  line.append(node("h2", title), node("time", date));
  article.append(line);
  return article;
}
function datum(label, value) {
  const d = node("div");
  d.append(node("small", label), node("strong", value));
  return d;
}
function finish(article, signatures) {
  const sig = node("div", null, "doc-signatures");
  for (const title of signatures) sig.append(node("span", title));
  article.append(sig, node("footer", credit, "doc-credit"));
}
export function report(host, head, book, events, scope, date, issuerMarks) {
  const d = node("dialog", null, "document-dialog"),
    article = documentShell("گزارش گردش حساب", head, book, faDate(date));
  article.append(node("p", scope, "doc-scope"));
  const table = node("table"),
    thead = table.createTHead(),
    tr = thead.insertRow();
  for (const t of ["تاریخ", "شرح سند", "مبلغ (تومان)"])
    tr.append(node("th", t));
  const body = table.createTBody();
  for (const e of events) {
    const row = body.insertRow();
    row.insertCell().textContent = faDate(e.date);
    const desc = row.insertCell();
    desc.append(
      node("strong", kinds[e.kind]),
      node("small", [e.partyName, e.projectName].filter(Boolean).join(" · ")),
    );
    row.insertCell().textContent = toman(e.amount);
  }
  article.append(table);
  if (!events.length)
    article.append(node("p", "سندی برای این انتخاب ثبت نشده است."));
  finish(article, ["تنظیم‌کننده", "تأیید مسئول"]);
  printControls(d, article, issuerMarks);
  d.append(
    article,
    action("چاپ / ذخیره PDF", () => window.print()),
    action("بستن", () => d.close()),
  );
  host.append(d);
  d.onclose = () => d.remove();
  d.showModal();
}
export function receipt(e, host) {
  const d = node("dialog", null, "document-dialog");
  host.append(d);
  d.onclose = () => d.remove();
  const article = documentShell(
    "رسید " + kinds[e.kind],
    e.letterhead,
    e.bookName,
    faDate(e.date),
  );
  const meta = node("div", null, "doc-meta");
  meta.append(
    datum("طرف حساب", e.partyName),
    datum("پروژه", e.projectName || "بدون پروژه"),
  );
  if (e.values.method) meta.append(datum("روش پرداخت", e.values.method));
  if (e.values.reference)
    meta.append(datum("شماره پیگیری", e.values.reference));
  article.append(meta);
  const total = node("div", null, "doc-amount");
  total.append(
    node("small", "مبلغ سند"),
    node("strong", toman(e.amount) + " تومان"),
    node("small", numberWords(BigInt(e.amount)) + " ریال"),
  );
  article.append(total);
  if (e.kind === "work") {
    for (const line of receiptText(e)
      .split("\n")
      .filter((l) => /^(نرخ روزانه|مقدار:|پاداش:|کسری:)/.test(l)))
      article.append(node("p", line));
  }
  article.append(
    datum("ماندهٔ حساب در پروژه هنگام صدور", toman(e.remaining) + " تومان"),
    node("small", "شناسهٔ سند", "doc-id-label"),
    node("bdi", e.id, "doc-id"),
  );
  finish(article, ["امضای دریافت‌کننده", "امضای مسئول"]);
  printControls(d, article, e.letterhead);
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
export async function exportWorkbook(sheets, head = {}, book = "") {
  const { default: Excel } = await import("exceljs");
  const wb = new Excel.Workbook();
  for (const [title, rows] of Object.entries(sheets)) {
    const sheet = wb.addWorksheet(title, { views: [{ rightToLeft: true }] });
    if (title === "گزارش") {
      const titleRow = sheet.addRow([head.title || book]);
      sheet.mergeCells(1, 1, 1, 5);
      titleRow.height = 48;
      titleRow.font = { bold: true, size: 18, color: { argb: "FF51376E" } };
      if (validLogo(head.logo)) {
        const id = wb.addImage({ base64: head.logo, extension: "png" });
        sheet.addImage(id, {
          tl: { col: 5, row: 0 },
          ext: { width: 54, height: 54 },
        });
      }
      sheet.addRow(["گزارش گردش حساب", book]);
    }
    sheet.addRows(rows);
    if (title === "گزارش") {
      sheet.addRow([credit]);
      sheet.getRow(3).font = { bold: true };
      sheet.headerFooter.oddFooter = "&C" + credit;
    }

    if (title !== "گزارش") sheet.getRow(1).font = { bold: true };
    sheet.columns.forEach((c) => (c.width = 24));
  }
  download(
    await wb.xlsx.writeBuffer(),
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "hesabyar.xlsx",
  );
}
window.addEventListener("beforeprint", () => {
  const doc = document.querySelector("dialog[open] .paper-doc");
  if (doc && !document.querySelector("body>.print-copy")) {
    const copy = doc.cloneNode(true);
    copy.classList.add("print-copy");
    document.body.append(copy);
  }
});
window.addEventListener("afterprint", () =>
  document.querySelector("body>.print-copy")?.remove(),
);
