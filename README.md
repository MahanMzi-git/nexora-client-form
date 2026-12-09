# NEXORA — فرم نیازسنجی وب‌سایت

فرم عمومی فارسی و راست‌به‌چپ برای **سامانه حقوقی عدالت‌ورزان کوروش**: دوازده بخش، مرور و ویرایش، تأیید نهایی و ارسال کامل پاسخ‌ها به تیم NEXORA. بدون حساب کاربری، پایگاه داده، SMTP یا ذخیرهٔ پاسخ در مرورگر.

## معماری فعلی

```text
مرورگر ── HTTPS ── Cloudflare Workers
                    ├── Static Assets: React / Vite / Vazirmatn محلی
                    └── POST /api/submit
                         ├── Zod، محدودیت حجم، honeypot، rate limit
                         └── HTTPS → Brevo Transactional Email API
                                      → گیرندگان MAIL_TO
```

رابط و API یک دامنه دارند. Static Assets بدون اجرای کد Worker ارائه می‌شوند؛ فقط `/api` و `/api/*` ابتدا به Worker می‌روند. چون برنامه مسیر فرانت‌اند دیگری ندارد، مسیرهای ناشناخته 404 هستند و API هرگز به HTML صفحه برنمی‌گردد. نیازی به دامنهٔ سفارشی، دیتابیس، KV، Durable Objects یا طرح پولی نیست. محدودیت سهمیه‌ها در ادامه توضیح داده شده است.

## ساختار

```text
client/src/                    رابط موجود، بدون تغییر طراحی یا سؤال‌ها
client/public/_headers         هدرهای امنیتی فایل‌های استاتیک
server/src/index.ts            ورودی Worker
server/src/app.ts              API، validation، rate limit و dedupe
server/src/services/mail.ts    قالب کامل HTML/متنی و اعتبارسنجی تنظیمات
server/src/services/brevo.ts   فراخوانی HTTPS به Brevo
shared/projects/justice-lawyers.ts پیکربندی محتوای پروژهٔ پیش‌فرض
shared/project.ts              انتخاب یک پروژه برای frontend و Worker
shared/form.ts                 انواع و منطق مشترک فرم
shared/validation.ts           ساخت اعتبارسنجی از پیکربندی
tests/server.test.ts           تست‌های API و Brevo با mock
tests/production-smoke.mjs     اجرای محلی workerd و Static Assets
tests/browser/form.spec.ts     تست‌های رابط موجود
docs/deployment.md             مراحل دقیق حساب‌ها، secrets و انتشار
docs/form-configuration.md     افزودن پروژه‌های آینده فقط با پیکربندی
docs/legacy-smtp-render.md     راهنمای تاریخی نسخهٔ قبلی؛ استفاده نشود
docs/qa-smtp-before-migration.md گزارش تاریخی تست نسخهٔ قبلی
wrangler.jsonc                 پیکربندی Cloudflare
.env.example                   فقط سه placeholder خالی
QA.md                          نتایج واقعی بررسی نسخهٔ فعلی
```

Express، Nodemailer، Helmet، express-rate-limit و وابستگی‌های خاص Node حذف شده‌اند؛ هدرهای امنیتی و محدودسازی با امکانات Worker جایگزین شده‌اند. `render.yaml` پولی حذف شده است. تاریخچهٔ Git و مستندات مفید نسخهٔ قبلی حفظ شده‌اند.

## استفاده برای پروژه‌های آینده

فرم عدالت‌ورزان همچنان پیش‌فرض است. نام پروژه، عنوان/توضیح فرم، metadata صفحه، تمام بخش‌ها و سؤال‌ها، شرط نمایش سؤال، چیدمان بخش‌ها و subject/خلاصهٔ ایمیل در پیکربندی آن قرار دارند. برای پروژهٔ بعدی یک فایل `ProjectConfig` در `shared/projects` اضافه کنید، انتخاب `shared/project.ts` را تغییر دهید و `MAIL_TO` همان استقرار را تنظیم کنید. موتور React، review/edit، اعتبارسنجی، Worker و Brevo بازنویسی نمی‌شوند. هر build فقط یک پروژه دارد؛ انتخاب پروژه توسط کلاینت یا سامانهٔ چندمستاجری اضافه نشده است. [راهنمای کامل و نمونهٔ پیکربندی](docs/form-configuration.md).

## نصب و اجرای محلی

Node.js 22.12 یا بالاتر (پیشنهاد: 24) و npm لازم است:

```powershell
npm ci
Copy-Item .env.example .dev.vars
```

مقادیر را **فقط در فایل نادیده‌گرفته‌شدهٔ `.dev.vars`** وارد کنید:

```dotenv
BREVO_API_KEY=your-brevo-api-key
MAIL_FROM=your-verified-sender@example.com
MAIL_TO=mahan.mizani@gmail.com,nexora.imennet.v@gmail.com
```

`.env.example` عمداً مقادیر واقعی ندارد. Wrangler در توسعه `.dev.vars` را می‌خواند. از `.env` قدیمی SMTP استفاده نکنید؛ در صورت باقی‌ماندن روی رایانه، آن را با فایل‌های جدید جایگزین یا طبق نیاز خود پاک کنید. این مهاجرت فایل خصوصی شما را تغییر نمی‌دهد. هیچ secret را با پیشوند `VITE_` تعریف نکنید.

```sh
npm run dev
```

برنامه و API در `http://127.0.0.1:8787` روی runtime محلی workerd اجرا می‌شوند؛ بدون کلید معتبر، صفحه قابل استفاده است اما ارسال موفق نمی‌شود. `npm run dev` ابتدا build می‌کند؛ بعد از تغییر رابط دوباره build کنید. برای HMR می‌توانید `npm run dev:client` را جداگانه اجرا کنید؛ proxy مسیر API به پورت 8787 تنظیم شده است. مسیر اصلی بررسی یکپارچه همان پورت 8787 است. HTTP فقط برای loopback محلی مجاز است؛ ارتباط تولید و ارتباط Brevo از HTTPS استفاده می‌کنند.

## بررسی‌ها

```sh
npm run check
npm test
npm run build
npm run deploy:check
npm run test:production
npx playwright install chromium
npm run test:ui
```

`deploy:check` فقط bundle و dry run محلی می‌سازد؛ چیزی منتشر نمی‌کند. `test:production` workerd محلی، Static Assets، API، limiter و bundle مرورگر را بررسی می‌کند؛ ایمیل نمی‌فرستد. پاسخ‌های Brevo در تست‌های خودکار mock هستند. برای Edge نصب‌شده در PowerShell: `$env:PLAYWRIGHT_CHANNEL='msedge'; npm run test:ui`.

نتیجهٔ ثبت‌شدهٔ تست‌ها و موارد آزمایش‌نشده در [QA.md](QA.md) است. برای آزمون دستی ارسال محلی، از اطلاعات غیرحساس استفاده کنید؛ فرم واقعاً درخواست Brevo را اجرا می‌کند و از سهمیه می‌کاهد.

## تنظیم و استقرار

مراحل حساب Cloudflare، حساب Brevo، تأیید sender، API key، secrets، دامنهٔ رایگان و تست دریافت واقعی در [راهنمای استقرار](docs/deployment.md) آمده است. **این مهاجرت push یا deploy نمی‌کند.** فقط پس از اجازهٔ صریح مالک اجرا شود:

```sh
npx wrangler login
npx wrangler secret put BREVO_API_KEY
npx wrangler secret put MAIL_FROM
npx wrangler secret put MAIL_TO
npm run deploy
```

هر `secret put` مقدار را امن و تعاملی می‌پرسد؛ کلید را در خط فرمان، فایل tracked یا گفتگو قرار ندهید. در اولین پروژه، اگر secret put پیشنهاد ساخت Worker می‌دهد فقط Worker رایگان هم‌نام را ایجاد کنید؛ هیچ پیشنهاد ارتقا به Paid را نپذیرید. مسیر دقیق جایگزین Dashboard در راهنمای استقرار وجود دارد. برنامه از bindingهای `BREVO_API_KEY`، `MAIL_FROM` و `MAIL_TO` استفاده می‌کند؛ هر سه می‌توانند از نوع secret باشند. `MAIL_FROM` باید sender تأییدشدهٔ Brevo باشد.

برای افزودن همکار فقط مقدار `MAIL_TO` را به فهرست comma-separated جدید تغییر دهید؛ حداکثر ۲۰ آدرس معتبر، بدون آیتم خالی، آدرس‌های تکراری حذف می‌شوند. هیچ تغییر سورس لازم نیست. آدرس‌های گیرنده در منطق تجاری hardcode نشده‌اند؛ کلاینت نمی‌تواند sender یا گیرنده دلخواه بفرستد.

## سهمیهٔ رایگان و محدودیت‌ها

بررسی مستندات رسمی در ۷ دسامبر ۲۰۲۶:

- [Cloudflare Workers Free](https://developers.cloudflare.com/workers/platform/pricing/): روزانه ۱۰۰٬۰۰۰ درخواست Worker و ۱۰ میلی‌ثانیه CPU برای هر invocation. انتظار شبکه CPU محسوب نمی‌شود؛ اجرای واقعی روی حساب Free و CPU metrics قبل از تولید باید بررسی شود. درخواست‌های مستقیم Static Assets طبق [مستندات asset billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) رایگان‌اند و سهمیهٔ invocation Worker را مصرف نمی‌کنند. این به معنای نامحدود بودن API این برنامه نیست.
- [Brevo Free](https://www.brevo.com/pricing/): تا ۳۰۰ ایمیل در روز پس از تأیید حساب برای ارسال، و دسترسی به Transactional API. با دو گیرنده، سقف نظری برنامه **۱۵۰ ارسال کامل در روز** است، در صورتی که هیچ ارسال دیگری از حساب انجام نشود. هر گیرندهٔ اضافه، خطا/تلاش مجددی که ایمیل ایجاد کند یا استفادهٔ دیگر حساب از این ظرفیت کم می‌کند. سقف واقعی حساب و تاریخ بازنشانی را در Brevo بررسی کنید.
- هیچ اشتراک پولی، اعتبار آزمایشی، CAPTCHA پولی یا دامنهٔ خریداری‌شده‌ای در معماری اجباری نیست. امکان استفاده از sender در حساب واقعی به تأیید Brevo و سیاست sender/domain آن حساب بستگی دارد؛ دریافت ایمیل نهایی یا ثبات همیشگی طرح رایگان تضمین نمی‌شود. ارتقا یا خرید خودکار انجام نمی‌شود.

### امنیت و ارسال

- همان قرارداد `POST /api/submit` با `{ answers, confirmed, website, submissionId }` و پاسخ `{ ok: true, message }` حفظ شده است. پاسخ موفق فقط پس از **HTTP 201 همراه messageId معتبر** از Brevo برمی‌گردد؛ این پذیرش درخواست است، نه تضمین رسیدن به inbox تمام گیرندگان.
- ایمیل شامل نام پروژه، مجموعه، نماینده، تماس، زمان تهران، تمام ۱۲ بخش و تمام سؤال‌هاست؛ اختیاری خالی «پاسخ داده نشده» نمایش داده می‌شود. ورودی برای HTML encode می‌شود. محتوای پاسخ در header ایمیل استفاده نمی‌شود.
- حداکثر بدنهٔ درخواست 128KiB است؛ تعداد بایت‌ها هنگام خواندن stream کنترل می‌شود، حتی بدون Content-Length معتبر. محدودیت متن هر پاسخ ۴۰۰۰ نویسه و تمام قواعد Zod قبلی حفظ شده‌اند.
- limiter بومی Cloudflare روی submit: ۵ درخواست در ۶۰ ثانیه به‌ازای IP و location؛ [تقریبی و محلی به هر location](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) است و سقف سراسری روزانه نیست. honeypot، JSON-only و بررسی Origin نیز وجود دارند. CORS بین‌دامنه فعال نشده؛ Origin متفاوت و cross-site رد می‌شوند. درخواست بدون Origin برای ابزارهای same-origin/API مجاز است؛ این endpoint احراز هویت ندارد و این کنترل‌ها ضدربات کامل نیستند.
- شناسه، hash پاسخ و وضعیت پذیرش حداکثر ۳۰ دقیقه و ۱۰۰۰ رکورد در حافظهٔ هر isolate نگهداری می‌شوند؛ متن پاسخ cache نمی‌شود. تکرار هم‌زمان در همان isolate مسدود می‌شود و success قبلاً تأییدشده بدون ایمیل دوم برمی‌گردد.
- همان UUID در `headers.idempotencyKey` بدنهٔ JSON Brevo قرار می‌گیرد. [Brevo کلید را ۳۰ دقیقه نگه می‌دارد](https://developers.brevo.com/docs/heterogenous-versions-batch-emails). پس از timeout یا جابه‌جایی isolate ممکن است پاسخ `duplicate_parameter` دریافت شود؛ برنامه آن را موفقیت فرض نمی‌کند و خطای قابل‌فهم برای بررسی با NEXORA می‌دهد. بعد از انقضای این بازه، restart یا تغییر پاسخ‌ها/شناسه، exactly-once تضمین نمی‌شود. پاسخ نامشخص را با بررسی لاگ Transactional در Brevo پیگیری کنید؛ برای رفع آن بی‌دلیل شناسه یا پاسخ را تغییر ندهید.
- در خطا پاسخ‌ها در صفحه باقی می‌مانند و retry همان شناسه را نگه می‌دارد. بستن یا refresh صفحه پاسخ‌ها را از بین می‌برد. localStorage/sessionStorage استفاده نمی‌شوند.
- هیچ پاسخ کامل، API key یا خطای خام Brevo لاگ نمی‌شود. observability خود Worker غیرفعال است؛ داده‌ها طبیعتاً برای ارسال در اختیار Brevo قرار می‌گیرند و سیاست نگهداری/logهای Brevo باید در حساب بررسی شود.
