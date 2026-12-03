export const operation = (payload) => ({
  id: crypto.randomUUID(),
  createdAt: new Date().toISOString(),
  payload,
});
