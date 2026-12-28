import * as Notifications from 'expo-notifications';
import type { Reminder } from '../core/schedule';
import { reminderText } from '../core/reminderText';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export type Permission = 'granted' | 'ask' | 'denied';
const read = (p: Notifications.NotificationPermissionsStatus): Permission => (p.granted ? 'granted' : p.canAskAgain ? 'ask' : 'denied');
export const getPermission = async () => read(await Notifications.getPermissionsAsync());
export const askPermission = async () =>
  read(await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } }));

let tail: Promise<unknown> = Promise.resolve();

/** Makes the phone's pending reminders match the plan. Only touches what differs, so a crash midway loses little. */
export function syncReminders(plan: Reminder[], checkIn: string | null): Promise<void> {
  const next = tail.then(async () => {
    const checkInId = checkIn && `checkin-${checkIn}`;
    const wanted = new Set([...plan.map((r) => r.id), ...(checkInId ? [checkInId] : [])]);
    const pending = new Set((await Notifications.getAllScheduledNotificationsAsync()).map((n) => n.identifier));
    for (const id of pending) if (!wanted.has(id)) await Notifications.cancelScheduledNotificationAsync(id);
    for (const r of plan) {
      if (pending.has(r.id) || r.at <= new Date()) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: r.id,
        content: { ...reminderText[r.kind], sound: true, interruptionLevel: 'timeSensitive' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at },
      });
    }
    if (checkInId && !pending.has(checkInId)) {
      const [hour, minute] = checkIn.split(':').map(Number);
      await Notifications.scheduleNotificationAsync({
        identifier: checkInId,
        content: { ...reminderText.checkIn, sound: true },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute },
      });
    }
  });
  tail = next.catch(() => {});
  return next;
}
export async function clearReminders() {
  await tail;
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.dismissAllNotificationsAsync();
}
