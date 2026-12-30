import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { OpenmrsDatePicker } from '@openmrs/esm-framework';
import { runReport, useReportDefinition, useReportDesigns, useReportRequest } from '../reports.resource';
import EditScheduledReportForm from './edit-scheduled-report-form.component';

vi.mock('../reports.resource', () => ({
  runReport: vi.fn(),
  useLocations: vi.fn(() => ({ locations: [] })),
  useReportDefinition: vi.fn(),
  useReportDesigns: vi.fn(),
  useReportRequest: vi.fn(),
}));

const mockRunReport = vi.mocked(runReport);
const mockOpenmrsDatePicker = vi.mocked(OpenmrsDatePicker);

const reportRequest = {
  parameterMappings: { startDate: '2026-12-01T00:00:00.000+0000', limit: '10' },
  renderingMode: { argument: 'design-uuid' },
  schedule: '0 0 6 * * ?',
};

function renderForm({ required = false, parameterMappings = reportRequest.parameterMappings as object } = {}) {
  vi.mocked(useReportRequest).mockReturnValue({ reportRequest: { ...reportRequest, parameterMappings } });
  vi.mocked(useReportDefinition).mockReturnValue(definitions[String(required)]);
  render(
    <EditScheduledReportForm reportDefinitionUuid="definition" reportRequestUuid="request" closePanel={vi.fn()} />,
  );
}

// The hooks return the same objects on every render, as SWR does.
const definitions = Object.fromEntries(
  [true, false].map((required) => [
    String(required),
    {
      uuid: 'definition',
      name: 'Visits',
      description: '',
      parameters: [
        { name: 'startDate', label: 'Start date', type: 'java.util.Date', required },
        { name: 'limit', label: 'Limit', type: 'java.lang.Integer', required: false },
      ],
    },
  ]),
);

function savedParameters() {
  const [request] = mockRunReport.mock.calls[0] as [
    { reportDefinition: { parameterMappings: Record<string, unknown> } },
  ];
  // Leaves out what isn't sent, as in the request body.
  return JSON.parse(JSON.stringify(request.reportDefinition.parameterMappings));
}

function clearStartDate() {
  act(() => mockOpenmrsDatePicker.mock.lastCall[0].onChange(undefined));
}

describe('EditScheduledReportForm', () => {
  beforeEach(() => {
    mockRunReport.mockResolvedValue(undefined);
    vi.mocked(useReportDesigns).mockReturnValue({
      reportDesigns: [{ uuid: 'design-uuid', name: 'CSV' }],
      error: undefined,
      isValidating: false,
      mutateReportDesigns: vi.fn(),
    });
  });

  it('shows the saved date and keeps it on save', async () => {
    const user = userEvent.setup();
    renderForm();

    expect(screen.getByLabelText('Start date')).toHaveValue('01/12/2026');

    await user.click(screen.getByRole('button', { name: /save/i }));
    expect(savedParameters()).toEqual(reportRequest.parameterMappings);
  });

  it('shows and saves a newly picked date', async () => {
    const user = userEvent.setup();
    renderForm();

    fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2026-12-15' } });
    expect(screen.getByLabelText('Start date')).toHaveValue('15/12/2026');

    await user.click(screen.getByRole('button', { name: /save/i }));
    expect(savedParameters()).toEqual({ startDate: '2026-12-15T00:00:00.000Z', limit: '10' });
  });

  it('shows an empty field for a date that was never set', () => {
    renderForm({ parameterMappings: { limit: '10' } });
    expect(screen.getByLabelText('Start date')).toHaveValue('');
  });

  it('saves an optional date that was cleared as not set', async () => {
    const user = userEvent.setup();
    renderForm();

    clearStartDate();
    expect(screen.getByLabelText('Start date')).toHaveValue('');

    await user.click(screen.getByRole('button', { name: /save/i }));
    expect(savedParameters()).toEqual({ limit: '10' });
  });

  it('does not save while a required date is empty', () => {
    renderForm({ required: true });
    expect(screen.getByRole('button', { name: /save/i })).toBeEnabled();

    clearStartDate();
    expect(screen.getByRole('button', { name: /save/i })).toBeDisabled();
  });
});
