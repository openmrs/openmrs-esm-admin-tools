import React, { type KeyboardEvent, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ClickableTile, Layer } from '@carbon/react';
import { ArrowRight } from '@carbon/react/icons';
import { navigate } from '@openmrs/esm-framework';
import { basePath } from './constants';

export default function ReportsLink() {
  const { t } = useTranslation();
  const reportConfigurationUrl = `${window.getOpenmrsSpaBase().slice(0, -1)}${basePath}/scheduled-overview`;

  // Navigate client-side on a plain left click; modified clicks fall through
  // to the anchor so they open a new tab or window as usual.
  function handleClick(event: MouseEvent | KeyboardEvent) {
    if (
      'button' in event &&
      event.button === 0 &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey &&
      !event.metaKey
    ) {
      event.preventDefault();
      navigate({ to: reportConfigurationUrl });
    }
  }

  return (
    <Layer>
      <ClickableTile href={reportConfigurationUrl} onClick={handleClick}>
        <div>
          <div className="heading">{t('manageReports', 'Manage reports')}</div>
          <div className="content">{t('reportConfiguration', 'Report configuration')}</div>
        </div>
        <div className="iconWrapper">
          <ArrowRight size={16} />
        </div>
      </ClickableTile>
    </Layer>
  );
}
