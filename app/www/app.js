import { openStore } from "./store.js";
const form = document.querySelector("form");
const field = document.querySelector("textarea");
const status = document.querySelector('[role="status"]');
const output = document.querySelector("#saved");
const button = form.querySelector("button");
button.disabled = true;
try {
  const store = await openStore();
  output.textContent = field.value = (await store.read()) ?? "";
  button.disabled = false;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    button.disabled = true;
    const value = field.value;
    try {
      await store.save(value);
      output.textContent = value;
      status.textContent = "ذخیره شد";
    } catch {
      status.textContent = "ذخیره انجام نشد";
    } finally {
      button.disabled = false;
    }
  });
} catch {
  status.textContent = "دسترسی به یادداشت ممکن نشد";
}
