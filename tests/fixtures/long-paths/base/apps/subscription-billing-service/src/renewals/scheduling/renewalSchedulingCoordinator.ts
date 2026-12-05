import { calculatePromotionalDiscount } from '../../../../../packages/shared-domain-models/src/pricing/discounts/promotionalDiscountCalculationStrategy';

export function scheduleSubscriptionRenewal(accountId: string, total: number): number {
  return calculatePromotionalDiscount(total, 0.1) + accountId.length;
}
