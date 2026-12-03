export function preferences(storage, project) {
  const key = (name) => JSON.stringify([project, name]);
  return {
    get: (name) => JSON.parse(storage.getItem(key(name)) ?? "null"),
    set: (name, value) => storage.setItem(key(name), JSON.stringify(value)),
  };
}
