import { GlassInput } from '../components/GlassField';
import { IosMenu } from '../components/IosMenu';
import { useMemo, useRef, useState } from 'react';
import { AdvisorTopButton } from '../components/AdvisorTopButton';
import { AnimatePresence, m } from 'motion/react';
import { ArrowDownUp, ChevronDown, ChevronLeft, Paperclip, Plus, CalendarClock, Flag, BookMarked, Notebook, CircleCheckBig, Eye, Check } from '../ds/icons';
import { useWinContextMenu } from '../components/winContext';
import { SelectionBar, SelectionContext, hasModifier, useListSelection, useSelection } from '../components/selection';
import { TopAppBar } from '../components/shell';
import { BottomSheet, Menu, snackbar } from '../components/overlays';
import { ButtonGroup, CompleteCheck, EmptyState, FilterChip, IconButton, useScrollingDown } from '../components/ui';
import { SUBJECTS, subject, subjectVars } from '../data/subjects';
import { useNow } from '../lib/clock';
import { useHomework, type HomeworkView } from '../lib/selectors';
import { useRole, useTeacherSubject } from '../lib/role';
import { fa, faRelativeDay, faTime } from '../lib/format';
import { haptic, setData } from '../lib/store';
import { useRouter, type Route } from '../lib/router';
import { useDesignSystem, useDsMeta } from '../ds';
import { useMotionProfile } from '../ds/motion';
import { IosBtn } from '../components/ui';

type Filter = 'all' | 'pending' | 'done' | 'urgent';
type Sort = 'due' | 'priority' | 'subject';

const PRIORITY_LABEL = { high: 'فوری', medium: 'معمولی', low: 'کم' } as const;
const PRIORITY_RANK = { high: 0, medium: 1, low: 2 } as const;

export function toggleHomework(id: string, v: boolean, title: string) {
  setData((d) => ({ homeworkDone: { ...d.homeworkDone, [id]: v } }));
  if (v) {
    snackbar.show(`«${title}» انجام‌شده علامت خورد.`, {
      label: 'واگرد',
      onClick: () => setData((d) => ({ homeworkDone: { ...d.homeworkDone, [id]: false } })),
    });
  }
}

function groupOf(h: HomeworkView): string {
  if (h.dueOffset < 0) return 'عقب‌افتاده';
  if (h.dueOffset === 0) return 'امروز';
  if (h.dueOffset === 1) return 'فردا';
  if (h.dueOffset < 7) return 'این هفته';
  return 'بعداً';
}

export function HomeworkScreen(_: { route: Route }) {
  const mp = useMotionProfile();
  const allRaw = useHomework();
  const role = useRole();
  const teacherSubj = useTeacherSubject();
  // Teachers see only their own subject's homework; admins see everything (but the admin nav hides this tool).
  const all = role === 'teacher' && teacherSubj ? allRaw.filter((h) => h.subjectId === teacherSubj) : allRaw;
  const [filter, setFilter] = useState<Filter>('pending');
  const [sort, setSort] = useState<Sort>('due');
  const [menu, setMenu] = useState(false);
  const [doneOpen, setDoneOpen] = useState(false);
  const [create, setCreate] = useState(false);
  const sortBtn = useRef<HTMLButtonElement>(null);
  const collapsed = useScrollingDown();
  const ios = useDsMeta().family === 'apple';
  const sortItems = [
    { label: `بر اساس مهلت${sort === 'due' ? ' ✓' : ''}`, icon: CalendarClock, onSelect: () => setSort('due') },
    { label: `بر اساس اولویت${sort === 'priority' ? ' ✓' : ''}`, icon: Flag, onSelect: () => setSort('priority') },
    { label: `بر اساس درس${sort === 'subject' ? ' ✓' : ''}`, icon: BookMarked, onSelect: () => setSort('subject') },
  ];
  // Windows 11: the create action is a Fluent accent button in the command bar; no floating action button.
  const win11 = useDesignSystem() === 'windows-11';

  const pending = all.filter((h) => !h.done);
  const done = all.filter((h) => h.done);
  const urgent = pending.filter((h) => h.priority === 'high' || h.dueOffset <= 0);

  const sorted = (list: HomeworkView[]) => {
    if (sort === 'priority') return [...list].sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.due.getTime() - b.due.getTime());
    if (sort === 'subject') return [...list].sort((a, b) => subject(a.subjectId).short.localeCompare(subject(b.subjectId).short, 'fa'));
    return list;
  };

  let visible: HomeworkView[] = filter === 'done' ? done : filter === 'urgent' ? urgent : pending;
  visible = sorted(visible);

  const groups: { title: string; items: HomeworkView[] }[] = [];
  if (sort === 'due' && filter !== 'done') {
    for (const h of visible) {
      const g = groupOf(h);
      const last = groups[groups.length - 1];
      if (last?.title === g) last.items.push(h);
      else groups.push({ title: g, items: [h] });
    }
  } else if (visible.length) {
    groups.push({ title: filter === 'done' ? 'انجام‌شده' : sort === 'priority' ? 'بر اساس اولویت' : 'بر اساس درس', items: visible });
  }

  const subtitle = pending.length ? `${fa(pending.length)} تکلیف در انتظار • ${fa(done.length)} انجام‌شده` : 'همهٔ تکالیف انجام شده‌اند';

  return (
    <div className="screen homework">
      <TopAppBar
        variant="medium"
        title="تکالیف"
        subtitle={subtitle}
        actions={
          <>
            <AdvisorTopButton />
            {ios ? <IosMenu label="مرتب‌سازی تکالیف" icon={<ArrowDownUp aria-hidden />} items={sortItems} /> : <IconButton icon={ArrowDownUp} label="مرتب‌سازی" ref={sortBtn} aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(true)} />}
            {win11 && (
              <IosBtn type="button" className="btn btn-filled win-command-create" aria-label="افزودن یادآور شخصی" onClick={() => setCreate(true)}>
                <Plus aria-hidden />
                <span>یادآور شخصی</span>
              </IosBtn>
            )}
          </>
        }
        /* iPhone: the add action lives in the navigation bar (no floating action button on iOS). */
        primary={ios && <IconButton icon={Plus} label="افزودن یادآور شخصی" onClick={() => setCreate(true)} />}
      />
      {!ios && (
        <Menu
          open={menu}
          onClose={() => setMenu(false)}
          anchor={sortBtn}
          label="مرتب‌سازی تکالیف"
          items={sortItems}
        />
      )}
      <div className="content narrow">
        <div className="chip-row" role="group" aria-label="فیلتر تکالیف">
          <FilterChip selected={filter === 'pending'} onClick={() => setFilter('pending')} count={pending.length}>در انتظار</FilterChip>
          <FilterChip selected={filter === 'urgent'} onClick={() => setFilter('urgent')} count={urgent.length}>فوری و امروز</FilterChip>
          <FilterChip selected={filter === 'done'} onClick={() => setFilter('done')} count={done.length}>انجام‌شده</FilterChip>
          <FilterChip selected={filter === 'all'} onClick={() => setFilter('all')}>همه</FilterChip>
        </div>

        {filter === 'all' ? (
          <>
            <HomeworkGroups groups={buildDueGroups(sorted(pending), sort)} />
            {done.length > 0 && (
              <section className="expand-section">
                <button type="button" className="expand-head ripple" aria-expanded={doneOpen} onClick={() => setDoneOpen((v) => !v)}>
                  <CircleCheckBig aria-hidden size={20} />
                  <span className="t-title-s">انجام‌شده</span>
                  <span className="chip-count num">{fa(done.length)}</span>
                  <ChevronDown aria-hidden size={20} className="expand-chev" />
                </button>
                <AnimatePresence initial={false}>
                  {doneOpen && (
                    <m.div
                      key="done"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={mp.spring(500, 46)}
                      style={{ overflow: 'hidden' }}
                    >
                      <HomeworkGroups groups={[{ title: '', items: done }]} />
                    </m.div>
                  )}
                </AnimatePresence>
              </section>
            )}
          </>
        ) : groups.length ? (
          <HomeworkGroups groups={groups} />
        ) : (
          <EmptyState
            icon={filter === 'done' ? Notebook : CircleCheckBig}
            title={filter === 'done' ? 'هنوز تکلیفی انجام نشده' : 'کاری باقی نمانده'}
            body={filter === 'done' ? 'تکالیفی که انجام‌شده علامت بزنید اینجا نمایش داده می‌شوند.' : 'همهٔ تکالیف این بخش انجام شده‌اند. از وقت آزادتان لذت ببرید!'}
          />
        )}
      </div>

      {!ios && !win11 && (
        <button type="button" className={`fab ripple ${collapsed ? 'collapsed' : ''}`} onClick={() => setCreate(true)} aria-label="افزودن یادآور شخصی">
          <Plus aria-hidden />
          <span className="fab-label">یادآور شخصی</span>
        </button>
      )}
      <CreateTaskSheet open={create} onClose={() => setCreate(false)} />
    </div>
  );
}

function buildDueGroups(list: HomeworkView[], sort: Sort) {
  if (sort !== 'due') return list.length ? [{ title: '', items: list }] : [];
  const groups: { title: string; items: HomeworkView[] }[] = [];
  for (const h of list) {
    const g = groupOf(h);
    const last = groups[groups.length - 1];
    if (last?.title === g) last.items.push(h);
    else groups.push({ title: g, items: [h] });
  }
  return groups;
}

function HomeworkGroups({ groups }: { groups: { title: string; items: HomeworkView[] }[] }) {
  // Multi-selection (Ctrl/Shift click, Ctrl+A, Escape) across all visible groups. See components/selection.tsx.
  const ids = useMemo(() => groups.flatMap((g) => g.items.map((h) => h.id)), [groups]);
  const win11 = useDesignSystem() === 'windows-11'; // multi-select is a Windows 11 desktop behaviour
  const sel = useSelection(ids, win11);
  const bulk = (done: boolean) => {
    groups.flatMap((g) => g.items).filter((h) => sel.has(h.id) && h.done !== done).forEach((h) => toggleHomework(h.id, done, h.title));
    sel.clear();
  };
  return (
    <SelectionContext.Provider value={win11 ? sel : null}>
      {win11 && <SelectionBar
        count={sel.count}
        label="{n} تکلیف انتخاب شده"
        actions={[
          { id: 'done', label: 'علامت انجام‌شده', onRun: () => bulk(true) },
          { id: 'undone', label: 'علامت انجام‌نشده', onRun: () => bulk(false) },
        ]}
        onClear={sel.clear}
      />}
      <div
        onKeyDown={(e) => {
          if (e.key === 'Escape' && sel.count) sel.clear();
          else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
            e.preventDefault();
            sel.selectAll();
          }
        }}
      >
    {groups.map((g) => (
        <section key={g.title || 'list'} className="hw-group">
          {g.title && <h2 className="hw-group-title t-title-s">{g.title}</h2>}
          <ul className="list-group">
            <AnimatePresence initial={false}>
              {g.items.map((h) => (
                <HomeworkRow key={h.id} h={h} />
              ))}
            </AnimatePresence>
          </ul>
        </section>
      ))}
      </div>
    </SelectionContext.Provider>
  );
}

function HomeworkRow({ h }: { h: HomeworkView }) {
  const mp = useMotionProfile();
  const { navigate } = useRouter();
  // Windows 11 context menu: open, and mark done/undone (Shift+F10 or the Menu key also opens it).
  const sel = useListSelection();
  const cm = useWinContextMenu(() => [
    { id: 'open', label: 'باز کردن تکلیف', icon: Eye, shortcut: 'Enter', onSelect: () => navigate(`/homework/${h.id}`) },
    { id: 'div', kind: 'divider' },
    {
      id: 'status',
      label: 'وضعیت تکلیف',
      icon: Check,
      children: [
        { id: 'done', label: 'انجام‌شده', disabled: h.done, shortcut: h.done ? undefined : 'Space', onSelect: () => toggleHomework(h.id, true, h.title) },
        { id: 'undone', label: 'انجام‌نشده', disabled: !h.done, shortcut: h.done ? 'Space' : undefined, onSelect: () => toggleHomework(h.id, false, h.title) },
      ],
    },
  ]);
  const now = useNow();
  const s = subject(h.subjectId);
  const overdue = !h.done && h.dueOffset < 0;
  const today = !h.done && h.dueOffset === 0;
  const progress = h.steps.length ? h.stepsDone.length / h.steps.length : 0;
  return (
    <>
    <m.li
      layout="position"
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={mp.spring(500, 45)}
      className={`list-item hw-item ripple ${h.done ? 'is-done' : ''} ${sel?.has(h.id) ? 'is-selected' : ''}`}
      style={subjectVars(s.id)}
      onClick={(e) => {
        if (sel && hasModifier(e)) return sel.click(h.id, e);
        navigate(`/homework/${h.id}`);
      }}
      {...cm.bind}
      onKeyDown={(e) => {
        sel?.onKey(h.id)(e);
        (cm.bind as { onKeyDown?: (ev: typeof e) => void }).onKeyDown?.(e);
      }}
    >
      <CompleteCheck checked={h.done} subjectId={h.subjectId} label={`انجام شد: ${h.title}`} onChange={(v) => toggleHomework(h.id, v, h.title)} />
      <button type="button" className="li-text hw-open" onClick={(e) => { e.stopPropagation(); navigate(`/homework/${h.id}`); }}>
        <span className="hw-meta">
          <span className="hw-subj t-label-m">{s.short}</span>
          {h.personal && <span className="tag">شخصی</span>}
          {!h.done && h.priority === 'high' && (
            <span className="tag tag-error">
              <Flag aria-hidden />
              {PRIORITY_LABEL.high}
            </span>
          )}
        </span>
        <span className="li-headline hw-title">{h.title}</span>
        <span className={`li-supporting hw-due ${overdue ? 'overdue' : today ? 'today' : ''}`}>
          {h.done ? 'انجام شد' : overdue ? `مهلت گذشته • ${faRelativeDay(h.due, now)}` : `مهلت: ${faRelativeDay(h.due, now)} • ساعت ${faTime(h.dueTime)}`}
          {h.attachment && <Paperclip aria-label="پیوست دارد" size={14} />}
          {!h.done && h.steps.length > 0 && h.stepsDone.length > 0 && <span className="num"> • {fa(h.stepsDone.length)}/{fa(h.steps.length)} مرحله</span>}
        </span>
        {!h.done && progress > 0 && (
          <span className="hw-mini-progress" aria-hidden>
            <span style={{ transform: `scaleX(${progress})` }} />
          </span>
        )}
      </button>
      <span className="li-trailing">
        <ChevronLeft aria-hidden />
      </span>
    </m.li>
    {cm.menu}
    </>
  );
}

/* ---------------- Create personal reminder ---------------- */

const DUE_OPTIONS = [
  { value: '0', label: 'امروز' },
  { value: '1', label: 'فردا' },
  { value: '2', label: 'پس‌فردا' },
  { value: '7', label: 'هفتهٔ بعد' },
] as const;

function CreateTaskSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [subj, setSubj] = useState('math');
  const [due, setDue] = useState<(typeof DUE_OPTIONS)[number]['value']>('1');
  const save = () => {
    const t = title.trim();
    if (!t) return;
    const id = `p-${Date.now().toString(36)}`;
    setData((d) => ({ personalTasks: [...d.personalTasks, { id, title: t, subjectId: subj, dueOffset: Number(due), createdAt: Date.now() }] }));
    haptic(12);
    snackbar.show('یادآور شخصی روی این دستگاه ذخیره شد.');
    setTitle('');
    onClose();
  };
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="یادآور شخصی"
      dirty={!!title.trim()}
      onDiscard={() => setTitle('')}
      footer={(requestClose) => (
        <div className="sheet-footer">
          <IosBtn type="button" className="btn btn-text ripple" onClick={requestClose}>انصراف</IosBtn>
          <IosBtn type="button" className="btn btn-filled ripple" disabled={!title.trim()} onClick={save}>ذخیره</IosBtn>
        </div>
      )}
    >
      <form
        className="create-form"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="field">
          <label htmlFor="task-title">عنوان یادآور</label>
          <GlassInput id="task-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثلاً مرور فصل ۱ علوم" autoComplete="off" enterKeyHint="done" maxLength={80} aria-required="true" aria-describedby="task-title-hint" />
        </div>
        <p id="task-title-hint" className="field-hint">فقط روی همین دستگاه ذخیره می‌شود و برای معلم ارسال نمی‌شود.</p>

        <h3 className="t-title-s form-label">درس</h3>
        <div className="chip-row">
          {Object.values(SUBJECTS).slice(0, 9).map((s) => (
            <FilterChip key={s.id} selected={subj === s.id} onClick={() => setSubj(s.id)}>
              {s.short}
            </FilterChip>
          ))}
        </div>

        <h3 className="t-title-s form-label">مهلت</h3>
        <ButtonGroup label="مهلت" value={due} onChange={setDue} options={DUE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))} compact />
      </form>
    </BottomSheet>
  );
}

export { PRIORITY_LABEL };
