/**
 * Authoritative website shipping calculation.
 *
 * Shipping is free when the order subtotal reaches the configured threshold.
 * When a threshold is not configured (0) the flat website shipping cost always
 * applies. A zero flat cost means every order ships free.
 */
export const calculateShipping = (settings = {}, subtotal = 0) => {
  const baseShipping = Number(settings?.websiteShippingCost) || 0;
  if (baseShipping <= 0) return 0;
  const threshold = Number(settings?.freeShippingThreshold) || 0;
  if (threshold > 0 && Number(subtotal) >= threshold) return 0;
  return baseShipping;
};

export default calculateShipping;
