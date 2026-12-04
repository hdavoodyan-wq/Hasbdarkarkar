export const credit =
  "تهیه‌شده با حساب‌یار کارگر | نرم‌افزار مدیریت کارکرد و دستمزد";
export function validLogo(src) {
  return (
    typeof src === "string" &&
    src.length < 350000 &&
    /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(src)
  );
}
export function readHead(raw) {
  try {
    const v = JSON.parse(raw);
    return {
      title: String(v.title || "").slice(0, 100),
      logo: validLogo(v.logo) ? v.logo : "",
    };
  } catch {
    return { title: "", logo: "" };
  }
}
export async function localLogo(file) {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 3000000
  )
    throw Error("تصویر PNG، JPEG یا WebP تا ۳ مگابایت انتخاب کنید.");
  const bitmap = await createImageBitmap(file);
  try {
    const c = document.createElement("canvas"),
      s = Math.min(1, 240 / Math.max(bitmap.width, bitmap.height));
    c.width = Math.max(1, Math.round(bitmap.width * s));
    c.height = Math.max(1, Math.round(bitmap.height * s));
    c.getContext("2d").drawImage(bitmap, 0, 0, c.width, c.height);
    const logo = c.toDataURL("image/png");
    if (!validLogo(logo)) throw Error("تصویر بزرگ است.");
    return logo;
  } finally {
    bitmap.close();
  }
}
export function editHead(current, save) {
  const d = document.createElement("dialog");
  d.innerHTML =
    '<form><h2>سربرگ دفتر</h2><label>تیتر سربرگ<input name="title" maxlength="100" placeholder="نام مجموعه یا تیتر دلخواه"></label><label>لوگوی مجموعه<input name="file" type="file" accept="image/png,image/jpeg,image/webp"></label><img class="head-preview" alt="پیش‌نمایش لوگو"><button type="button" class="secondary" name="remove">حذف لوگو</button><p>سربرگ برای گزارش‌ها و رسیدهای جدید این دفتر ذخیره می‌شود.</p><p role="alert"></p><button class="primary" type="submit">ذخیره سربرگ</button><button type="button" class="secondary" name="cancel">انصراف</button></form>';
  document.body.append(d);
  d.onclose = () => d.remove();
  const f = d.querySelector("form"),
    fields = f.elements,
    img = d.querySelector("img"),
    error = d.querySelector("[role=alert]"),
    submit = f.querySelector("[type=submit]");
  fields.title.value = current.title;
  let logo = current.logo;
  function preview() {
    img.hidden = !logo;
    fields.remove.hidden = !logo;
    if (logo) img.src = logo;
    else img.removeAttribute("src");
  }
  fields.file.onchange = async () => {
    if (!fields.file.files[0]) return;
    submit.disabled = true;
    fields.file.disabled = true;
    try {
      logo = await localLogo(fields.file.files[0]);
      preview();
      error.textContent = "";
    } catch (err) {
      error.textContent = err.message;
    } finally {
      fields.file.disabled = false;
      submit.disabled = false;
    }
  };
  fields.remove.onclick = () => {
    logo = "";
    fields.file.value = "";
    preview();
  };
  fields.cancel.onclick = () => d.close();
  f.onsubmit = async (ev) => {
    ev.preventDefault();
    submit.disabled = true;
    try {
      await save({ title: fields.title.value.trim(), logo });
      d.close();
    } catch {
      error.textContent = "ذخیرهٔ سربرگ انجام نشد.";
    } finally {
      submit.disabled = false;
    }
  };
  preview();
  d.showModal();
}
