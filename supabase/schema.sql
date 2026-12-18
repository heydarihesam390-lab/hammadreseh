-- هم‌مدرسه: ساختار داده برای حساب‌های دانش‌آموزی (نام کاربری و رمز، بدون ایمیل).
-- اجرا: داشبورد Supabase ← SQL Editor ← این فایل را اجرا کنید (یک‌بار).

-- پروفایل هر دانش‌آموز. id همان auth.users.id است.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,32}$'),
  full_name text not null check (char_length(full_name) between 2 and 80),
  class_name text,
  created_at timestamptz not null default now()
);

-- همهٔ داده‌های برنامه برای هر دانش‌آموز، به‌صورت یک سند JSON (شکل AppData برنامه).
create table if not exists public.student_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.student_data enable row level security;

-- هر دانش‌آموز فقط ردیف خودش را می‌بیند و فقط داده‌ی خودش را تغییر می‌دهد.
drop policy if exists "profile_select_own" on public.profiles;
create policy "profile_select_own" on public.profiles
  for select to authenticated using (id = auth.uid());

drop policy if exists "data_select_own" on public.student_data;
create policy "data_select_own" on public.student_data
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "data_update_own" on public.student_data;
create policy "data_update_own" on public.student_data
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ساخت حساب فقط با کلید سرویس (مدیر) انجام می‌شود. هیچ سیاست insert برای کاربران وجود ندارد.
-- کاربران نمی‌توانند پروفایل یا ردیف داده‌ی جدید بسازند یا ردیف دیگران را بخوانند.
revoke all on public.profiles from anon;
revoke all on public.student_data from anon;
