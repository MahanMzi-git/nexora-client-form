import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../client/src/App';
import { project } from '../shared/project';
import { justiceLawyers } from '../shared/projects/justice-lawyers';
import { allQuestions, clearHiddenAnswers, visibleQuestions, type ProjectConfig, type Answers } from '../shared/form';
import { createAnswersSchema } from '../shared/validation';
import { renderMail } from '../server/src/services/mail';
import { createWorker, type Env } from '../server/src/app';
import original from './fixtures/justice-lawyers.json';

// Deliberately different identifiers/sections: proves the engine has no dependency
// on company, goals, priorities, pages or extras from the default questionnaire.
const alternate: ProjectConfig = {
  id: 'configuration-test', projectName: 'پروژه آزمایشی دیگر',
  formTitle: 'پرسش‌نامه پروژه دیگر', formDescription: 'شرح پروژه دیگر',
  documentTitle: 'پروژه دیگر | NEXORA', documentDescription: 'معرفی فرم دیگر',
  email: { subject: 'نیازهای پروژه دیگر', summaryFields: [{ questionId: 'contact_person', label: 'مسئول پروژه' }] },
  sections: [
    { id: 'brief', title: 'شرح نیاز', description: 'نیاز پروژه', questions: [
      { id: 'contact_person', label: 'نام مسئول', type: 'text', required: true, autoComplete: 'name' },
      { id: 'contact_mail', label: 'ایمیل مسئول', type: 'email', required: true },
      { id: 'features', label: 'قابلیت‌ها', type: 'checkbox', options: ['فروشگاه', 'توضیح دیگر'], required: true },
      { id: 'feature_detail', label: 'توضیح قابلیت', type: 'textarea', required: true, visibleWhen: { questionId: 'features', includes: 'توضیح دیگر' } },
    ] },
    { id: 'preferences', title: 'ترجیحات', description: 'ترجیحات اجرا', layout: 'rows', questions: [
      { id: 'timing', label: 'زمان اجرا', type: 'radio', options: ['اکنون', 'آینده'], required: true },
      { id: 'free_note', label: 'یادداشت اختیاری', type: 'textarea' },
    ] },
  ],
};
const answers: Answers = { contact_person: 'نماینده <script>alert(1)</script>', contact_mail: 'owner@example.com', features: ['فروشگاه'], timing: 'اکنون' };

describe('project configuration separation', () => {
  it('loads Justice Lawyers by default with every original section, question, label and option unchanged', () => {
    expect(project).toBe(justiceLawyers);
    expect(project.projectName).toBe(original.projectName);
    expect(project.sections).toHaveLength(12);
    const stripQuestion = ({ autoComplete: _auto, visibleWhen: _when, ...q }: ReturnType<typeof allQuestions>[number]) => q;
    const originalSections = project.sections.map(({ layout: _layout, ...s }) => ({ ...s, questions: s.questions.filter(q => !q.visibleWhen).map(stripQuestion) }));
    expect(originalSections).toEqual(original.sections);
    expect(allQuestions(project)).toHaveLength(60);
    expect(stripQuestion(allQuestions(project).find(q => q.visibleWhen)!)).toEqual(original.otherQuestion);
    expect(new Set(allQuestions(project).map(q => q.id)).size).toBe(60);
    expect(project.formTitle).toBe('فرم نیازسنجی و تعیین امکانات وب‌سایت');
    expect(project.email.subject).toBe('پاسخ جدید فرم نیازسنجی | عدالت‌ورزان کوروش');
  });
  it('renders the existing form from configuration, retaining headings, controls, autocomplete and row layout', () => {
    const html = renderToStaticMarkup(<App />);
    expect(html).toContain(project.projectName);
    expect(html).toContain(project.formTitle);
    for (const s of original.sections) expect(html).toContain(s.title);
    expect(html).toContain('id="pages" class="question-section compact-section"');
    expect(html).toContain('autoComplete="organization"');
    expect(html).not.toContain('id="goals_other"');
  });
  it('renders a differently named form and fields with exactly the same React engine', () => {
    const html = renderToStaticMarkup(<App config={alternate} />);
    expect(html).toContain(alternate.formTitle); expect(html).toContain(alternate.formDescription);
    expect(html).toContain(alternate.projectName);
    expect(html).toContain('name="contact_person"'); expect(html).toContain('name="timing"');
    expect(html).toContain('id="preferences" class="question-section compact-section"');
    expect(html).not.toContain(project.projectName); expect(html).not.toContain('name="company"');
  });
  it('uses configuration-driven required/conditional fields, choices, emails and unknown-field rejection', () => {
    const schema = createAnswersSchema(alternate);
    expect(schema.safeParse(answers).success).toBe(true);
    for (const invalid of [{ contact_person: '' }, { contact_mail: 'invalid' }, { features: [] }, { features: ['توضیح دیگر'] }, { timing: 'invalid' }, { company: 'not configured' }]) {
      expect(schema.safeParse({ ...answers, ...invalid }).success).toBe(false);
    }
    expect(schema.safeParse({ ...answers, features: ['توضیح دیگر'], feature_detail: 'توضیح' }).success).toBe(true);
    expect(createAnswersSchema(project).safeParse(answers).success).toBe(false);
  });
  it('shares conditional visibility/cleanup between rendering, validation and review without project-specific IDs', () => {
    const section = alternate.sections[0];
    expect(visibleQuestions(section, answers).some(q => q.id === 'feature_detail')).toBe(false);
    const expanded = { ...answers, features: ['توضیح دیگر'], feature_detail: 'جزئیات' };
    expect(visibleQuestions(section, expanded).some(q => q.id === 'feature_detail')).toBe(true);
    expect(clearHiddenAnswers(alternate, { ...expanded, features: ['فروشگاه'] })).not.toHaveProperty('feature_detail');
    expect(clearHiddenAnswers(alternate, expanded)).toEqual(expanded);
  });
  it('renders all alternative questions and configured summary/subject without Justice-specific text or unsafe HTML', () => {
    const mail = renderMail(answers, new Date('2026-12-07T10:00:00Z'), alternate);
    expect(mail.subject).toBe(alternate.email.subject);
    expect(mail.text).toContain('مسئول پروژه: نماینده');
    expect(mail.text).toContain(alternate.projectName); expect(mail.text).not.toContain(project.projectName);
    for (const s of alternate.sections) expect(mail.text).toContain(s.title);
    for (const q of allQuestions(alternate)) { expect(mail.text).toContain(q.label); expect(mail.html).toContain(q.label); }
    expect(mail.text).toContain('پاسخ داده نشده'); expect(mail.html).not.toContain('<script>'); expect(mail.html).toContain('&lt;script&gt;');
  });
  it('runs the unchanged secure API and Brevo delivery with an alternative config and server-only recipients', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ messageId: '<test@example.com>' }, { status: 201 }));
    const worker = createWorker(fetcher, Date.now, alternate);
    const env = { BREVO_API_KEY: 'test-only-key', MAIL_FROM: 'forms@example.com', MAIL_TO: 'team@example.com', SUBMISSION_LIMITER: { limit: async () => ({ success: true }) } } as unknown as Env;
    const payload = { answers, confirmed: true, website: '', submissionId: crypto.randomUUID() };
    const makeRequest = (body: unknown) => new Request('https://form.example/api/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    expect((await worker.fetch(makeRequest(payload), env)).status).toBe(200);
    const sent = JSON.parse(fetcher.mock.calls[0][1]!.body as string);
    expect(sent.subject).toBe(alternate.email.subject); expect(sent.to).toEqual([{ email: 'team@example.com' }]);
    expect(sent.textContent).toContain(alternate.projectName);
    expect((await worker.fetch(makeRequest({ ...payload, projectId: 'justice-lawyers' }), env)).status).toBe(400);
    expect((await worker.fetch(makeRequest({ ...payload, to: 'attacker@example.com' }), env)).status).toBe(400);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
