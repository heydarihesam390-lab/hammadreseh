-- نقش مدیر: فقط حساب‌های ثبت‌شده در جدول admins می‌توانند داده‌ی همهٔ دانش‌آموزان را ببینند و ویرایش کنند.
-- اجرا در SQL Editor یک‌بار. اجرای دوباره بی‌خطر است.

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.admins enable row level security;
-- هیچ سیاستی برای جدول admins نیست: کاربران عادی حتی نمی‌توانند فهرست مدیران را ببینند.
revoke all on public.admins from anon, authenticated;

-- تابع بررسی مدیر. security definer یعنی جدول admins را بدون محدودیت RLS می‌خواند.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- مدیر می‌تواند همهٔ پروفایل‌ها و داده‌ها را بخواند و داده‌ی همه را به‌روز کند.
drop policy if exists "profile_select_admin" on public.profiles;
create policy "profile_select_admin" on public.profiles
  for select to authenticated using (public.is_admin());

drop policy if exists "data_select_admin" on public.student_data;
create policy "data_select_admin" on public.student_data
  for select to authenticated using (public.is_admin());

drop policy if exists "data_update_admin" on public.student_data;
create policy "data_update_admin" on public.student_data
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- پروفایل‌ها را فقط مدیر می‌تواند به‌روز کند (مثلاً کلاس دانش‌آموز).
grant update on public.profiles to authenticated;
drop policy if exists "profile_update_admin" on public.profiles;
create policy "profile_update_admin" on public.profiles
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ثبت حساب مدیر (نام کاربری modir).
grant select, insert on public.admins to service_role;
insert into public.admins (user_id)
  select id from public.profiles where username = 'modir'
  on conflict (user_id) do nothing;
