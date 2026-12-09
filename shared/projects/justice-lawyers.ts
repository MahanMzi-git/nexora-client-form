import type { Question, Section, ProjectConfig } from '../form.js';

const yesNo = ['بله', 'خیر'];
const advice = [...yesNo, 'نیاز به مشاوره دارم'];
const radio = (id: string, label: string, options = advice): Question => ({ id, label, type: 'radio', options, required: true, wide: true });
const multi = (id: string, label: string, options: string[]): Question => ({ id, label, type: 'checkbox', options, wide: true });
export const sections: Section[] = [
  { id: 'organization', title: 'اطلاعات مجموعه', description: 'ابتدا با مجموعه و نمایندهٔ پروژه آشنا شویم.', questions: [
    { id: 'company', autoComplete: 'organization', label: 'نام مجموعه', type: 'text', required: true },
    { id: 'representative', autoComplete: 'name', label: 'نام و نام خانوادگی نماینده', type: 'text', required: true },
    { id: 'role', autoComplete: 'organization-title', label: 'سمت نماینده', type: 'text' },
    { id: 'phone', autoComplete: 'tel', label: 'شماره تماس', type: 'tel', required: true, placeholder: '0912 345 6789' },
    { id: 'email', autoComplete: 'email', label: 'ایمیل', type: 'email', required: true, placeholder: 'name@example.com' },
    { id: 'area', label: 'محدوده فعالیت مجموعه', type: 'text', placeholder: 'مثلاً تهران یا سراسر کشور' },
    { id: 'address', autoComplete: 'street-address', label: 'آدرس مجموعه', type: 'textarea', wide: true },
  ] },
  { id: 'pages', layout: 'rows', title: 'بخش‌های وب‌سایت', description: 'مشخص کنید کدام بخش‌ها در وب‌سایت شما حضور داشته باشند.', questions:
    ['صفحه اصلی', 'معرفی مجموعه', 'معرفی خدمات حقوقی', 'معرفی وکلا و کارشناسان', 'مقالات و مطالب آموزشی', 'اخبار و اطلاعیه‌ها', 'سؤالات متداول', 'نظرات مراجعان', 'اطلاعات تماس و نقشه'].map((label, i) => radio(`page_${i}`, label, ['می‌خواهم', 'نمی‌خواهم'])) },
  { id: 'services', title: 'خدمات حقوقی', description: 'نحوهٔ معرفی خدمات و اطلاعات هر خدمت را مشخص کنید.', questions: [
    radio('service_page', 'آیا برای هر خدمت حقوقی صفحه اختصاصی نیاز دارید؟', yesNo),
    multi('service_info', 'چه اطلاعاتی برای هر خدمت نمایش داده شود؟', ['توضیحات خدمت', 'مراحل انجام کار', 'مدارک موردنیاز', 'هزینه یا تعرفه', 'سؤالات متداول', 'امکان ثبت درخواست']),
    radio('service_edit', 'آیا می‌خواهید خودتان خدمات را در آینده اضافه یا ویرایش کنید؟'),
  ] },
  { id: 'requests', title: 'ثبت درخواست و مشاوره آنلاین', description: 'مسیر دریافت درخواست و ارتباط با مراجعان را تعریف کنید.', questions: [
    radio('online_request', 'آیا کاربران باید بتوانند از طریق سایت درخواست ثبت کنند؟'),
    multi('request_types', 'چه نوع درخواست‌هایی؟', ['درخواست مشاوره', 'درخواست تماس', 'درخواست پیگیری امور حقوقی', 'رزرو وقت ملاقات']),
    radio('request_tracking', 'آیا کاربران باید بتوانند وضعیت درخواست خود را آنلاین پیگیری کنند؟'),
    radio('tracking_code', 'آیا برای هر درخواست کد پیگیری لازم است؟', yesNo),
    multi('user_info', 'چه اطلاعاتی از کاربر دریافت شود؟', ['نام و نام خانوادگی', 'شماره تماس', 'ایمیل', 'موضوع درخواست', 'توضیحات درخواست']),
    radio('documents', 'آیا ارسال مدارک حقوقی توسط کاربران لازم است؟'),
    radio('verification', 'آیا تأیید شماره تماس یا ایمیل لازم است؟', ['پیامک', 'ایمیل', 'نیازی نیست', 'نیاز به مشاوره دارم']),
  ] },
  { id: 'management', title: 'مدیریت درخواست‌ها', description: 'دسترسی‌ها و روش رسیدگی به درخواست‌ها را تعیین کنید.', questions: [
    radio('managers', 'درخواست‌ها توسط چه کسانی مدیریت شوند؟', ['فقط یک مدیر', 'چند کارمند یا وکیل با دسترسی‌های متفاوت', 'فعلاً پنل مدیریت لازم نیست', 'نیاز به مشاوره دارم']),
    radio('staff_access', 'آیا هر کارمند باید فقط درخواست‌های مربوط به خودش را ببیند؟'),
    radio('status_change', 'آیا تغییر وضعیت درخواست‌ها لازم است؟', yesNo),
    radio('internal_notes', 'آیا یادداشت داخلی برای هر درخواست لازم است؟', yesNo),
    radio('status_sms', 'آیا ارسال پیامک به کاربران درباره وضعیت درخواست لازم است؟', yesNo),
  ] },
  { id: 'contact', title: 'راه‌های ارتباطی', description: 'می‌توانید چند راه ارتباطی را انتخاب کنید.', questions: [
    multi('channels', 'از چه راه‌هایی با مراجعان در ارتباط باشید؟', ['تماس تلفنی', 'واتساپ', 'تلگرام', 'ایمیل', 'فرم تماس', 'درخواست تماس مجدد', 'چت آنلاین', 'نقشه و آدرس']),
  ] },
  { id: 'design', title: 'طراحی ظاهری', description: 'سلیقهٔ بصری و دارایی‌های آمادهٔ مجموعه را بشناسیم.', questions: [
    radio('style', 'سبک طراحی موردنظر', ['رسمی و کلاسیک', 'مدرن و مینیمال', 'لوکس و حرفه‌ای', 'ساده و خلوت', 'انتخاب سبک توسط NEXORA']),
    radio('brand_color', 'آیا رنگ سازمانی مشخصی دارید؟', yesNo),
    radio('logo', 'آیا لوگوی مجموعه آماده است؟', yesNo),
    radio('inspiration', 'آیا نمونه سایتی برای الهام دارید؟', yesNo),
    radio('photos', 'آیا تصاویر واقعی مجموعه یا اعضا در اختیار دارید؟', yesNo),
  ] },
  { id: 'content', title: 'مدیریت محتوا', description: 'بخش‌هایی را انتخاب کنید که پس از تحویل به‌روزرسانی می‌کنید.', questions: [
    radio('content_edit', 'آیا می‌خواهید پس از تحویل سایت، محتوای آن را خودتان ویرایش کنید؟'),
    multi('editable', 'کدام بخش‌ها باید قابل ویرایش باشند؟', ['خدمات', 'مقالات و اخبار', 'اطلاعات و معرفی اعضا', 'اطلاعات تماس', 'تصاویر', 'تمام موارد']),
  ] },
  { id: 'extras', layout: 'rows', title: 'امکانات تکمیلی', description: 'نیازهای امروز و برنامه‌های آیندهٔ وب‌سایت را از هم مشخص کنید.', questions:
    ['حساب کاربری مراجعان', 'پنل اختصاصی موکل', 'پنل اختصاصی وکلا', 'تبادل فایل و مدارک', 'پرداخت آنلاین', 'مدیریت پرونده‌های حقوقی', 'چند شعبه', 'وب‌سایت چندزبانه', 'نسخه یا اپلیکیشن موبایل'].map((label, i) => radio(`extra_${i}`, label, ['موردنیاز است', 'موردنیاز نیست', 'برای آینده'])) },
  { id: 'security', title: 'امنیت و محرمانگی', description: 'انتظارات مجموعه دربارهٔ حفاظت از اطلاعات مراجعان را بیان کنید.', questions: [
    radio('confidential', 'آیا اطلاعات و مدارک کاربران محرمانه محسوب می‌شوند؟'),
    radio('visibility', 'چه کسانی مجاز به مشاهده اطلاعات درخواست‌ها باشند؟', ['فقط مدیر', 'مدیر و کارمندان مجاز', 'وکیل یا مسئول مربوط به هر درخواست', 'نیاز به مشاوره دارم']),
    radio('terms', 'آیا برای استفاده از فرم‌ها، تأیید شرایط و قوانین لازم است؟'),
  ] },
  { id: 'current', title: 'وب‌سایت فعلی', description: 'وضعیت دامنه، میزبانی و محتوای موجود را مشخص کنید.', questions: [
    radio('domain', 'آیا دامنه فعلی باید حفظ شود؟', ['بله', 'خیر', 'دامنه نداریم']),
    radio('hosting', 'آیا هاست فعلی دارید؟', ['بله', 'خیر', 'اطلاع ندارم']),
    radio('preserve_content', 'آیا آدرس صفحات و محتوای فعلی باید حفظ شوند؟', ['بله', 'خیر', 'نیاز به بررسی دارد']),
    radio('credentials', 'آیا اطلاعات ورود یا دسترسی سایت فعلی در اختیار شماست؟', yesNo),
  ] },
  { id: 'priorities', title: 'اولویت‌ها و توضیحات نهایی', description: 'آنچه برای موفقیت پروژه اهمیت بیشتری دارد، با ما در میان بگذارید.', questions: [
    multi('goals', 'مهم‌ترین هدف شما از بازطراحی سایت چیست؟', ['معرفی حرفه‌ای مجموعه', 'جذب مشتری و مراجعه‌کننده', 'دریافت درخواست آنلاین', 'مدیریت درخواست‌های حقوقی', 'توسعه خدمات آنلاین', 'سایر موارد']),
    { id: 'expected', label: 'مهم‌ترین قابلیت مورد انتظار شما چیست؟', type: 'textarea', required: true, wide: true },
    { id: 'unwanted', label: 'آیا قابلیت یا بخشی وجود دارد که اصلاً نمی‌خواهید در سایت باشد؟', type: 'textarea', wide: true },
    { id: 'notes', label: 'توضیحات تکمیلی', type: 'textarea', wide: true },
    { id: 'goals_other', label: 'سایر اهداف موردنظر', type: 'text', required: true, wide: true, visibleWhen: { questionId: 'goals', includes: 'سایر موارد' } },
  ] },
];

export const justiceLawyers: ProjectConfig = {
  id: 'justice-lawyers',
  projectName: 'سامانه حقوقی عدالت‌ورزان کوروش',
  formTitle: 'فرم نیازسنجی و تعیین امکانات وب‌سایت',
  formDescription: 'لطفاً برای شناخت بهتر نیازها و انتظارات پروژه، سؤالات زیر را با دقت تکمیل کنید.',
  documentTitle: 'فرم نیازسنجی وب‌سایت | NEXORA',
  documentDescription: 'فرم نیازسنجی وب‌سایت سامانه حقوقی عدالت‌ورزان کوروش، تهیه‌شده توسط NEXORA',
  selectionHint: 'در انتخاب‌ها تردید دارید؟ «نیاز به مشاوره دارم» را انتخاب کنید.',
  projectIcon: 'scales',
  sections,
  email: {
    subject: 'پاسخ جدید فرم نیازسنجی | عدالت‌ورزان کوروش',
    summaryFields: [
      { questionId: 'company', label: 'نام مجموعه' },
      { questionId: 'representative', label: 'نماینده' },
      { questionId: 'phone', label: 'شماره تماس' },
      { questionId: 'email', label: 'ایمیل' },
    ],
  },
};
