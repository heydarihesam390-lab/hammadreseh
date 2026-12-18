import { useEffect, useState } from 'react';
import { TopAppBar } from '../components/shell';
import { getClient } from '../lib/auth';
import '../styles/admin.css';
import { StudentDetail } from './StudentStatus';

/**
 * The logged-in student's own status (discipline and academic).
 * Only the student's own rows are available (RLS). Ranks are not shown here.
 */
export default function MyStatus() {
  const [uid, setUid] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const client = getClient();
    if (!client) return setFailed(true);
    client.auth.getUser().then(({ data }) => (data.user ? setUid(data.user.id) : setFailed(true)));
  }, []);

  if (uid) return <StudentDetail id={uid} showRank={false} selfView />;
  return (
    <div className="screen">
      <TopAppBar back title="وضعیت من" />
      <div className="content narrow">
        {failed ? <p className="muted">اطلاعات در دسترس نیست.</p> : <p className="muted">در حال بارگذاری…</p>}
      </div>
    </div>
  );
}
