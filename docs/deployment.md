# راهنمای استقرار رایگان Cloudflare Workers + Brevo

این سند مراحل دستی مالک پروژه است. هیچ‌کدام از ساخت حساب، واردکردن secret، ارسال واقعی یا انتشار عمومی طی پیاده‌سازی خودکار انجام نشده‌اند. GitHub قبلاً متصل است؛ تغییرات مهاجرت بدون اجازهٔ تازه push نمی‌شوند.

## ۱. حساب رایگان Cloudflare

1. در [Cloudflare Dashboard](https://dash.cloudflare.com/sign-up) حساب بسازید و ایمیل را تأیید کنید.
2. بخش Workers & Pages را باز کنید. طرح **Workers Free** را نگه دارید؛ طرح Paid، custom domain، D1، KV یا Durable Object فعال نکنید.
3. یک subdomain رایگان `workers.dev` برای حساب انتخاب کنید. آدرس نهایی معمولاً `https://nexora-client-form.<your-subdomain>.workers.dev` خواهد بود. مقدار واقعی را Cloudflare بعد از انتشار اعلام می‌کند.

## ۲. حساب رایگان Brevo و sender

1. در [Brevo](https://www.brevo.com/) ثبت‌نام کنید، ایمیل را تأیید و اطلاعات لازم حساب را تکمیل کنید. **Free** را انتخاب کنید؛ trial یا پرداخت لازم نیست. فعال شدن قابلیت ارسال ممکن است بررسی حساب بخواهد.
2. در تنظیمات حساب، بخش **Senders, Domains & Dedicated IPs → Senders** را باز کنید و sender با نام `NEXORA` و آدرس ایمیلی که کنترل می‌کنید بسازید.
3. ایمیل/کد تأیید Brevo را دریافت و sender را verify کنید. `MAIL_FROM` باید دقیقاً همین آدرس باشد. این مرحله برای گیرندگان MAIL_TO نیست.
4. سیاست sender و دامنهٔ Brevo را در حساب بررسی کنید. برای دامنه‌ای که از قبل دارید، احراز دامنه با DNS طبق راهنمای Brevo برای deliverability توصیه می‌شود؛ برنامه خرید دامنه را الزام نمی‌کند. اگر Brevo sender انتخابی یا دامنهٔ عمومی شما را مجاز ندانست، از sender مجاز دیگری که کنترلش را دارید استفاده کنید یا از پشتیبانی Brevo وضعیت حساب را بپرسید؛ بدون تأیید، ارسال واقعی تأییدشدنی نیست. خرید/ارتقا راهکار خودکار برنامه نیست.

مرجع: [راهنمای رسمی ارسال تراکنشی و تنظیم sender](https://developers.brevo.com/docs/send-a-transactional-email)، [ساخت sender در Brevo](https://help.brevo.com/hc/en-us/articles/208836149-Create-a-new-sender-From-name-and-From-email).

## ۳. API key

در **SMTP & API → API Keys** یک کلید با نام `NEXORA Workers` ایجاد کنید. از **API key** استفاده کنید، نه SMTP key یا رمز Gmail. مقدار را فقط در password manager و Worker secret نگه دارید. برای تعویض، کلید جدید بسازید، secret را به‌روزرسانی کنید و کلید قبلی را در Brevo revoke کنید. مرجع: [احراز هویت Brevo](https://developers.brevo.com/docs/authentication-schemes).

## ۴. آماده‌سازی و تست محلی

```powershell
npm ci
Copy-Item .env.example .dev.vars
```

در `.dev.vars` خصوصی:

```dotenv
BREVO_API_KEY=your-api-key
MAIL_FROM=your-verified-sender@example.com
MAIL_TO=mahan.mizani@gmail.com,nexora.imennet.v@gmail.com
```

```sh
npm run check
npm test
npm run build
npm run deploy:check
npm run test:production
```

تست‌های خودکار درخواست واقعی ایمیل ندارند. `deploy:check` هرگز deploy نمی‌کند. برای اجرای صفحه `npm run dev` و آدرس `http://127.0.0.1:8787` را استفاده کنید. اگر به‌صورت دستی فرم کامل را با کلید واقعی ارسال کنید، این یک **ایمیل واقعی** است و از سهمیه می‌کاهد.

## ۵. Secrets و انتشار — فقط پس از اجازهٔ مالک

پس از بررسی تغییرات و اجازهٔ صریح push/deploy:

1. در صورت نیاز تغییرات مهاجرت را commit/push کنید؛ پیش از push وضعیت remote را بررسی و تاریخچه را حفظ کنید. برای انتشار CLI از رایانه، اتصال GitHub به Cloudflare الزامی نیست و auto deploy فعال نکنید.
2. `npx wrangler login` را اجرا کنید و در مرورگر OAuth حساب Cloudflare را تأیید کنید. هیچ token را در گفتگو نفرستید.
3. نام Worker در `wrangler.jsonc` برابر `nexora-client-form` است. اگر قبلاً در حساب Worker دیگری با این نام دارید، پیش از هر انتشار محتوای آن را بررسی کنید؛ بی‌بررسی جایگزین نکنید. در غیر این صورت یک Worker خالی رایگان با همین نام بسازید (Dashboard → Workers & Pages → Create application → Worker)، یا پیشنهاد `wrangler secret put` برای ساخت Worker هم‌نام را بپذیرید. در ایجاد اولیه از Hello World موقت بدون اطلاعات محرمانه استفاده کنید.
4. این سه فرمان را اجرا و مقدار را در prompt تعاملی وارد کنید:

   ```sh
   npx wrangler secret put BREVO_API_KEY
   npx wrangler secret put MAIL_FROM
   npx wrangler secret put MAIL_TO
   ```

   مقدار MAIL_TO دقیقاً `mahan.mizani@gmail.com,nexora.imennet.v@gmail.com` است. sender مقدار MAIL_FROM را خودتان انتخاب و تأیید کرده‌اید. این فرمان‌ها محیط Cloudflare را تغییر می‌دهند؛ آن‌ها را قبل از اجازهٔ انتشار اجرا نکنید. به‌جای CLI می‌توانید Worker → Settings → Variables and Secrets را باز و سه **Secret** با همین نام بسازید، سپس ذخیره/apply کنید. از مقدار واقعی در `wrangler.jsonc` استفاده نکنید.

5. `npm run deploy` را اجرا کنید. Wrangler فایل‌های build و Worker را روی یک سرویس منتشر می‌کند و URL نهایی را نمایش می‌دهد. `workers_dev=true` است؛ domain خریداری‌شده لازم نیست. هیچ منبع پولی در config تعریف نشده است.
6. URL را باز کنید و `/api/health` را بررسی کنید. `ok:true` فقط زنده بودن route است و صحت key یا آماده‌بودن Brevo را تضمین نمی‌کند.

مرجع: [Wrangler secrets](https://developers.cloudflare.com/workers/configuration/secrets/)، [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/).

## ۶. تست واقعی دریافت ایمیل

1. با دادهٔ آزمایشی غیرحساس تمام سؤال‌های الزامی را تکمیل کنید؛ چند سؤال اختیاری را خالی و سایر اهداف را نیز امتحان کنید.
2. خلاصه را مرور، یک بخش را ویرایش، تأیید را انتخاب و یک بار ارسال کنید.
3. فقط پس از پذیرش معتبر Brevo پیام موفقیت می‌بینید. دریافت نهایی را **در هر دو صندوق** و spam بررسی کنید.
4. در Brevo → Transactional → Logs/Email activity، وضعیت هر گیرنده، bounce و blocked را بررسی کنید. یک messageId نمی‌تواند دریافت نهایی هر گیرنده را تضمین کند؛ خطاهای تحویل بعدی در مرورگر این برنامه قابل رصد نیستند.
5. در ایمیل، ۱۲ بخش، همهٔ سؤال‌ها، عبارت «پاسخ داده نشده»، تماس، تاریخ تهران، subject فارسی، RTL و نسخهٔ متنی را کنترل کنید.
6. اگر خطا آمد، صفحه را باز نگه دارید. کلید، sender verify، فعال بودن Transactional و quota را در پنل بررسی کنید؛ سپس retry کنید. پیام تکراری/نامشخص را با logs بررسی کنید تا دوباره ایمیل ناخواسته نفرستید.
7. پس از موفقیت، URL عمومی را برای مشتری ارسال کنید. CPU metrics و مصرف درخواست روی طرح Free را با ورودی واقعی بررسی کنید.

## ۷. تغییر گیرندگان و هزینه

برای اضافه/حذف همکار فقط `npx wrangler secret put MAIL_TO` را دوباره اجرا کنید و **کل فهرست جدید** comma-separated را وارد کنید؛ سورس تغییر نمی‌کند. پس از تغییر پیکربندی، ارسال آزمایشی جدید انجام دهید. تغییر secret ممکن است نسخهٔ فعال Worker را به‌روزرسانی کند؛ این هم عملیات استقرار است.

طبق [Cloudflare pricing](https://developers.cloudflare.com/workers/platform/pricing/)، Free شامل ۱۰۰٬۰۰۰ invocation روزانه با ۱۰ms CPU است. طبق [Brevo pricing](https://www.brevo.com/pricing/)، Free پس از تأیید حساب تا ۳۰۰ ایمیل در روز دارد و Transactional API را شامل می‌شود. بودجه را بر اساس تعداد گیرندگان محاسبه کنید: دو گیرنده یعنی حداکثر نظری ۱۵۰ ارسال کامل در روز با فرض نبود مصرف دیگر. rate limit برنامه سقف global/day نیست؛ bot توزیع‌شده می‌تواند سهمیه را مصرف کند. در اتمام سهمیه برنامه خطا می‌دهد، پرداخت خودکار را فعال نمی‌کند. این مشخصات در ۷ دسامبر ۲۰۲۶ بررسی شده‌اند؛ شرایط سرویس، دسترسی منطقه‌ای، تأیید حساب، تحویل و ادامهٔ طرح رایگان تضمین همیشگی ندارند.

## معماری فرم قابل‌استفادهٔ مجدد

موتور مشترک فرم و محتوای هر پروژه در کدهای جدا نگهداری می‌شوند. `shared/form.ts` تعریف‌های TypeScript و ابزارهای عمومی visibility، پاک‌سازی پاسخ‌های پنهان و متن‌های مشترک را دارد. تنظیمات محتوایی عدالت‌ورزان کوروش، شامل نام و عنوان فرم، ۱۲ بخش و سؤال‌ها، گزینه‌ها، شرط نمایش و تنظیمات subject و خلاصهٔ ایمیل، در `shared/projects/justice-lawyers.ts` است.

`shared/project.ts` تنها نقطهٔ انتخاب پیکربندی معتبر در زمان build است. React در frontend و Worker همین پیکربندی را import می‌کنند؛ بنابراین عنوان‌ها و فیلدها، validation و محتوای ایمیل از یک تنظیم واحد خوانده می‌شوند. `shared/questionnaire.ts` فقط exportهای سازگاری برای فرم پیش‌فرض فراهم می‌کند. API، ارسال Brevo، کنترل‌های امنیتی، review/edit و retry در موتور مشترک می‌مانند. `MAIL_TO` و سایر مقادیر ارسال همچنان تنظیمات سمت Worker هستند و وارد پیکربندی عمومی frontend نمی‌شوند.

برای افزودن فرم آینده، یک `ProjectConfig` جدید در `shared/projects/` تعریف و export انتخابی در `shared/project.ts` را برای همان build تغییر دهید؛ سپس برای آن پیکربندی fixture و آزمون‌های مناسب اجرا کنید. جزئیات فیلدها و شرط‌های پشتیبانی‌شده در [راهنمای پیکربندی فرم](form-configuration.md) است. هر build یک پروژه را انتخاب می‌کند؛ رجیستری پروژه، انتخاب زمان اجرا، tenant routing، پنل مدیریت یا دیتابیس وجود ندارد.

در توسعهٔ HMR، `npm run dev:client` از proxy محلی Vite به Worker محلی استفاده می‌کند؛ proxy هدر Origin را فقط روی همان درخواست توسعه به Origin Worker تنظیم می‌کند تا کنترل معمول Worker برقرار بماند. اعتبارسنجی Origin در Worker برای production تغییر نمی‌کند و درخواست cross-origin همچنان رد می‌شود. مسیر یکپارچهٔ `npm run dev` رابط buildشده و Worker را از یک مبدأ محلی اجرا می‌کند.

## فهرست تغییرات پیاده‌سازی‌شده

- فایل‌های تازهٔ runtime و Cloudflare: `wrangler.jsonc`، `client/public/_headers` و `server/src/services/brevo.ts`.
- موتور و پیکربندی فرم: `shared/form.ts`، `shared/project.ts` و `shared/projects/justice-lawyers.ts`؛ fixture حفظ فرم در `tests/fixtures/justice-lawyers.json` و آزمون‌های `tests/project-config.test.tsx` و `tests/vite-development.test.ts`.
- مستندات فعلی و تاریخی: `docs/deployment.md`، `docs/form-configuration.md`، `docs/legacy-smtp-render.md` و `docs/qa-smtp-before-migration.md`.
- فایل‌های frontend تغییرکرده: `client/index.html`، `client/src/App.tsx` و `client/src/components/QuestionField.tsx`.
- فایل‌های Worker و قرارداد مشترک تغییرکرده: `server/src/app.ts`، `server/src/index.ts`، `server/src/services/mail.ts`، `shared/questionnaire.ts` و `shared/validation.ts`.
- تست، build و پیکربندی تغییرکرده: `tests/production-smoke.mjs`، `tests/server.test.ts`، `package.json`، `package-lock.json`، `tsconfig.server.json`، `vite.config.ts` و `vitest.config.ts`.
- راهنماها و تنظیمات محرمانه تغییرکرده: `README.md`، `QA.md`، `PRODUCT.md`، `.env.example` و `.gitignore`.
- حذف‌شده: `render.yaml` که استقرار قبلی Render/SMTP را پیکربندی می‌کرد. مستندات SMTP/Render فقط برای سابقه نگه داشته شده‌اند و راهنمای استقرار فعلی نیستند.

این فهرست، تغییرات مهاجرت Workers/Brevo و جداسازی پیکربندی reusable را با هم پوشش می‌دهد؛ `client/src/` یا `shared/validation.ts` بدون تغییر نبوده‌اند و محتوای اصلی پروژه دیگر در `shared/questionnaire.ts` تعریف نمی‌شود.
