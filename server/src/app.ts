import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { submissionSchema } from '../../shared/validation.js';
import { SUCCESS } from '../../shared/questionnaire.js';
import { renderMail, type Mailer, type MailConfig } from './services/mail.js';

type Entry = { fingerprint: string; sent: Set<string>; busy: boolean; updated: number };
export function createApp(mailer: Mailer, mailConfig: MailConfig, options: { rateMax?: number; staticDir?: string; trustProxy?: number } = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (options.trustProxy) app.set('trust proxy', options.trustProxy);
  app.use(helmet({ contentSecurityPolicy: { directives: { 'upgrade-insecure-requests': process.env.NODE_ENV === 'production' ? [] : null } } }));
  const entries = new Map<string, Entry>();
  app.get('/api/health', (_req, res) => { res.json({ ok: true }); });
  app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: options.rateMax ?? 20, standardHeaders: 'draft-8', legacyHeaders: false,
    handler: (_req, res) => { res.status(429).json({ message: 'تعداد تلاش‌ها بیش از حد مجاز است. ۱۵ دقیقه دیگر دوباره تلاش کنید.' }); } }));
  app.use('/api', express.json({ limit: '128kb' }));
  app.post('/api/submit', async (req, res) => {
    if (req.body?.website) { res.status(400).json({ message: 'ارسال فرم معتبر نیست.' }); return; }
    const parsed = submissionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'لطفاً پاسخ‌های مشخص‌شده را بررسی کنید.', errors: Object.fromEntries(parsed.error.issues.map(i => [i.path.at(-1), i.message])) }); return;
    }
    const { answers, submissionId } = parsed.data;
    const now = Date.now();
    for (const [key, entry] of entries) if (!entry.busy && now - entry.updated > 60 * 60 * 1000) entries.delete(key);
    const fingerprint = createHash('sha256').update(JSON.stringify(Object.entries(answers).sort(([a], [b]) => a.localeCompare(b)))).digest('hex');
    let entry = entries.get(submissionId);
    if (entry && entry.fingerprint !== fingerprint) { res.status(409).json({ message: 'پاسخ‌ها تغییر کرده‌اند. دوباره آن‌ها را مرور و ارسال کنید.' }); return; }
    if (entry?.busy) { res.status(409).json({ message: 'پاسخ‌ها در حال ارسال هستند. کمی صبر کنید.' }); return; }
    if (!entry) {
      if (entries.size >= 5000) { res.status(503).json({ message: 'سامانه موقتاً شلوغ است. چند دقیقه دیگر دوباره تلاش کنید.' }); return; }
      entry = { fingerprint, sent: new Set(), busy: false, updated: now }; entries.set(submissionId, entry);
    }
    const pending = mailConfig.recipients.filter(r => !entry.sent.has(r.toLowerCase()));
    if (!pending.length) { res.json({ ok: true, message: SUCCESS }); return; }
    entry.busy = true;
    try {
      const result = await mailer.sendMail({ from: mailConfig.from, to: pending, ...renderMail(answers) });
      for (const address of result.accepted) if (typeof address === 'string' && pending.some(r => r.toLowerCase() === address.toLowerCase())) entry.sent.add(address.toLowerCase());
      if (mailConfig.recipients.some(r => !entry!.sent.has(r.toLowerCase()))) {
        res.status(502).json({ message: 'ایمیل به همهٔ گیرندگان نرسید. پاسخ‌ها حفظ شده‌اند؛ لطفاً دوباره تلاش کنید.' }); return;
      }
      res.json({ ok: true, message: SUCCESS });
    } catch {
      // Never log payloads, raw SMTP errors, or credentials.
      console.error('SMTP delivery failed.');
      res.status(502).json({ message: 'ارسال ایمیل انجام نشد. پاسخ‌های شما حفظ شده‌اند؛ کمی بعد دوباره تلاش کنید.' });
    } finally { entry.busy = false; entry.updated = Date.now(); }
  });
  app.use('/api', (_req, res) => { res.status(404).json({ message: 'مسیر درخواست پیدا نشد.' }); });
  const staticDir = options.staticDir ?? path.resolve('dist/client');
  app.use(express.static(staticDir));
  app.get('/', (_req, res) => { res.sendFile(path.join(staticDir, 'index.html')); });
  app.use((err: { status?: number; type?: string }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = err.status === 413 ? 413 : err.status === 400 ? 400 : 500;
    res.status(status).json({ message: status === 413 ? 'حجم پاسخ‌ها بیش از حد مجاز است.' : status === 400 ? 'ساختار درخواست معتبر نیست.' : 'خطایی رخ داد. لطفاً دوباره تلاش کنید.' });
  });
  return app;
}
