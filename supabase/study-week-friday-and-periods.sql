-- هم‌مدرسه: دو تغییر پایگاه‌داده که روی پروژهٔ زنده اعمال شده‌اند.
-- ۱) هفتهٔ مطالعه شنبه تا جمعه (۷ روز). تسویهٔ امتیاز هر جمعه ساعت ۲۳:۵۵ تهران انجام می‌شود.
-- ۲) حضور و غیاب به تفکیک زنگ: ستون period (۱ تا ۴) به جدول attendance اضافه شد.
-- این فایل جایگزین تابع settle_study_week و زمان‌بندی قبلی در study-reports.sql است.

create or replace function public.settle_study_week(p_week_start date)
returns integer
language plpgsql security definer set search_path = public
as $$
declare
  n integer := 0;
begin
  insert into public.points (student_id, delta, reason, given_on)
  select
    s.user_id,
    case when exists (select 1 from public.study_days d where d.user_id = s.user_id and d.day = w.day) then 1 else -1 end,
    case when exists (select 1 from public.study_days d where d.user_id = s.user_id and d.day = w.day)
         then 'گزارش مطالعه ارسال شد' else 'گزارش مطالعه ارسال نشد' end,
    w.day
  from public.student_data s
  cross join lateral (
    select g::date as day from generate_series(p_week_start, p_week_start + 6, interval '1 day') g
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

-- زمان‌بندی: هر جمعه ۲۳:۵۵ تهران (= ۲۰:۲۵ UTC). شنبهٔ همان هفته = جمعه − ۶ روز.
select cron.unschedule('study-week-settle');
select cron.schedule('study-week-settle', '25 20 * * 5',
  $$select public.settle_study_week((now() at time zone 'Asia/Tehran')::date - 6)$$);

-- حضور و غیاب به تفکیک زنگ (۱ تا ۴). جدول هنوز داده نداشت.
alter table public.attendance add column if not exists period smallint;
update public.attendance set period = 1 where period is null;
alter table public.attendance alter column period set not null;
alter table public.attendance drop constraint if exists attendance_period_check;
alter table public.attendance add constraint attendance_period_check check (period between 1 and 4);
