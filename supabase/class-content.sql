-- محتوای مشترک کلاس (تکالیف، برنامهٔ هفتگی، اطلاعیه‌ها) و پیام‌های مدیر.
-- همه‌ی دانش‌آموزان واردشده می‌خوانند؛ فقط مدیر می‌نویسد.
-- اجرا در SQL Editor یک‌بار. اجرای دوباره بی‌خطر است.

-- هر ردیف یک بخش است: 'homework' | 'timetable' | 'announcements'. مقدار، فهرست کامل همان بخش است.
create table if not exists public.class_content (
  key text primary key check (key in ('homework', 'timetable', 'announcements')),
  value jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- پیام‌های مدیر: user_id پر باشد یعنی پیام خصوصی؛ خالی باشد یعنی پیام به همهٔ کلاس.
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

alter table public.class_content enable row level security;
alter table public.messages enable row level security;

-- همه‌ی کاربران واردشده محتوای کلاس را می‌خوانند.
drop policy if exists "content_select_all" on public.class_content;
create policy "content_select_all" on public.class_content
  for select to authenticated using (true);

-- فقط مدیر محتوای کلاس را می‌نویسد.
drop policy if exists "content_write_admin" on public.class_content;
create policy "content_write_admin" on public.class_content
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- دانش‌آموز پیام‌های خودش و پیام‌های عمومی کلاس را می‌بیند.
drop policy if exists "messages_select_own_or_class" on public.messages;
create policy "messages_select_own_or_class" on public.messages
  for select to authenticated using (user_id is null or user_id = auth.uid() or public.is_admin());

-- فقط مدیر پیام می‌فرستد.
drop policy if exists "messages_insert_admin" on public.messages;
create policy "messages_insert_admin" on public.messages
  for insert to authenticated with check (public.is_admin());

drop policy if exists "messages_delete_admin" on public.messages;
create policy "messages_delete_admin" on public.messages
  for delete to authenticated using (public.is_admin());

grant select, insert, update, delete on public.class_content to authenticated;
grant select, insert, delete on public.messages to authenticated;
grant select, insert, update, delete on public.class_content, public.messages to service_role;

-- مقدار اولیه: هر بخش یک‌بار ساخته می‌شود تا ویرایش مدیر همیشه ردیف داشته باشد.
insert into public.class_content (key, value) values
  ('homework', '[]'::jsonb),
  ('timetable', '[]'::jsonb),
  ('announcements', '[]'::jsonb)
on conflict (key) do nothing;
