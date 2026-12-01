import React, { useMemo } from 'react';
import classNames from 'classnames';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ConfigurableLink } from '@openmrs/esm-framework';

function ReportsDashboardLinkContent() {
  const { t } = useTranslation();
  const location = useLocation();
  const reportsHomePath = `${window.spaBase}/home/reports`;

  const isActive = useMemo(() => {
    const pathSegments = location.pathname.split('/').map((segment) => decodeURIComponent(segment));
    const homeIndex = pathSegments.indexOf('home');
    return homeIndex !== -1 && pathSegments[homeIndex + 1] === 'reports';
  }, [location.pathname]);

  return (
    <ConfigurableLink
      className={classNames('cds--side-nav__link', { 'active-left-nav-link': isActive })}
      to={reportsHomePath}
    >
      {t('reports', 'Reports')}
    </ConfigurableLink>
  );
}

export default function ReportsDashboardLink() {
  return (
    <BrowserRouter>
      <ReportsDashboardLinkContent />
    </BrowserRouter>
  );
}
