import { kinds, net } from "./ledger.js";
function base64(bytes) {
  let text = "";
  for (let i = 0; i < bytes.length; i += 8192)
    text += String.fromCharCode(...bytes.slice(i, i + 8192));
  return btoa(text);
}
function bytes(s) {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
async function key(password, salt) {
  if (password.length < 10) throw Error("رمز فایل باید دست‌کم ۱۰ نویسه باشد.");
  const raw = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    raw,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function seal(data, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await key(password, salt),
    new TextEncoder().encode(JSON.stringify(data)),
  );
  return JSON.stringify({
    format: "hesabyar-workbook",
    version: 1,
    salt: base64(salt),
    iv: base64(iv),
    ciphertext: base64(new Uint8Array(c)),
  });
}
export async function unseal(text, password) {
  const f = JSON.parse(text);
  if (f.format !== "hesabyar-workbook" || f.version !== 1)
    throw Error("نسخهٔ فایل بازیابی پشتیبانی نمی‌شود.");
  let raw;
  try {
    raw = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bytes(f.iv) },
      await key(password, bytes(f.salt)),
      bytes(f.ciphertext),
    );
  } catch {
    throw Error("رمز اشتباه است یا فایل آسیب دیده است.");
  }
  const data = JSON.parse(new TextDecoder().decode(raw));
  const { book, rows, people, journal } = data;
  if (!book?.id || !book.name || ![rows, people, journal].every(Array.isArray))
    throw Error("فایل دفتر ناقص است.");
  const ids = new Set(people.map((p) => p.id));
  if (
    people.some((p) => p.type !== "person" || p.scope !== "person") ||
    rows.some(
      (r) => r.scope !== book.id || (r.personId && !ids.has(r.personId)),
    )
  )
    throw Error("ارتباط اشخاص معتبر نیست.");
  const seen = [],
    roles = new Set(rows.map((r) => r.id));
  for (const e of journal) {
    if (
      !Object.hasOwn(kinds, e.kind) ||
      e.book !== book.id ||
      e.seq !== seen.length + 1 ||
      e.lines.some((l) => l.party && !roles.has(l.party)) ||
      e.lines.reduce((a, l) => a + BigInt(l.amount), 0n) !== 0n
    )
      throw Error("تراز یا ترتیب اسناد معتبر نیست.");
    seen.push(e);
    if (String(net(seen, e.party, e.project)) !== e.remaining)
      throw Error("ماندهٔ سند تطبیق ندارد.");
  }
  return data;
}
