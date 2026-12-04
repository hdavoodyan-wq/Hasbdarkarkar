import { marks } from "./print-options.js";
import { readHead, editHead } from "./letterhead.js";
import { seal, unseal } from "./recovery.js";
import { createEvent, kinds, net, resolveRate, toman } from "./ledger.js";
import {
  node,
  action,
  faDate,
  receipt,
  report,
  exportWorkbook,
  download,
} from "./output.js";
import { prepareRecord } from "../data/directory.js";
const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tehran" }).format(
    new Date(),
  );
export async function showFinance(view, repo, book) {
  view.replaceChildren();
  if (!book) {
    const a = node("a", "ابتدا یک دفتر بسازید");
    a.href = "#books";
    view.append(a);
    return;
  }
  const host = node("section");
  view.append(host);
  const [rows, people] = await Promise.all([
    repo.directory(book.id),
    repo.directory("person"),
  ]);
  const headKey = "letterhead:" + book.id;
  let head = readHead(await repo.setting(headKey));
  const issuerMarks = await marks(repo, book.id);
  let events = await repo.journal(book.id);
  const name = (r) =>
    r?.name || people.find((p) => p.id === r?.personId)?.name || "";
  const parties = rows.filter((r) =>
    ["worker", "group", "employer"].includes(r.type),
  );
  const projects = rows.filter((r) => r.type === "project");
  const controls = node("div", null, "record-tabs");
  const summary = node("div", null, "panel");
  const feed = node("div", null, "shelf");
  const info = node("p");
  info.setAttribute("role", "status");
  const filters = node("div", null, "report-filters");
  host.append(
    node("p", "دفتر جاری · " + book.name),
    controls,
    filters,
    summary,
    info,
    feed,
  );
  function select(parent, title, choices) {
    const l = node("label", title),
      s = node("select");
    s.append(...choices.map(([v, t]) => new Option(t, v)));
    l.append(s);
    parent.append(l);
    return s;
  }
  function field(parent, title, value = "", type = "text") {
    const l = node("label", title),
      i = node("input");
    i.type = type;
    i.value = value;
    l.append(i);
    parent.append(l);
    return i;
  }
  const partyFilter = select(filters, "حساب گزارش", [
    ["", "همهٔ حساب‌ها"],
    ...parties.map((r) => [r.id, name(r)]),
  ]);
  const projectFilter = select(filters, "پروژهٔ گزارش", [
    ["", "همهٔ پروژه‌ها"],
    ...projects.map((r) => [r.id, name(r)]),
  ]);
  const from = field(filters, "از تاریخ", "", "date"),
    to = field(filters, "تا تاریخ", "", "date");
  const kindFilter = select(filters, "نوع گزارش", [
    ["", "همهٔ اسناد"],
    ...Object.entries(kinds).filter(([k]) => k !== "rule"),
  ]);
  filters.onchange = draw;
  let visible = [];
  function draw() {
    visible = events.filter(
      (e) =>
        e.kind !== "rule" &&
        (!kindFilter.value || kindFilter.value === e.kind) &&
        (!partyFilter.value ||
          e.party === partyFilter.value ||
          e.lines.some((l) => l.party === partyFilter.value)) &&
        (!projectFilter.value || e.project === projectFilter.value) &&
        (!from.value || e.date >= from.value) &&
        (!to.value || e.date <= to.value),
    );
    const expense = visible
      .flatMap((e) => e.lines)
      .reduce(
        (n, l) => n + (l.account === "wageExpense" ? BigInt(l.amount) : 0n),
        0n,
      );
    summary.replaceChildren(
      node("h2", "گزارش دفتر"),
      node("p", "هزینهٔ دستمزد در بازه: " + toman(expense) + " تومان"),
    );
    if (partyFilter.value)
      summary.append(
        node(
          "p",
          "مانده تا پایان بازه: " +
            toman(
              net(
                events.filter((e) => !to.value || e.date <= to.value),
                partyFilter.value,
                projectFilter.value || undefined,
              ),
            ) +
            " تومان",
        ),
      );
    const balanceList = node("details");
    balanceList.append(node("summary", "مانده‌های باز تا پایان بازه"));
    const asOf = events.filter((e) => !to.value || e.date <= to.value);
    for (const party of parties.filter(
      (r) => !partyFilter.value || r.id === partyFilter.value,
    )) {
      const total = net(asOf, party.id, projectFilter.value || undefined);
      if (total)
        balanceList.append(
          node(
            "p",
            name(party) +
              " · " +
              (party.type === "employer"
                ? total > 0n
                  ? "طلب از کارفرما"
                  : "پیش‌دریافت"
                : total > 0n
                  ? "پرداختنی"
                  : "مساعده") +
              " · " +
              toman(total < 0n ? -total : total) +
              " تومان",
          ),
        );
    }
    summary.append(balanceList);
    feed.replaceChildren();
    for (const e of visible.slice().reverse().slice(0, 100)) {
      const b = action("", () => details(e), "row");
      b.append(
        node("b", kinds[e.kind]),
        node("span", e.partyName + " · " + faDate(e.date), "details"),
        node("span", toman(e.amount) + " تومان"),
      );
      feed.append(b);
    }
    if (!visible.length)
      feed.append(node("p", "سندی در این بازه ثبت نشده است.", "panel"));
  }
  function details(e) {
    const d = node("dialog");
    host.append(d);
    d.onclose = () => d.remove();
    d.append(
      node("h2", kinds[e.kind]),
      node("p", e.partyName + " · " + toman(e.amount) + " تومان"),
      action("نمایش رسید", () => {
        d.close();
        receipt(e, host);
      }),
    );
    if (e.kind !== "reverse" && !events.some((o) => o.values.original === e.id))
      d.append(
        action("برگشت سند", () => {
          const reason = window.prompt("دلیل برگشت سند");
          if (!reason) return;
          d.close();
          submit({
            kind: "reverse",
            party: e.party,
            project: e.project,
            original: e.id,
            reason,
            date: today(),
          });
        }),
      );
    d.append(action("بستن", () => d.close()));
    d.showModal();
  }
  async function submit(values, dialog) {
    try {
      const event = createEvent({ book, rows, people, events, values });
      event.letterhead = { ...head, ...issuerMarks };
      if (
        events.some(
          (e) =>
            e.kind === event.kind &&
            e.party === event.party &&
            e.project === event.project &&
            e.date === event.date &&
            e.amount === event.amount,
        )
      ) {
        const reason = window.prompt(
          "سند مشابه وجود دارد. دلیل ثبت دوباره چیست؟",
        );
        if (!reason?.trim()) return;
        event.values.repeatReason = reason.trim();
      }
      if (
        !window.confirm(
          [
            kinds[event.kind],
            event.partyName,
            event.projectName,
            "مبلغ: " + toman(event.amount) + " تومان",
            "مانده پس از ثبت: " + toman(event.remaining) + " تومان",
            "ثبت در " + book.name + "؟",
          ]
            .filter(Boolean)
            .join("\n"),
        )
      )
        return;
      await repo.post(event);
      dialog?.close();
      events = await repo.journal(book.id);
      draw();
      info.textContent = "سند ثبت شد.";
    } catch (err) {
      const target = dialog?.querySelector("[role=alert]") || info;
      target.textContent = err.message;
    }
  }
  function entry(kind) {
    const d = node("dialog"),
      f = node("form");
    host.append(d);
    d.append(f);
    d.onclose = () => d.remove();
    f.append(node("h2", kinds[kind]));
    const eligible = rows.filter(
      (r) =>
        !r.archived &&
        (kind === "rule"
          ? true
          : kind === "transfer"
            ? r.type === "group"
            : ["bill", "receive"].includes(kind)
              ? r.type === "employer"
              : ["worker", "group"].includes(r.type)),
    );
    if (!eligible.length && kind !== "rule") {
      f.append(
        node("p", "ابتدا طرف حساب را در بخش افراد و پروژه‌ها ثبت کنید."),
        action("بستن", () => d.close()),
      );
      d.showModal();
      return;
    }
    const state = { kind };
    const date = field(f, "تاریخ سند", today(), "date");
    const who = select(f, kind === "rule" ? "دامنهٔ نرخ" : "طرف حساب", [
      ...(kind === "rule" ? [[book.id, "کل دفتر"]] : []),
      ...eligible.map((r) => [r.id, name(r)]),
    ]);
    const project = select(f, "پروژه", [
      ["", "بدون پروژه"],
      ...projects.filter((r) => !r.archived).map((r) => [r.id, name(r)]),
    ]);
    const body = node("div");
    f.append(body);
    let fields = {};
    function options() {
      body.replaceChildren();
      fields = {};
      const add = (id, label, value = "") =>
        (fields[id] = field(body, label, value));
      const choice = (id, label, opts) =>
        (fields[id] = select(body, label, opts));
      const person = eligible.find((r) => r.id === who.value);
      const scope = [who.value, person?.group, project.value, book.id];
      if (kind === "rule") {
        add("unit", "واحد نرخ", "روز");
        add("rate", "نرخ (تومان)");
        choice("gender", "جنسیت نرخ", [
          ["", "همه"],
          ["مرد", "مرد"],
          ["زن", "زن"],
        ]);
        add("workType", "شرح نوع کار (اختیاری)");
        fields.end = field(body, "پایان اعتبار (اختیاری)", "", "date");
      } else if (kind === "work") {
        const mode = choice("mode", "نوع کارکرد", [
          ["daily", "روزانه"],
          ["piece", "مقداری"],
          ["mixed", "ترکیبی"],
        ]);
        const workType = add("workType", "شرح نوع کار (اختیاری)");
        const gender =
          person?.type === "group"
            ? "مرد"
            : people.find((p) => p.id === person?.personId)?.gender;
        const sub = node("div");
        body.append(sub);
        function parts() {
          sub.replaceChildren();
          fields = { mode, workType };
          const inp = (k, t, v = "") => (fields[k] = field(sub, t, v));
          if (mode.value !== "piece") {
            fields.attendance = select(sub, "حضور", [
              ["full", "روز کامل"],
              ["half", "نیم‌روز"],
              ["part", "ساعتی"],
              ["absent", "غایب"],
            ]);
            inp(
              "rate",
              "نرخ روزانه (تومان)",
              resolveRate(
                events,
                scope,
                date.value,
                "روز",
                gender,
                workType.value,
              ),
            );
            if (person?.type === "group") {
              inp("count", "تعداد با نرخ اول", "1");
              inp("femaleCount", "تعداد با نرخ دوم", "0");
              inp(
                "femaleRate",
                "نرخ دوم (تومان)",
                resolveRate(
                  events,
                  scope,
                  date.value,
                  "روز",
                  "زن",
                  workType.value,
                ) || "0",
              );
            }
            const time = node("div");
            sub.append(time);
            fields.minutes = field(time, "دقیقه کار", "240");
            fields.dayMinutes = field(time, "دقیقه روز کامل", "480");
            time.hidden = true;
            fields.attendance.onchange = () =>
              (time.hidden = fields.attendance.value !== "part");
          }
          if (mode.value !== "daily") {
            inp("unit", "واحد کار", "کیلوگرم");
            inp("quantity", "مقدار کار");
            inp(
              "pieceRate",
              "نرخ واحد (تومان)",
              resolveRate(
                events,
                scope,
                date.value,
                "کیلوگرم",
                gender,
                workType.value,
              ),
            );
            fields.unit.onchange = () =>
              (fields.pieceRate.value = resolveRate(
                events,
                scope,
                date.value,
                fields.unit.value,
                gender,
                workType.value,
              ));
          }
          inp("bonus", "پاداش (تومان)", "0");
          inp("deduction", "کسری (تومان)", "0");
        }
        mode.onchange = workType.onchange = parts;
        parts();
      } else {
        if (kind === "transfer")
          choice(
            "worker",
            "عضو دریافت‌کننده",
            rows
              .filter(
                (r) =>
                  r.type === "worker" && r.group === who.value && !r.archived,
              )
              .map((r) => [r.id, name(r)]),
          );
        if (kind !== "settle") add("amount", "مبلغ (تومان)");
        if (["payment", "receive", "settle"].includes(kind)) {
          choice("method", "روش پرداخت", [
            ["نقدی", "نقدی"],
            ["کارت", "کارت به کارت"],
            ["بانک", "انتقال بانکی"],
          ]);
          add("reference", "شماره پیگیری (اختیاری)");
        }
      }
    }
    who.onchange = project.onchange = date.onchange = options;
    options();
    const error = node("p");
    error.setAttribute("role", "alert");
    f.append(
      error,
      node("button", "بررسی و ثبت", "primary"),
      action("انصراف", () => d.close()),
    );
    f.onsubmit = (e) => {
      e.preventDefault();
      Object.assign(state, {
        party: who.value,
        project: project.value,
        date: date.value,
      });
      submit(
        {
          ...state,
          ...Object.fromEntries(
            Object.entries(fields).map(([k, i]) => [k, i.value]),
          ),
        },
        d,
      );
    };
    d.showModal();
  }
  const more = node("details", null, "panel");
  more.append(node("summary", "عملیات بیشتر و خروجی‌ها"));
  const tools = node("div", null, "record-tabs");
  more.append(tools);
  host.insertBefore(more, filters);
  for (const kind of [
    "work",
    "payment",
    "settle",
    "bill",
    "receive",
    "rule",
    "transfer",
  ])
    (["work", "payment"].includes(kind) ? controls : tools).append(
      action(kinds[kind], () => entry(kind)),
    );
  controls.append(
    action("تنظیم سربرگ", () =>
      editHead(head, async (next) => {
        await repo.set(headKey, JSON.stringify(next));
        head = next;
        info.textContent = "سربرگ دفتر ذخیره شد.";
      }),
    ),
  );
  const reportRows = () => [
    [
      "تاریخ",
      "نوع سند",
      "طرف حساب",
      "پروژه",
      "مبلغ (ریال)",
      "مانده هنگام صدور (ریال)",
      "شناسه",
    ],
    ...visible.map((e) => [
      e.date,
      kinds[e.kind],
      e.partyName,
      e.projectName,
      e.amount,
      e.remaining,
      e.id,
    ]),
  ];
  tools.append(
    action("خروجی اکسل", async () => {
      try {
        await exportWorkbook(
          {
            گزارش: reportRows(),
            کارگران: [
              ["نام", "شماره همراه", "کد"],
              ...parties
                .filter((r) => r.type === "worker")
                .map((r) => [
                  name(r),
                  people.find((p) => p.id === r.personId)?.phone || "",
                  r.code || "",
                ]),
            ],
            پروژه‌ها: [["نام پروژه"], ...projects.map((r) => [name(r)])],
          },
          head,
          book.name,
        );
      } catch {
        info.textContent = "ساخت فایل اکسل انجام نشد.";
      }
    }),
    action("چاپ گزارش", () =>
      report(
        host,
        head,
        book.name,
        visible,
        [
          partyFilter.selectedOptions[0].text,
          projectFilter.selectedOptions[0].text,
          kindFilter.selectedOptions[0].text,
          from.value ? "از " + faDate(from.value) : "",
          to.value ? "تا " + faDate(to.value) : "",
        ]
          .filter(Boolean)
          .join(" · "),
        today(),
        issuerMarks,
      ),
    ),
    action("ورود کارگران از اکسل", () => importPeople()),
    action("پشتیبان رمزدار دفتر", async () => {
      const password = window.prompt("رمز فایل پشتیبان (دست‌کم ۱۰ نویسه)");
      if (!password) return;
      try {
        const before = await repo.directory(book.id),
          all = await repo.directory("person"),
          journal = await repo.journal(book.id),
          after = await repo.directory(book.id);
        if (JSON.stringify(before) !== JSON.stringify(after))
          throw Error("هنگام خروجی دفتر تغییر کرد. دوباره تلاش کنید.");
        const data = {
          book,
          rows: before,
          people: all.filter((p) => before.some((r) => r.personId === p.id)),
          journal,
        };
        const text = await seal(data, password);
        await unseal(text, password);
        download(text, "application/json", "hesabyar-encrypted.json");
      } catch (err) {
        info.textContent = err.message;
      }
    }),
  );
  tools.append(
    action("کارکرد چند کارگر", () => {
      const d = node("dialog"),
        form = node("form");
      host.append(d);
      d.append(form);
      d.onclose = () => d.remove();
      form.append(node("h2", "کارکرد روزانهٔ چند کارگر"));
      const day = field(form, "تاریخ", today(), "date"),
        project = select(form, "پروژه", [
          ["", "بدون پروژه"],
          ...projects.filter((p) => !p.archived).map((p) => [p.id, name(p)]),
        ]);
      const rate = field(form, "نرخ مشترک (تومان، اختیاری)");
      const selected = select(
        form,
        "کارگران",
        parties
          .filter((p) => p.type === "worker" && !p.archived)
          .map((p) => [p.id, name(p)]),
      );
      selected.multiple = true;
      const error = node("p");
      error.setAttribute("role", "alert");
      form.append(
        error,
        node("button", "بررسی و ثبت", "primary"),
        action("انصراف", () => d.close()),
      );
      form.onsubmit = async (ev) => {
        ev.preventDefault();
        try {
          const batch = [];
          for (const opt of selected.selectedOptions) {
            const p = rows.find((p) => p.id === opt.value);
            const resolved =
              rate.value ||
              resolveRate(
                events,
                [p.id, p.group, project.value, book.id],
                day.value,
                "روز",
                people.find((person) => person.id === p.personId)?.gender,
              );
            if (!resolved) throw Error("نرخ تعیین نشده: " + name(p));
            const values = {
              kind: "work",
              party: p.id,
              project: project.value,
              date: day.value,
              rate: resolved,
              mode: "daily",
              attendance: "full",
            };
            if (
              events.some(
                (e) =>
                  e.kind === "work" &&
                  e.party === p.id &&
                  e.project === values.project &&
                  e.date === day.value,
              )
            )
              throw Error(
                "کارکرد مشابه برای " +
                  name(p) +
                  " وجود دارد. ثبت تکراری را از فرم تکی بررسی کنید.",
              );
            batch.push(
              createEvent({
                book,
                rows,
                people,
                events: [...events, ...batch],
                values,
              }),
            );
          }
          if (!batch.length) throw Error("دست‌کم یک کارگر را انتخاب کنید.");
          if (
            !window.confirm(
              batch
                .map((e) => e.partyName + " · " + toman(e.amount))
                .join("\n") +
                "\nجمع: " +
                toman(batch.reduce((n, e) => n + BigInt(e.amount), 0n)) +
                " تومان؛ ثبت شود؟",
            )
          )
            return;
          for (const event of batch)
            event.letterhead = { ...head, ...issuerMarks };
          await repo.postBatch(batch);
          events = await repo.journal(book.id);
          d.close();
          draw();
        } catch (err) {
          error.textContent = err.message;
        }
      };
      d.showModal();
    }),
  );
  async function importPeople() {
    const input = node("input");
    input.type = "file";
    input.accept = ".xlsx";
    input.onchange = async () => {
      try {
        const file = input.files[0];
        if (!file) return;
        if (file.size > 5000000) throw Error("حداکثر حجم فایل ۵ مگابایت است.");
        const { default: Excel } = await import("exceljs");
        const wb = new Excel.Workbook();
        await wb.xlsx.load(await file.arrayBuffer());
        const sheet = wb.getWorksheet("کارگران") || wb.worksheets[0];
        const headers = sheet.getRow(1).values;
        if (
          headers[1] !== "نام" ||
          headers[2] !== "شماره همراه" ||
          headers[3] !== "کد"
        )
          throw Error("سه ستون اول باید «نام»، «شماره همراه» و «کد» باشند.");
        const changes = [],
          errors = [],
          staged = [...rows],
          known = [...people];
        sheet.eachRow((row, i) => {
          if (i === 1) return;
          try {
            const values = {
              name: row.getCell(1).text,
              phone: row.getCell(2).text,
              code: row.getCell(3).text,
            };
            if (
              known.some(
                (p) =>
                  p.name === values.name ||
                  (values.phone && p.phone === values.phone),
              )
            )
              throw Error("شخص مشابه");
            const records = prepareRecord({
              book: book.id,
              type: "worker",
              values,
              rows: staged,
              people: known,
            });
            known.push(records[0]);
            staged.push(records[1]);
            changes.push(...records);
          } catch (err) {
            errors.push("ردیف " + i + " · " + err.message);
          }
        });
        if (errors.length) {
          info.textContent =
            "ردیف معتبر: " + changes.length / 2 + " · " + errors.join("؛ ");
          return;
        }
        if (
          changes.length &&
          window.confirm(
            "ثبت " +
              changes.length / 2 +
              " کارگر؟\n" +
              changes
                .filter((r) => r.type === "person")
                .slice(0, 10)
                .map((r) => r.name)
                .join("، "),
          )
        ) {
          await repo.saveDirectory(changes);
          await showFinance(view, repo, book);
        }
      } catch (err) {
        info.textContent = err.message;
      }
    };
    input.click();
  }
  draw();
}
