export type Answers = Record<string, string | string[]>;
export type Question = {
  id: string; label: string; type: 'text' | 'email' | 'tel' | 'textarea' | 'radio' | 'checkbox';
  options?: string[]; required?: boolean; wide?: boolean; placeholder?: string; autoComplete?: string;
  visibleWhen?: { questionId: string; includes: string };
};
export type Section = {
  id: string; title: string; description: string; questions: Question[]; layout?: 'rows';
};
export type ProjectConfig = {
  id: string;
  projectName: string;
  formTitle: string;
  formDescription: string;
  documentTitle: string;
  documentDescription: string;
  selectionHint?: string;
  projectIcon?: 'scales';
  sections: Section[];
  email: { subject: string; summaryFields: { questionId: string; label: string }[] };
};

export const allQuestions = (project: ProjectConfig) => project.sections.flatMap(s => s.questions);
export function isQuestionVisible(question: Question, answers: Answers) {
  if (!question.visibleWhen) return true;
  const value = answers[question.visibleWhen.questionId];
  return Array.isArray(value) ? value.includes(question.visibleWhen.includes) : value === question.visibleWhen.includes;
}
export const visibleQuestions = (section: Section, answers: Answers) => section.questions.filter(q => isQuestionVisible(q, answers));
export function clearHiddenAnswers(project: ProjectConfig, answers: Answers): Answers {
  const next = { ...answers };
  for (const q of allQuestions(project)) if (!isQuestionVisible(q, next)) delete next[q.id];
  return next;
}

export const CONFIRMATION = 'اطلاعات واردشده را بررسی کرده‌ام و تأیید می‌کنم که پاسخ‌ها بیانگر نیازها و انتظارات فعلی مجموعه هستند.';
export const SUCCESS = 'پاسخ‌های شما با موفقیت ارسال شد. از وقتی که برای تکمیل فرم اختصاص دادید سپاسگزاریم.';
export function answerText(value: string | string[] | undefined) { return (Array.isArray(value) ? value.join('، ') : value?.trim()) || 'پاسخ داده نشده'; }
