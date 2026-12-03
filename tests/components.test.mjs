import test from "node:test";
import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
const load = (name) => import("../components/" + name + "/index.js");
test("every component is independently importable", async () => {
  for (const name of await readdir(new URL("../components/", import.meta.url)))
    assert.ok(Object.keys(await load(name)).length);
});
test("permissions and backup isolation", async () => {
  const { allowed } = await load("permissions");
  assert.equal(allowed({}, "__proto__", "delete"), false);
  const { backup, restore } = await load("backup-restore");
  const file = backup("one", [1]);
  assert.deepEqual(restore(file, "one", Array.isArray), [1]);
  assert.throws(() => restore(file, "two", Array.isArray));
});
test("reject off-origin API and unsafe CSV formulas", async () => {
  const { getJson } = await load("secure-api");
  await assert.rejects(getJson("https://example.org", "//example.net"));
  const { excelCsv } = await load("excel-export");
  assert.match(excelCsv([["=2+2"]]), /'=2\+2/);
});
test("Persian normalization, money and calendar", async () => {
  const { search } = await load("search");
  assert.deepEqual(search(["علي"], "علی", String), ["علي"]);
  const { rial, persianDate } = await load("persian-locale");
  assert.ok(rial(1000).includes("ریال"));
  assert.match(persianDate(new Date("2024-03-20T12:00Z")), /۱۴۰۳/);
});
test("rejected receipts and failed sends never acknowledge", async () => {
  const { purchase } = await load("in-app-purchases");
  let ack = false;
  await assert.rejects(
    purchase(
      "sku",
      { buy: async () => 1, acknowledge: () => (ack = true) },
      { verify: async () => ({ granted: false }) },
    ),
  );
  const { flush } = await load("cloud-sync");
  await assert.rejects(
    flush(
      [{ id: "1" }],
      async () => {
        throw Error("offline");
      },
      () => (ack = true),
    ),
  );
  assert.equal(ack, false);
});
