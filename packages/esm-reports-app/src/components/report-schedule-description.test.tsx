import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import ReportScheduleDescription from './report-schedule-description.component';

vi.mock('@openmrs/esm-framework', () => ({
  useSession: vi.fn(() => ({ locale: 'en' })),
}));

describe('ReportScheduleDescription', () => {
  it.each([
    ['0 30 8 ? * 1', 'At 08:30, only on Sunday'],
    ['0 30 8 ? * 2', 'At 08:30, only on Monday'],
    ['0 30 8 ? * 7', 'At 08:30, only on Saturday'],
    ['0 30 8 ? * 2,4,6', 'At 08:30, only on Monday, Wednesday, and Friday'],
    ['0 30 8 ? * 2-6', 'At 08:30, Monday through Friday'],
    ['0 30 8 ? * MON-FRI', 'At 08:30, Monday through Friday'],
    ['0 30 8 * * ?', 'At 08:30'],
  ])('describes %s as "%s"', (schedule, description) => {
    render(<ReportScheduleDescription schedule={schedule} />);
    expect(screen.getByText(description)).toBeInTheDocument();
  });

  it('shows a schedule that Quartz does not accept as it is', () => {
    render(<ReportScheduleDescription schedule="0 30 8 ? * 0" />);
    expect(screen.getByText('0 30 8 ? * 0')).toBeInTheDocument();
  });

  it('shows nothing without a schedule', () => {
    const { container } = render(<ReportScheduleDescription schedule={null} />);
    expect(container).toHaveTextContent(/^$/);
  });
});
