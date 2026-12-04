import { normalizeName } from "./normalize.js";
export const labels = {
  worker: "کارگر",
  employer: "کارفرما",
  project: "پروژه",
  group: "گروه",
};
export const digits = (s) =>
  String(s ?? "").replace(/[۰-۹٠-٩]/g, (c) => String(c.charCodeAt(0) % 16));
export const key = (s) =>
  normalizeName(digits(s))
    .replace(/[\u064b-\u065f]/g, "")
    .replace(/\u200c/g, " ");
const globalScope = "person";
function revision(scope, type, data, old) {
  const now = new Date().toISOString();
  return {
    ...data,
    id: old?.id ?? crypto.randomUUID(),
    scope,
    type,
    version: (old?.version ?? 0) + 1,
    created: old?.created ?? now,
    updated: now,
    archived: old?.archived ?? false,
  };
}
export function prepareRecord({ book, type, values, old, rows, people }) {
  if (
    !book ||
    !Object.hasOwn(labels, type) ||
    (old && (old.scope !== book || old.type !== type))
  )
    throw Error("دفتر یا نوع رکورد معتبر نیست.");
  const changes = [];
  const name = normalizeName(values.name ?? "");
  if (!name || name.length > 100) throw Error("نام معتبر وارد کنید.");
  const personRole = ["worker", "employer"].includes(type);
  const data = {
    name,
    notes: (values.notes ?? "").trim(),
    city: (values.city ?? "").trim(),
    address: (values.address ?? "").trim(),
  };
  if (personRole) {
    const phone = digits(values.phone)
      .replace(/[\s-]/g, "")
      .replace(/^(?:\+98|0098)/, "0");
    if (phone && !/^09\d{9}$/.test(phone))
      throw Error("شماره همراه باید با ۰۹ شروع شود و ۱۱ رقم باشد.");
    const identifier = digits(values.nationalId);
    if (identifier && !/^\d{10}$/.test(identifier))
      throw Error("کد ملی باید ۱۰ رقم باشد.");
    const personId = old?.personId || values.personId;
    let person = people.find((p) => p.id === personId);
    if (personId && !person) throw Error("شخص انتخاب‌شده پیدا نشد.");
    if (!person) {
      person = revision(globalScope, "person", {
        name,
        phone,
        nationalId: identifier,
        gender: values.gender || "",
        birth: values.birth || "",
      });
      changes.push(person);
    }
    if (old || !personId) {
      const next = {
        name,
        phone,
        nationalId: identifier,
        gender: values.gender || "",
        birth: values.birth || "",
      };
      if (Object.entries(next).some(([k, v]) => person[k] !== v)) {
        person = revision(globalScope, "person", next, person);
        changes.push(person);
      }
    }
    data.personId = person.id;
    delete data.name;
    if (
      rows.some(
        (r) => r.type === type && r.personId === person.id && r.id !== old?.id,
      )
    )
      throw Error("این شخص قبلاً با همین نقش در دفتر ثبت شده است.");
    data.code = key(values.code || "");
    if (
      data.code &&
      rows.some(
        (r) => r.type === type && r.code === data.code && r.id !== old?.id,
      )
    )
      throw Error("این کد در دفتر استفاده شده است.");
  }
  const relations = {
    worker: { project: "project", group: "group" },
    group: { leader: "worker", project: "project" },
    project: { employer: "employer" },
    employer: {},
  }[type];
  data.history = [...(old?.history ?? [])];
  for (const [field, targetType] of Object.entries(relations)) {
    const id = values[field] || "";
    if (
      id &&
      !rows.some(
        (r) =>
          r.scope === book &&
          r.id === id &&
          r.type === targetType &&
          (!r.archived || old?.[field] === id),
      )
    )
      throw Error("انتخاب وابسته به این دفتر معتبر نیست.");
    data[field] = id;
    if (id !== (old?.[field] || ""))
      data.history.push({
        field,
        from: old?.[field] || "",
        to: id,
        at: new Date().toISOString(),
      });
  }
  if (!data.code) delete data.code;
  changes.push(revision(book, type, data, old));
  return changes;
}
export function archiveRecord(row) {
  return {
    ...row,
    archived: !row.archived,
    updated: new Date().toISOString(),
    version: row.version + 1,
  };
}
export function installDirectory(db) {
  const store = db.createObjectStore("directory", { keyPath: "id" });
  store.createIndex("scope", "scope");
  store.createIndex("role", ["scope", "type", "personId"], { unique: true });
  store.createIndex("code", ["scope", "type", "code"], { unique: true });
}
export function browserDirectory(db) {
  return {
    directory: (scope) =>
      new Promise((resolve, reject) => {
        const req = db
          .transaction("directory")
          .objectStore("directory")
          .index("scope")
          .getAll(scope);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }),
    saveDirectory: (changes) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction("directory", "readwrite");
        const store = tx.objectStore("directory");
        tx.oncomplete = resolve;
        tx.onabort = () =>
          reject(
            Error("ذخیره انجام نشد. صفحه را تازه کنید و دوباره تلاش کنید."),
          );
        for (const row of changes) {
          const req = store.get(row.id);
          req.onsuccess = () => {
            if ((req.result?.version ?? 0) + 1 !== row.version) {
              tx.abort();
              return;
            }
            store.put(row);
          };
        }
      }),
  };
}
export const directoryMigration = {
  toVersion: 2,
  statements: [
    "CREATE TABLE directory(id TEXT PRIMARY KEY NOT NULL,scope TEXT NOT NULL,version INTEGER NOT NULL,payload TEXT NOT NULL)",
    "CREATE INDEX directory_scope ON directory(scope)",
    "CREATE UNIQUE INDEX directory_role ON directory(scope,json_extract(payload,'$.type'),json_extract(payload,'$.personId'))",
    "CREATE UNIQUE INDEX directory_code ON directory(scope,json_extract(payload,'$.type'),json_extract(payload,'$.code'))",
    "CREATE TRIGGER directory_revision BEFORE UPDATE ON directory WHEN NEW.version != OLD.version + 1 BEGIN SELECT RAISE(ABORT,'stale revision'); END",
  ],
};
export function nativeDirectory(db) {
  return {
    directory: async (scope) =>
      (
        await db.query("SELECT payload FROM directory WHERE scope=?", [scope])
      ).values.map((r) => JSON.parse(r.payload)),
    saveDirectory: (changes) =>
      db.executeSet(
        changes.map((r) => ({
          statement:
            r.version === 1
              ? "INSERT INTO directory(id,scope,version,payload) VALUES(?,?,?,?)"
              : "INSERT INTO directory(id,scope,version,payload) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET version=excluded.version,payload=excluded.payload",
          values: [r.id, r.scope, r.version, JSON.stringify(r)],
        })),
        true,
      ),
  };
}
