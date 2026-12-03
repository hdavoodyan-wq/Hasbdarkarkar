export const auditEvent = (actorId, action, resourceId) => ({
  actorId,
  action,
  resourceId,
  at: new Date().toISOString(),
});
