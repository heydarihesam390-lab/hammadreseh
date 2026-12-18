-- معاون آموزشی: دسترسی کامل همسان با مدیر به داده‌های دانش‌آموزان و کلاس‌ها.
-- استثنا: حساب‌ها (جدول teachers و deputies و admins) تغییر نمی‌کنند؛ مدیریت حساب‌ها فقط با مدیر است.
-- هر سیاستی که is_admin() را بررسی می‌کند، همان سیاست با is_admin_or_education() بازنویسی می‌شود.
-- اجرای دوباره بی‌خطر است.

create or replace function public.is_admin_or_education()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() or public.deputy_kind() = 'education';
$$;

revoke all on function public.is_admin_or_education() from public;
grant execute on function public.is_admin_or_education() to authenticated;

do $$
declare
  r record;
  q text;
  w text;
begin
  for r in
    select * from pg_policies
    where schemaname = 'public'
      and tablename not in ('teachers', 'deputies', 'admins')
      and (qual like '%is_admin()%' or with_check like '%is_admin()%')
  loop
    q := replace(r.qual, 'is_admin()', 'is_admin_or_education()');
    w := replace(r.with_check, 'is_admin()', 'is_admin_or_education()');
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
    execute format(
      'create policy %I on public.%I as %s for %s to %s %s %s',
      r.policyname, r.tablename, r.permissive, r.cmd, array_to_string(r.roles, ', '),
      case when q is not null then 'using (' || q || ')' else '' end,
      case when w is not null then 'with check (' || w || ')' else '' end
    );
  end loop;
end $$;
