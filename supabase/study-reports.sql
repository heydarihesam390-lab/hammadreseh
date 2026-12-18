-- گزارش مطالعهٔ روزانه
-- دانش‌آموز در هر روز (به وقت تهران) میزان مطالعهٔ هر درس را بر حسب ساعت ثبت می‌کند.
-- ثبت «ارسال گزارش» ملاک است: روزی که گزارش ارسال شود «دارای گزارش» است، حتی اگر مطالعه صفر باشد.
-- امتیاز: هر روز از شنبه تا جمعه (نسخهٔ فعلی در study-week-friday-and-periods.sql)، ارسال شده +۱ و ارسال‌نشده −۱ (در جدول points، با تابع settle_study_week).
--
-- پیش‌نیاز: schema.sql، admin-role.sql، teachers.sql و deputies.sql (جدول deputies باید وجود داشته باشد).
-- اجرا در SQL Editor. این فایل idempotent است و اجرای دوباره بی‌خطر است (جدول داده را پاک نمی‌کند).

-- 1) جدول‌ها ----------------------------------------------------------------
create table if not exists public.study_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  submitted_at timestamptz not null default now(),
  primary key (user_id, day)
);

create table if not exists public.study_hours (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  subject_id text not null,
  hours numeric(3, 1) not null check (hours > 0 and hours <= 12),
  primary key (user_id, day, subject_id)
);

alter table public.study_days enable row level security;
alter table public.study_hours enable row level security;

-- 2) توابع کمکی ----------------------------------------------------------------
create or replace function public.is_education_deputy()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.deputies where user_id = auth.uid() and kind = 'education');
$$;

-- امروز به وقت تهران
create or replace function public.tehran_today()
returns date
language sql stable
as $$
  select (now() at time zone 'Asia/Tehran')::date;
$$;

-- روز گزارشی که هم‌اکنون باز است: تا ساعت ۸ صبح فردا، گزارش همان روز قابل ارسال است.
-- مثال: دوشنبه ساعت ۲۳ → دوشنبه؛ سه‌شنبه ساعت ۷:۵۹ → دوشنبه؛ سه‌شنبه ساعت ۸:۰۰ → سه‌شنبه.
create or replace function public.study_report_day()
returns date
language sql stable
as $$
  select ((now() - interval '8 hours') at time zone 'Asia/Tehran')::date;
$$;

-- 3) سیاست‌های دسترسی ------------------------------------------------------------
-- دانش‌آموز: فقط ردیف‌های خودش، و ثبت/حذف فقط برای روز گزارش باز (تا ۸ صبح روز بعد). مدیر و معاون آموزشی: خواندن همه.
drop policy if exists "study_days_select" on public.study_days;
create policy "study_days_select" on public.study_days
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin() or public.is_education_deputy());

drop policy if exists "study_days_insert_today" on public.study_days;
create policy "study_days_insert_today" on public.study_days
  for insert to authenticated
  with check (user_id = auth.uid() and day = public.study_report_day());

drop policy if exists "study_days_delete_today" on public.study_days;
create policy "study_days_delete_today" on public.study_days
  for delete to authenticated
  using (user_id = auth.uid() and day = public.study_report_day());

drop policy if exists "study_hours_select" on public.study_hours;
create policy "study_hours_select" on public.study_hours
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin() or public.is_education_deputy());

drop policy if exists "study_hours_insert_today" on public.study_hours;
create policy "study_hours_insert_today" on public.study_hours
  for insert to authenticated
  with check (user_id = auth.uid() and day = public.study_report_day());

drop policy if exists "study_hours_delete_today" on public.study_hours;
create policy "study_hours_delete_today" on public.study_hours
  for delete to authenticated
  using (user_id = auth.uid() and day = public.study_report_day());

-- معاون آموزشی برای نمایش نام و کلاس دانش‌آموزان به profiles دسترسی خواندن لازم دارد.
drop policy if exists "profile_select_education_deputy" on public.profiles;
create policy "profile_select_education_deputy" on public.profiles
  for select to authenticated
  using (public.is_education_deputy());

grant select, insert, delete on public.study_days, public.study_hours to authenticated;
grant select, insert, update, delete on public.study_days, public.study_hours to service_role;

-- ثبت گزارش روزانه در یک تراکنش: یا همه‌چیز ثبت می‌شود یا هیچ‌چیز.
-- security invoker یعنی قوانین RLS بالا (فقط امروز و فقط خود دانش‌آموز) اعمال می‌شوند.
create or replace function public.submit_study_day(p_day date, p_hours jsonb)
returns void
language plpgsql security invoker set search_path = public
as $$
begin
  delete from public.study_hours where user_id = auth.uid() and day = p_day;
  delete from public.study_days where user_id = auth.uid() and day = p_day;
  insert into public.study_days (user_id, day) values (auth.uid(), p_day);
  insert into public.study_hours (user_id, day, subject_id, hours)
  select auth.uid(), p_day, e.key, e.value::numeric
  from jsonb_each_text(coalesce(p_hours, '{}'::jsonb)) e
  where e.value::numeric > 0;
end;
$$;
grant execute on function public.submit_study_day(date, jsonb) to authenticated;

-- 4) محاسبهٔ امتیاز هفتگی -------------------------------------------------------------
-- p_week_start: شنبهٔ آن هفته. برای هر دانش‌آموز و هر روز از شنبه تا جمعه یک امتیاز ثبت می‌کند:
-- +۱ اگر گزارش ارسال شده، −۱ اگر نشده. اجرای دوباره همان هفته امتیاز تکراری نمی‌سازد.
create or replace function public.settle_study_week(p_week_start date)
returns integer
language plpgsql security definer set search_path = public
as $$
declare
  n integer := 0;
begin
  -- دانش‌آموزان = حساب‌هایی که student_data دارند (معلم و معاون حذف می‌شوند).
  insert into public.points (student_id, delta, reason, given_on)
  select
    s.user_id,
    case when exists (
      select 1 from public.study_days d where d.user_id = s.user_id and d.day = w.day
    ) then 1 else -1 end,
    case when exists (
      select 1 from public.study_days d where d.user_id = s.user_id and d.day = w.day
    ) then 'گزارش مطالعه ارسال شد' else 'گزارش مطالعه ارسال نشد' end,
    w.day
  from public.student_data s
  cross join lateral (
    select g::date as day
    from generate_series(p_week_start, p_week_start + 4, interval '1 day') g
  ) w
  where s.user_id not in (select user_id from public.teachers)
    and s.user_id not in (select user_id from public.deputies)
    and not exists (
      select 1 from public.points x
      where x.student_id = s.user_id and x.given_on = w.day and x.reason like 'گزارش مطالعه%'
    );

  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.settle_study_week(date) from public, anon, authenticated;
grant execute on function public.settle_study_week(date) to service_role;

-- زمان‌بندی خودکار (اختیاری): اگر افزونهٔ pg_cron فعال باشد، هر چهارشنبه ساعت ۲۳:۵۵ به وقت تهران
-- (= ۲۰:۲۵ UTC) امتیاز همان هفته را ثبت می‌کند. شنبهٔ هفتهٔ جاری = چهارشنبه − ۴ روز.
-- فعال و زمان‌بندی‌شده روی پروژه: pg_cron، هر چهارشنبه ۲۳:۵۵ تهران (= ۲۰:۲۵ UTC).
-- select cron.schedule('study-week-settle', '25 20 * * 3',
--   $$select public.settle_study_week((now() at time zone 'Asia/Tehran')::date - 4)$$);
