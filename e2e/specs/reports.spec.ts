import { expect } from '@playwright/test';
import { deleteReportRequest, getReportRequests, getSamplePatientUuid } from '../commands';
import { test } from '../core';
import { ReportsPage } from '../pages';

let existingReportRequestUuids: Set<string>;

test.beforeEach(async ({ api }) => {
  const existing = await getReportRequests(api);
  existingReportRequestUuids = new Set(existing.map((request) => request.uuid));
});

test.afterEach(async ({ api }) => {
  const current = await getReportRequests(api);
  const created = current.filter((request) => !existingReportRequestUuids.has(request.uuid));
  await Promise.all(created.map((request) => deleteReportRequest(api, request.uuid)));
});

test('Request a report from the homepage nav', async ({ page, api }) => {
  const reportsPage = new ReportsPage(page);
  const patientUuid = await getSamplePatientUuid(api);

  await test.step('When I go to the homepage', async () => {
    await reportsPage.gotoHome();
  });

  await test.step('And I click Reports in the homepage nav', async () => {
    await page.getByRole('link', { name: 'Reports', exact: true }).click();
    await expect(page).toHaveURL(/\/home\/reports/);
    await expect(page.getByRole('heading', { name: 'Reports' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Report schedule' })).toBeHidden();
  });

  await test.step('And I open the Run report form', async () => {
    await page.getByRole('button', { name: 'Run reports' }).click();
  });

  await test.step('And I select a report, fill its parameter, choose an output format, and run it', async () => {
    await page.getByLabel('Report', { exact: true }).selectOption({ label: 'Patient Identifier Sticker' });
    await page.getByLabel('Patient UUID').fill(patientUuid);
    await page.getByLabel('Output format').selectOption({ label: 'Patient ID Sticker PDF' });
    await page.getByRole('button', { name: 'Run', exact: true }).click();
  });

  await test.step('Then I should see the report queued/ran confirmation and the report in the table', async () => {
    await expect(page.getByText('Report ran successfully')).toBeVisible();
    await expect(page.getByRole('table').getByText('Patient Identifier Sticker').first()).toBeVisible();
  });
});
