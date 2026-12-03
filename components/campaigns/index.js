export const applicable = (campaign, audience, now = Date.now()) =>
  campaign.audience === audience &&
  Date.parse(campaign.start) <= now &&
  now < Date.parse(campaign.end);
