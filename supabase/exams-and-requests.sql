-- برنامه امتحانی و درخواست‌های دانش‌آموزان (اعمال‌شده روی پروژه زنده با migration exam_schedules_and_support_requests)

create table if not exists public.exam_schedules (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('monthly','term1','term2','quiz','other')),
  kind_label text not null default '',
  classes text[] not null default '{}',
  notes text not null default '' check (char_length(notes) <= 2000),
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.exam_items (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid not null references public.exam_schedules (id) on delete cascade,
  exam_date date not null,
  book text not null check (char_length(book) between 1 and 200),
  lesson_from int not null check (lesson_from >= 1),
  lesson_to int not null check (lesson_to >= lesson_from),
  position int not null default 0
);
create index if not exists exam_items_schedule_idx on public.exam_items (schedule_id);

alter table public.exam_schedules enable row level security;
alter table public.exam_items enable row level security;

-- دانش‌آموز فقط برنامه‌ای را می‌بیند که برای همهٔ کلاس‌ها یا کلاس خودش باشد؛ مدیر و معاونان همه را.
create policy exam_schedules_select on public.exam_schedules for select to authenticated using (public.is_admin() or public.deputy_kind() is not null or exists (select 1 from public.profiles p where p.id = auth.uid() and (cardinality(classes) = 0 or replace(coalesce(p.class_name, ''), 'کلاس ', '') = any (classes))));
create policy exam_schedules_write_staff on public.exam_schedules for all to authenticated using (public.is_admin() or public.deputy_kind() is not null) with check (public.is_admin() or public.deputy_kind() is not null);
create policy exam_items_select on public.exam_items for select to authenticated using (exists (select 1 from public.exam_schedules s where s.id = exam_items.schedule_id));
create policy exam_items_write_staff on public.exam_items for all to authenticated using (public.is_admin() or public.deputy_kind() is not null) with check (public.is_admin() or public.deputy_kind() is not null);

grant select, insert, update, delete on public.exam_schedules to authenticated;
grant select, insert, update, delete on public.exam_items to authenticated;

create table if not exists public.support_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category text not null check (category in ('education','discipline','facilities','health','other')),
  body text not null check (char_length(body) between 1 and 2000),
  status text not null default 'new' check (status in ('new','in_progress','answered','closed')),
  staff_reply text not null default '' check (char_length(staff_reply) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists support_requests_student_idx on public.support_requests (student_id, created_at desc);
alter table public.support_requests enable row level security;

create policy support_requests_select on public.support_requests for select to authenticated using (student_id = auth.uid() or public.is_admin() or public.deputy_kind() is not null);
create policy support_requests_insert_own on public.support_requests for insert to authenticated with check (student_id = auth.uid());
create policy support_requests_update_staff on public.support_requests for update to authenticated using (public.is_admin() or public.deputy_kind() is not null) with check (public.is_admin() or public.deputy_kind() is not null);

-- معاونان و مدیر فقط وضعیت و پاسخ را تغییر می‌دهند؛ متن درخواست ثابت می‌ماند.
grant select, insert on public.support_requests to authenticated;
grant update (status, staff_reply, updated_at) on public.support_requests to authenticated;
