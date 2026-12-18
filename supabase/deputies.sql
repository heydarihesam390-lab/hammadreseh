-- پنل معاونان (پیش‌نویس، هنوز اجرا نشده).
-- دو نوع معاون: education = معاون آموزشی، upbringing = معاون پرورشی.
-- معاون‌ها اطلاعات student_data را نمی‌بینند و به تکالیف دسترسی نوشتن ندارند.
-- اجرا در SQL Editor فقط بعد از تأیید. اجرای دوباره بی‌خطر است.
-- پیش‌نیاز: admin-role.sql، attendance-staff.sql، teachers.sql (و student-status.sql).

create table if not exists public.deputies (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  kind text not null check (kind in ('education', 'upbringing'))
);

alter table public.deputies enable row level security;
revoke all on public.deputies from anon, authenticated;
grant select on public.deputies to authenticated;

-- نوع معاون واردشده (یا null اگر معاون نیست).
create or replace function public.deputy_kind()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select kind from public.deputies where user_id = auth.uid();
$$;

revoke all on function public.deputy_kind() from public;
grant execute on function public.deputy_kind() to authenticated;

-- معاون فقط ردیف خودش را می‌بیند؛ مدیر همه را.
drop policy if exists "deputies_select" on public.deputies;
create policy "deputies_select" on public.deputies
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- نام دانش‌آموزان و معلمان (برای فهرست‌ها).
drop policy if exists "profile_select_deputy" on public.profiles;
create policy "profile_select_deputy" on public.profiles
  for select to authenticated using (public.deputy_kind() is not null);

-- حضور و غیاب: هر دو نوع معاون همه‌ی ردیف‌ها را می‌بینند و ردیف‌های خودشان را ثبت/ویرایش/حذف می‌کنند.
drop policy if exists "attendance_select_deputy" on public.attendance;
create policy "attendance_select_deputy" on public.attendance
  for select to authenticated using (public.deputy_kind() is not null);

drop policy if exists "attendance_insert_deputy" on public.attendance;
create policy "attendance_insert_deputy" on public.attendance
  for insert to authenticated with check (
    public.deputy_kind() is not null and created_by = auth.uid()
  );

drop policy if exists "attendance_update_deputy" on public.attendance;
create policy "attendance_update_deputy" on public.attendance
  for update to authenticated using (
    public.deputy_kind() is not null and created_by = auth.uid()
  ) with check (
    public.deputy_kind() is not null and created_by = auth.uid()
  );

drop policy if exists "attendance_delete_deputy" on public.attendance;
create policy "attendance_delete_deputy" on public.attendance
  for delete to authenticated using (
    public.deputy_kind() is not null and created_by = auth.uid()
  );

-- نمره‌ها: فقط معاون آموزشی می‌بیند (بدون ثبت).
drop policy if exists "grades_select_deputy" on public.grades;
create policy "grades_select_deputy" on public.grades
  for select to authenticated using (public.deputy_kind() = 'education');

-- امتیازها: معاون پرورشی همه را می‌بیند و امتیاز انضباطی مدرسه (درس خالی) ثبت می‌کند.
drop policy if exists "points_select_deputy" on public.points;
create policy "points_select_deputy" on public.points
  for select to authenticated using (public.deputy_kind() = 'upbringing');

drop policy if exists "points_insert_deputy" on public.points;
create policy "points_insert_deputy" on public.points
  for insert to authenticated with check (
    public.deputy_kind() = 'upbringing' and subject_id is null and created_by = auth.uid()
  );

drop policy if exists "points_update_deputy" on public.points;
create policy "points_update_deputy" on public.points
  for update to authenticated using (
    public.deputy_kind() = 'upbringing' and subject_id is null and created_by = auth.uid()
  ) with check (
    public.deputy_kind() = 'upbringing' and subject_id is null and created_by = auth.uid()
  );

drop policy if exists "points_delete_deputy" on public.points;
create policy "points_delete_deputy" on public.points
  for delete to authenticated using (
    public.deputy_kind() = 'upbringing' and subject_id is null and created_by = auth.uid()
  );

grant select on public.deputies to authenticated;
grant select, insert, update, delete on public.attendance, public.points to authenticated;

-- فهرست کادر (مدیر، معلم، معاون) برای حذف کادر از فهرست دانش‌آموزان.
-- فقط برای کاربران کادر خروجی می‌دهد. این تابع در پروژه با دستور جداگانه اجرا شده است.
create or replace function public.staff_user_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select x.id from (
    select user_id as id from public.teachers
    union all select user_id from public.deputies
    union all select user_id from public.admins
  ) x
  where public.is_admin() or public.teacher_subject() is not null or public.deputy_kind() is not null;
$$;
revoke all on function public.staff_user_ids() from public;
grant execute on function public.staff_user_ids() to authenticated;
