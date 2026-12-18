-- نوع نمره (الزامی برای هر نمرهٔ جدید یا ویرایش‌شده).
-- ستون kind به جدول grades اضافه می‌شود. قید با NOT VALID است: نمره‌های قدیمی (داده‌های آزمایشی) بدون نوع می‌مانند،
-- اما هر ثبت یا ویرایشی باید نوع معتبر داشته باشد.
-- اجرای دوباره بی‌خطر است.

alter table public.grades add column if not exists kind text;

alter table public.grades drop constraint if exists grades_kind_valid;
alter table public.grades add constraint grades_kind_valid
  check (kind is not null and kind in (
    'class_score', 'class_activity', 'question',
    'exam', 'monthly_test', 'midterm_test', 'term1_test', 'term2_test'
  )) not valid;
