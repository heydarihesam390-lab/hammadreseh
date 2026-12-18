-- معاون پرورشی: اطلاعیه، پیام به کلاس، مشاهدهٔ گزارش مطالعه، مدیریت تکلیف، امتیاز عمومی.
-- این فایل سیاست‌های اضافی را روی سیاست‌های موجود می‌گذارد (سیاست‌ها با OR ترکیب می‌شوند). idempotent است.
-- پیش‌نیاز: deputies.sql، class-content.sql، study-reports.sql، homework-v2.sql.

-- جدول پیام‌های کلاس (اگر از class-content.sql هنوز ساخته نشده باشد).
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
alter table public.messages enable row level security;
drop policy if exists "messages_select_own_or_class" on public.messages;
create policy "messages_select_own_or_class" on public.messages for select to authenticated using (user_id is null or user_id = auth.uid() or public.is_admin());
drop policy if exists "messages_insert_admin" on public.messages;
create policy "messages_insert_admin" on public.messages for insert to authenticated with check (public.is_admin());
drop policy if exists "messages_delete_admin" on public.messages;
create policy "messages_delete_admin" on public.messages for delete to authenticated using (public.is_admin());
grant select, insert, delete on public.messages to authenticated;
grant select, insert, update, delete on public.messages to service_role;

-- 1) اطلاعیه: معاون پرورشی فقط جدول class_content با کلید announcements را می‌نویسد.
drop policy if exists "content_write_upbringing_announcements" on public.class_content;
create policy "content_write_upbringing_announcements" on public.class_content
  for update to authenticated
  using (key = 'announcements' and public.deputy_kind() = 'upbringing')
  with check (key = 'announcements' and public.deputy_kind() = 'upbringing');

-- 2) پیام به کلاس: معاون پرورشی فقط پیام عمومی کلاس (user_id خالی) می‌فرستد.
drop policy if exists "messages_insert_upbringing" on public.messages;
create policy "messages_insert_upbringing" on public.messages
  for insert to authenticated
  with check (user_id is null and public.deputy_kind() = 'upbringing');

-- 3) گزارش مطالعه: معاون پرورشی هم می‌بیند (خواندن فقط).
drop policy if exists "study_days_select_upbringing" on public.study_days;
create policy "study_days_select_upbringing" on public.study_days
  for select to authenticated using (public.deputy_kind() = 'upbringing');

drop policy if exists "study_hours_select_upbringing" on public.study_hours;
create policy "study_hours_select_upbringing" on public.study_hours
  for select to authenticated using (public.deputy_kind() = 'upbringing');

-- 4) تکلیف: معاون پرورشی برای همهٔ درس‌ها ثبت و ویرایش و حذف می‌کند.
drop policy if exists "homework_write_upbringing" on public.homework;
create policy "homework_write_upbringing" on public.homework
  for all to authenticated
  using (public.deputy_kind() = 'upbringing')
  with check (public.deputy_kind() = 'upbringing');

-- 5) امتیاز عمومی: معاون پرورشی برای هر درس (یا مدرسه) امتیاز ثبت می‌کند؛ فقط امتیازهایی که خودش ثبت کرده.
drop policy if exists "points_general_upbringing_insert" on public.points;
create policy "points_general_upbringing_insert" on public.points
  for insert to authenticated
  with check (public.deputy_kind() = 'upbringing' and created_by = auth.uid());

drop policy if exists "points_general_upbringing_update" on public.points;
create policy "points_general_upbringing_update" on public.points
  for update to authenticated
  using (public.deputy_kind() = 'upbringing' and created_by = auth.uid())
  with check (public.deputy_kind() = 'upbringing' and created_by = auth.uid());

drop policy if exists "points_general_upbringing_delete" on public.points;
create policy "points_general_upbringing_delete" on public.points
  for delete to authenticated
  using (public.deputy_kind() = 'upbringing' and created_by = auth.uid());

-- نمره‌ها: معاون پرورشی فقط می‌خواند (افزوده شد به درخواست مدیر).
drop policy if exists "grades_select_upbringing" on public.grades;
create policy "grades_select_upbringing" on public.grades for select to authenticated using (public.deputy_kind() = 'upbringing');
