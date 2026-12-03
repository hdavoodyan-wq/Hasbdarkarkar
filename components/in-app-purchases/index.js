export async function purchase(sku, market, backend) {
  const receipt = await market.buy(sku);
  const entitlement = await backend.verify(receipt, sku);
  if (!entitlement?.granted) throw new Error("Receipt rejected");
  await market.acknowledge(receipt);
  return entitlement;
}
