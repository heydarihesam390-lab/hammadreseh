-- دسترسی سرویس مدیر (اسکریپت scripts/create-deputies.mjs) به جدول deputies.
-- اجرا در SQL Editor یک‌بار. اجرای دوباره بی‌خطر است.
grant select, insert, update on public.deputies to service_role;
