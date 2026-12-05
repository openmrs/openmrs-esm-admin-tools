import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { DashboardExtension } from '@openmrs/esm-framework';

export default function ReportsDashboardLink() {
  return (
    <BrowserRouter>
      <DashboardExtension path="reports" title="reports" basePath={`${window.spaBase}/home`} />
    </BrowserRouter>
  );
}
