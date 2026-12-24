export const PLATFORM_FEE_RATE = 0.10;
export function splitBudget(budget) {
  const total = Math.floor(Number(budget) || 0);
  const platform_fee = Math.floor(total * PLATFORM_FEE_RATE);
  return { budget: total, platform_fee, creator_budget: total - platform_fee };
}
export function payoutFor({ views, rate_per_1000, min_views, max_views, cap_payout, remaining }) {
  const v = Math.max(0, Math.floor(Number(views) || 0));
  if (v < Number(min_views || 1000)) return 0;
  const counted = Math.min(v, Number(max_views || 2000000));
  let payout = Math.floor(counted / 1000) * Number(rate_per_1000 || 0);
  if (Number(cap_payout) > 0) payout = Math.min(payout, Number(cap_payout));
  return Math.max(0, Math.min(payout, Number(remaining) || 0));
}
