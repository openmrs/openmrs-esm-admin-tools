import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import OverviewComponent from './components/overview.component';
import ReportsDataOverviewComponent from './components/reports-data-overview.component';
import styles from './root.scss';

const ReportsDashboard: React.FC = () => {
  return (
    <div className={styles.container}>
      <BrowserRouter basename={`${window.getOpenmrsSpaBase().slice(0, -1)}/home/reports`}>
        <Routes>
          <Route path="/" element={<OverviewComponent basePath="/home/reports" />} />
          <Route path="/reports-data-overview" element={<ReportsDataOverviewComponent />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
};

export default ReportsDashboard;
