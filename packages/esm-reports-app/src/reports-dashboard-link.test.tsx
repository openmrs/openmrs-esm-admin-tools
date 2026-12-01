import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import ReportsDashboardLink from './reports-dashboard-link.component';

describe('ReportsDashboardLink', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/spa/home');
  });

  it('renders the Reports homepage nav link pointing to /spa/home/reports', () => {
    render(<ReportsDashboardLink />);

    const link = screen.getByRole('link', { name: 'Reports' });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', '/spa/home/reports');
    expect(link).toHaveClass('cds--side-nav__link');
    expect(link).not.toHaveClass('active-left-nav-link');
  });

  it('marks the link active on /home/reports and its subroutes', () => {
    window.history.pushState({}, '', '/spa/home/reports');
    const { unmount } = render(<ReportsDashboardLink />);
    expect(screen.getByRole('link', { name: 'Reports' })).toHaveClass('active-left-nav-link');
    unmount();

    window.history.pushState({}, '', '/spa/home/reports/reports-data-overview');
    render(<ReportsDashboardLink />);
    expect(screen.getByRole('link', { name: 'Reports' })).toHaveClass('active-left-nav-link');
  });

  it('does not mark the link active on /reports/scheduled-overview', () => {
    window.history.pushState({}, '', '/openmrs/spa/reports/scheduled-overview');
    render(<ReportsDashboardLink />);
    expect(screen.getByRole('link', { name: 'Reports' })).not.toHaveClass('active-left-nav-link');
  });
});
