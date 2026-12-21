import { useEffect, useState } from 'react';
import { TopAppBar } from '../components/shell';
import { ClassBrowser } from '../components/ClassBrowser';
import { IconButton } from '../components/ui';
import { fetchStudentList, type StudentListItem } from '../lib/records';
import { useDeputyKind, useRole } from '../lib/role';
import { ChevronRight as BackIcon, Plus } from '../ds/icons';
import type { Route } from '../lib/router';
import StaffAddStudent from './StaffAddStudent';
import { StaffStudentProfile } from './StaffStudentProfile';
import '../styles/admin.css';
import { IosBtn } from '../components/ui';

/**
 * «مشخصات دانش‌آموزان»: the full profile of every student, and adding a new student. For the admin and the
 * deputies only. Grades and points are on their own card («نمره‌دهی و امتیازدهی»).
 */
export default function StaffStudentsPage(_: { route: Route }) {
  const role = useRole();
  const deputyKind = useDeputyKind();
  const allowed = role === 'admin' || (role === 'deputy' && !!deputyKind);
  const [students, setStudents] = useState<StudentListItem[] | null>(null);
  const [selected, setSelected] = useState<StudentListItem | null>(null);
  const [adding, setAdding] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!allowed) return;
    fetchStudentList().then((list) => setStudents(list ?? []));
  }, [allowed, reloadKey]);

  if (!allowed) {
    return (
      <div className="screen">
        <TopAppBar back title="مشخصات دانش‌آموزان" />
        <div className="content narrow" style={{ padding: 24 }}>
          <p>این بخش فقط برای مدیر و معاونان است.</p>
        </div>
      </div>
    );
  }

  if (adding) {
    return (
      <StaffAddStudent
        onClose={() => setAdding(false)}
        onCreated={() => {
          setAdding(false);
          setReloadKey((k) => k + 1);
        }}
      />
    );
  }

  if (selected) {
    return (
      <div className="screen">
        <TopAppBar title={selected.fullName} subtitle="مشخصات کامل" leading={<IconButton icon={BackIcon} label="بازگشت به فهرست" onClick={() => setSelected(null)} />} />
        <div className="content narrow admin-page float-space">
          <StaffStudentProfile key={selected.id} studentId={selected.id} />
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <TopAppBar back title="مشخصات دانش‌آموزان" subtitle={role === 'admin' ? 'مدیر' : 'معاون'} />
      <div className="content narrow admin-page float-space">
        <div className="staff-toolbar">
          <IosBtn type="button" className="btn btn-filled" onClick={() => setAdding(true)}>
            <Plus aria-hidden /> افزودن دانش‌آموز
          </IosBtn>
        </div>
        {students === null ? (
          <p className="muted">در حال بارگذاری…</p>
        ) : (
          <ClassBrowser students={students} searchId="profiles-search" onSelect={setSelected} />
        )}
      </div>
    </div>
  );
}
