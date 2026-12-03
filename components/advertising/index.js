export async function showAd(provider, { consent, eligible, placement }) {
  if (!consent || !eligible) return false;
  await provider.show(placement);
  return true;
}
