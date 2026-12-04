import {
  labels,
  key,
  prepareRecord,
  archiveRecord,
} from "../data/directory.js";
import { persianDate } from "../modules/persian-locale/index.js";
const tabs = {
  worker: "کارگران",
  employer: "کارفرماها",
  project: "پروژه‌ها",
  group: "گروه‌ها",
};
const titles = {
  name: "نام",
  phone: "شماره همراه",
  code: "کد",
  city: "شهر",
  address: "نشانی",
  notes: "یادداشت",
  project: "پروژه",
  group: "گروه",
  leader: "سرگروه",
  employer: "کارفرما",
  gender: "جنسیت",
  nationalId: "کد ملی",
  birth: "تاریخ تولد (میلادی)",
};
function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function button(text, action, cls) {
  const b = el("button", text, cls);
  b.type = "button";
  b.onclick = action;
  return b;
}
export async function showDirectory(view, repo, book) {
  view.replaceChildren();
  if (!book) {
    const a = el("a", "ابتدا یک دفتر بسازید", "primary");
    a.href = "#books";
    view.append(a);
    return;
  }
  const host = el("section");
  view.append(host);
  let type = "worker",
    archived = false,
    query = "",
    limit = 40,
    rows = [],
    people = [],
    persons,
    byId;
  const name = (r) => (r?.personId ? persons.get(r.personId)?.name : r?.name);
  async function load() {
    [rows, people] = await Promise.all([
      repo.directory(book.id),
      repo.directory("person"),
    ]);
    persons = new Map(people.map((p) => [p.id, p]));
    byId = new Map(rows.map((r) => [r.id, r]));
  }
  await load();
  const nav = el("div", null, "record-tabs");
  const actions = el("div", null, "line");
  const add = button("", () => edit(), "primary");
  const toggle = button(
    "",
    () => {
      archived = !archived;
      draw();
    },
    "secondary",
  );
  actions.append(add, toggle);
  const search = el("input");
  search.type = "search";
  search.placeholder = "جست‌وجو در این دفتر";
  search.setAttribute("aria-label", search.placeholder);
  const list = el("div", null, "shelf");
  const message = el("p");
  message.setAttribute("role", "status");
  host.append(
    el("p", "دفتر جاری · " + book.name),
    nav,
    actions,
    search,
    message,
    list,
  );
  for (const [id, title] of Object.entries(tabs)) {
    const b = button(title, () => {
      type = id;
      archived = false;
      query = "";
      search.value = "";
      limit = 40;
      draw();
    });
    b.dataset.type = id;
    nav.append(b);
  }
  search.oninput = () => {
    query = key(search.value);
    limit = 40;
    draw();
  };
  function draw() {
    nav
      .querySelectorAll("button")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.type === type)),
      );
    add.textContent = "افزودن " + labels[type];
    toggle.textContent = archived ? "نمایش فعال‌ها" : "بایگانی";
    const result = rows
      .filter(
        (r) =>
          r.type === type &&
          r.archived === archived &&
          key(
            [
              name(r),
              r.code,
              persons.get(r.personId)?.phone,
              name(byId.get(r.group)),
              name(byId.get(r.project)),
              r.city,
            ]
              .filter(Boolean)
              .join(" "),
          ).includes(query),
      )
      .sort((a, b) => name(a).localeCompare(name(b), "fa"));
    message.textContent = result.length
      ? new Intl.NumberFormat("fa").format(result.length) + " مورد"
      : query
        ? "نتیجه‌ای پیدا نشد."
        : archived
          ? "بایگانی خالی است."
          : "هنوز " + labels[type] + " ثبت نشده است.";
    list.replaceChildren();
    for (const r of result.slice(0, limit)) {
      const b = button("", () => edit(r), "row");
      const d = el("span", null, "details");
      d.append(
        el("b", name(r)),
        el(
          "small",
          [r.code, r.city, name(byId.get(r.project)), name(byId.get(r.group))]
            .filter(Boolean)
            .join(" · "),
        ),
      );
      b.append(d, el("span", "جزئیات", "tail"));
      list.append(b);
    }
    if (result.length > limit)
      list.append(
        button(
          "نمایش بیشتر",
          () => {
            limit += 40;
            draw();
          },
          "secondary",
        ),
      );
  }
  function edit(old) {
    const dialog = el("dialog");
    const form = el("form");
    dialog.append(form);
    host.append(dialog);
    dialog.onclose = () => dialog.remove();
    const header = el("div", null, "line");
    header.append(
      el("h2", (old ? "مشخصات " : "افزودن ") + labels[type]),
      button("بستن", () => dialog.close(), "secondary"),
    );
    form.append(header);
    const fields = {};
    const role = ["worker", "employer"].includes(type);
    const p = persons.get(old?.personId);
    function field(id, title, input, value) {
      const label = el("label", title);
      fields[id] = input;
      input.name = id;
      input.value = value ?? "";
      label.append(input);
      form.append(label);
      return input;
    }
    function select(id, title, choices, value) {
      const input = el("select");
      input.append(
        new Option("انتخاب کنید", ""),
        ...choices.map(([v, t]) => new Option(t, v)),
      );
      return field(id, title, input, value);
    }
    if (role && !old)
      select(
        "personId",
        "استفاده از شخص موجود",
        people
          .filter(
            (p) => !rows.some((r) => r.type === type && r.personId === p.id),
          )
          .map((p) => [p.id, p.name + (p.phone ? " · " + p.phone : "")]),
        "",
      );
    for (const id of [
      "name",
      ...(role ? ["phone", "code", "nationalId", "birth"] : []),
      "city",
      "address",
      "notes",
    ]) {
      const input = field(
        id,
        titles[id],
        el(id === "notes" ? "textarea" : "input"),
        p?.[id] ?? old?.[id],
      );
      input.maxLength = id === "notes" ? 1000 : 100;
      if (id === "name") input.required = true;
      if (id === "birth") input.type = "date";
      if (id === "phone") input.inputMode = "tel";
    }
    if (role) {
      select(
        "gender",
        titles.gender,
        [
          ["مرد", "مرد"],
          ["زن", "زن"],
        ],
        p?.gender,
      );
      if (fields.personId)
        fields.personId.onchange = () => {
          const existing = persons.get(fields.personId.value);
          for (const id of ["name", "phone", "gender", "nationalId", "birth"]) {
            fields[id].value = existing?.[id] || "";
            fields[id].disabled = !!existing;
          }
        };
    }
    const relations = {
      worker: { project: "project", group: "group" },
      project: { employer: "employer" },
      group: { project: "project", leader: "worker" },
      employer: {},
    }[type];
    for (const [id, target] of Object.entries(relations))
      select(
        id,
        titles[id],
        rows
          .filter(
            (r) => r.type === target && (!r.archived || r.id === old?.[id]),
          )
          .map((r) => [r.id, name(r)]),
        old?.[id],
      );
    if (old?.history?.length) {
      const details = el("details");
      details.append(el("summary", "تاریخچهٔ انتساب"));
      for (const h of old.history) {
        details.append(
          el(
            "p",
            [
              persianDate(new Date(h.at)),
              titles[h.field],
              name(byId.get(h.from)) || "بدون انتساب",
              "←",
              name(byId.get(h.to)) || "بدون انتساب",
            ].join(" · "),
          ),
        );
      }
      form.append(details);
    }
    const error = el("p");
    error.setAttribute("role", "alert");
    form.append(error);
    const save = el("button", "ذخیره", "primary");
    form.append(save);
    async function commit(changes) {
      save.disabled = true;
      try {
        await repo.saveDirectory(changes);
        await load();
        dialog.close();
        draw();
      } catch {
        error.textContent =
          "ذخیره انجام نشد. تازگی اطلاعات و تکراری نبودن کد را بررسی کنید.";
      } finally {
        save.disabled = false;
      }
    }
    form.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const values = Object.fromEntries(
          Object.entries(fields).map(([id, input]) => [id, input.value]),
        );
        if (
          role &&
          !old &&
          !values.personId &&
          people.some(
            (p) =>
              key(p.name) === key(values.name) ||
              (values.phone && key(p.phone) === key(values.phone)),
          ) &&
          !window.confirm("شخص مشابهی وجود دارد. یک شخص مستقل ساخته شود؟")
        )
          return;
        await commit(
          prepareRecord({ book: book.id, type, values, old, rows, people }),
        );
      } catch (e) {
        error.textContent = e.message;
      }
    };
    if (old)
      form.append(
        button(
          old.archived ? "بازگرداندن از بایگانی" : "بایگانی کردن",
          async () => {
            if (window.confirm("وضعیت «" + name(old) + "» تغییر کند؟"))
              await commit([archiveRecord(old)]);
          },
          "secondary",
        ),
      );
    dialog.showModal();
  }
  draw();
}
