-- مشخصات کامل دانش‌آموز (پیش‌نویس، هنوز در پروژهٔ زنده اجرا نشده).
-- سطح دسترسی:
--   دانش‌آموز: فقط کد ملی خودش (جدول student_identity). نام و کلاس از قبل در profiles است.
--   مدیر و معاون (آموزشی و پرورشی): همهٔ مشخصات، ثبت و ویرایش، و تاریخچهٔ ویرایش.
--   معلم: هیچ دسترسی به student_identity، student_contacts و تاریخچه ندارد.
-- پیش‌نیاز: admin-role.sql، deputies.sql، teachers.sql (تابع‌های is_admin و deputy_kind).
-- اجرا در SQL Editor فقط بعد از تأیید. اجرای دوباره بی‌خطر است.

-- ۱) پایه: جدا از کلاس. معلم‌ها پروفایل‌ها را می‌خوانند و پایه اطلاعات حساسی نیست.
alter table public.profiles add column if not exists grade text;

-- ۲) کد ملی (همان کد دانش‌آموزی). جدا از profiles، چون معلم‌ها profiles را می‌خوانند.
create table if not exists public.student_identity (
  user_id uuid primary key references auth.users (id) on delete cascade,
  national_code text unique check (national_code is null or national_code ~ '^[0-9]{10}$')
);

-- ۳) مشخصات تماس و خانوادگی (فقط مدیر و معاون‌ها).
create table if not exists public.student_contacts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  birth_date date,
  gender text check (gender is null or gender in ('boy', 'girl')),
  home_address text check (char_length(home_address) <= 500),
  home_phone text check (char_length(home_phone) <= 20),
  student_phone text check (char_length(student_phone) <= 20),
  father_name text check (char_length(father_name) <= 80),
  father_national_code text check (father_national_code is null or father_national_code ~ '^[0-9]{10}$'),
  father_job text check (char_length(father_job) <= 80),
  father_mobile text check (char_length(father_mobile) <= 20),
  father_work_phone text check (char_length(father_work_phone) <= 20),
  mother_name text check (char_length(mother_name) <= 80),
  mother_national_code text check (mother_national_code is null or mother_national_code ~ '^[0-9]{10}$'),
  mother_job text check (char_length(mother_job) <= 80),
  mother_mobile text check (char_length(mother_mobile) <= 20),
  mother_work_phone text check (char_length(mother_work_phone) <= 20),
  insurance text check (char_length(insurance) <= 200),
  chronic_condition text check (char_length(chronic_condition) <= 500),
  staff_note text check (char_length(staff_note) <= 2000),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

-- ۴) تاریخچهٔ ویرایش. فقط نام فیلدهای تغییریافته و زمان و ثبت‌کننده ذخیره می‌شود، نه مقدار قبلی و بعدی.
create table if not exists public.student_change_log (
  id uuid primary key default gen_random_uuid(),
  table_name text not null,
  student_id uuid not null references auth.users (id) on delete cascade,
  action text not null check (action in ('insert', 'update')),
  changed_fields text[] not null default '{}',
  changed_by uuid references auth.users (id) on delete set null,
  changed_at timestamptz not null default now()
);

create index if not exists student_change_log_student_idx on public.student_change_log (student_id, changed_at desc);

alter table public.student_identity enable row level security;
alter table public.student_contacts enable row level security;
alter table public.student_change_log enable row level security;

revoke all on public.student_identity, public.student_contacts, public.student_change_log from anon, authenticated;

-- ۵) قانون‌های دسترسی
-- کد ملی: دانش‌آموز ردیف خودش را می‌بیند؛ مدیر و معاون همه را می‌بینند و ثبت یا ویرایش می‌کنند.
drop policy if exists "identity_select_own" on public.student_identity;
create policy "identity_select_own" on public.student_identity
  for select to authenticated using (user_id = auth.uid() or public.is_admin() or public.deputy_kind() is not null);

drop policy if exists "identity_write_staff" on public.student_identity;
create policy "identity_write_staff" on public.student_identity
  for all to authenticated
  using (public.is_admin() or public.deputy_kind() is not null)
  with check (public.is_admin() or public.deputy_kind() is not null);

-- مشخصات تماس: فقط مدیر و معاون‌ها (خواندن، ثبت و ویرایش). دانش‌آموز و معلم دسترسی ندارند.
drop policy if exists "contacts_staff_all" on public.student_contacts;
create policy "contacts_staff_all" on public.student_contacts
  for all to authenticated
  using (public.is_admin() or public.deputy_kind() is not null)
  with check (public.is_admin() or public.deputy_kind() is not null);

-- تاریخچه: فقط مدیر و معاون‌ها می‌خوانند. ثبت فقط از تریگر (بدون قانون insert برای کاربران).
drop policy if exists "change_log_select_staff" on public.student_change_log;
create policy "change_log_select_staff" on public.student_change_log
  for select to authenticated using (public.is_admin() or public.deputy_kind() is not null);

grant select, insert, update on public.student_identity to authenticated;
grant select, insert, update on public.student_contacts to authenticated;
grant select on public.student_change_log to authenticated;
grant select, insert, update, delete on public.student_identity, public.student_contacts, public.student_change_log to service_role;

-- ۶) تریگر تاریخچه: فیلدهای تغییریافته را ثبت می‌کند (updated_at و updated_by حساب نمی‌شوند).
create or replace function public.log_student_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  changed text[];
  target uuid;
begin
  if tg_op = 'INSERT' then
    select coalesce(array_agg(n.key order by n.key), '{}') into changed
      from jsonb_each(to_jsonb(new)) n
      where n.key not in ('updated_at', 'updated_by') and n.value is not null and n.value <> 'null'::jsonb;
  else
    select coalesce(array_agg(n.key order by n.key), '{}') into changed
      from jsonb_each(to_jsonb(new)) n
      where n.key not in ('updated_at', 'updated_by')
        and (to_jsonb(old) -> n.key) is distinct from n.value;
    -- ویرایشی که هیچ فیلد واقعی را عوض نکند، ثبت نمی‌شود.
    if cardinality(changed) = 0 then
      return new;
    end if;
  end if;

  target := new.user_id;
  insert into public.student_change_log (table_name, student_id, action, changed_fields, changed_by)
  values (tg_table_name, target, lower(tg_op), changed, auth.uid());
  return new;
end;
$$;

revoke all on function public.log_student_change() from public;

drop trigger if exists student_identity_log on public.student_identity;
create trigger student_identity_log
  after insert or update on public.student_identity
  for each row execute function public.log_student_change();

drop trigger if exists student_contacts_log on public.student_contacts;
create trigger student_contacts_log
  after insert or update on public.student_contacts
  for each row execute function public.log_student_change();

-- ۷) به‌روزرسانی updated_by و updated_at در student_contacts.
create or replace function public.touch_student_contacts()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

drop trigger if exists student_contacts_touch on public.student_contacts;
create trigger student_contacts_touch
  before insert or update on public.student_contacts
  for each row execute function public.touch_student_contacts();

-- ۸) فهرست کد ملی تکراری: قید unique روی student_identity از قبل تکرار را رد می‌کند.
-- اگر دو دانش‌آموز کد ملی یکسان داشته باشند، پایگاه‌داده ثبت دوم را با خطای 23505 رد می‌کند.
