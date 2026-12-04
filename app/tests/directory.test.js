import "fake-indexeddb/auto";
import { test, expect } from "vitest";
import { browserRepository } from "../www/data/books.js";
import { prepareRecord, archiveRecord } from "../www/data/directory.js";
test("identity reuse, assignment history, isolated books, stale revisions and duplicate role rollback", async () => {
  const repo = await browserRepository(indexedDB, crypto.randomUUID());
  async function save(book, type, values, old) {
    const changes = prepareRecord({
      book,
      type,
      values,
      old,
      rows: await repo.directory(book),
      people: await repo.directory("person"),
    });
    await repo.saveDirectory(changes);
    return changes.at(-1);
  }
  const worker = await save("a", "worker", {
    name: "علی",
    phone: "۰۹۱۲۱۲۳۴۵۶۷",
  });
  const client = await save("a", "employer", {
    name: "علی",
    personId: worker.personId,
  });
  const project = await save("a", "project", {
    name: "باغ",
    employer: client.id,
  });
  const group = await save("a", "group", {
    name: "برداشت",
    leader: worker.id,
    project: project.id,
  });
  const updated = await save(
    "a",
    "worker",
    { name: "علی", project: project.id, group: group.id },
    worker,
  );
  expect(updated.history).toHaveLength(2);
  expect(await repo.directory("person")).toHaveLength(1);
  await expect(
    save("b", "worker", {
      name: "علی",
      personId: worker.personId,
      project: project.id,
    }),
  ).rejects.toThrow();
  await save("b", "worker", { name: "علی", personId: worker.personId });
  await expect(repo.saveDirectory([archiveRecord(worker)])).rejects.toThrow();
  expect(await repo.directory("b")).toHaveLength(1);
  repo.close();
});
test("existing version one notebook survives upgrade", async () => {
  const name = crypto.randomUUID();
  await new Promise((resolve) => {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => {
      r.result
        .createObjectStore("books", { keyPath: "id" })
        .add({ id: "prior", name: "دفتر سابق" });
      r.result.createObjectStore("settings");
    };
    r.onsuccess = () => {
      r.result.close();
      resolve();
    };
  });
  const repo = await browserRepository(indexedDB, name);
  expect((await repo.list())[0].id).toBe("prior");
  expect(await repo.directory("prior")).toEqual([]);
  repo.close();
});
