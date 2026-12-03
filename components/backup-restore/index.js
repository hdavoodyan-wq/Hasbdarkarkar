export const backup = (project, data) =>
  JSON.stringify({ project, version: 1, data });
export function restore(raw, project, validate) {
  const envelope = JSON.parse(raw);
  if (
    envelope.project !== project ||
    envelope.version !== 1 ||
    !validate(envelope.data)
  )
    throw new Error("Invalid backup");
  return envelope.data;
}
