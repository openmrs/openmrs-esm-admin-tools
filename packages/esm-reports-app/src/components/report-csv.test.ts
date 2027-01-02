import { formatDatetime } from '@openmrs/esm-framework';
import { describe, expect, it } from 'vitest';
import { buildReportCsv } from './report-csv';

const columns = [{ name: 'value', label: 'Value' }];

describe('buildReportCsv', () => {
  it('exports the size of count objects', () => {
    const rows = [{ value: { size: 2, memberIds: [7, 8] } }, { value: { size: 0, memberIds: [] } }];

    expect(buildReportCsv(columns, rows)).toBe('Value\n2\n0');
  });

  it('quotes values containing double quotes and doubles the inner quotes', () => {
    expect(buildReportCsv(columns, [{ value: 'Known as "Jo"' }])).toBe('Value\n"Known as ""Jo"""');
    expect(buildReportCsv(columns, [{ value: 'Smith, "Jo"' }])).toBe('Value\n"Smith, ""Jo"""');
  });

  it.each([
    ['\\n', 'line one\nline two'],
    ['\\r', 'line one\rline two'],
    ['\\r\\n', 'line one\r\nline two'],
  ])('quotes values containing a %s line break', (_, value) => {
    expect(buildReportCsv(columns, [{ value }])).toBe(`Value\n"${value}"`);
  });

  it.each([
    ['a comma', 'Name, full', '"Name, full"'],
    ['double quotes', 'The "main" name', '"The ""main"" name"'],
    ['a \\n line break', 'Full\nname', '"Full\nname"'],
    ['a \\r line break', 'Full\rname', '"Full\rname"'],
  ])('quotes and escapes column labels containing %s', (_, label, expected) => {
    expect(buildReportCsv([{ name: 'value', label }], [{ value: 'x' }])).toBe(`${expected}\nx`);
  });

  it('doubles quotes inside array text', () => {
    expect(buildReportCsv(columns, [{ value: ['Known as', '"Jo"'] }])).toBe('Value\n"Known as ""Jo"""');
  });

  it('keeps null, undefined and missing values empty', () => {
    const threeColumns = ['a', 'b', 'c'].map((name) => ({ name, label: name }));

    expect(buildReportCsv(threeColumns, [{ a: null, b: undefined }])).toBe('a,b,c\n,,');
  });

  it('keeps plain values unquoted', () => {
    const threeColumns = ['a', 'b', 'c'].map((name) => ({ name, label: name }));

    expect(buildReportCsv(threeColumns, [{ a: 'Jo Smith', b: 0, c: false }])).toBe('a,b,c\nJo Smith,0,false');
  });

  it('keeps arrays space-separated and quoted', () => {
    expect(buildReportCsv(columns, [{ value: ['one', 'two'] }, { value: [] }])).toBe('Value\n"one two"\n""');
  });

  it('keeps text arrays with as many entries as a date array space-separated and quoted', () => {
    expect(buildReportCsv(columns, [{ value: ['a', 'b', 'c'] }])).toBe('Value\n"a b c"');
  });

  it.each([
    ['without a time', [2024, 1, 15], new Date(2024, 0, 15)],
    ['with a time', [2024, 1, 15, 10, 30, 5], new Date(2024, 0, 15, 10, 30, 5)],
  ])('keeps date arrays %s formatted and quoted', (_, value, date) => {
    const csv = buildReportCsv(columns, [{ value }]);

    expect(csv).toContain('2024');
    expect(csv).toBe(`Value\n"${formatDatetime(date)}"`);
  });

  it('keeps date strings as they are', () => {
    const value = '2024-01-15T10:30:00.000+0000';

    expect(buildReportCsv(columns, [{ value }])).toBe(`Value\n${value}`);
  });
});
