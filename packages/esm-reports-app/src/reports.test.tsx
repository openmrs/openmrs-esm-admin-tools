import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import RootComponent from './reports.component';

vi.mock('./components/overview.component', () => ({
  default: ({ basePath }: { basePath?: string }) => <div data-testid="reports-overview" data-base-path={basePath} />,
}));

vi.mock('./components/scheduled-overview.component', () => ({
  default: () => <div data-testid="scheduled-overview" />,
}));

vi.mock('./components/reports-data-overview.component', () => ({
  default: () => <div data-testid="reports-data-overview" />,
}));

describe('RootComponent', () => {
  afterEach(() => {
    window.history.pushState({}, '', '/');
  });

  it('renders scheduled reports at /reports/scheduled-overview', () => {
    window.history.pushState({}, '', '/openmrs/spa/reports/scheduled-overview');
    render(<RootComponent />);

    expect(screen.getByTestId('scheduled-overview')).toBeInTheDocument();
  });

  it('renders the reports overview at /reports with /reports basePath', () => {
    window.history.pushState({}, '', '/openmrs/spa/reports');
    render(<RootComponent />);

    const overview = screen.getByTestId('reports-overview');
    expect(overview).toBeInTheDocument();
    expect(overview).toHaveAttribute('data-base-path', '/reports');
  });

  it('renders the reports data overview at /reports/reports-data-overview', () => {
    window.history.pushState({}, '', '/openmrs/spa/reports/reports-data-overview');
    render(<RootComponent />);

    expect(screen.getByTestId('reports-data-overview')).toBeInTheDocument();
  });
});
