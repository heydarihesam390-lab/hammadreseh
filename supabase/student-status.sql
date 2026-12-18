-- وضعیت دانش‌آموز: تاخیر و غیبت (موجه / ناموجه). فقط مدیر ثبت و همه را می‌بیند؛ دانش‌آموز فقط موارد خودش را می‌بیند.
-- اجرا: Supabase ← SQL Editor ← این فایل را اجرا کنید (یک‌بار).

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users (id) on delete cascade,
  on_date date not null,
  kind text not null check (kind in ('late', 'absent')),
  excused boolean not null default false,
  note text,
  created_by uuid references auth.users (id) on delete set null
);

alter table public.attendance enable row level security;

drop policy if exists "attendance_select" on public.attendance;
create policy "attendance_select" on public.attendance
  for select to authenticated using (student_id = auth.uid() or public.is_admin());

drop policy if exists "attendance_write_admin" on public.attendance;
create policy "attendance_write_admin" on public.attendance
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

revoke all on public.attendance from anon;
grant select, insert, update, delete on public.attendance to authenticated;
