import React from 'react';
import * as cronjsParser from '@datasert/cronjs-parser';
import * as cronjsMatcher from '@datasert/cronjs-matcher';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import { toZeroBasedDaysOfWeek } from '../utils/openmrs-cron-utils';

dayjs.extend(utc);

interface NextReportExecutionProps {
  schedule: string;
  currentDate: Date;
}

const NextReportExecution: React.FC<NextReportExecutionProps> = ({ schedule, currentDate }) => {
  const nextReportExecutionDate = (() => {
    if (!schedule) {
      return '';
    }

    try {
      const expression = cronjsParser.parse(toZeroBasedDaysOfWeek(schedule), { hasSeconds: true });
      const nextExecutions = cronjsMatcher.getFutureMatches(expression, {
        startAt: currentDate.toISOString(),
        matchCount: 1,
      });
      return nextExecutions.length === 1 ? dayjs.utc(nextExecutions[0].toString()).format('YYYY-MM-DD HH:mm') : '';
    } catch {
      return '';
    }
  })();

  return <span>{nextReportExecutionDate}</span>;
};

export default NextReportExecution;
