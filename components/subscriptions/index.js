export const activeSubscription = (record, now = Date.now()) =>
  record?.status === "active" && Date.parse(record.expiresAt) > now;
