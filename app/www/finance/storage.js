export function migrateLedger(db) {
  const s = db.createObjectStore("journal", { keyPath: "id" });
  s.createIndex("sequence", ["book", "seq"], { unique: true });
}
export function browserLedger(db) {
  return {
    restoreBook: (data) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(
          ["books", "directory", "journal", "settings"],
          "readwrite",
        );
        tx.oncomplete = resolve;
        tx.onabort = () =>
          reject(Error("شناسه یا نام قبلاً ثبت شده است. اطلاعات فعلی حفظ شد."));
        tx.objectStore("books").add(data.book);
        for (const r of [...data.people, ...data.rows])
          tx.objectStore("directory").add(r);
        for (const e of data.journal) tx.objectStore("journal").add(e);
        tx.objectStore("settings").put(data.book.id, "active");
      }),
    journal: (book) =>
      new Promise((ok, fail) => {
        const r = db
          .transaction("journal")
          .objectStore("journal")
          .index("sequence")
          .getAll(
            IDBKeyRange.bound([book, 0], [book, Number.MAX_SAFE_INTEGER]),
          );
        r.onsuccess = () => ok(r.result);
        r.onerror = () => fail(r.error);
      }),
    postBatch: (entries) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction("journal", "readwrite");
        for (const e of entries) tx.objectStore("journal").add(e);
        tx.oncomplete = resolve;
        tx.onabort = () => reject(Error("دفتر تغییر کرد. صفحه را تازه کنید."));
      }),
    post: (e) =>
      new Promise((ok, fail) => {
        const tx = db.transaction("journal", "readwrite");
        const store = tx.objectStore("journal");
        const read = store.get(e.id);
        read.onsuccess = () => {
          if (!read.result) store.add(e);
          else if (JSON.stringify(read.result) !== JSON.stringify(e))
            tx.abort();
        };
        tx.oncomplete = ok;
        tx.onabort = () =>
          fail(Error("دفتر تغییر کرده است. صفحه را تازه کنید."));
      }),
  };
}
export const ledgerMigration = {
  toVersion: 3,
  statements: [
    "CREATE TABLE journal(id TEXT PRIMARY KEY NOT NULL,book TEXT NOT NULL REFERENCES books(id),seq INTEGER NOT NULL,payload TEXT NOT NULL,UNIQUE(book,seq))",
  ],
};
export function nativeLedger(db) {
  return {
    restoreBook: ({ book, people, rows, journal }) =>
      db.executeSet(
        [
          {
            statement:
              "INSERT INTO books(id,name,description,activity,created) VALUES(?,?,?,?,?)",
            values: [
              book.id,
              book.name,
              book.description,
              book.activity,
              book.created,
            ],
          },
          ...[...people, ...rows].map((r) => ({
            statement:
              "INSERT INTO directory(id,scope,version,payload) VALUES(?,?,?,?)",
            values: [r.id, r.scope, r.version, JSON.stringify(r)],
          })),
          ...journal.map((e) => ({
            statement:
              "INSERT INTO journal(id,book,seq,payload) VALUES(?,?,?,?)",
            values: [e.id, e.book, e.seq, JSON.stringify(e)],
          })),
          {
            statement: "INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)",
            values: ["active", book.id],
          },
        ],
        true,
      ),
    journal: async (book) =>
      (
        await db.query(
          "SELECT payload FROM journal WHERE book=? ORDER BY seq",
          [book],
        )
      ).values.map((r) => JSON.parse(r.payload)),
    postBatch: (entries) =>
      db.executeSet(
        entries.map((e) => ({
          statement: "INSERT INTO journal(id,book,seq,payload) VALUES(?,?,?,?)",
          values: [e.id, e.book, e.seq, JSON.stringify(e)],
        })),
        true,
      ),
    post: async (e) => {
      const data = JSON.stringify(e);
      try {
        await db.run(
          "INSERT INTO journal(id,book,seq,payload) VALUES(?,?,?,?)",
          [e.id, e.book, e.seq, data],
        );
      } catch (err) {
        const prior = await db.query("SELECT payload FROM journal WHERE id=?", [
          e.id,
        ]);
        if (prior.values[0]?.payload !== data) throw err;
      }
    },
  };
}
