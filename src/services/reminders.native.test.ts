import { describe, expect, it, vi } from 'vitest';

/**
 * On a phone a Capacitor plugin is a proxy that answers *every* property — including `then`,
 * which throws "LocalNotifications.then() is not implemented on android". Returning such a proxy
 * from an async function makes the promise call it; that broke the reminder switch in 1.0.2.
 */
const calls = vi.hoisted(() => ({ schedule: vi.fn(), cancel: vi.fn(), display: 'prompt' }));
vi.mock('./native', () => ({ isNative: () => true }));
vi.mock('@capacitor/local-notifications', () => {
  const impl: Record<string, unknown> = {
    checkPermissions: () => Promise.resolve({ display: calls.display }),
    requestPermissions: () => Promise.resolve({ display: 'granted' }),
    cancel: (o: unknown) => {
      calls.cancel(o);
      return Promise.resolve();
    },
    schedule: (o: unknown) => {
      calls.schedule(o);
      return Promise.resolve();
    },
  };
  const LocalNotifications = new Proxy(impl, {
    get(target, prop) {
      if (prop === 'then') {
        return () => {
          throw new Error('"LocalNotifications.then()" is not implemented on android');
        };
      }
      return target[prop as string];
    },
  });
  return { LocalNotifications };
});

const { requestReminderPermission, scheduleReminder } = await import('./reminders');

describe('reminders on a phone (Capacitor plugin proxy)', () => {
  it('asking for the permission works and returns the answer', async () => {
    await expect(requestReminderPermission()).resolves.toBe(true);
  });

  it('nothing is planned without the permission — and nothing throws', async () => {
    calls.schedule.mockClear();
    await scheduleReminder('2w', { title: 't', body: 'b' }, undefined);
    expect(calls.cancel).toHaveBeenCalled();
    expect(calls.schedule).not.toHaveBeenCalled();
  });

  it('plans one inexact reminder (exact alarms would open the "Alarms & reminders" screen)', async () => {
    calls.display = 'granted';
    calls.schedule.mockClear();
    await scheduleReminder('4w', { title: 't', body: 'b' }, undefined);
    expect(calls.schedule).toHaveBeenCalledWith({
      notifications: [
        expect.objectContaining({ id: 4201, title: 't', body: 'b', isExactNotification: false }),
      ],
    });
  });
});
