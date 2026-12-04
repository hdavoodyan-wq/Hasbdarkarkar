import "fake-indexeddb/auto";
import { test, expect } from "vitest";
import { browserRepository, newBook } from "../www/data/books.js";
test("book and selection persist together; duplicate normalized name rolls back", async () => {
  const name = crypto.randomUUID();
  let repo = await browserRepository(indexedDB, name);
  const first = newBook("  دفتر  علي ");
  await repo.add(first);
  await expect(repo.add(newBook("دفتر علی"))).rejects.toBeTruthy();
  repo.close();
  repo = await browserRepository(indexedDB, name);
  expect(await repo.list()).toEqual([first]);
  expect(await repo.setting("active")).toBe(first.id);
  repo.close();
});
