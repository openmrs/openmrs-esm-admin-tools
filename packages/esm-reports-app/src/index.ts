import { defineConfigSchema, getAsyncLifecycle, getSyncLifecycle } from '@openmrs/esm-framework';
import { moduleName } from './constants';
import { configSchema } from './config-schema';
import ReportsDashboardLink from './reports-dashboard-link.component';

const options = {
  featureName: 'reports',
  moduleName,
};

export const importTranslation = require.context('../translations', false, /.json$/, 'lazy');

export function startupApp() {
  defineConfigSchema(moduleName, configSchema);
}

export const root = getAsyncLifecycle(() => import('./reports.component'), options);

export const reportsDashboard = getAsyncLifecycle(() => import('./reports-dashboard.component'), options);

export const reportsDashboardLink = getSyncLifecycle(ReportsDashboardLink, options);

export const reportsLink = getAsyncLifecycle(() => import('./reports-link'), options);

export const runReport = getAsyncLifecycle(() => import('./components/run-report/run-report-form.component'), options);

export const cancelReportModal = getAsyncLifecycle(
  () => import('./components/run-report/cancel-report-modal.component'),
  options,
);

export const reportExportColumnsModal = getAsyncLifecycle(
  () => import('./components/report-export-columns.modal'),
  options,
);
