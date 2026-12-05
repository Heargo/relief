export function calculatePromotionalDiscount(total: number, rate: number): number {
  return total * rate;
}

export function describePromotionalDiscount(rate: number): string {
  return `${rate * 100}%`;
}
