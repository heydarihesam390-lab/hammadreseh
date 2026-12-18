-- اجرا در SQL Editor یک‌بار. به کلید مدیر (service_role) اجازهٔ ثبت پروفایل و داده‌ی دانش‌آموزان را می‌دهد.
grant select, insert, update on public.profiles to service_role;
grant select, insert, update on public.student_data to service_role;
-- دسترسی دانش‌آموزان واردشده: فقط خواندن پروفایل و داده‌ی خودشان و به‌روزرسانی داده‌ی خودشان (RLS محدود می‌کند).
grant select on public.profiles to authenticated;
grant select, update on public.student_data to authenticated;
