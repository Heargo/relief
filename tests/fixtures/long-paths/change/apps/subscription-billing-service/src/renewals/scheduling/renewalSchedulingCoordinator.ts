import { calculatePromotionalDiscount } from '../../../../../packages/shared-domain-models/src/pricing/discounts/promotionalDiscountCalculationStrategy';

export function scheduleSubscriptionRenewal(accountId: string, total: number, dryRun: boolean): number {
  return dryRun ? 0 : calculatePromotionalDiscount(total, 0.1, 50) + accountId.length;
}
