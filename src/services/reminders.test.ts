import { describe, expect, it } from 'vitest';
import { nextReminderDate, remindersSupported } from './reminders';

describe('nextReminderDate', () => {
  const now = new Date(2026, 10, 29, 18, 30); // 29 Nov 2026, 18:30 local

  it('two weeks after the last price update, at 10:00', () => {
    const last = new Date(2026, 10, 20, 9, 0);
    expect(nextReminderDate('2w', last, now)).toEqual(new Date(2026, 11, 4, 10, 0));
  });

  it('counts from now when prices were never updated; monthly = 4 weeks', () => {
    expect(nextReminderDate('4w', undefined, now)).toEqual(new Date(2026, 11, 27, 10, 0));
  });

  it('never in the past: an overdue reminder comes tomorrow at 10:00', () => {
    const longAgo = new Date(2026, 8, 1);
    expect(nextReminderDate('2w', longAgo, now)).toEqual(new Date(2026, 10, 30, 10, 0));
  });

  it('a future "last update" (clock change) is treated as now', () => {
    const future = new Date(2027, 0, 1);
    expect(nextReminderDate('2w', future, now)).toEqual(new Date(2026, 11, 13, 10, 0));
  });

  it('not available in the browser', () => {
    expect(remindersSupported()).toBe(false);
  });
});
