-- حضور و غیاب توسط مدیر و معلمان: هر معلم می‌تواند ثبت کند و ردیف‌های خودش را ویرایش/حذف کند؛ مدیر همه را.
-- اجرا: Supabase ← SQL Editor ← این فایل (یک‌بار). جایگزین سیاست‌های قبلی جدول attendance می‌شود.

drop policy if exists "attendance_select" on public.attendance;
create policy "attendance_select" on public.attendance
  for select to authenticated using (
    student_id = auth.uid() or created_by = auth.uid() or public.is_admin()
  );

drop policy if exists "attendance_insert_staff" on public.attendance;
create policy "attendance_insert_staff" on public.attendance
  for insert to authenticated with check (
    (public.is_admin() or public.teacher_subject() is not null) and created_by = auth.uid()
  );

drop policy if exists "attendance_update_own" on public.attendance;
create policy "attendance_update_own" on public.attendance
  for update to authenticated using (created_by = auth.uid() or public.is_admin())
  with check (created_by = auth.uid() or public.is_admin());

drop policy if exists "attendance_delete_own" on public.attendance;
create policy "attendance_delete_own" on public.attendance
  for delete to authenticated using (created_by = auth.uid() or public.is_admin());

grant insert, update, delete on public.attendance to authenticated;
