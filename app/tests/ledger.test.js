import "fake-indexeddb/auto";
import { test, expect } from "vitest";
import {
  scaled,
  wage,
  net,
  createEvent,
  resolveRate,
} from "../www/finance/ledger.js";
import { browserRepository } from "../www/data/books.js";
test("exact mixed quantities, fractional rial, group counts and validation", () => {
  expect(scaled("۹۰۰٬۷۱۹٬۹۲۵٬۴۷۴٬۰۹۹٫۳", 1)).toBe(9007199254740993n);
  expect(() => scaled("12,34", 1)).toThrow();
  expect(
    wage({
      mode: "mixed",
      attendance: "half",
      rate: "10.1",
      quantity: "1.125",
      unit: "kg",
      pieceRate: "1.2",
    }),
  ).toBe(65n);
  expect(
    wage({
      mode: "daily",
      rate: "500000",
      count: "10",
      femaleRate: "400000",
      femaleCount: "5",
    }),
  ).toBe(70000000n);
  expect(
    resolveRate(
      [
        {
          kind: "rule",
          party: "book",
          seq: 1,
          date: "2026-01-01",
          values: { rate: "10", unit: "روز" },
        },
        {
          kind: "rule",
          party: "worker",
          seq: 2,
          date: "2026-01-02",
          values: { rate: "15", unit: "روز" },
        },
      ],
      ["worker", "book"],
      "2026-01-03",
      "روز",
    ),
  ).toBe("15");
});
test("advance, work, settlement, employer, reversal, replay and concurrent sequence", async () => {
  const repo = await browserRepository(indexedDB, crypto.randomUUID());
  const book = { name: "دفتر", id: "b" };
  let events = [];
  const rows = ["worker", "employer"].map((type) => ({
    scope: "b",
    id: type,
    type,
    name: type,
  }));
  const make = (kind, values = {}) =>
    createEvent({
      book,
      rows,
      people: [],
      events,
      values: { date: "2026-12-01", kind, party: "worker", ...values },
    });
  const pay = make("payment", { amount: "130" });
  await repo.post(pay);
  await repo.post(pay);
  await expect(repo.post(make("payment", { amount: "10" }))).rejects.toThrow();
  events = await repo.journal("b");
  events.push(make("work", { mode: "daily", rate: "150" }));
  expect(net(events, "worker")).toBe(200n);
  const settling = make("settle");
  expect(settling.amount).toBe("200");
  events.push(settling);
  expect(net(events, "worker")).toBe(0n);
  events.push(make("reverse", { original: settling.id, reason: "اصلاح" }));
  expect(net(events, "worker")).toBe(200n);
  expect(() =>
    make("reverse", { original: settling.id, reason: "اصلاح" }),
  ).toThrow();
  events.push(make("bill", { party: "employer", amount: "1000" }));
  events.push(make("receive", { party: "employer", amount: "800" }));
  expect(net(events, "employer")).toBe(2000n);
  repo.close();
});
test("allocations consume oldest open item first and freeze original wage", () => {
  const book = { id: "b", name: "دفتر" },
    rows = [{ scope: "b", id: "w", type: "worker", name: "علی" }],
    events = [];
  function post(kind, date, values) {
    const e = createEvent({
      book,
      rows,
      people: [],
      events,
      values: { kind, date, party: "w", ...values },
    });
    events.push(e);
    return e;
  }
  const a = post("work", "2026-01-01", { mode: "daily", rate: "50" });
  const b = post("work", "2026-01-02", { mode: "daily", rate: "100" });
  const payment = post("payment", "2026-01-03", { amount: "80" });
  expect(payment.allocations.map((l) => [l.source, l.applied])).toEqual([
    [a.id, "-500"],
    [b.id, "-300"],
  ]);
  expect(a.amount).toBe("500");
});
test("encrypted recovery validates and restores atomically without overwriting", async () => {
  const { seal, unseal } = await import("../www/finance/recovery.js");
  const book = { id: "b", name: "دفتر" },
    data = { book, people: [], rows: [], journal: [] };
  const encrypted = await seal(data, "test-password");
  await expect(unseal(encrypted, "wrong-password")).rejects.toThrow();
  const valid = await unseal(encrypted, "test-password");
  const repo = await browserRepository(indexedDB, crypto.randomUUID());
  await repo.restoreBook(valid);
  await expect(repo.restoreBook(valid)).rejects.toThrow();
  expect(await repo.list()).toEqual([book]);
  repo.close();
});
