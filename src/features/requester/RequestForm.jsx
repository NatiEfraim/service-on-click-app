'use client';

import { clearRepeat, peekRepeat, repeatValues } from './repeatRequest';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { DatePicker } from '@/components/ui/DateRangePicker';
import { EmptyState, ErrorNotice, FormError, Loading, Notice } from '@/components/ui/Feedback';
import { Fold } from '@/components/ui/Fold';
import { Icon } from '@/components/ui/Icon';
import { TimePicker } from '@/components/ui/TimePicker';
import { requesterApi } from '@/lib/api/endpoints';
import { DocumentModal, useDocumentPopup } from '@/components/ui/DocumentModal';
import { useFitToWindow } from '@/lib/useFitToWindow';
import { prefersReducedMotion } from '@/lib/motion';
import { ChoiceField } from './ChoiceField';
import { MultiChoiceField } from './MultiChoiceField';
import { RankSelect } from './RankSelect';
import { ATTACH_ACCEPT, autofillValue, cleanInput, fetchForm, inputRuleOf, MAX_FILE_BYTES, MAX_FILES, shownFields, submitRequest, todayIso } from './requesterData';
import { markSeen } from './seen';
import { REQUESTER_KEY } from './useRequester';
import { TypePicture } from '@/components/booking/TypePicture';
import { fieldError, flatten, spanOf } from './requestFormFields';
import { FadeIn } from '@/components/ui/FadeIn';
import { SmoothSize } from '@/components/ui/SmoothSize';
import { RequestSummary } from './RequestSummary';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'];

const LOOKUP_DELAY_MS = 500;
const PERSONAL_NUMBER = /^\d{5,9}$/;

const RANK_MISSING_MESSAGE = 'דרגה לא התקבלה מהוותיקן - נא להזין ידנית';

export function RequestForm({ found, onHome, onDone }) {
  const { topic, group, type } = found;
  // "order again": the earlier request's values, read once when the form opens and filled in when the fresh form arrives
  const [repeatFrom] = useState(() => peekRepeat(type.id));
  // a repeat always loads the form fresh, so the carried values match its current fields; otherwise the cache is fine
  const form = useQuery({
    queryKey: [...REQUESTER_KEY, 'form', type.id],
    queryFn: ({ signal }) => fetchForm(type.id, signal),
    ...(repeatFrom ? { staleTime: 0, refetchOnMount: 'always' } : { staleTime: 5 * 60_000 }),
  });
  const allFields = flatten(form.data?.fields ?? []);
  const allowsFiles = form.data?.allowsFiles !== false;
  const filesRequired = allowsFiles && form.data?.attachmentsRequired === true;
  const attachmentsNote = form.data?.attachmentsNote ?? [];
  const attachmentsTemplateUrl = form.data?.attachmentsTemplateUrl ?? null;
  const [values, setValues] = useState({});
  // "summary before send": a valid form first shows a read-only review; sending happens from there
  const [reviewing, setReviewing] = useState(false);
  const focusTarget = useRef(null);
  const reviewSince = useRef(0);
  const [repeated, setRepeated] = useState(null);
  if (repeatFrom && repeated === null && form.data && form.isFetchedAfterMount && !form.isFetching && !form.isError) {
    const copied = repeatValues(allFields, repeatFrom);
    setRepeated(Object.keys(copied).length > 0);
    setValues((current) => ({ ...copied, ...current }));
  }
  useEffect(() => () => clearRepeat(), []);
  const fields = shownFields(allFields, values);
  const [typed, setTyped] = useState({});
  const [touched, setTouched] = useState(false);
  const [files, setFiles] = useState([]);
  const [fileNote, setFileNote] = useState('');
  const [serverErrors, setServerErrors] = useState({});
  const [locked, setLocked] = useState(() => new Set());
  const [helpSeen, setHelpSeen] = useState(() => new Set());
  const picker = useRef(null);
  const card = useRef(null);
  useFitToWindow(card, 320);
  const client = useQueryClient();
  const columns = fields.some((field) => field.colSpan > 1) ? 4 : 2;

  const lookupField = fields.find((field) => field.lookupSource === 'person') ?? null;
  const [lookup, setLookup] = useState({ state: 'idle', message: '' });
  const lookedUp = useRef('');
  const lookupVersion = useRef(0);
  const submitting = useRef(false);
  useEffect(() => () => { lookupVersion.current += 1; }, []);
  const lookupValue = lookupField ? String(values[lookupField.id] ?? '').trim() : '';
  const rankField = fields.find((field) => field.autofillKey === 'rank') ?? null;
  const [rankMissing, setRankMissing] = useState(false);

  const [filesAllowedBefore, setFilesAllowedBefore] = useState(allowsFiles);
  if (filesAllowedBefore !== allowsFiles) {
    setFilesAllowedBefore(allowsFiles);
    if (!allowsFiles) {
      setFiles([]);
      setFileNote('');
    }
  }

  const runLookup = async (personalNumber) => {
    if (!lookupField || !PERSONAL_NUMBER.test(personalNumber) || personalNumber === lookedUp.current) return;
    const version = ++lookupVersion.current;
    lookedUp.current = personalNumber;
    setLookup({ state: 'busy', message: 'מאתר פרטים…' });
    try {
      const data = await requesterApi.personLookup(type.id, personalNumber);
      if (version !== lookupVersion.current) return;
      if (data?.found && data.person) {
        const filled = fields
          .map((field) => ({ field, value: field.autofillKey ? autofillValue(field, data.person[field.autofillKey]) : null }))
          .filter((entry) => entry.value !== null);
        setValues((previous) => ({ ...previous, ...Object.fromEntries(filled.map(({ field, value }) => [field.id, value])) }));
        const lockedNow = filled.filter(({ field }) => field.autofillLocked).map(({ field }) => field.id);
        setLocked(new Set(lockedNow));
        setLookup({ state: 'found', message: '' });
        const rank = data.person.rank;
        setRankMissing(fields.some((field) => field.autofillKey === 'rank') && (rank === null || rank === undefined || rank === ''));
      } else {
        setLocked(new Set());
        setRankMissing(false);
        setLookup({ state: 'none', message: data?.message || 'לא נמצאו פרטים עבור המספר האישי שהוזן' });
      }
    } catch (error) {
      if (version !== lookupVersion.current) return;
      lookedUp.current = '';
      setLocked(new Set());
      setRankMissing(false);
      setLookup({ state: 'error', message: error?.message || 'שירות איתור הפרטים אינו זמין כעת, ניתן להזין את הפרטים ידנית' });
    }
  };
  useEffect(() => {
    if (!lookupField || !PERSONAL_NUMBER.test(lookupValue)) return undefined;
    const timer = window.setTimeout(() => void runLookup(lookupValue), LOOKUP_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [lookupValue]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = useMutation({
    mutationFn: () => submitRequest(type.id, Object.fromEntries(fields.map((field) => [field.id, values[field.id]])), allowsFiles ? files : [], typed),
    onSuccess: (booking) => {
      if (booking?.uuid) markSeen([{ id: booking.uuid, statusId: booking.status_id ?? booking.status?.id }]);
      void client.invalidateQueries({ queryKey: REQUESTER_KEY });
      onDone({ serial: booking?.serial_number ?? '', uuid: booking?.uuid ?? '' });
    },
    onError: (error) => {
      submitting.current = false;
      setReviewing(false);
      setTouched(true);
      const byField = {};
      for (const [key, messages] of Object.entries(error?.fieldErrors ?? {})) {
        const match = /^(?:option_)?values\.(\d+)/.exec(key);
        if (match) byField[match[1]] = messages[0];
        else if (key.startsWith('files')) byField.files = messages[0];
      }
      setServerErrors(byField);
    },
  });

  const errors = Object.fromEntries(fields.map((field) => [field.id, fieldError(field, values[field.id], typed[field.id])]));
  const filesMissing = filesRequired && files.length === 0 ? 'יש לצרף לפחות קובץ אחד' : '';
  const valid = fields.every((field) => !errors[field.id]) && !filesMissing;
  const set = (id, value) => {
    setValues((previous) => {
      if (previous[id] === value) return previous;
      const next = { ...previous, [id]: value };
      const changed = allFields.find((field) => field.id === id);
      for (const field of allFields) {
        if (changed && field.optionsSource && field.dependsOn?.field === changed.fieldName) delete next[field.id];
      }
      return next;
    });
    setServerErrors((previous) => {
      if (!previous[id]) return previous;
      const next = { ...previous };
      delete next[id];
      return next;
    });
    if (lookupField && id === lookupField.id) {
      lookupVersion.current += 1;
      lookedUp.current = '';
      setValues((previous) => Object.fromEntries(Object.entries(previous).filter(([key]) => !allFields.some((field) => String(field.id) === key && field.autofillKey && field.id !== id))));
      setLookup({ state: 'idle', message: '' });
      setLocked(new Set());
      setRankMissing(false);
    }
    if (rankField && id === rankField.id && String(value ?? '').trim() !== '') setRankMissing(false);
  };
  const guidelines = useDocumentPopup();
  const formTemplate = useDocumentPopup();
  const [helpFieldId, setHelpFieldId] = useState(null);
  const openHelp = (field) => {
    setHelpSeen((previous) => new Set(previous).add(field.id));
    setHelpFieldId(field.id);
    guidelines.show(field.helpUrl).catch((error) => {
      setServerErrors((previous) => ({ ...previous, [field.id]: error?.message || 'לא ניתן לפתוח את ההנחיות כעת.' }));
    });
  };

  const addFiles = (list) => {
    const picked = Array.from(list ?? []);
    const notes = [];
    let good = picked.filter((file) => ALLOWED_TYPES.includes(file.type));
    if (good.length < picked.length) notes.push('ניתן לצרף תמונות (jpg, png, gif, webp) או PDF בלבד.');
    const small = good.filter((file) => file.size <= MAX_FILE_BYTES);
    if (small.length < good.length) notes.push('גודל קובץ מרבי הוא 10MB.');
    good = small;
    setFiles((previous) => {
      const fresh = good.filter((file) => !previous.some((other) => other.name === file.name && other.size === file.size));
      const room = Math.max(0, MAX_FILES - previous.length);
      if (fresh.length > room) notes.push(`ניתן לצרף עד ${MAX_FILES} קבצים.`);
      return [...previous, ...fresh.slice(0, room)];
    });
    setFileNote(notes.join(' '));
    setServerErrors((previous) => ({ ...previous, files: undefined }));
  };

  const [attempts, setAttempts] = useState(0);
  const submit = (event) => {
    event.preventDefault();
    setTouched(true);
    setAttempts((count) => count + 1);
    if (reviewing) {
      // a double click / double Enter on "המשך לסיכום" must not fall through into sending
      if (event.timeStamp - reviewSince.current < 400) return;
      confirmSend();
      return;
    }
    if (lookup.state === 'busy') return;
    if (valid && form.isSuccess && fields.length) {
      reviewSince.current = event.timeStamp;
      setReviewing(true);
    }
  };
  const confirmSend = () => {
    if (!valid || !form.isSuccess || !fields.length || submitting.current) return;
    submitting.current = true;
    send.mutate();
  };
  const editAt = (focusId) => {
    if (send.isPending) return;
    focusTarget.current = focusId;
    setReviewing(false);
  };
  // back from the summary: focus the section's first field (or the first focusable thing inside its wrapper)
  useEffect(() => {
    if (reviewing) return;
    const target = focusTarget.current;
    focusTarget.current = null;
    if (!target) return;
    const el = document.getElementById(target);
    const wrapper = el?.closest('.field') ?? document.querySelector(`[data-focus-id="${target}"]`);
    const focusable = el && !el.disabled && el.tabIndex >= 0 ? el : wrapper?.querySelector('input:not([disabled]):not([hidden]), button:not([disabled]), textarea:not([disabled]), [tabindex="0"]');
    (wrapper ?? el)?.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    focusable?.focus({ preventScroll: true });
  }, [reviewing]);
  // Escape in the summary goes back to editing (unless a dialog above it took the key)
  useEffect(() => {
    if (!reviewing) return undefined;
    const onKey = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented || send.isPending || document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      setReviewing(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reviewing, send.isPending]);

  const head = (
    <>
      <button type="button" className="btn sm ghost back" disabled={send.isPending} onClick={onHome}>
        <Icon name="right" />
        חזרה לדף הבית
      </button>
      <nav className="rq-crumbs" aria-label="מיקום">
        <button type="button" className="rq-link" disabled={send.isPending} onClick={onHome}>דף הבית</button>
        <span aria-hidden>›</span>
        <span>{topic.name}</span>
        <span aria-hidden>›</span>
        <span>{group.name}</span>
        <span aria-hidden>›</span>
        <b aria-current="page">{type.name}</b>
      </nav>
    </>
  );

  return (
    <form className="rq-form" onSubmit={submit} noValidate>
      {head}
      <Notice show={repeated === true}>נפתחה קריאה חדשה מפרטי הקריאה הקודמת. יש לבדוק את הפרטים ולמלא מחדש תאריכים, בחירות וקבצים לפני השליחה.</Notice>
      <section ref={card} className="card fit-card rq-form-card">
        <div className="rq-form-head">
          <span className="ic"><TypePicture typeId={type.id} src={type.img} /></span>
          <div>
            <h1>{type.name}</h1>
            {type.description ? <p className="muted">{type.description}</p> : null}
          </div>
        </div>
        {form.isPending ? (
          <div className="card-body"><Loading rows={6} /></div>
        ) : form.isError ? (
          <div className="card-body"><ErrorNotice error={form.error} title="לא ניתן לטעון את הטופס." onRetry={() => void form.refetch()} /></div>
        ) : !fields.length ? (
          <EmptyState title="לטופס זה אין שדות ביחידה שלך">לא ניתן לפתוח בו קריאה כרגע. פנו למנהל המערכת.</EmptyState>
        ) : (
          <>
            <div className="fit-fill scroll-y rq-form-scroll">
            <SmoothSize>
            <FadeIn key={reviewing ? 'review' : 'form'}>
            {reviewing ? (
              <RequestSummary
                type={type}
                fields={fields}
                values={values}
                typed={typed}
                files={allowsFiles ? files : []}
                allowsFiles={allowsFiles}
                locked={locked}
                busy={send.isPending}
                onEdit={editAt}
              />
            ) : (
            <div className="rq-fields" data-flash={attempts % 2} style={{ '--rq-cols': columns }}>
              {/* eslint-disable-next-line react-hooks/refs -- false positive: lookedUp is read only in the onChange/onBlur handlers */}
              {fields.map((field) => {
                const error = serverErrors[field.id] || (touched ? errors[field.id] : '');
                const isLookup = lookupField !== null && field.id === lookupField.id;
                const isLocked = locked.has(field.id);
                const needsHelp = field.kind === 'declaration' && field.helpUrl !== null && !helpSeen.has(field.id);
                const rule = inputRuleOf(field.fieldName);
                const lengthCap = rule?.max ?? (field.inputType !== 'number' ? field.rules.max ?? undefined : undefined);
                const today = todayIso();
                const props = {
                  id: `rq-${field.id}`,
                  value: values[field.id] ?? '',
                  onChange: (event) => set(field.id, cleanInput(rule, event.target.value)),
                  'aria-invalid': error ? true : undefined,
                  'aria-required': field.required || undefined,
                  dir: field.ltr ? 'ltr' : undefined,
                  ...(isLookup ? { onBlur: (event) => void runLookup(event.target.value.trim()), inputMode: 'numeric', autoComplete: 'off' } : {}),
                  ...(lengthCap ? { maxLength: lengthCap } : {}),
                  ...(rule?.digits ? { inputMode: 'numeric' } : {}),
                  ...(rule?.digits || rule?.ltr ? { dir: 'ltr' } : {}),
                  ...(isLocked ? { disabled: true } : {}),
                };
                return (
                  <div
                    key={field.id}
                    className={`field${field.depth ? ' sub' : ''}${isLocked ? ' rq-locked' : ''}`}
                    style={{ gridColumn: `span ${spanOf(field, columns)}`, ...(field.depth ? { paddingInlineStart: field.depth * 18 } : {}) }}
                  >
                    <label htmlFor={props.id} id={`${props.id}-label`}>
                      {field.label}
                      {field.required ? <span className="req" aria-hidden> *</span> : null}
                      {isLocked ? <span className="rq-sap">נתון נגזר מהמערכת SAP</span> : null}
                      {field.helpUrl ? (
                        <a
                          className="rq-help"
                          href={field.helpUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(event) => { event.preventDefault(); openHelp(field); }}
                        >
                          <Icon name="file" />
                          להנחיות
                        </a>
                      ) : null}
                    </label>
                    {field.kind === 'declaration' ? (
                      <Checkbox
                        className={`rq-declare${needsHelp ? ' waiting' : ''}`}
                        tip={needsHelp ? 'יש לפתוח את ההנחיות לפני האישור' : undefined}
                        id={props.id}
                        checked={values[field.id] === '1'}
                        disabled={needsHelp}
                        onChange={(event) => set(field.id, event.target.checked ? '1' : '')}
                        aria-invalid={Boolean(error) || undefined}
                      >
                        מאשר/ת
                      </Checkbox>
                    ) : field.kind === 'textarea' ? (
                      <>
                        <textarea className="input" rows={4} {...props} />
                        {lengthCap ? <span className="rq-count" aria-hidden>{String(values[field.id] ?? '').length} / {lengthCap}</span> : null}
                      </>
                    ) : field.kind === 'multi' ? (
                      <MultiChoiceField
                        id={props.id}
                        labelId={`${props.id}-label`}
                        field={field}
                        value={values[field.id] ?? []}
                        onChange={(value) => set(field.id, value)}
                        invalid={Boolean(error)}
                        disabled={isLocked}
                      />
                    ) : field.kind === 'select' ? (
                      <ChoiceField
                        id={props.id}
                        field={field}
                        value={values[field.id] ?? ''}
                        typed={typed[field.id] ?? ''}
                        invalid={Boolean(error)}
                        disabled={isLocked}
                        onChange={(value) => set(field.id, value)}
                        onTyped={(value) => setTyped((previous) => ({ ...previous, [field.id]: value }))}
                      />
                    ) : field.autofillKey === 'rank' && !isLocked ? (
                      <RankSelect id={props.id} value={values[field.id] ?? ''} onChange={(name) => set(field.id, name)} aria-invalid={props['aria-invalid']} aria-required={props['aria-required']} aria-labelledby={`${props.id}-label`} />
                    ) : field.inputType === 'date' ? (
                      <DatePicker
                        value={values[field.id] ?? ''}
                        onChange={(day) => set(field.id, day ?? '')}
                        label={field.label}
                        min={rule?.notBefore === 'today' ? today : undefined}
                        max={rule?.notAfter === 'today' ? today : undefined}
                      />
                    ) : field.inputType === 'time' ? (
                      <TimePicker value={values[field.id] ?? ''} onChange={(time) => set(field.id, time ?? '')} label={field.label} invalid={Boolean(error)} />
                    ) : (
                      <input className="input" type={field.inputType} {...props} />
                    )}
                    {field.hint ? <span className="rq-hint">{field.hint}</span> : null}
                    {needsHelp ? <span className="rq-hint">יש לפתוח את ההנחיות (הקישור ליד הכותרת) לפני סימון ההצהרה.</span> : null}
                    <Fold show={Boolean(error)}>
                      <span className="rq-err">{error}</span>
                    </Fold>
                    <Fold show={isLookup && lookup.state !== 'idle' && lookup.state !== 'found'}>
                      <span className={`rq-lookup ${lookup.state}`} aria-live="polite">{lookup.message}</span>
                    </Fold>
                    <Fold show={field.autofillKey === 'rank' && rankMissing}>
                      <span className="rq-lookup none" aria-live="polite">{RANK_MISSING_MESSAGE}</span>
                    </Fold>
                  </div>
                );
              })}
              {allowsFiles ? (
                <div className="field wide" data-focus-id="rq-files">
                  <span className="label">
                    קבצים מצורפים
                    {filesRequired ? <span className="req" aria-hidden> *</span> : null}
                  </span>
                  {attachmentsNote.length ? (
                    <ul className="rq-hint rq-note">
                      {attachmentsNote.map((line) => <li key={line}>{line}</li>)}
                    </ul>
                  ) : null}
                  {attachmentsTemplateUrl ? (
                    <div>
                      <Button
                        size="sm"
                        icon="download"
                        onClick={() => formTemplate.show(attachmentsTemplateUrl).catch(() => setFileNote('לא ניתן לפתוח את הטופס להורדה כעת.'))}
                      >
                        הורדת הטופס למילוי
                      </Button>
                    </div>
                  ) : null}
                  <div
                    className="rq-drop"
                    aria-invalid={touched && filesMissing ? true : undefined}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => { event.preventDefault(); addFiles(event.dataTransfer.files); }}
                  >
                    <Button size="sm" icon="clip" onClick={() => picker.current?.click()} disabled={files.length >= MAX_FILES}>צירוף קבצים</Button>
                    <span className="small muted">תמונות או PDF, עד {MAX_FILES} קבצים, עד 10MB כל אחד {filesRequired ? '(חובה)' : '(לא חובה)'}</span>
                    <input ref={picker} type="file" hidden multiple accept={ATTACH_ACCEPT} onChange={(event) => { addFiles(event.target.files); event.target.value = ''; }} />
                  </div>
                  {serverErrors.files || fileNote || (touched && filesMissing) ? (
                    <span className="rq-err">{serverErrors.files || fileNote || filesMissing}</span>
                  ) : null}
                  {files.length ? (
                    <ul className="rq-files">
                      {files.map((file) => (
                        <li key={`${file.name}-${file.size}`}>
                          <Icon name={file.type === 'application/pdf' ? 'file' : 'image'} />
                          <span>{file.name}</span>
                          <button type="button" aria-label={`הסרת ${file.name}`} onClick={() => setFiles((previous) => previous.filter((other) => other !== file))}>
                            <Icon name="x" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
            </div>
            )}
            </FadeIn>
            </SmoothSize>
            </div>
            <FormError>{send.isError && !reviewing ? send.error?.message ?? 'שליחת הקריאה נכשלה.' : ''}</FormError>
            <div className="rq-actions">
              {reviewing ? (
                <>
                  <Button key="send" type="submit" className="rq-send" icon="check" loading={send.isPending}>שלח בקשה</Button>
                  <Button key="back" variant="ghost" icon="right" onClick={() => editAt(null)} disabled={send.isPending}>חזרה לעריכה</Button>
                  <span className="grow" />
                  <span className="small muted">יש לעבור על הפרטים לפני השליחה</span>
                </>
              ) : (
                <>
                  <Button key="review" type="submit" className="rq-send" icon="check" disabled={lookup.state === 'busy'}>המשך לסיכום</Button>
                  <Button key="cancel" variant="ghost" onClick={onHome}>ביטול</Button>
                  <span className="grow" />
                  <span className="small muted">שדות המסומנים ב-* הם חובה</span>
                </>
              )}
            </div>
          </>
        )}
      </section>
      <DocumentModal
        popup={guidelines}
        title="הנחיות ביטחון המידע"
        onApprove={helpFieldId ? () => set(helpFieldId, '1') : undefined}
      />
      <DocumentModal popup={formTemplate} title="הטופס למילוי" />
    </form>
  );
}
