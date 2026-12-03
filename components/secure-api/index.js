export async function getJson(origin, path) {
  const base = new URL(origin),
    url = new URL(path, base);
  if (
    url.protocol !== "https:" ||
    url.origin !== base.origin ||
    url.username ||
    url.password
  )
    throw new Error("Invalid API origin");
  const r = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(10000),
    headers: { Accept: "application/json" },
  });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}
