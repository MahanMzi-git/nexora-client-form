import { useEffect, useRef, useState } from 'react';
import { sections, PROJECT, CONFIRMATION, SUCCESS, otherQuestion, hasOther, answerText, type Answers } from '../../shared/questionnaire';
import { answersSchema } from '../../shared/validation';
import { QuestionField } from './components/QuestionField';

const fa = (n: number) => new Intl.NumberFormat('fa-IR').format(n);
function Arrow() { return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6" /></svg>; }
function Brand() { return <a href="#" className="brand" aria-label="نکسورا، ابتدای صفحه" dir="ltr"><svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><path d="M6 26V6l20 20V6" /></svg><span>NEXORA</span></a>; }

export default function App() {
  const [answers, setAnswers] = useState<Answers>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [mode, setMode] = useState<'form' | 'review' | 'success'>('form');
  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState('');
  const [active, setActive] = useState(sections[0].id);
  const website = useRef<HTMLInputElement>(null);
  const submissionId = useRef(crypto.randomUUID());
  const busy = useRef(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const completed = sections.filter(s => s.questions.filter(q => q.required).every(q => !!answers[q.id]) && s.questions.some(q => answerText(answers[q.id]) !== 'پاسخ داده نشده')).length;

  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
    }, { rootMargin: '-100px 0px -65% 0px' });
    document.querySelectorAll('section.question-section').forEach(s => observer.observe(s));
    return () => observer.disconnect();
  }, [mode]);
  useEffect(() => { if (mode !== 'form') { titleRef.current?.focus(); window.scrollTo({ top: 0 }); } }, [mode]);
  function change(id: string, value: string | string[]) {
    setAnswers(old => { const next = { ...old, [id]: value }; if (id === 'goals' && !hasOther(next)) delete next.goals_other; return next; });
    setErrors(old => { const next = { ...old }; delete next[id]; return next; });
    setFailure(''); setConfirmed(false); submissionId.current = crypto.randomUUID();
  }
  function review() {
    const result = answersSchema.safeParse(answers);
    if (!result.success) {
      const next = Object.fromEntries(result.error.issues.map(i => [String(i.path[0]), i.message]));
      setErrors(next);
      const first = document.getElementById(`field-${String(result.error.issues[0].path[0])}`);
      first?.scrollIntoView({ behavior: 'instant', block: 'center' });
      first?.querySelector<HTMLElement>('input, textarea')?.focus({ preventScroll: true });
      return;
    }
    setAnswers(result.data); setErrors({}); setFailure(''); setMode('review');
  }
  function edit(section?: string) {
    setMode('form'); setConfirmed(false); setFailure('');
    requestAnimationFrame(() => { const element = document.getElementById(section || sections[0].id); element?.scrollIntoView({ block: 'start' }); element?.querySelector<HTMLElement>('input, textarea')?.focus({ preventScroll: true }); });
  }
  async function submit() {
    if (busy.current) return;
    if (!confirmed) { setFailure('لطفاً صحت پاسخ‌ها را تأیید کنید.'); document.getElementById('confirmation')?.focus(); return; }
    busy.current = true; setLoading(true); setFailure('');
    try {
      const response = await fetch('/api/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers, confirmed, website: website.current?.value || '', submissionId: submissionId.current }), signal: AbortSignal.timeout(60000) });
      const data = await response.json().catch(() => null);
      if (!response.ok || data?.ok !== true) throw new Error(data?.message || 'ارسال انجام نشد. لطفاً دوباره تلاش کنید.');
      setMode('success'); setAnswers({});
    } catch (e) { setFailure(e instanceof Error && e.name !== 'TypeError' && e.name !== 'TimeoutError' ? e.message : 'ارتباط با سرور برقرار نشد. پاسخ‌ها حفظ شده‌اند؛ اتصال اینترنت را بررسی و دوباره تلاش کنید.'); }
    finally { busy.current = false; setLoading(false); }
  }
  return <>
    <a className="skip-link" href="#main">رفتن به محتوای فرم</a>
    <header className="header"><div className="header-inner"><Brand /><span className="header-note">شناخت بهتر، شروع دقیق‌تر</span></div></header>
    <main id="main" className="page">
      <div className="intro">
        <h1 ref={titleRef} tabIndex={-1}>{mode === 'review' ? 'مرور و تأیید پاسخ‌ها' : mode === 'success' ? 'از همراهی شما سپاسگزاریم' : 'فرم نیازسنجی و تعیین امکانات وب‌سایت'}</h1>
        <p>{mode === 'form' ? 'لطفاً برای شناخت بهتر نیازها و انتظارات پروژه، سؤالات زیر را با دقت تکمیل کنید.' : mode === 'review' ? 'پاسخ‌ها را مرور کنید. برای اصلاح هر بخش، گزینهٔ ویرایش را انتخاب کنید.' : 'پاسخ‌های شما در اختیار تیم NEXORA قرار گرفت.'}</p>
        <div className="project"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M12 3v17M5 20h14M4 7h16M6 7l-3 7h6L6 7Zm12 0-3 7h6l-3-7Z" /></svg><span>{PROJECT}</span></div>
      </div>
      {mode === 'success' ? <div className="success-box" role="status"><svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true"><circle cx="24" cy="24" r="21" stroke="currentColor" strokeWidth="2" /><path d="m14 24 7 7 14-15" stroke="currentColor" strokeWidth="2" /></svg><h2>پاسخ‌ها با موفقیت ارسال شد</h2><p>{SUCCESS}</p></div> : <div className={`layout ${mode === 'review' ? 'review-layout' : ''}`}>
        {mode === 'form' && <aside className="sidebar"><nav aria-label="بخش‌های پرسش‌نامه"><p className="nav-title">بخش‌های پرسش‌نامه</p>{sections.map(s => <a key={s.id} href={`#${s.id}`} aria-current={active === s.id ? 'location' : undefined}>{s.title}<span aria-hidden="true" className="nav-dot" /></a>)}</nav><div className="progress-info"><span>{fa(completed)} از {fa(sections.length)} بخش تکمیل شده</span><progress value={completed} max={sections.length} aria-label="بخش‌های تکمیل‌شده" /><p>پاسخ‌ها تا زمانی که این صفحه باز است حفظ می‌شوند.</p></div></aside>}
        <form noValidate onSubmit={e => { e.preventDefault(); if (mode === 'form') review(); else void submit(); }} className="questionnaire" aria-busy={loading}>
          <div className="honeypot" aria-hidden="true"><label htmlFor="website">Website</label><input id="website" ref={website} name="website" tabIndex={-1} autoComplete="off" /></div>
          {mode === 'form' && <div className="form-note"><span>فیلدهای دارای <b className="required">*</b> الزامی هستند.</span><span>در انتخاب‌ها تردید دارید؟ «نیاز به مشاوره دارم» را انتخاب کنید.</span></div>}
          {mode === 'form' && Object.keys(errors).length > 0 && <div className="error-banner" role="alert">لطفاً {fa(Object.keys(errors).length)} پاسخ مشخص‌شده را تکمیل یا اصلاح کنید.</div>}
          {sections.map(s => <section key={s.id} id={s.id} className={`question-section ${s.id === 'pages' || s.id === 'extras' ? 'compact-section' : ''}`}>
            <div className="section-heading"><div><h2>{s.title}</h2>{mode === 'form' && <p>{s.description}</p>}</div>{mode === 'review' && <button type="button" className="text-button" onClick={() => edit(s.id)} disabled={loading}>ویرایش</button>}</div>
            {mode === 'form' ? <div className="fields grid grid-cols-1 md:grid-cols-2">{s.questions.map(q => <QuestionField key={q.id} question={q} answers={answers} error={errors[q.id]} onChange={change} />)}{s.id === 'priorities' && hasOther(answers) && <QuestionField question={otherQuestion} answers={answers} error={errors.goals_other} onChange={change} />}</div>
              : <dl className="review-answers">{[...s.questions, ...(s.id === 'priorities' && hasOther(answers) ? [otherQuestion] : [])].map(q => <div key={q.id}><dt>{q.label}</dt><dd dir="auto">{answerText(answers[q.id])}</dd></div>)}</dl>}
          </section>)}
          <div className="form-actions">
            {mode === 'review' && <label className="confirmation"><input id="confirmation" type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} disabled={loading} /><span>{CONFIRMATION}</span></label>}
            {failure && <p className="error-banner" role="alert">{failure}</p>}
            <div className="action-row"><div><h3>{mode === 'form' ? 'یک نگاه نهایی، پیش از ارسال' : 'آمادهٔ ارسال پاسخ‌ها هستید؟'}</h3><p>{mode === 'form' ? 'در صفحهٔ بعد می‌توانید تمام پاسخ‌ها را بررسی و ویرایش کنید.' : 'پس از تأیید، پاسخ‌ها برای تیم NEXORA ایمیل می‌شوند.'}</p></div><div className="buttons">{mode === 'review' && <button className="secondary-button" type="button" disabled={loading} onClick={() => edit()}>بازگشت به فرم</button>}<button className="primary-button" type="submit" disabled={loading}>{loading ? 'در حال ارسال پاسخ‌ها…' : mode === 'form' ? 'مرور و تأیید پاسخ‌ها' : 'ثبت و ارسال پاسخ‌ها'}{!loading && <Arrow />}</button></div></div>
          </div>
        </form>
      </div>}
    </main>
    <footer><span dir="ltr">NEXORA</span><p>طراحی و توسعهٔ راهکارهای دیجیتال</p><span>با دقت، برای شروعی روشن.</span></footer>
  </>;
}
