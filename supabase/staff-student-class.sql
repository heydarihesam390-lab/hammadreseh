-- پایه و کلاس دانش‌آموز توسط مدیر و معاون (پیش‌نویس، اجرا بعد از تأیید).
-- معاون‌ها به profiles دسترسی نوشتن ندارند؛ این تابع با security definer فقط برای مدیر و معاون کار می‌کند
-- و تغییرات را در student_change_log ثبت می‌کند. اجرای دوباره بی‌خطر است.
-- پیش‌نیاز: student-details.sql

create or replace function public.staff_update_student(p_student uuid, p_grade text, p_class text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  changed text[] := '{}';
  old_grade text;
  old_class text;
begin
  if not (public.is_admin() or public.deputy_kind() is not null) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if exists (select 1 from public.admins a where a.user_id = p_student)
     or exists (select 1 from public.deputies d where d.user_id = p_student)
     or exists (select 1 from public.teachers t where t.user_id = p_student) then
    raise exception 'not_a_student' using errcode = '22023';
  end if;

  select grade, class_name into old_grade, old_class from public.profiles where id = p_student;
  if not found then
    raise exception 'student_not_found' using errcode = 'P0002';
  end if;

  if old_grade is distinct from p_grade then changed := array_append(changed, 'grade'); end if;
  if old_class is distinct from p_class then changed := array_append(changed, 'class_name'); end if;

  update public.profiles set grade = p_grade, class_name = p_class where id = p_student;

  if cardinality(changed) > 0 then
    insert into public.student_change_log (table_name, student_id, action, changed_fields, changed_by)
    values ('profiles', p_student, 'update', changed, auth.uid());
  end if;
end;
$$;

revoke all on function public.staff_update_student(uuid, text, text) from public;
grant execute on function public.staff_update_student(uuid, text, text) to authenticated;
