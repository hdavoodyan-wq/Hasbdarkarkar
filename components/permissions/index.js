export const allowed = (grants, role, action) =>
  Object.hasOwn(grants, role) &&
  Array.isArray(grants[role]) &&
  grants[role].includes(action);
