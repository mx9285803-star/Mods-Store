# Mods Store

## التشغيل
1. ثبّت Node.js 18 أو أحدث.
2. ادخل https://discord.com/developers/applications ← New Application ← OAuth2:
   - انسخ Client ID و Client Secret
   - Redirects: أضف `BASE_URL/auth/callback` (مثال: http://localhost:3000/auth/callback)
3. انسخ `.env.example` باسم `.env` واملأه.
4. شغّل: `node server.js` ثم افتح http://localhost:3000

لا يحتاج `npm install` (بدون مكتبات خارجية).
البيانات في مجلد `data/` (db.json + uploads). خُذ نسخة احتياطية منه.
للنشر: استضافة تدعم Node.js (VPS / Render / Railway). لا يشتغل على GitHub Pages.

## الصلاحيات
- الأونر (dz.tr): كل شي، ويحذف أي منشور ويعطي الرتب.
- مساعد الأونر: يرفع + يعطي رتب المطورين (ما يحذف).
- المطورون (5 رتب): يرفعون فقط، ما يحذفون.
- أي عضو: تحميل وتفاعل بعد تسجيل الدخول.
