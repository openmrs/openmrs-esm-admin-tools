export interface OpenMRSCron {
  seconds: string;
  minutes: string;
  hours: string;
  day: string;
  month: string;
  dayOfWeek: string;
  year: string;
}

export function parseOpenMRSCron(expression: string): OpenMRSCron {
  if (!expression) {
    return null;
  }

  const tokens = expression.split(' ');
  return {
    seconds: tokens[0],
    minutes: tokens[1],
    hours: tokens[2],
    day: tokens[3],
    month: tokens[4],
    dayOfWeek: tokens[5],
    year: tokens[6],
  };
}

/**
 * Quartz, which evaluates the schedules in the backend, numbers the days of the week from 1 (Sunday) to 7 (Saturday).
 * Most other cron libraries, such as cronjs, number them from 0 (Sunday) to 6 (Saturday).
 * Names (`MON-FRI`), steps (`/2`) and the week of the month (`#3`) mean the same in both and stay as they are.
 */
export function toZeroBasedDaysOfWeek(expression: string): string {
  const tokens = expression.trim().split(/\s+/);
  tokens[5] = tokens[5]?.replace(/(^|[,-])(\d)/g, (_, separator, day) => `${separator}${Number(day) - 1}`);
  return tokens.join(' ');
}
