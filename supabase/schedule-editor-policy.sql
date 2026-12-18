-- ویرایش برنامهٔ هفتگی توسط معاون آموزشی.
-- قبلاً فقط مدیر (is_admin) ردیف class_content با کلید 'timetable' را می‌نوشت.
-- این سیاست اضافه‌ای (permissive) است: معاون آموزشی فقط همین ردیف را می‌تواند بخواند و به‌روزرسانی کند.
-- ساختار سیاست‌های قبلی تغییری نمی‌کند. تابع is_education_deputy() در study-reports.sql تعریف شده است.
-- اجرای دوباره بی‌خطر است.

drop policy if exists "content_timetable_write_edu" on public.class_content;
create policy "content_timetable_write_edu" on public.class_content
  for update to authenticated
  using (key = 'timetable' and public.is_education_deputy())
  with check (key = 'timetable' and public.is_education_deputy());
