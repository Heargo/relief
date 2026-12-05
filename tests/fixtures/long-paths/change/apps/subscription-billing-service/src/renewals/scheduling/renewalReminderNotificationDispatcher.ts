import { scheduleSubscriptionRenewal } from './renewalSchedulingCoordinator';

export function dispatchRenewalReminderNotification(accountId: string): number {
  return scheduleSubscriptionRenewal(accountId, 100, false) + 1;
}
