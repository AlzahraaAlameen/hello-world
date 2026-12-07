# صوتهم · نموذج أولي

تطبيق ويب جوال (Next.js + TypeScript) منقول من `reference/sawtahum-reference.html`. كل البيانات تجريبية.

## التشغيل محليًا

يحتاج Node.js 20 أو أحدث.

```bash
npm install
cp .env.example .env.local   # ثم ضعي المفتاح بعد ANTHROPIC_API_KEY=
npm run dev
```

يفتح على `http://localhost:3000`. ومن الجوال على نفس الشبكة: `http://<عنوان-اللابتوب>:3000`.

بدون مفتاح يكمل التطبيق كاملًا بحالة «تعذّر الاقتراح» والاختيار اليدوي.

## النشر على Vercel

اربطي المستودع من لوحة Vercel وأضيفي `ANTHROPIC_API_KEY` في متغيرات البيئة. لا يحتاج أي إعداد آخر.

## البنية

- `lib/markup.ts` و `app/globals.css`: الشاشات والتنسيق، منقولة حرفيًا من المرجع.
- `lib/app.ts`: سلوك الواجهة والحفظ في `localStorage`.
- `app/api/suggest-domain` و `app/api/suggest-pattern`: مسارا الذكاء الاصطناعي في الخادم. المفتاح لا يصل للمتصفح.

## اختبارات القبول

والتطبيق شغّال على المنفذ 3000 (يحتاج `playwright` مثبّت):

```bash
node tests/e2e.js          # بدون الذكاء الاصطناعي: ٢، ٣، ٥، ٦، ٧
AI=1 node tests/e2e.js     # مع المفتاح: يضيف ١، ٤، ٨
```
