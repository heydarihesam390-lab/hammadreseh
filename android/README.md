# اپ نیتیو اندروید hammadreseh

این پوشه اپ نیتیو اندروید (Kotlin و Jetpack Compose) است. نسخه قبلی که یک پوسته Capacitor بود و سایت را داخل WebView نشان می‌داد دیگر استفاده نمی‌شود.

- Package: `ir.hammadreseh.nativeapp`
- minSdk 26، compileSdk 35، نسخه `1.0.0`

## ساخت APK دیباگ

پیش‌نیازها: JDK 17 و Android SDK با پلتفرم 35.

```
cd android
./gradlew :app:assembleDebug
```

خروجی: `app/build/outputs/apk/debug/app-debug.apk`

روی GitHub هم هر بار که `android/` در `main` تغییر کند، workflow سازنده‌ی APK اجرا می‌شود و فایل را در بخش Artifacts همان اجرا قرار می‌دهد.

## نکته

فایل `local.properties` مسیر SDK روی هر ماشین را نگه می‌دارد و وارد git نمی‌شود. اگر Android Studio آن را نساخت، خودتان با `sdk.dir=...` بسازیدش.
