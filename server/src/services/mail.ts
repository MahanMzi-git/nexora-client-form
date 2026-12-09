import { z } from 'zod';
import { answerText, type Answers } from '../../../shared/form.js';
import { project } from '../../../shared/project.js';
import type { ProjectConfig } from '../../../shared/form.js';

export type MailConfig = { from: string; recipients: string[] };
export function loadMailConfig(env: { BREVO_API_KEY?: string; MAIL_FROM?: string; MAIL_TO?: string }) {
  const schema = z.object({
    BREVO_API_KEY: z.string().trim().min(1).max(512).regex(/^[!-~]+$/),
    MAIL_FROM: z.email().max(254), MAIL_TO: z.string().min(1).max(8192),
  });
  const result = schema.safeParse(env);
  if (!result.success) throw new Error(`تنظیمات ایمیل نامعتبر است: ${[...new Set(result.error.issues.map(i => i.path[0]))].join(', ')}`);
  const e = result.data;
  const addresses = e.MAIL_TO.split(',').map(v => v.trim().toLowerCase());
  if (addresses.some(v => !z.email().max(254).safeParse(v).success)) throw new Error('MAIL_TO باید شامل آدرس‌های ایمیل معتبر با جداکنندهٔ کاما باشد.');
  const recipients = [...new Set(addresses)];
  if (recipients.length > 20) throw new Error('حداکثر ۲۰ گیرنده قابل تنظیم است.');
  return { apiKey: e.BREVO_API_KEY, from: e.MAIL_FROM, recipients };
}
export const escapeHtml = (v: string) => v.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export function renderMail(answers: Answers, date = new Date(), config: ProjectConfig = project) {
  const stamp = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'full', timeStyle: 'long', timeZone: 'Asia/Tehran' }).format(date);
  const summary = config.email.summaryFields.map(field => `${field.label}: ${answerText(answers[field.questionId])}`).join('\n');
  const heading = `پاسخ جدید فرم نیازسنجی\n${config.projectName}\n${summary}\nزمان ثبت (تهران): ${stamp}`;
  // Include all configured questions, even hidden/unanswered optional ones.
  const groups = config.sections;
  const text = heading + '\n\n' + groups.map(s => s.title + '\n' + s.questions.map(q => `${q.label}\n${answerText(answers[q.id])}`).join('\n\n')).join('\n\n────────────\n\n');
  const html = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"></head><body style="margin:0;background:#f3f5f8;color:#142d4e;font-family:Tahoma,Arial,sans-serif;line-height:1.9"><div style="max-width:720px;margin:24px auto;background:white;padding:32px"><div dir="ltr" style="font-weight:bold;font-size:24px">NEXORA</div><h1 style="font-size:22px">پاسخ جدید فرم نیازسنجی</h1><p style="white-space:pre-wrap">${escapeHtml(heading)}</p>${groups.map(s => `<h2 style="font-size:18px;background:#edf2f7;padding:12px">${escapeHtml(s.title)}</h2><table role="presentation" style="width:100%;border-collapse:collapse">${s.questions.map(q => `<tr><td style="padding:12px 0;border-bottom:1px solid #e1e7ed"><strong>${escapeHtml(q.label)}</strong><div style="color:#33465c;white-space:pre-wrap;overflow-wrap:anywhere">${escapeHtml(answerText(answers[q.id]))}</div></td></tr>`).join('')}</table>`).join('')}<p>ارسال‌شده از فرم نیازسنجی NEXORA</p></div></body></html>`;
  return { subject: config.email.subject, text, html };
}
