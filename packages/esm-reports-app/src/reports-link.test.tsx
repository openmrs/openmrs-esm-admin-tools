import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { navigate } from '@openmrs/esm-framework';
import ReportsLink from './reports-link';

describe('ReportsLink', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the Report configuration card pointing to scheduled reports', () => {
    render(<ReportsLink />);

    expect(screen.getByText('Manage reports')).toBeInTheDocument();
    expect(screen.getByText('Report configuration')).toBeInTheDocument();

    const link = screen.getByRole('link', { name: /report configuration/i });
    expect(link).toHaveAttribute('href', '/openmrs/spa/reports/scheduled-overview');
  });

  it('navigates client-side on plain left click and lets modified clicks fall through', () => {
    render(<ReportsLink />);

    const link = screen.getByRole('link', { name: /report configuration/i });

    fireEvent.click(link, { ctrlKey: true });
    expect(navigate).not.toHaveBeenCalled();

    fireEvent.click(link);
    expect(navigate).toHaveBeenCalledWith({ to: '/openmrs/spa/reports/scheduled-overview' });
  });
});
