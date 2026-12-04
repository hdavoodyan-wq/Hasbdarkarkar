import { ledgerMigration, nativeLedger } from "../finance/storage.js";
import { directoryMigration, nativeDirectory } from "./directory.js";
import { CapacitorSQLite, SQLiteConnection } from "@capacitor-community/sqlite";
export async function nativeRepository() {
  const sqlite = new SQLiteConnection(CapacitorSQLite);
  const database = "hesabyar_worker";
  await sqlite.addUpgradeStatement(database, [
    {
      toVersion: 1,
      statements: [
        "CREATE TABLE IF NOT EXISTS books (id TEXT PRIMARY KEY NOT NULL,name TEXT NOT NULL UNIQUE,description TEXT NOT NULL,activity TEXT NOT NULL,created TEXT NOT NULL)",
        "CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY NOT NULL,value TEXT NOT NULL)",
      ],
    },
    directoryMigration,
    ledgerMigration,
  ]);
  const db = await sqlite.createConnection(
    database,
    false,
    "no-encryption",
    3,
    false,
  );
  await db.open();
  const pref = "INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)";
  return {
    ...nativeDirectory(db),
    ...nativeLedger(db),
    list: async () =>
      (await db.query("SELECT id,name,description,activity,created FROM books"))
        .values,
    setting: async (key) =>
      (await db.query("SELECT value FROM settings WHERE key=?", [key]))
        .values[0]?.value,
    set: (key, value) => db.run(pref, [key, value]),
    add: (book) =>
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
          { statement: pref, values: ["active", book.id] },
        ],
        true,
      ),
    close: () => sqlite.closeConnection(database, false),
  };
}
