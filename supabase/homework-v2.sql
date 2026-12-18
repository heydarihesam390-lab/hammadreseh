-- تکلیف‌ها: جدول کامل با فیلدهای برنامه (اولویت، مراحل، پیوست، زمان تحویل). جدول قبلی خالی است.
-- اجرا در SQL Editor یک‌بار.
-- هشدار: این فایل جدول homework را حذف و دوباره می‌سازد. اگر جدول داده داشته باشد، اجرا متوقف می‌شود.
-- برای اجرای عمدی: ابتدا پشتیبان بگیرید، سپس در همان نشست بنویسید:
--   select set_config('app.allow_homework_reset', 'yes', false);
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'homework')
     and exists (select 1 from public.homework limit 1)
     and coalesce(current_setting('app.allow_homework_reset', true), '') <> 'yes' then
    raise exception 'جدول homework داده دارد؛ حذف متوقف شد. برای بازسازی عمدی، پشتیبان بگیرید و app.allow_homework_reset را yes کنید.';
  end if;
end $$;

drop table if exists public.homework cascade;

create table public.homework (
  id text primary key,
  subject_id text not null,
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '',
  priority text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  steps jsonb not null default '[]'::jsonb,
  attachment jsonb,
  assigned_at timestamptz not null default now(),
  due_at timestamptz not null,
  created_by uuid references auth.users (id) on delete set null
);

alter table public.homework enable row level security;

-- همه می‌خوانند؛ معلم درس خودش و مدیر می‌نویسند.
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

grant select on public.homework to authenticated;
grant select, insert, update, delete on public.homework to authenticated, service_role;

-- فهرست معلم‌ها (نام و درس) برای همهٔ حساب‌ها خوانده می‌شود، تا فهرست دانش‌آموزان معلم‌ها را جدا کند.
drop policy if exists "teachers_select_all" on public.teachers;
create policy "teachers_select_all" on public.teachers
  for select to authenticated using (true);
