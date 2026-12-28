import React from 'react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import SimpleCronEditor from './simple-cron-editor.component';

// Quartz, which evaluates the schedules in the backend, numbers the days from 1 (Sunday) to 7 (Saturday)
const quartzDays: Array<[string, number]> = [
  ['Sunday', 1],
  ['Monday', 2],
  ['Tuesday', 3],
  ['Wednesday', 4],
  ['Thursday', 5],
  ['Friday', 6],
  ['Saturday', 7],
];

describe('SimpleCronEditor', () => {
  it.each(quartzDays)('saves a weekly schedule for %s with the day number %i', async (dayName, dayNumber) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SimpleCronEditor initialCron="0 30 8 * * ?" onChange={onChange} />);

    const [scheduleType] = screen.getAllByRole('combobox');
    await user.selectOptions(scheduleType, 'everyWeek');
    await user.click(screen.getAllByRole('combobox')[1]);
    await user.click(screen.getByRole('option', { name: dayName }));

    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(`0 30 8 ? * ${dayNumber}`, true));
  });

  it.each(quartzDays)('selects %s for a saved schedule with the day number %i', async (dayName, dayNumber) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SimpleCronEditor initialCron={`0 30 8 ? * ${dayNumber}`} onChange={onChange} />);

    await user.click(screen.getAllByRole('combobox')[1]);

    expect(screen.getByRole('option', { name: dayName, selected: true })).toBeInTheDocument();
    // The other selected option is the schedule type
    expect(screen.getAllByRole('option', { selected: true })).toHaveLength(2);
    expect(onChange).toHaveBeenLastCalledWith(`0 30 8 ? * ${dayNumber}`, true);
  });

  it.each(['0 30 8 ? * 2-6', '0 30 8 ? * MON-FRI', '0 30 8 ? * 6#3'])(
    'keeps the schedule %s, which has no list of days, as it is',
    (schedule) => {
      const onChange = vi.fn();
      render(<SimpleCronEditor initialCron={schedule} onChange={onChange} />);

      expect(screen.getByRole('textbox')).toHaveValue(schedule);
      expect(onChange).toHaveBeenLastCalledWith(schedule, true);
    },
  );
});
