import type { Question, Answers } from '../../../shared/questionnaire';

export function QuestionField({ question: q, answers, error, onChange }: {
  question: Question; answers: Answers; error?: string; onChange: (id: string, value: string | string[]) => void;
}) {
  const label = <>{q.label}{q.required ? <span className="required" aria-label="الزامی"> *</span> : <span className="optional"> (اختیاری)</span>}</>;
  const errorId = `${q.id}-error`;
  return <div className={q.wide ? 'field wide' : 'field'} id={`field-${q.id}`}>
    {q.options ? <fieldset aria-invalid={!!error} aria-describedby={error ? errorId : undefined}>
      <legend>{label}</legend>
      <div className={`choices ${q.type === 'checkbox' ? 'multi' : ''}`}>
        {q.options.map((option, i) => {
          const value = answers[q.id];
          const checked = q.type === 'checkbox' ? Array.isArray(value) && value.includes(option) : value === option;
          return <label className={`choice ${checked ? 'selected' : ''}`} key={option}>
            <input id={`${q.id}-${i}`} type={q.type as 'radio' | 'checkbox'} name={q.id} value={option} checked={checked} required={q.type === 'radio' && q.required}
              onChange={() => onChange(q.id, q.type === 'checkbox' ? checked ? (value as string[]).filter(v => v !== option) : [...(Array.isArray(value) ? value : []), option] : option)} />
            <span>{option}</span>
          </label>;
        })}
      </div>
    </fieldset> : <>
      <label htmlFor={q.id}>{label}</label>
      {q.type === 'textarea' ? <textarea id={q.id} name={q.id} rows={3} maxLength={4000} value={(answers[q.id] as string) || ''} onChange={e => onChange(q.id, e.target.value)} required={q.required} aria-required={q.required} aria-invalid={!!error} aria-describedby={error ? errorId : undefined} />
        : <input id={q.id} name={q.id} type={q.type} dir={q.type === 'email' || q.type === 'tel' ? 'ltr' : undefined} maxLength={4000}
          autoComplete={({ company: 'organization', representative: 'name', role: 'organization-title', phone: 'tel', email: 'email', address: 'street-address' } as Record<string, string>)[q.id]}
          placeholder={q.placeholder} value={(answers[q.id] as string) || ''} onChange={e => onChange(q.id, e.target.value)} required={q.required} aria-required={q.required} aria-invalid={!!error} aria-describedby={error ? errorId : undefined} />}
    </>}
    {error && <p id={errorId} className="field-error">{error}</p>}
  </div>;
}
