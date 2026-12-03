export function openStore(name = "notes") {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 2);
    request.onupgradeneeded = ({ oldVersion }) => {
      const db = request.result;
      if (oldVersion < 1) db.createObjectStore("notes");
      if (oldVersion < 2) db.createObjectStore("settings");
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      function access(mode, run) {
        return new Promise((done, fail) => {
          const tx = db.transaction("notes", mode);
          const op = run(tx.objectStore("notes"));
          tx.oncomplete = () => done(op.result);
          tx.onabort = () => fail(tx.error || new Error("Transaction aborted"));
        });
      }
      resolve({
        read: () => access("readonly", (s) => s.get("draft")),
        save: (value) => access("readwrite", (s) => s.put(value, "draft")),
        close: () => db.close(),
      });
    };
  });
}
