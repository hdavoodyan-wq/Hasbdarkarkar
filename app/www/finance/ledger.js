import { allocate } from "./allocation.js";
import { digits } from "../data/directory.js";
export const kinds = {
  work: "کارکرد",
  payment: "پرداخت",
  settle: "تسویه",
  bill: "صورتحساب کارفرما",
  receive: "دریافت از کارفرما",
  transfer: "تخصیص مزد گروه",
  reverse: "سند برگشت",
  rule: "نرخ دستمزد",
};
const max = 9223372036854775807n;
export function scaled(value, places) {
  const s = digits(value).trim().replaceAll("٫", ".").replaceAll("٬", ",");
  const m = /^(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d+))?$/.exec(s);
  if (!m || (m[2]?.length || 0) > places)
    throw Error("مقدار یا تعداد رقم اعشار معتبر نیست.");
  const n = BigInt(m[1].replaceAll(",", "") + (m[2] || "").padEnd(places, "0"));
  if (n > max) throw Error("مبلغ از دامنهٔ مجاز بیشتر است.");
  return n;
}
export function toman(n) {
  n = BigInt(n);
  const a = n < 0n ? -n : n;
  return (
    (n < 0n ? "−" : "") +
    new Intl.NumberFormat("fa").format(a / 10n) +
    (a % 10n ? "٫" + new Intl.NumberFormat("fa").format(a % 10n) : "")
  );
}
const round = (n, d) => (2n * n + d) / (2n * d);
export function wage(v) {
  const count = scaled(v.count ?? "1", 0);
  let sum = 0n;
  if (["daily", "mixed"].includes(v.mode)) {
    const fraction = {
      full: [1n, 1n],
      half: [1n, 2n],
      absent: [0n, 1n],
      part: [
        BigInt(digits(v.minutes || "0")),
        BigInt(digits(v.dayMinutes || "480")),
      ],
    }[v.attendance || "full"];
    if (
      !fraction ||
      fraction[0] < 0n ||
      fraction[1] <= 0n ||
      fraction[0] > fraction[1]
    )
      throw Error("زمان کار معتبر نیست.");
    sum += round(scaled(v.rate, 1) * count * fraction[0], fraction[1]);
    if (v.femaleCount)
      sum += round(
        scaled(v.femaleRate || "0", 1) * scaled(v.femaleCount, 0) * fraction[0],
        fraction[1],
      );
  }
  if (["piece", "mixed"].includes(v.mode)) {
    if (!v.unit?.trim()) throw Error("واحد کار را مشخص کنید.");
    sum += round(scaled(v.pieceRate, 1) * scaled(v.quantity, 3), 1000n);
  }
  sum += scaled(v.bonus || "0", 1) - scaled(v.deduction || "0", 1);
  if (sum < 0n || sum > max) throw Error("مزد نهایی خارج از دامنهٔ مجاز است.");
  return sum;
}
export function net(events, party, project) {
  return events
    .filter((e) => project === undefined || e.project === project)
    .reduce(
      (sum, e) =>
        sum +
        e.lines.reduce(
          (a, l) =>
            a +
            (l.party === party &&
            ["payable", "advance", "receivable", "deposit"].includes(l.account)
              ? BigInt(l.amount) *
                (l.account === "receivable" || l.account === "deposit"
                  ? 1n
                  : -1n)
              : 0n),
          0n,
        ),
      0n,
    );
}
export function resolveRate(
  events,
  scope,
  date,
  unit,
  gender = "",
  workType = "",
) {
  for (const id of scope.filter(Boolean)) {
    const r = events
      .filter(
        (e) =>
          e.kind === "rule" &&
          e.party === id &&
          (!e.values.gender || e.values.gender === gender) &&
          (!e.values.workType || e.values.workType === workType) &&
          e.values.unit === unit &&
          e.date <= date &&
          (!e.values.end || date <= e.values.end),
      )
      .sort(
        (a, b) =>
          Number(!!b.values.workType) - Number(!!a.values.workType) ||
          Number(!!b.values.gender) - Number(!!a.values.gender) ||
          b.date.localeCompare(a.date) ||
          b.seq - a.seq,
      )[0];
    if (r) return r.values.rate;
  }
  return "";
}
export function createEvent({
  book,
  rows,
  people,
  events,
  values: v,
  id = crypto.randomUUID(),
}) {
  const kind = v.kind;
  const party = rows.find(
    (r) => r.id === v.party && r.scope === book.id && !r.archived,
  );
  const project = rows.find(
    (r) =>
      r.type === "project" &&
      r.scope === book.id &&
      !r.archived &&
      r.id === v.project,
  );
  const name = (r) =>
    r?.name || people.find((p) => p.id === r?.personId)?.name || "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date) || !Object.hasOwn(kinds, kind))
    throw Error("تاریخ یا نوع سند معتبر نیست.");
  if (v.project && !project && kind !== "reverse")
    throw Error("پروژه در دسترس نیست.");
  const e = {
    id,
    book: book.id,
    bookName: book.name,
    seq: (events.at(-1)?.seq ?? 0) + 1,
    created: new Date().toISOString(),
    actor: "local",
    kind,
    date: v.date,
    party: v.party,
    partyName: name(party),
    project: v.project || "",
    projectName: name(project),
    values: { ...v },
    lines: [],
    sync: "pending",
  };
  function line(account, amount, p = "") {
    if (amount) e.lines.push({ account, amount: String(amount), party: p });
  }
  if (kind === "reverse") {
    const original = events.find((o) => o.id === v.original);
    if (
      !original ||
      ["reverse", "rule"].includes(original.kind) ||
      events.some((o) => o.values.original === original.id) ||
      !v.reason?.trim()
    )
      throw Error("سند یا دلیل برگشت معتبر نیست.");
    // Reversing an earlier allocation requires undoing subsequent affected postings first.
    const affected = new Set(
      original.lines.map((l) => l.party).filter(Boolean),
    );
    if (
      events.some(
        (o) =>
          o.seq > original.seq &&
          o.project === original.project &&
          o.kind !== "reverse" &&
          !events.some((r) => r.values.original === o.id) &&
          o.lines.some((l) => affected.has(l.party)),
      )
    )
      throw Error("ابتدا اسناد بعدی این حساب را برگشت بزنید.");
    Object.assign(e, {
      party: original.party,
      partyName: original.partyName,
      project: original.project,
      projectName: original.projectName,
      amount: String(-BigInt(original.amount)),
      lines: original.lines.map((l) => ({
        ...l,
        amount: String(-BigInt(l.amount)),
      })),
    });
  } else if (kind === "rule") {
    if (v.party !== book.id && !party) throw Error("دامنه نرخ معتبر نیست.");
    scaled(v.rate, 1);
    if (v.end && v.end < v.date) throw Error("پایان اعتبار پیش از شروع است.");
    e.amount = "0";
  } else {
    const employer = ["bill", "receive"].includes(kind);
    if (
      !party ||
      !(employer ? ["employer"] : ["worker", "group"]).includes(party.type)
    )
      throw Error("طرف حساب متناسب با سند را انتخاب کنید.");
    const balance = net(events, party.id, e.project);
    const amount =
      kind === "work"
        ? wage(v)
        : kind === "settle"
          ? balance
          : scaled(v.amount, 1);
    if (amount < 0n || amount > max || (!amount && kind !== "work"))
      throw Error("مبلغ مثبت لازم است.");
    e.amount = String(amount);
    if (["work", "payment", "settle"].includes(kind)) {
      const earnings = kind === "work";
      const applied = earnings
        ? balance < 0n
          ? -balance < amount
            ? -balance
            : amount
          : 0n
        : balance > 0n
          ? balance < amount
            ? balance
            : amount
          : 0n;
      if (earnings) {
        line("wageExpense", amount);
        line("advance", -applied, party.id);
        line("payable", applied - amount, party.id);
      } else {
        line("payable", applied, party.id);
        line("advance", amount - applied, party.id);
        line("cash", -amount);
      }
    } else if (employer) {
      const bill = kind === "bill";
      const available = bill ? -balance : balance;
      const apply =
        available > 0n ? (available < amount ? available : amount) : 0n;
      if (bill) {
        line("revenue", -amount);
        line("deposit", apply, party.id);
        line("receivable", amount - apply, party.id);
      } else {
        line("cash", amount);
        line("receivable", -apply, party.id);
        line("deposit", apply - amount, party.id);
      }
    } else if (kind === "transfer") {
      const worker = rows.find(
        (r) =>
          r.id === v.worker &&
          r.type === "worker" &&
          r.group === party.id &&
          r.scope === book.id &&
          !r.archived,
      );
      if (party.type !== "group" || !worker || amount > balance)
        throw Error("عضو گروه یا مبلغ تخصیص معتبر نیست.");
      line("payable", amount, party.id);
      const workerBalance = net(events, worker.id, e.project);
      const credit =
        workerBalance < 0n
          ? amount < -workerBalance
            ? amount
            : -workerBalance
          : 0n;
      line("advance", -credit, worker.id);
      line("payable", credit - amount, worker.id);
    }
  }
  if (e.lines.reduce((a, l) => a + BigInt(l.amount), 0n) !== 0n)
    throw Error("سند تراز نیست.");
  e.allocations = kind === "reverse" ? [] : allocate(events, e);
  e.remaining = String(net([...events, e], e.party, e.project));
  return e;
}
