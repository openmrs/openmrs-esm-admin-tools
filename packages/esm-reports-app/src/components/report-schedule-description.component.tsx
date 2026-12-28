import React from 'react';
import { useSession } from '@openmrs/esm-framework';
import cronstrue from 'cronstrue';

interface ReportScheduleProps {
  schedule: string;
}

function describeSchedule(schedule: string, locale: string): string {
  try {
    return cronstrue.toString(schedule, {
      locale,
      use24HourTimeFormat: true,
      // Quartz, which evaluates the schedule in the backend, starts with 1 for Sunday
      dayOfWeekStartIndexZero: false,
    });
  } catch {
    // Not a valid Quartz expression, for example with 0 as the day of the week
    return schedule;
  }
}

const ReportScheduleDescription: React.FC<ReportScheduleProps> = ({ schedule }) => {
  const session = useSession();
  return <span>{schedule ? describeSchedule(schedule, session.locale) : ''}</span>;
};

export default ReportScheduleDescription;
