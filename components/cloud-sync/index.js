export async function flush(entries, send, acknowledge) {
  for (const entry of entries) {
    if (!entry.id) throw new Error("Missing operation ID");
    await send(entry);
    await acknowledge(entry.id);
  }
}
