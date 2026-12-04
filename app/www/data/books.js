import { migrateLedger, browserLedger } from "../finance/storage.js";
import { installDirectory, browserDirectory } from "./directory.js";
import { normalizeName } from "./normalize.js";
export function newBook(name, description = "", activity = "عمومی") {
  const title = normalizeName(name);
  if (!title || title.length > 80 || description.length > 300)
    throw new Error(
      "نام دفتر باید بین ۱ تا ۸۰ نویسه و توضیحات حداکثر ۳۰۰ نویسه باشد.",
    );
  return {
    id: crypto.randomUUID(),
    name: title,
    description: description.trim(),
    activity,
    created: new Date().toISOString(),
  };
}
export async function browserRepository(
  indexedDB,
  name = "hesabyar-preview-v1",
) {
  const db = await new Promise((ok, fail) => {
    const req = indexedDB.open(name, 3);
    req.onupgradeneeded = (event) => {
      migrateLedger(req.result);
      if (event.oldVersion < 2) installDirectory(req.result);
      if (event.oldVersion === 0) {
        const books = req.result.createObjectStore("books", { keyPath: "id" });
        books.createIndex("name", "name", { unique: true });
        req.result.createObjectStore("settings");
      }
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => fail(req.error);
  });
  db.onversionchange = () => db.close();
  function transaction(stores, mode, write) {
    return new Promise((ok, fail) => {
      const tx = db.transaction(stores, mode);
      const read = write(tx);
      tx.oncomplete = () => ok(read?.());
      tx.onabort = () => fail(tx.error);
    });
  }
  return {
    ...browserDirectory(db),
    ...browserLedger(db),
    list: () =>
      transaction(["books"], "readonly", (tx) => {
        const r = tx.objectStore("books").getAll();
        return () => r.result;
      }),
    setting: (key) =>
      transaction(["settings"], "readonly", (tx) => {
        const r = tx.objectStore("settings").get(key);
        return () => r.result;
      }),
    set: (key, value) =>
      transaction(["settings"], "readwrite", (tx) => {
        tx.objectStore("settings").put(value, key);
      }),
    add: (book) =>
      transaction(["books", "settings"], "readwrite", (tx) => {
        tx.objectStore("books").add(book);
        tx.objectStore("settings").put(book.id, "active");
      }),
    close: () => db.close(),
  };
}
