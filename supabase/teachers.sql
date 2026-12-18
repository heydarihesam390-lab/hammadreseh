-- معلمان هر درس: هر معلم فقط به درس خودش دسترسی نوشتن دارد.
-- جدول‌ها: teachers، grades (نمره)، points (امتیاز)، homework (تکلیف). اجرا در SQL Editor یک‌بار. اجرای دوباره بی‌خطر است.

-- معلم: هر حساب معلم یک درس دارد.
create table if not exists public.teachers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  subject_id text not null
);

-- نمره‌ها (از جدول داخل student_data جدا شدند).
create table if not exists public.grades (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users (id) on delete cascade,
  subject_id text not null,
  score numeric not null check (score >= 0),
  max numeric not null check (max > 0),
  title text,
  given_on date not null default current_date,
  created_by uuid references auth.users (id) on delete set null,
  check (score <= max)
);

-- امتیازها. درس خالی یعنی امتیاز مدرسه/کادر که فقط مدیر می‌تواند ثبت کند.
create table if not exists public.points (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users (id) on delete cascade,
  delta integer not null check (delta <> 0),
  reason text not null,
  subject_id text,
  given_on date not null default current_date,
  created_by uuid references auth.users (id) on delete set null
);

-- تکلیف‌ها: همهٔ دانش‌آموزان می‌خوانند، فقط معلم همان درس (و مدیر) می‌نویسد.
create table if not exists public.homework (
  id uuid primary key default gen_random_uuid(),
  subject_id text not null,
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '',
  due_at timestamptz not null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.teachers enable row level security;
alter table public.grades enable row level security;
alter table public.points enable row level security;
alter table public.homework enable row level security;

-- درس معلم واردشده (یا null اگر معلم نیست).
create or replace function public.teacher_subject()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select subject_id from public.teachers where user_id = auth.uid();
$$;
revoke all on function public.teacher_subject() from public;
grant execute on function public.teacher_subject() to authenticated;

-- teachers: معلم ردیف خودش را می‌بیند؛ مدیر همه را.
drop policy if exists "teachers_select" on public.teachers;
create policy "teachers_select" on public.teachers
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "teachers_write_admin" on public.teachers;
create policy "teachers_write_admin" on public.teachers
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- profiles: معلم نام دانش‌آموزان را می‌بیند (برای ثبت نمره و امتیاز).
drop policy if exists "profile_select_teacher" on public.profiles;
create policy "profile_select_teacher" on public.profiles
  for select to authenticated using (public.teacher_subject() is not null);

-- grades: دانش‌آموز نمره‌های خودش؛ معلم درس خودش (خواندن و نوشتن)؛ مدیر همه.
drop policy if exists "grades_select" on public.grades;
create policy "grades_select" on public.grades
  for select to authenticated using (
    student_id = auth.uid() or public.is_admin() or subject_id = public.teacher_subject()
  );
drop policy if exists "grades_write" on public.grades;
create policy "grades_write" on public.grades
  for all to authenticated using (
    public.is_admin() or subject_id = public.teacher_subject()
  ) with check (
    public.is_admin() or subject_id = public.teacher_subject()
  );

-- points: دانش‌آموز امتیازهای خودش؛ معلم امتیازهای درس خودش؛ مدیر همه.
drop policy if exists "points_select" on public.points;
create policy "points_select" on public.points
  for select to authenticated using (
    student_id = auth.uid() or public.is_admin() or subject_id = public.teacher_subject()
  );
drop policy if exists "points_write" on public.points;
create policy "points_write" on public.points
  for all to authenticated using (
    public.is_admin() or subject_id = public.teacher_subject()
  ) with check (
    public.is_admin() or subject_id = public.teacher_subject()
  );

-- homework: همه می‌خوانند؛ معلم درس خودش و مدیر می‌نویسند.
drop policy if exists "homework_select" on public.homework;
create policy "homework_select" on public.homework
  for select to authenticated using (true);
drop policy if exists "homework_write" on public.homework;
create policy "homework_write" on public.homework
  for all to authenticated using (
    public.is_admin() or subject_id = public.teacher_subject()
  ) with check (
    public.is_admin() or subject_id = public.teacher_subject()
  );

grant select on public.teachers to authenticated;
grant select, insert, update, delete on public.grades, public.points, public.homework to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.teachers, public.grades, public.points, public.homework to service_role;
