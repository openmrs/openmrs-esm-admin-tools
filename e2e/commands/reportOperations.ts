import { type APIRequestContext, expect } from '@playwright/test';

export interface ReportRequestRecord {
  uuid: string;
}

export const getSamplePatientUuid = async (api: APIRequestContext): Promise<string> => {
  const response = await api.get(`${process.env.E2E_BASE_URL}/ws/fhir2/R4/Patient?_count=1`);
  await expect(response.ok()).toBeTruthy();
  const data = await response.json();
  const uuid = data?.entry?.[0]?.resource?.id;
  if (!uuid) {
    throw new Error('No sample patient found for reports E2E test');
  }
  return uuid;
};

export const getReportRequests = async (api: APIRequestContext): Promise<Array<ReportRequestRecord>> => {
  const response = await api.get(
    'reportingrest/reportRequest?status=REQUESTED,PROCESSING,FAILED,COMPLETED,SAVED&startIndex=1&limit=20',
  );
  await expect(response.ok()).toBeTruthy();
  const data = await response.json();
  return data?.results ?? [];
};

export const deleteReportRequest = async (api: APIRequestContext, uuid: string) => {
  await api.delete(`reportingrest/reportRequest/${uuid}`);
};
