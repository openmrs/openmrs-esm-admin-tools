import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import NextReportExecution from './next-report-execution.component';

describe('NextReportExecution', () => {
  const monday = new Date('2026-12-28T00:00:00Z');

  // The dates are the ones that the CronExpression of Quartz returns in the backend
  it.each([
    ['0 30 8 ? * 1', '2027-01-03 08:30'],
    ['0 30 8 ? * 2', '2026-12-28 08:30'],
    ['0 30 8 ? * 3', '2026-12-29 08:30'],
    ['0 30 8 ? * 6', '2027-01-01 08:30'],
    ['0 30 8 ? * 7', '2027-01-02 08:30'],
    ['0 30 8 ? * 3,5', '2026-12-29 08:30'],
    ['0 30 8 ? * 4-6', '2026-12-30 08:30'],
    ['0 30 8 ? * FRI', '2027-01-01 08:30'],
    ['0 30 8 ? * 6#3', '2027-01-15 08:30'],
    ['0 30 8 ? * 6L', '2027-01-29 08:30'],
    ['0 30 8 * * ?', '2026-12-28 08:30'],
    ['0 30 8 L * ?', '2026-12-31 08:30'],
    ['0 30 8 15 1 ? 2027', '2027-01-15 08:30'],
    ['0 30 8 15  1 ?', '2027-01-15 08:30'],
    [' 0  30 8 ? *  6 ', '2027-01-01 08:30'],
  ])('shows the next run of %s as %s', (schedule, nextRun) => {
    render(<NextReportExecution schedule={schedule} currentDate={monday} />);
    expect(screen.getByText(nextRun)).toBeInTheDocument();
  });

  it.each([null, '0 30 8 ? * 0'])('shows no next run for the schedule %s', (schedule) => {
    const { container } = render(<NextReportExecution schedule={schedule} currentDate={monday} />);
    expect(container).toHaveTextContent(/^$/);
  });
});
