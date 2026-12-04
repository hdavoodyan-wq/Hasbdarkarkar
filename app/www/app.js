import { settingsPanel } from "./finance/print-options.js";
import { unseal } from "./finance/recovery.js";
import { showFinance } from "./finance/screen.js";
import { showDirectory } from "./features/directory.js";
import "@fontsource-variable/vazirmatn";
import "./style.css";
import { Capacitor } from "@capacitor/core";
import {
  createElement,
  Notebook,
  NotebookPen,
  LibraryBig,
  House,
  Settings2,
  Sun,
  Plus,
  ChevronLeft,
  FolderOpen,
  Check,
  Clock3,
  Download,
  BookOpen,
} from "lucide";
import { browserRepository, newBook } from "./data/books.js";
import { persianDate } from "./modules/persian-locale/index.js";
const icons = {
  book: NotebookPen,
  books: LibraryBig,
  home: House,
  settings: Settings2,
  sun: Sun,
  plus: Plus,
  next: ChevronLeft,
  folder: FolderOpen,
  check: Check,
  clock: Clock3,
  download: Download,
  open: BookOpen,
  notebook: Notebook,
};
const $ = (s) => document.querySelector(s);
const native = Capacitor.isNativePlatform();
const icon = (name) => '<i data-i="' + name + '"></i>';
function paint() {
  document.querySelectorAll("i[data-i]").forEach((i) =>
    i.replaceWith(
      createElement(icons[i.dataset.i], {
        "aria-hidden": "true",
        width: 22,
        height: 22,
        "stroke-width": 1.7,
      }),
    ),
  );
}
function notice(msg) {
  $("#notice").textContent = msg;
}
const route = () =>
  ["books", "settings", "directory", "finance"].includes(location.hash.slice(1))
    ? location.hash.slice(1)
    : "home";
let repo,
  books = [],
  active,
  mode;
const view = $("#view");
function openForm() {
  notice("");
  $("#form").reset();
  $("#error").textContent = "";
  $("dialog").showModal();
  $("#form input").focus();
}
function shelf(list) {
  const el = document.createElement("div");
  el.className = "shelf";
  for (const b of list) {
    const btn = document.createElement("button");
    btn.className = "row";
    btn.innerHTML =
      '<span class="tile">' +
      icon("notebook") +
      '</span><span class="details"><b></b><small></small></span><span class="tail"></span>';
    btn.querySelector("b").textContent = b.name;
    btn.querySelector("small").textContent =
      b.activity + " · " + persianDate(new Date(b.created));
    btn.querySelector(".tail").innerHTML =
      b.id === active?.id ? "دفتر فعال" : icon("next");
    btn.onclick = async () => {
      try {
        await repo.set("active", b.id);
        location.hash = "home";
        await render();
      } catch {
        notice("انتخاب دفتر ذخیره نشد.");
      }
    };
    el.append(btn);
  }
  return el;
}
function art() {
  return '<div class="art" aria-hidden="true"><div class="paper back"></div><div class="paper front"><span>دفتر حساب</span><em></em><em></em><em></em></div></div>';
}
async function render() {
  books = (await repo.list()).sort((a, b) =>
    b.created.localeCompare(a.created),
  );
  const id = await repo.setting("active");
  active = books.find((b) => b.id === id);
  const r = route();
  $("h1").textContent = {
    home: "میز کار",
    books: "دفترهای من",
    settings: "تنظیمات",
    directory: "افراد و پروژه‌ها",
    finance: "حساب و گزارش",
  }[r];
  document.querySelectorAll("nav a").forEach((a) => {
    if (a.hash === "#" + r) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  if (r === "home") {
    view.innerHTML =
      '<section class="hero"><div><div class="eyebrow">' +
      icon("open") +
      ' دفتر جاری</div><h2></h2><p></p><button id="hero-action"></button></div>' +
      art() +
      '</section><div class="line"><h2>دفترهای من</h2><a href="#books">مشاهده همه ' +
      icon("next") +
      '</a></div><div id="list"></div>';
    $(".hero h2").textContent = active?.name || "اولین دفترت را بساز";
    $(".hero p").textContent =
      active?.description ||
      (active
        ? "فعالیت: " + active.activity
        : "حساب هر کار و پروژه را در دفتر خودش نگه دار.");
    $("#hero-action").innerHTML = active
      ? icon("books") + " انتخاب دفتر"
      : icon("plus") + " ساخت اولین دفتر";
    $("#hero-action").onclick = active
      ? () => (location.hash = "books")
      : openForm;
    if (active) {
      const summary = document.createElement("a");
      summary.className = "panel record-summary";
      summary.href = "#directory";
      const current = await repo.directory(active.id);
      if (route() !== "home") return;
      summary.textContent =
        "کارگران فعال این دفتر · " +
        new Intl.NumberFormat("fa").format(
          current.filter((row) => row.type === "worker" && !row.archived)
            .length,
        );
      view.querySelector(".hero")?.after(summary);
    }
  } else if (r === "finance") {
    await showFinance(view, repo, active);
  } else if (r === "directory") {
    await showDirectory(view, repo, active);
  } else if (r === "books") {
    view.innerHTML =
      '<div class="line"><p>دفتر موردنظر را برای ادامه انتخاب کن.</p><button class="primary" id="add">' +
      icon("plus") +
      ' دفتر جدید</button></div><div id="list"></div>';
    $("#add").onclick = openForm;
  } else {
    view.innerHTML =
      '<section class="panel"><h2>نمایش برنامه</h2><label>حالت نمایش<select id="appearance"><option value="system">همراه دستگاه</option><option value="light">روشن</option><option value="dark">تیره</option></select></label></section><section class="panel"><h2>خروجی دفترها</h2><p>نام، نوع فعالیت و توضیحات دفترها در یک فایل JSON ذخیره می‌شود.</p><button class="primary" id="export">' +
      icon("download") +
      " دریافت اطلاعات دفترها</button></section>";
    const recovery = document.createElement("button");
    recovery.className = "secondary";
    recovery.textContent = "بازیابی دفتر از فایل رمزدار";
    view.append(recovery);
    recovery.onclick = () => {
      const file = document.createElement("input");
      file.type = "file";
      file.accept = ".json";
      file.onchange = async () => {
        try {
          if (!file.files[0]) return;
          const password = window.prompt("رمز فایل پشتیبان");
          if (!password) return;
          const data = await unseal(await file.files[0].text(), password);
          if (
            !window.confirm(
              "افزودن دفتر «" +
                data.book.name +
                "» با " +
                data.journal.length +
                " سند؟",
            )
          )
            return;
          await repo.restoreBook(data);
          location.hash = "home";
          notice("دفتر بازیابی شد.");
        } catch (err) {
          notice(err.message);
        }
      };
      file.click();
    };
    view.append(settingsPanel(repo, active));
    $("#appearance").value = mode;
    $("#appearance").onchange = async (e) => {
      try {
        await repo.set("theme", e.target.value);
        mode = e.target.value;
        document.documentElement.dataset.theme = mode;
        notice("تنظیم نمایش ذخیره شد.");
      } catch {
        notice("تنظیم نمایش ذخیره نشد.");
      }
    };
    $("#export").onclick = () => {
      const url = URL.createObjectURL(
        new Blob(
          [
            JSON.stringify(
              {
                format: "hesabyar-notebooks",
                version: 1,
                platform: native ? "android" : "preview",
                books,
              },
              null,
              2,
            ),
          ],
          { type: "application/json" },
        ),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "hesabyar-notebooks.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
  }
  if ($("#list")) {
    if (books.length)
      $("#list").append(shelf(r === "home" ? books.slice(0, 4) : books));
    else
      $("#list").innerHTML =
        '<div class="empty"><span class="tile">' +
        icon("folder") +
        "</span><strong>هنوز دفتری نداری</strong><p>دفترهایی که می‌سازی اینجا نمایش داده می‌شوند.</p></div>";
  }
  paint();
}
$("#form").onsubmit = async (e) => {
  e.preventDefault();
  const f = e.currentTarget,
    submit = f.querySelector("[type=submit]");
  submit.disabled = true;
  try {
    const b = newBook(
      f.elements.name.value,
      f.elements.description.value,
      f.elements.activity.value,
    );
    await repo.add(b);
    $("dialog").close();
    await render();
    notice("دفتر ساخته شد.");
  } catch (err) {
    $("#error").textContent = /constraint|unique/i.test(
      err.name + " " + err.message,
    )
      ? "دفتری با این نام وجود دارد."
      : err.message?.includes("۸۰")
        ? err.message
        : "ذخیره انجام نشد. نام دفتر و فضای ذخیره‌سازی را بررسی کن.";
  } finally {
    submit.disabled = false;
  }
};
$("#cancel").onclick = () => $("dialog").close();
$("#theme").onclick = () => (location.hash = "settings");
$("#today").textContent = persianDate(new Date());
$("#platform").textContent = native ? "اندروید · محلی" : "پیش‌نمایش آزمایشی";
async function start() {
  try {
    repo = native
      ? await (await import("./data/native.js")).nativeRepository()
      : await browserRepository(indexedDB);
    mode = (await repo.setting("theme")) || "system";
    document.documentElement.dataset.theme = mode;
    await render();
    window.addEventListener("hashchange", () =>
      render().catch(() => notice("خواندن دفترها انجام نشد.")),
    );
  } catch {
    $("h1").textContent = "دسترسی به دفترها ممکن نشد";
    view.textContent =
      "فضای ذخیره‌سازی دستگاه را بررسی کن و صفحه را دوباره باز کن.";
  }
}
start();
if (import.meta.env.PROD && !native && "serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("/sw.js")
    .catch(() =>
      notice("امکان بازکردن مجدد صفحه بدون اینترنت در این مرورگر فراهم نشد."),
    );
}
