import { z } from 'zod';
import { allQuestions, isQuestionVisible, type ProjectConfig } from './form.js';
import { project } from './project.js';

export const normalizeDigits = (v: string) => v.replace(/[۰-۹٠-٩]/g, d => String(d.charCodeAt(0) - (d >= '۰' ? 1776 : 1632)));
export function createAnswersSchema(config: ProjectConfig) {
  const questions = allQuestions(config);
  const known = new Set(questions.map(q => q.id));
  return z.record(z.string(), z.union([z.string().trim().max(4000, 'حداکثر ۴۰۰۰ نویسه وارد کنید.'), z.array(z.string().max(200)).max(12)])).superRefine((answers, ctx) => {
    for (const key of Object.keys(answers)) if (!known.has(key)) ctx.addIssue({ code: 'custom', path: [key], message: 'فیلد نامعتبر است.' });
    for (const q of questions.filter(q => isQuestionVisible(q, answers))) {
      const value = answers[q.id];
      const error = (message: string) => ctx.addIssue({ code: 'custom', path: [q.id], message });
      if (q.type === 'checkbox') {
        if (q.required && (!Array.isArray(value) || value.length === 0)) error('حداقل یک گزینه را انتخاب کنید.');
        if (value !== undefined && (!Array.isArray(value) || value.some(v => !q.options?.includes(v)) || new Set(value).size !== value.length)) error('گزینه‌های معتبر را انتخاب کنید.');
        continue;
      }
      if (value !== undefined && typeof value !== 'string') { error('پاسخ معتبر وارد کنید.'); continue; }
      if (!value) { if (q.required) error(q.options ? 'یک گزینه را انتخاب کنید.' : 'تکمیل این فیلد الزامی است.'); continue; }
      if (q.options && !q.options.includes(value as string)) error('یک گزینهٔ معتبر انتخاب کنید.');
      if (q.type === 'email' && !z.email().safeParse(value).success) error('آدرس ایمیل معتبر وارد کنید.');
      if (q.type === 'tel') {
        const normalized = normalizeDigits(value as string);
        if (!/^\+?[0-9 ()-]{7,25}$/.test(normalized) || normalized.replace(/\D/g, '').length < 7 || normalized.replace(/\D/g, '').length > 15) error('شماره تماس معتبر وارد کنید.');
      }
    }
  });
}
export function createSubmissionSchema(config: ProjectConfig) {
  return z.object({
    answers: createAnswersSchema(config),
    confirmed: z.literal(true, { error: 'لطفاً صحت پاسخ‌ها را تأیید کنید.' }),
    website: z.string().max(200).default(''),
    submissionId: z.uuid(),
  }).strict();
}
export const answersSchema = createAnswersSchema(project);
export const submissionSchema = createSubmissionSchema(project);
