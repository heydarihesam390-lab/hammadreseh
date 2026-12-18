-- معاون آموزشی: دسترسی نمره و امتیاز همسان با مدیر (خواندن، ثبت، ویرایش و حذف همه رکوردها، حتی رکوردهای دیگران).
-- جایگزین قانون‌های قبلی معاون آموزشی برای امتیاز (deputies-education-points.sql). اجرای دوباره بی‌خطر است.
-- دسترسی‌های دیگر (مثل مدیریت حساب‌ها و تنظیمات مدیر) تغییر نمی‌کند.

-- امتیازها: قانون‌های محدودشدهٔ قبلی را پاک می‌کنیم.
drop policy if exists "points_insert_education" on public.points;
drop policy if exists "points_update_education" on public.points;
drop policy if exists "points_delete_education" on public.points;
drop policy if exists "points_select_education" on public.points;

drop policy if exists "points_all_education" on public.points;
create policy "points_all_education" on public.points
  for all to authenticated
  using (public.deputy_kind() = 'education')
  with check (public.deputy_kind() = 'education');

-- نمره‌ها: ثبت، ویرایش و حذف همهٔ نمره‌ها.
drop policy if exists "grades_all_education" on public.grades;
create policy "grades_all_education" on public.grades
  for all to authenticated
  using (public.deputy_kind() = 'education')
  with check (public.deputy_kind() = 'education');
