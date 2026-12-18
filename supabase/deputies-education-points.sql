-- معاون آموزشی هم امتیاز مدرسه‌ای (درس خالی) ثبت، ویرایش و حذف می‌کند.
-- فقط امتیازهایی که خودش ثبت کرده. اجرای دوباره بی‌خطر است.

drop policy if exists "points_insert_education" on public.points;
create policy "points_insert_education" on public.points
  for insert to authenticated with check (
    public.deputy_kind() = 'education' and subject_id is null and created_by = auth.uid()
  );

drop policy if exists "points_update_education" on public.points;
create policy "points_update_education" on public.points
  for update to authenticated using (
    public.deputy_kind() = 'education' and subject_id is null and created_by = auth.uid()
  ) with check (
    public.deputy_kind() = 'education' and subject_id is null and created_by = auth.uid()
  );

drop policy if exists "points_delete_education" on public.points;
create policy "points_delete_education" on public.points
  for delete to authenticated using (
    public.deputy_kind() = 'education' and subject_id is null and created_by = auth.uid()
  );

-- خواندن امتیازهایی که خودش ثبت کرده (لازم است تا پاسخ ثبت به او برگردد).
drop policy if exists "points_select_education" on public.points;
create policy "points_select_education" on public.points
  for select to authenticated using (
    public.deputy_kind() = 'education' and subject_id is null and created_by = auth.uid()
  );
