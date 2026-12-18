-- گزارش مطالعه: مهلت تا ساعت ۸ صبح روز بعد + تسویهٔ امتیاز شنبه ۸:۰۵ صبح.
-- ۱) study_report_day(): روز گزارش باز. تا ساعت ۸ صبح، گزارش روز قبل هنوز قابل ارسال است.
--    سیاست‌های RLS جدول‌های study_days و study_hours از این تابع استفاده می‌کنند (در study-reports.sql).
-- ۲) تسویهٔ هفته بعد از بسته شدن مهلت جمعه انجام شود: شنبه ۸:۰۵ تهران (= ۴:۳۵ UTC).
--    شنبهٔ هفتهٔ گذشته = امروز − ۷ روز. تابع settle_study_week بدون تغییر است و تکراری ثبت نمی‌کند.
-- اجرا در SQL Editor؛ idempotent است.

create or replace function public.study_report_day()
returns date
language sql stable
as $$
  select ((now() - interval '8 hours') at time zone 'Asia/Tehran')::date;
$$;

-- سیاست‌ها: فقط روز گزارش باز (با همان تابع جدید).
drop policy if exists "study_days_insert_today" on public.study_days;
create policy "study_days_insert_today" on public.study_days
  for insert to authenticated
  with check (user_id = auth.uid() and day = public.study_report_day());

drop policy if exists "study_days_delete_today" on public.study_days;
create policy "study_days_delete_today" on public.study_days
  for delete to authenticated
  using (user_id = auth.uid() and day = public.study_report_day());

drop policy if exists "study_hours_insert_today" on public.study_hours;
create policy "study_hours_insert_today" on public.study_hours
  for insert to authenticated
  with check (user_id = auth.uid() and day = public.study_report_day());

drop policy if exists "study_hours_delete_today" on public.study_hours;
create policy "study_hours_delete_today" on public.study_hours
  for delete to authenticated
  using (user_id = auth.uid() and day = public.study_report_day());

-- زمان‌بندی: شنبه ۸:۰۵ تهران (= ۴:۳۵ UTC) برای هفتهٔ گذشته (شنبه تا جمعه).
select cron.unschedule('study-week-settle');
select cron.schedule('study-week-settle', '35 4 * * 6',
  $$select public.settle_study_week((now() at time zone 'Asia/Tehran')::date - 7)$$);
