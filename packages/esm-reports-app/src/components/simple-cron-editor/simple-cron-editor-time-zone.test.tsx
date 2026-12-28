import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import SimpleCronEditor from './simple-cron-editor.component';

describe('SimpleCronEditor with a one-time schedule', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  describe.each([
    // The date in UTC is still the day before
    { timeZone: 'Asia/Kolkata', now: '2026-12-28T19:15:00Z', localHour: 0 },
    { timeZone: 'Africa/Nairobi', now: '2026-12-28T22:15:00Z', localHour: 1 },
    // The date in UTC is already the next day
    { timeZone: 'America/Port-au-Prince', now: '2026-12-29T01:15:00Z', localHour: 20 },
    // The same date in both
    { timeZone: 'Asia/Kolkata', now: '2026-12-28T06:45:00Z', localHour: 12 },
    { timeZone: 'UTC', now: '2026-12-28T12:00:00Z', localHour: 12 },
  ])('in $timeZone at $now', ({ timeZone, now, localHour }) => {
    it.each([
      ['0 30 8 15 1 ? 2027', '01/15/2027'],
      ['0 30 8 1 1 ? 2027', '01/01/2027'],
      ['0 30 8 31 12 ? 2027', '12/31/2027'],
      ['0 30 8 29 2 ? 2028', '02/29/2028'],
    ])('keeps the date of %s', (schedule, date) => {
      vi.stubEnv('TZ', timeZone);
      vi.useFakeTimers({ toFake: ['Date'], now: new Date(now) });
      expect(new Date().getHours()).toBe(localHour);

      const onChange = vi.fn();
      render(<SimpleCronEditor initialCron={schedule} onChange={onChange} />);

      expect(screen.getAllByRole('textbox')[0]).toHaveValue(date);
      expect(onChange).toHaveBeenLastCalledWith(schedule, true);
    });
  });
});
