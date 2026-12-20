# هم‌مدرسه برای ویندوز ۱۱

نسخهٔ دسکتاپ بومی هم‌مدرسه برای ویندوز، ساخته‌شده با **WinUI 3**.

## دریافت و وضعیت

- نسخهٔ سورس: [HamMadreseh-Windows-source.zip](source/HamMadreseh-Windows-source.zip)
- نسخهٔ برنامه: 0.1.0 (نسخهٔ فعلی پروژه؛ هنوز به‌عنوان انتشار عمومی نهایی معرفی نشده است)
- معماری فعلی: x64
- فناوری: WinUI 3 و Windows App SDK 2.6.5
- چارچوب: .NET 8

## ساخت برنامه

۱. Visual Studio 2022 به‌همراه ابزارهای Windows App SDK و WinUI 3 یا .NET 8 SDK را نصب کنید.
۲. آرشیو سورس را دریافت و استخراج کنید.
۳. در PowerShell از مسیر پوشهٔ استخراج‌شده اجرا کنید:

```powershell
dotnet restore .\HamMadreseh\HamMadreseh.csproj
dotnet build .\HamMadreseh\HamMadreseh.csproj -c Release -p:Platform=x64
```

## ساخت نصب‌کننده

برای ساخت فایل نصب EXE به Inno Setup 6 نیز نیاز دارید. اسکریپت‌های نصب در آرشیو، در پوشهٔ `installer` قرار دارند.

## تصاویر برنامه

تصویر داشبورد نسخهٔ ویندوز در مسیر [docs/showcase/windows](../docs/showcase/windows/) ثبت شده است. تصاویر تکمیلی این نسخه نیز در همین پوشه اضافه می‌شوند.

## نکتهٔ امنیتی

برنامه از کلید عمومی (Publishable Key) برای اتصال به سرویس استفاده می‌کند. کلیدهای محرمانه و دسترسی‌های مدیریتی نباید در برنامه یا مخزن عمومی قرار بگیرند.
