# صيدليتي — صفحة التحميل الخاصة (download.saydaliti.site)

صفحة واحدة بتفتح باللينك الخاص بكل عميل. من غير لينك شغّال مش بيظهر أي ملف، ومفيش لينك ليها من الموقع الرئيسي.

- **اللينك** بيتعمل من برنامج المطوّر: زرار «ابعت لينك التحميل» في «المهتمين»، أو تبويب «التحميل».
  الافتراضي 7 أيام و6 تحميلات. بنحفظ hash الكود وآخر 4 حروف بس.
- **الفحص** في الـ Edge Function `download` (Supabase). الجدول `saydaliti_download_links`.
- **الملفات** في Release جوه ريبو **خاص** `saydaliti/saydaliti-releases`. الـ function بتطلب من GitHub عنوان مؤقت للملف.
- **القواعد** `src/download-rules.ts` نسخة من `supabase/functions/_shared/download.ts`، والشكل من `web_brand/`
  (بينسخهم `node scripts/sync_web_brand.cjs`). متعدّلش النسخ، عدّل المصدر.

## رفع نسخة جديدة

GitHub ← `saydaliti/saydaliti-releases` ← Releases ← Draft a new release:

1. الـ tag بالرقم الكامل، زي `v1.0.0` (بيظهر للعميل «الإصدار 1»).
2. اسحب الملفين من `installer_output`: `Saydaliti_1_Setup.exe` و`Saydaliti_Android.apk`. متحطش `AppUpdate`.
3. Publish. الصفحة بتعرض آخر Release خلال دقيقة، واللينكات القديمة بتشتغل على النسخة الجديدة.

## إعداد أول مرة

Supabase ← Edge Functions ← Secrets: `DOWNLOAD_GITHUB_TOKEN` = fine-grained token لريبو `saydaliti-releases` بس،
بصلاحية Contents: Read-only. لو الـ token انتهى، الصفحة بتقول «الملف مش جاهز دلوقتي» لكل العملاء.
لو اسم الريبو اتغيّر: `DOWNLOAD_GITHUB_REPO` = `owner/name`.

## تشغيل وبناء

```
npm ci
npm run dev
npm run build   # → dist/
```

النشر: ريبو `saydaliti/saydaliti-download` على GitHub Pages (`deploy/pages.yml` ← `.github/workflows/pages.yml`).
