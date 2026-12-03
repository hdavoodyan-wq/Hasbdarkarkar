export async function notify(adapter, message) {
  if ((await adapter.permission()) !== "granted") return false;
  await adapter.show(message);
  return true;
}
