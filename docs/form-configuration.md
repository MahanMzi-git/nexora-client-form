# Reusing the NEXORA form for another project

One trusted project configuration is selected **at build time**. Browser and Worker import the same selection. This is still one form, one Worker, the existing `/api/submit` contract and no database. There is no project registry, tenant routing, project selection UI or client-supplied project ID.

## What was coupled before this change

| Location | Original coupling | Now |
| --- | --- | --- |
| `shared/questionnaire.ts` | Justice project name, legal questionnaire and special `goals_other` rule | Content lives in `shared/projects/justice-lawyers.ts`; compatibility exports reference the active project |
| `client/src/App.tsx` | Form title/introduction, `goals`/`priorities` IDs, `pages`/`extras` layout, consultation hint and legal symbol | Reads configured copy, field visibility and section layout; legal icon/hint are optional config |
| `QuestionField.tsx` | Autocomplete values selected by specific question IDs | Each field declares `autoComplete` |
| `shared/validation.ts` | One global question list and hardcoded conditional other-answer validation | Schema factories use any supplied `ProjectConfig` |
| `server/src/services/mail.ts` | Justice email subject, company/representative/phone/email IDs and special final section | Subject, project name, summary-field mappings and all sections come from configuration |
| `client/index.html` | Justice-specific description and document title | Vite replaces escaped metadata placeholders using the selected config, in development and build |
| Worker environment | Recipients in `MAIL_TO` | Already reusable; preserved as server-only settings rather than exposed in public project content |

## Files and responsibilities

- `shared/form.ts`: TypeScript definitions and shared visibility/answer helpers. Common NEXORA confirmation/success copy remains here.
- `shared/projects/justice-lawyers.ts`: All existing legal content; twelve sections, 59 base questions and the conditional other-goal question, in their original order.
- `shared/project.ts`: The single selection point; defaults to `justiceLawyers`.
- `shared/validation.ts`: `createAnswersSchema(config)` and `createSubmissionSchema(config)` plus default exports for the selected project. Existing size/length/type/email/phone rules remain.
- React `App`, review/edit, confirmation, retry, Worker security and Brevo transport stay shared. Neither validation nor mail rendering relies on legal question/section IDs.

## Add a future form

1. Add a **content/config file**, for example `shared/projects/example-client.ts`, exporting a typed object. No dependencies or engine code need to be copied:

   ```ts
   import type { ProjectConfig } from '../form.js';

   export const exampleClient: ProjectConfig = {
     id: 'example-client',
     projectName: 'پروژه نمونه',
     formTitle: 'فرم نیازسنجی پروژه نمونه',
     formDescription: 'نیازهای مجموعه را با ما در میان بگذارید.',
     documentTitle: 'نیازسنجی پروژه نمونه | NEXORA',
     documentDescription: 'فرم نیازسنجی پروژه نمونه',
     sections: [{
       id: 'brief', title: 'اطلاعات اولیه', description: 'مسئول و نیاز پروژه',
       questions: [
         { id: 'owner', label: 'نام مسئول', type: 'text', required: true, autoComplete: 'name' },
         { id: 'owner_email', label: 'ایمیل', type: 'email', required: true },
         { id: 'needs', label: 'نیازها', type: 'checkbox', options: ['فروشگاه', 'سایر موارد'] },
         {
           id: 'other_need', label: 'توضیح سایر نیازها', type: 'textarea', required: true,
           visibleWhen: { questionId: 'needs', includes: 'سایر موارد' },
         },
       ],
     }],
     email: {
       subject: 'پاسخ جدید نیازسنجی | پروژه نمونه',
       summaryFields: [{ questionId: 'owner', label: 'مسئول پروژه' }],
     },
   };
   ```

2. Change only the import/export in `shared/project.ts`:

   ```ts
   import { exampleClient } from './projects/example-client.js';
   export const project = exampleClient;
   ```

3. Configure that deployment's `MAIL_FROM`, `MAIL_TO` and `BREVO_API_KEY` using the existing secret procedure. Recipients are deliberately **not** part of the public TypeScript object or frontend bundle. For the current deployment, keep the existing two-recipient `MAIL_TO`. Future deployments can use different recipients without engine edits.
4. Run `npm run check`, `npm test`, `npm run build`, `npm run deploy:check`, `npm run test:production` and browser checks before publication. The current Justice-specific regression/browser tests intentionally assert Justice content; add equivalent project-specific fixtures/tests for a new default. They are not a product registry. The separate alternate-config test proves the shared renderer/schema/email/API work with different content.
5. Rebuild **both** client and Worker from the same checkout. Publish only after explicit owner approval. Each project uses the same existing architecture independently; this change does not provide concurrent project URLs in one deployment.

## Supported configuration and limits

- Field types: `text`, `email`, `tel`, `textarea`, `radio`, `checkbox`; `required`, `options`, `placeholder`, `wide`, and `autoComplete`. Required checkbox groups require at least one selected option. Existing Justice checkbox groups remain optional.
- Use unique, stable question/section IDs containing letters, digits, `_` or `-`. Do not use reserved object keys. Radio/checkbox options must be unique. Keep multi-select options within the existing 12-selection request cap; each option has a 200-character request limit. Other existing request limits (128KiB, text 4000 characters) are not configurable per client.
- `visibleWhen` supports a single equality/membership condition. Reference an always-visible selection field, placed before the dependent field; no chains, cycles, compound expressions or scripting. Hidden values are cleared in the UI when the controlling selection changes. Rendering, review and required validation share the same visibility helper. Email still lists **all** configured questions, including hidden/unanswered ones, as before.
- Use `layout: 'rows'` for the existing compact choice-row treatment; otherwise the current responsive form grid is used. CSS, RTL, typography and control semantics remain shared. `projectIcon: 'scales'` preserves the current legal symbol; omit it for another industry. `selectionHint` is optional and must match the project's available choices.
- Email `summaryFields` maps arbitrary configured question IDs to labels; there is no mandatory `company` or `representative` ID. Every question is included in the email regardless of whether it appears in the header summary.
- All project content is public, trusted source configuration, reviewed alongside code. Never put keys, passwords, private recipient lists or arbitrary HTML in it. Metadata and email bodies are HTML-escaped; API requests cannot override project config, sender or recipients.
- Adding new combinations/content using these controls requires configuration only. New field types, uploads, complex branching, different locales or simultaneous multi-project routing would require deliberate engine work; they are not silently claimed as supported.

## Preservation evidence

`tests/fixtures/justice-lawyers.json` was captured from the existing form **before** extraction. Tests compare every original section/question/option against it, not a newly generated expected list. Existing validation/API/Brevo tests continue to run. `tests/project-config.test.tsx` additionally renders both configurations with React, validates a second form with unrelated IDs and conditional rules, generates its complete safe email, and submits it through the shared Worker to a mocked Brevo endpoint. Browser tests exercise the default form's full review/edit/confirmation/failure/retry flow.

No deployment configuration, API payload field, secret scheme, authentication or storage was introduced by this refactor. Existing limitations of in-memory dedupe and Brevo acceptance versus inbox delivery still apply.
