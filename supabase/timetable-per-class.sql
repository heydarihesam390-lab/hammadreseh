-- برنامهٔ هفتگی به تفکیک کلاس (C1، C2 و …).
-- هر کلاس یک ردیف در class_content دارد با کلید 'timetable:<کد کلاس>'.
-- دانش‌آموز فقط برنامهٔ کلاس خودش را می‌بیند. مدیر و معاون آموزشی اول کلاس را انتخاب و سپس ویرایش می‌کنند.
-- اجرا در SQL Editor یک‌بار. اجرای دوباره بی‌خطر است (ردیف‌های موجود بازنویسی نمی‌شوند؛ فقط ردیف خالی پر می‌شود).

-- ۱) قید کلید را باز می‌کنیم تا کلیدهای timetable:* مجاز شوند. (اول باز کنیم، بعد جابه‌جا کنیم.)
alter table public.class_content drop constraint if exists class_content_key_check;

-- ۲) ردیف قدیمی 'timetable' (کلاس C1) به 'timetable:C1' منتقل می‌شود، اگر هنوز ردیف C1 نباشد.
update public.class_content set key = 'timetable:C1'
 where key = 'timetable' and not exists (select 1 from public.class_content where key = 'timetable:C1');

-- ۳) قید جدید: homework و announcements و timetable:<کلاس>.
alter table public.class_content add constraint class_content_key_check check (
  key in ('homework', 'announcements')
  or key in ('timetable:A1', 'timetable:A2', 'timetable:B1', 'timetable:B2', 'timetable:C1', 'timetable:C2')
);

-- ۴) ردیف هر کلاس (اگر نباشد ساخته می‌شود).
insert into public.class_content (key, value) values
  ('timetable:A1', '[]'::jsonb), ('timetable:A2', '[]'::jsonb),
  ('timetable:B1', '[]'::jsonb), ('timetable:B2', '[]'::jsonb),
  ('timetable:C1', '[]'::jsonb), ('timetable:C2', '[]'::jsonb)
on conflict (key) do nothing;

-- ۵) برنامهٔ اولیهٔ C1 و C2، فقط اگر ردیف هنوز خالی است.
update public.class_content set value = $j$[[{"subjectId":"farsi","topic":"درس دوم • عجایب صُنع حق تعالی"},{"subjectId":"math","topic":"فصل ۱ • مجموعه‌ها و نمایش آن‌ها"},{"subjectId":"farsi","topic":"حکایت و روان‌خوانی","note":"حکایت درس را برای خوانش در کلاس آماده کنید."},{"subjectId":"math","topic":"تمرین کلاسی • اجتماع و اشتراک مجموعه‌ها","note":"ماشین‌حساب لازم نیست."}],[{"subjectId":"quran","topic":"روخوانی، ترجمه و تدبر • درس دوم"},{"subjectId":"defense","topic":"درس دوم • امنیت و تهدید"},{"subjectId":"religion","topic":"گفت‌وگو و پرسش‌وپاسخ"}],[{"subjectId":"math","topic":"احتمال و پیشامدهای تصادفی"},{"split":[{"subjectId":"science","topic":"فصل ۱ • مواد و نقش آن‌ها در زندگی"},{"subjectId":"writing","topic":"نوشتهٔ توصیفی • پیش‌نویس"}]},{"split":[{"subjectId":"science","topic":"آزمایش • ویژگی فلزها و نافلزها","note":"برای آزمایش، هر گروه یک تکه سیم مسی بیاورد."},{"subjectId":"social","topic":"پرسش و گفت‌وگوی کلاسی"}]}],[{"subjectId":"english","topic":"Lesson 1 • Personality"},{"subjectId":"social","topic":"درس تازه • خواندن و خلاصه‌نویسی"},{"subjectId":"art","topic":"طراحی از طبیعت","note":"مداد طراحی و دفتر هنر همراه داشته باشید."}],[{"subjectId":"pe","topic":"فوتسال • تمرین پاس‌کاری","note":"لباس ورزشی فراموش نشود."},{"subjectId":"tech","topic":"پودمان اول • معرفی پروژه"},{"subjectId":"arabic","topic":"درس اول • مرور درس‌های پایهٔ هفتم و هشتم"}]]$j$::jsonb
 where key = 'timetable:C1' and value = '[]'::jsonb;
update public.class_content set value = $j$[[{"subjectId":"science","topic":"","teacher":"دبیر مریجی"},{"subjectId":"dictation","topic":"","teacher":"دبیر تمدنی"},{"subjectId":"math","topic":"","teacher":"دبیر حاج‌بابایی"},{"subjectId":"farsi","topic":"","teacher":"دبیر تمدنی"}],[{"subjectId":"defense","topic":"","teacher":"دبیر نانواکناری"},{"subjectId":"english","topic":"","teacher":"دبیر رضایی"},{"subjectId":"arabic","topic":"","teacher":"دبیر رضاپور"}],[{"subjectId":"math","topic":"","teacher":"دبیر حاج‌بابایی"},{"split":[{"subjectId":"writing","topic":"","teacher":"دبیر اسدی"},{"subjectId":"science","topic":"","teacher":"دبیر مریجی"}]},{"split":[{"subjectId":"science","topic":"","teacher":"دبیر مریجی"},{"subjectId":"social","topic":"","teacher":"دبیر حسینی"}]}],[{"subjectId":"pe","topic":"","teacher":"دبیر ادبی"},{"subjectId":"art","topic":"","teacher":"دبیر حسینی"},{"subjectId":"social","topic":"","teacher":"دبیر حسینی"}],[{"subjectId":"religion","topic":"","teacher":"دبیر قلی‌زاده"},{"subjectId":"quran","topic":"","teacher":"دبیر رضاپور"},{"subjectId":"tech","topic":"","teacher":"دبیر سروش"}]]$j$::jsonb
 where key = 'timetable:C2' and value = '[]'::jsonb;

-- ۶) معاون آموزشی فقط ردیف‌های برنامهٔ کلاس‌ها را می‌نویسد.
drop policy if exists "content_timetable_write_edu" on public.class_content;
create policy "content_timetable_write_edu" on public.class_content
  for update to authenticated
  using (key like 'timetable:%' and public.is_education_deputy())
  with check (key like 'timetable:%' and public.is_education_deputy());
