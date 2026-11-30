import { isNative } from './native';

/**
 * Price-check reminders as local notifications (no server, nothing leaves the phone).
 * One reminder at a time; it is re-planned from the last price update, so people who keep their
 * prices current are never nagged. Inexact alarms only (no exact-alarm permission).
 */
export type ReminderEvery = 'off' | '2w' | '4w';

const REMINDER_ID = 4201;
const DAYS: Record<Exclude<ReminderEvery, 'off'>, number> = { '2w': 14, '4w': 28 };
/** Route opened when the notification is tapped. */
export const REMINDER_ROUTE = '/ingredients/update';

export function remindersSupported(): boolean {
  return isNative();
}

/** Next reminder: last price update (or now) + interval, at 10:00; never sooner than tomorrow 10:00. */
export function nextReminderDate(
  every: Exclude<ReminderEvery, 'off'>,
  lastPriceUpdate: Date | undefined,
  now: Date = new Date(),
): Date {
  const atTen = (d: Date) => {
    const x = new Date(d);
    x.setHours(10, 0, 0, 0);
    return x;
  };
  const base = lastPriceUpdate && lastPriceUpdate < now ? lastPriceUpdate : now;
  const due = atTen(new Date(base.getTime() + DAYS[every] * 86_400_000));
  const tomorrow = atTen(new Date(now.getTime() + 86_400_000));
  return due < tomorrow ? tomorrow : due;
}

/**
 * The plugin comes wrapped in an object on purpose: a Capacitor plugin is a proxy, and returning it
 * straight from an async function makes the promise call `plugin.then()`, which Android rejects
 * ("LocalNotifications.then() is not implemented") — the reminder switch then silently did nothing.
 */
async function loadPlugin() {
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  return { p: LocalNotifications };
}

/** Asks Android 13+ for the notification permission when needed. */
export async function requestReminderPermission(): Promise<boolean> {
  if (!isNative()) return false;
  const { p } = await loadPlugin();
  const current = await p.checkPermissions();
  if (current.display === 'granted') return true;
  const asked = await p.requestPermissions();
  return asked.display === 'granted';
}

export interface ReminderContent {
  title: string;
  body: string;
}

/** Replaces the planned reminder (or just cancels it when `every` is off). */
export async function scheduleReminder(
  every: ReminderEvery,
  content: ReminderContent,
  lastPriceUpdate: Date | undefined,
): Promise<void> {
  if (!isNative()) return;
  const { p } = await loadPlugin();
  await p.cancel({ notifications: [{ id: REMINDER_ID }] });
  if (every === 'off') return;
  if ((await p.checkPermissions()).display !== 'granted') return;
  await p.schedule({
    notifications: [
      {
        id: REMINDER_ID,
        title: content.title,
        body: content.body,
        smallIcon: 'ic_stat_assayla',
        iconColor: '#4A2342',
        schedule: { at: nextReminderDate(every, lastPriceUpdate), allowWhileIdle: true },
        // Inexact on purpose: otherwise the plugin opens Android's "Alarms & reminders" screen
        // (an exact-alarm permission we deliberately don't declare) and the reminder never lands.
        isExactNotification: false,
        extra: { route: REMINDER_ROUTE },
      },
    ],
  });
}

/** Tapping the reminder opens the "update prices" flow. */
export async function initReminderTaps(open: (route: string) => void): Promise<void> {
  if (!isNative()) return;
  const { p } = await loadPlugin();
  await p.addListener('localNotificationActionPerformed', (e) => {
    const route = (e.notification.extra as { route?: unknown } | undefined)?.route;
    open(typeof route === 'string' ? route : REMINDER_ROUTE);
  });
}
