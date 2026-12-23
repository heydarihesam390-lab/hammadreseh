import { StaffList } from './AdminTabs';
import { useMemo, useState } from 'react';
import '../styles/admin.css';
import { FloatingSearch } from './FloatingSearch';
import { CLASS_CODES, CLASS_GROUPS, classLabel, normalizeClass } from '../lib/classes';
import { fa } from '../lib/format';
import { IosBtn } from './ui';

/**
 * Students grouped by class, for staff screens (admin, teachers, deputies).
 * Step 1: the class list (grade → class, with the number of students).
 * Step 2: the students of the chosen class. Typing in the search box searches all classes at once.
 * Classes with no students yet are shown with an empty note, so new classes can be added later.
 */

export interface BrowsableStudent {
  id: string;
  fullName: string;
  className: string | null;
}

interface Props<T extends BrowsableStudent> {
  students: T[];
  searchId: string;
  onSelect: (s: T) => void;
}

const UNASSIGNED = '__none__';

export function ClassBrowser<T extends BrowsableStudent>({ students, searchId, onSelect }: Props<T>) {
  const [query, setQuery] = useState('');
  const [classCode, setClassCode] = useState<string | null>(null);

  const byClass = useMemo(() => {
    const map = new Map<string, T[]>();
    for (const code of [...CLASS_CODES, UNASSIGNED]) map.set(code, []);
    for (const s of students) {
      const code = normalizeClass(s.className);
      const key = code && CLASS_CODES.includes(code) ? code : UNASSIGNED;
      map.get(key)!.push(s);
    }
    return map;
  }, [students]);

  const q = query.trim();

  if (q) {
    const hits = students.filter((s) => s.fullName.includes(q));
    return (
      <>
        <FloatingSearch id={searchId} placeholder="جستجوی نام" value={query} onChange={setQuery} />
        <StudentList
          items={hits}
          emptyText="دانش‌آموزی پیدا نشد."
          showClass
          onSelect={onSelect}
        />
      </>
    );
  }

  if (classCode === null) {
    return (
      <>
        <FloatingSearch id={searchId} placeholder="جستجوی نام" value={query} onChange={setQuery} />
        {CLASS_GROUPS.map((g) => (
          <section key={g.grade} aria-label={`پایهٔ ${g.grade}`}>
            <h3 className="admin-subject-title">پایهٔ {g.grade}</h3>
            <StaffList>
              {g.codes.map((code) => {
                const count = byClass.get(code)?.length ?? 0;
                return (
                  <li key={code}>
                    <button type="button" className="admin-list-item ripple" onClick={() => setClassCode(code)}>
                      <span>کلاس {code}</span>
                      <span className="muted"> — {fa(count)} دانش‌آموز</span>
                    </button>
                  </li>
                );
              })}
            </StaffList>
          </section>
        ))}
        {(byClass.get(UNASSIGNED)?.length ?? 0) > 0 && (
          <section aria-label="بدون کلاس">
            <h3 className="admin-subject-title">بدون کلاس</h3>
            <StaffList>
              <li>
                <button type="button" className="admin-list-item ripple" onClick={() => setClassCode(UNASSIGNED)}>
                  <span>بدون کلاس</span>
                  <span className="muted"> — {fa(byClass.get(UNASSIGNED)!.length)} دانش‌آموز</span>
                </button>
              </li>
            </StaffList>
          </section>
        )}
      </>
    );
  }

  const items = byClass.get(classCode) ?? [];
  const title = classCode === UNASSIGNED ? 'بدون کلاس' : classLabel(classCode);
  return (
    <>
      <div className="admin-class-head">
        <IosBtn type="button" className="btn btn-text" onClick={() => setClassCode(null)}>
          همهٔ کلاس‌ها
        </IosBtn>
        <h3 className="admin-subject-title">
          {title} • {fa(items.length)} دانش‌آموز
        </h3>
      </div>
      <StudentList
        items={items}
        emptyText="هنوز دانش‌آموزی در این کلاس ثبت نشده است."
        onSelect={onSelect}
      />
    </>
  );
}

function StudentList<T extends BrowsableStudent>({
  items,
  emptyText,
  showClass,
  onSelect,
}: {
  items: T[];
  emptyText: string;
  showClass?: boolean;
  onSelect: (s: T) => void;
}) {
  return (
    <StaffList label="فهرست دانش‌آموزان">
      {items.map((s) => (
        <li key={s.id}>
          <button type="button" className="admin-list-item ripple" onClick={() => onSelect(s)}>
            {s.fullName}
            {showClass && <span className="muted"> — {classLabel(s.className)}</span>}
          </button>
        </li>
      ))}
      {items.length === 0 && <li className="muted admin-empty">{emptyText}</li>}
    </StaffList>
  );
}
