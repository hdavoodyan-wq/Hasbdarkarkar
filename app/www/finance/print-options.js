import { localLogo, validLogo } from "./letterhead.js";
const formats = {
  A4: ["A4", "A4", "12mm"],
  A5: ["A5", "A5", "8mm"],
  roll80: ["رول ۸۰ میلی‌متر", "80mm 200mm", "3mm"],
  roll58: ["رول ۵۸ میلی‌متر", "58mm 200mm", "2mm"],
};
const names = { signature: "امضا", stamp: "مهر" };
export async function marks(repo, id) {
  return Object.fromEntries(
    await Promise.all(
      Object.keys(names).map(async (k) => [
        k,
        (await repo.setting(k + ":" + id)) || "",
      ]),
    ),
  );
}
export function settingsPanel(repo, book) {
  const panel = document.createElement("section");
  panel.className = "panel";
  panel.innerHTML = "<h2>امضا و مهر دفتر</h2>";
  if (!book) {
    panel.append("ابتدا یک دفتر انتخاب کنید.");
    return panel;
  }
  const caption = document.createElement("p");
  caption.textContent = book.name + " · برای گزارش‌ها و رسیدهای جدید";
  panel.append(caption);
  for (const [key, name] of Object.entries(names)) {
    const group = document.createElement("div");
    group.innerHTML =
      '<label></label><img hidden class="head-preview"><button type="button" class="secondary" hidden>حذف</button><small role="status"></small>';
    panel.append(group);
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png,image/jpeg,image/webp";
    group.firstChild.append("تصویر " + name, input);
    const img = group.querySelector("img"),
      remove = group.querySelector("button"),
      status = group.querySelector("small");
    img.alt = "نمونه " + name;
    const field = key + ":" + book.id;
    function show(src) {
      img.hidden = remove.hidden = !validLogo(src);
      if (validLogo(src)) img.src = src;
      else img.removeAttribute("src");
    }
    input.disabled = true;
    repo
      .setting(field)
      .then(show)
      .catch(() => (status.textContent = "خواندن تصویر ناموفق بود."))
      .finally(() => (input.disabled = false));
    async function store(file) {
      input.disabled = remove.disabled = true;
      try {
        const src = file ? await localLogo(file) : "";
        await repo.set(field, src);
        show(src);
        status.textContent = file ? "ذخیره شد." : "حذف شد.";
      } catch (err) {
        status.textContent = err.message;
      } finally {
        input.value = "";
        input.disabled = remove.disabled = false;
      }
    }
    input.onchange = () => {
      if (input.files[0]) store(input.files[0]);
    };
    remove.onclick = () => store(null);
  }
  return panel;
}
export function printControls(dialog, article, images = {}) {
  const controls = document.createElement("div");
  controls.className = "print-options";
  const label = document.createElement("label");
  label.textContent = "اندازه چاپ";
  const select = document.createElement("select");
  for (const [k, [name]] of Object.entries(formats))
    select.add(new Option(name, k));
  label.append(select);
  controls.append(label);
  dialog.prepend(controls);
  const style = document.createElement("style");
  dialog.append(style);
  function size() {
    article.dataset.paper = select.value;
    const [, page, margin] = formats[select.value];
    style.textContent = "@page{size:" + page + ";margin:" + margin + "}";
  }
  select.onchange = size;
  size();
  const block = document.createElement("div");
  block.className = "issuer-marks";
  article.querySelector(".doc-signatures").before(block);
  for (const [key, name] of Object.entries(names)) {
    if (!validLogo(images[key])) continue;
    const img = document.createElement("img");
    img.src = images[key];
    img.alt = name + " مسئول";
    block.append(img);
    const l = document.createElement("label"),
      check = document.createElement("input");
    check.type = "checkbox";
    check.checked = true;
    check.onchange = () => (img.hidden = !check.checked);
    l.append(check, "نمایش " + name);
    controls.append(l);
  }
}
