import { TopAppBar } from '../components/shell';
import { AdvisorTopButton } from '../components/AdvisorTopButton';
import type { Route } from '../lib/router';
import StudyReportView from './StudyReport';

/** Student's study report as a Home tool: a daily submission with hours per subject, plus the week. */
export default function StudyReportPage(_: { route: Route }) {
  return (
    <div className="screen">
      <TopAppBar back title="گزارش مطالعه" subtitle="ارسال گزارش هر روز" actions={<AdvisorTopButton />} />
      <div className="content narrow admin-page">
        <StudyReportView />
      </div>
    </div>
  );
}
