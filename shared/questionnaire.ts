import { project } from './project.js';
export type { Answers, Question, Section } from './form.js';
export { CONFIRMATION, SUCCESS, answerText } from './form.js';

// Default-project convenience exports used by the existing UI and regression tests.
export const PROJECT = project.projectName;
export const sections = project.sections;
export const questions = sections.flatMap(s => s.questions).filter(q => !q.visibleWhen);
