import "fake-indexeddb/auto";
import { expect, test } from "vitest";
import { openStore } from "../www/store.js";
test("a v1 draft survives migration and a committed edit survives reopening", async () => {
  const name = "migration";
  await new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("notes").put("قدیمی", "draft");
    req.onsuccess = () => {
      req.result.close();
      resolve();
    };
    req.onerror = () => reject(req.error);
  });
  const store = await openStore(name);
  expect(await store.read()).toBe("قدیمی");
  await store.save("تازه");
  store.close();
  const next = await openStore(name);
  expect(await next.read()).toBe("تازه");
  next.close();
});
