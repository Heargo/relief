export function calculatePromotionalDiscount(total: number, rate: number, cap: number): number {
  return Math.min(total * rate, cap);
}

export function describePromotionalDiscount(rate: number): string {
  return `${rate * 100}% off`;
}
