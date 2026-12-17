import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import ReportsDashboard from './reports-dashboard.component';

vi.mock('./components/overview.component', () => ({
  default: ({ basePath }: { basePath?: string }) => <div data-testid="reports-overview" data-base-path={basePath} />,
}));

vi.mock('./components/reports-data-overview.component', () => ({
  default: () => <div data-testid="reports-data-overview" />,
}));

describe('ReportsDashboard', () => {
  afterEach(() => {
    window.history.pushState({}, '', '/');
  });

  it('renders the reports overview at /home/reports', () => {
    window.history.pushState({}, '', '/openmrs/spa/home/reports');
    render(<ReportsDashboard />);

    const overview = screen.getByTestId('reports-overview');
    expect(overview).toBeInTheDocument();
    expect(overview).toHaveAttribute('data-base-path', '/home/reports');
  });

  it('renders the reports data overview at /home/reports/reports-data-overview', () => {
    window.history.pushState({}, '', '/openmrs/spa/home/reports/reports-data-overview');
    render(<ReportsDashboard />);

    expect(screen.getByTestId('reports-data-overview')).toBeInTheDocument();
  });

  it('does not expose scheduled reports under /home/reports', () => {
    window.history.pushState({}, '', '/openmrs/spa/home/reports/scheduled-overview');
    render(<ReportsDashboard />);

    expect(screen.queryByTestId('reports-overview')).not.toBeInTheDocument();
    expect(screen.queryByTestId('reports-data-overview')).not.toBeInTheDocument();
  });
});
