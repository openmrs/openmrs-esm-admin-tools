import { formatDatetime } from '@openmrs/esm-framework';

export interface ReportCsvColumn {
  name: string;
  label: string;
}

export function buildReportCsv(columns: Array<ReportCsvColumn>, rows: Array<Record<string, unknown>>): string {
  const header = columns.map((col) => escapeCsvText(col.label)).join(',');
  const csvRows = rows.map((row) => columns.map((col) => formatCsvValue(row[col.name])).join(','));

  return [header, ...csvRows].join('\n');
}

function formatCsvValue(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }

  if (Array.isArray(value)) {
    // Handle date arrays
    if (value.length >= 3 && value.length <= 6 && value.every((entry) => typeof entry === 'number')) {
      const [year, month, day, hour = 0, minute = 0, second = 0] = value;
      const date = new Date(year, month - 1, day, hour, minute, second);
      return quoteCsvText(formatDatetime(date));
    }
    return quoteCsvText(value.join(' '));
  }

  // Counts arrive as { size, memberIds }; export the size, as shown in the table
  if (typeof value === 'object' && 'size' in value) {
    return String(value.size);
  }

  return escapeCsvText(String(value));
}

function escapeCsvText(text: string): string {
  return /[",\n\r]/.test(text) ? quoteCsvText(text) : text;
}

function quoteCsvText(text: string): string {
  return `"${text.replace(/"/g, '""')}"`;
}
