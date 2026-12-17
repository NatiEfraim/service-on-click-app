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
import { RequestFiles } from './RequestFiles';
import { useRequestDraft } from './useRequestDraft';
import { useRequestExit } from './useRequestExit';
import { useRequestFiles } from './useRequestFiles';
import { ChoiceField } from './ChoiceField';
import { MultiChoiceField } from './MultiChoiceField';
import { NameSelect } from './NameSelect';
import { RankSelect } from './RankSelect';
import { cleanInput, fetchForm, fillFromPerson, formShape, inputRuleOf, shownFields, submitRequest, todayIso, VATICAN_DEPARTMENTS, VATICAN_UNITS } from './requesterData';
import { markSeen } from './seen';
import { REQUESTER_KEY } from './useRequester';
import { TypePicture } from '@/components/booking/TypePicture';
import { fieldError, flatten, spanOf } from './requestFormFields';
import { FadeIn } from '@/components/ui/FadeIn';
import { SmoothSize } from '@/components/ui/SmoothSize';
import { RequestSummary, TicketTear } from './RequestSummary';

const LOOKUP_DELAY_MS = 500;
const PERSONAL_NUMBER = /^\d{5,9}$/;

/** What to say under a field that the person was found without; nothing for a field that needs no explaining. */
function missingNote(field) {
  if (field.autofillKey === 'rank') return 'דרגה לא התקבלה מהוותיקן - נא להזין ידנית';
  if (field.optionsSource === VATICAN_UNITS) return 'יחידה לא התקבלה מהוותיקן - נא לבחור יחידה';
  if (field.optionsSource === VATICAN_DEPARTMENTS) return 'לא התקבלה מהוותיקן מחלקה מתאימה - נא להשלים ידנית';
  return '';
}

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
  const shape = formShape(allFields);
  const allowsFiles = form.data?.allowsFiles !== false;
  const filesRequired = allowsFiles && form.data?.attachmentsRequired === true;
  const attachmentsNote = form.data?.attachmentsNote ?? [];
  const attachmentsTemplateUrl = form.data?.attachmentsTemplateUrl ?? null;
  const client = useQueryClient();
  // what was filled in before a refresh or leaving the form; "order again" starts from the earlier request instead
  const { draft, save, discard } = useRequestDraft(type.id, Boolean(repeatFrom));
  const [values, setValues] = useState(() => draft?.values ?? {});
  // "summary before send": a valid form first shows a read-only review; sending happens from there
  const [reviewing, setReviewing] = useState(false);
  const reviewSince = useRef(0);
  const [repeated, setRepeated] = useState(null);
  if (repeatFrom && repeated === null && form.data && form.isFetchedAfterMount && !form.isFetching && !form.isError) {
    const copied = repeatValues(allFields, repeatFrom);
    setRepeated(Object.keys(copied).length > 0);
    setValues((current) => ({ ...copied, ...current }));
  }
  useEffect(() => () => clearRepeat(), []);
  const fields = shownFields(allFields, values);
  const [typed, setTyped] = useState(() => draft?.typed ?? {});
  const [touched, setTouched] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [locked, setLocked] = useState(() => new Set(draft?.locked));
  const [helpSeen, setHelpSeen] = useState(() => new Set());
  const card = useRef(null);
  useFitToWindow(card, 320);
  const columns = fields.some((field) => field.colSpan > 1) ? 4 : 2;

  const lookupField = fields.find((field) => field.lookupSource === 'person') ?? null;
  const [lookup, setLookup] = useState(() => draft?.lookup ?? { state: 'idle', message: '' });
  // a restored number was already looked up: looking again would overwrite what was corrected by hand
  const lookedUp = useRef(draft?.lookedUp ?? '');
  const lookupVersion = useRef(0);
  const submitting = useRef(false);
  useEffect(() => () => { lookupVersion.current += 1; }, []);
  const lookupValue = lookupField ? String(values[lookupField.id] ?? '').trim() : '';
  // ids of the fields the person was found without (missingNote)
  const [missing, setMissing] = useState(() => draft?.missing ?? []);

  // unsent input, for the draft's "files were attached" and for asking before leaving
  const [edited, setEdited] = useState(false);
  const attachments = useRequestFiles(allowsFiles, () => {
    setEdited(true);
    setServerErrors((previous) => ({ ...previous, files: undefined }));
  });
  const { files } = attachments;
  useEffect(() => {
    const answered = lookup.state === 'found' || lookup.state === 'none';
    save({
      values,
      typed,
      locked: [...locked],
      missing,
      lookup: answered ? lookup : null,
      lookedUp: answered ? lookedUp.current : '',
      hadFiles: files.length > 0 || Boolean(draft?.hadFiles),
      shape: shape || draft?.shape,
    });
  }, [save, draft, values, typed, locked, missing, lookup, files, shape]);
  const { leave, cancel } = useRequestExit({ dirty: edited || files.length > 0 || Boolean(draft), onExit: onHome, discard });

  const runLookup = async (personalNumber) => {
    if (!lookupField || !PERSONAL_NUMBER.test(personalNumber) || personalNumber === lookedUp.current) return;
    const version = ++lookupVersion.current;
    lookedUp.current = personalNumber;
    setLookup({ state: 'busy', message: 'מאתר פרטים…' });
    try {
      const data = await requesterApi.personLookup(type.id, personalNumber);
      if (version !== lookupVersion.current) return;
      if (data?.found && data.person) {
        const filled = fillFromPerson(allFields, values, data.person);
        setValues((previous) => ({ ...previous, ...filled.values }));
        setLocked(new Set(filled.locked));
        setLookup({ state: 'found', message: '' });
        setMissing(shownFields(allFields, { ...values, ...filled.values })
          .filter((field) => missingNote(field) && !field.waitsFor && !(field.id in filled.values)).map((field) => field.id));
      } else {
        setLocked(new Set());
        setMissing([]);
        setLookup({ state: 'none', message: data?.message || 'לא נמצאו פרטים עבור המספר האישי שהוזן' });
      }
    } catch (error) {
      if (version !== lookupVersion.current) return;
      lookedUp.current = '';
      setLocked(new Set());
      setMissing([]);
      setLookup({ state: 'error', message: error?.message || 'שירות איתור הפרטים אינו זמין כעת, ניתן להזין את הפרטים ידנית' });
    }
  };
  useEffect(() => {
    if (!lookupField || !PERSONAL_NUMBER.test(lookupValue)) return undefined;
    // a draft from before the form got its present fields and locks: looked up again, or a new field would stay empty beside the locked ones
    if (draft && draft.shape !== shape && lookedUp.current === draft.lookedUp) lookedUp.current = '';
    const timer = window.setTimeout(() => void runLookup(lookupValue), LOOKUP_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [lookupValue]); // eslint-disable-line react-hooks/exhaustive-deps

  const [attempts, setAttempts] = useState(0);
  const jumpToError = useRef(false);
  // after a send attempt that found problems: bring the first one into view and put the cursor in it
  useEffect(() => {
    if (!jumpToError.current) return;
    jumpToError.current = false;
    const invalid = card.current?.querySelector('.rq-fields [aria-invalid="true"], .rq-fields [data-invalid="true"]');
    if (!invalid) return;
    const control = 'input:not([type="hidden"]):not([type="file"]), select, textarea, button';
    invalid.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    (invalid.matches(control) ? invalid : invalid.querySelector(control))?.focus({ preventScroll: true });
  }, [attempts]);

  const send = useMutation({
    mutationFn: () => submitRequest(type.id, Object.fromEntries(fields.map((field) => [field.id, values[field.id]])), allowsFiles ? files : [], typed, fields.map((field) => field.id)),
    onSuccess: (booking) => {
      discard();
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
      jumpToError.current = true;
      setAttempts((count) => count + 1);
    },
  });

  const errors = Object.fromEntries(fields.map((field) => [field.id, fieldError(field, values[field.id], typed[field.id])]));
  const filesMissing = filesRequired && files.length === 0 ? 'יש לצרף לפחות קובץ אחד' : '';
  const valid = fields.every((field) => !errors[field.id]) && !filesMissing;
  const problems = fields.filter((field) => errors[field.id]).length + (filesMissing ? 1 : 0);
  const set = (id, value) => {
    setEdited(true);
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
      setMissing([]);
    } else if (missing.includes(id) && String(value ?? '').trim() !== '') {
      setMissing((previous) => previous.filter((fieldId) => fieldId !== id));
    }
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
    if (!valid) jumpToError.current = true;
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
      <button type="button" className="btn sm ghost back" disabled={send.isPending} onClick={() => void leave()}>
        <Icon name="right" />
        חזרה לדף הבית
      </button>
      <nav className="rq-crumbs" aria-label="מיקום">
        <button type="button" className="rq-link" disabled={send.isPending} onClick={() => void leave()}>דף הבית</button>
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
        {reviewing ? null : (
          <div className="rq-form-head">
            <span className="ic"><TypePicture typeId={type.id} src={type.img} /></span>
            <div>
              <h1>{type.name}</h1>
              {type.description ? <p className="muted">{type.description}</p> : null}
            </div>
          </div>
        )}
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
                  ...(field.waitsFor ? { disabled: true, placeholder: `יש לבחור ${field.waitsFor} תחילה` } : {}),
                };
                const nameProps = {
                  id: props.id,
                  value: props.value,
                  onChange: (name) => set(field.id, name),
                  'aria-invalid': props['aria-invalid'],
                  'aria-required': props['aria-required'],
                  'aria-labelledby': `${props.id}-label`,
                };
                return (
                  <div
                    key={field.id}
                    data-tour={`field-${field.fieldName}`}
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
                      <RankSelect {...nameProps} />
                    ) : field.optionsSource === VATICAN_UNITS && field.options.length > 0 && !isLocked ? (
                      <NameSelect names={field.options.map((option) => option.name)} placeholder="בחרו יחידה" searchPlaceholder="חיפוש יחידה" emptyText="לא נמצאו יחידות" {...nameProps} />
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
                    <Fold show={missing.includes(field.id)}>
                      <span className="rq-lookup none" aria-live="polite">{missingNote(field)}</span>
                    </Fold>
                  </div>
                );
              })}
              {allowsFiles ? (
                <RequestFiles
                  attachments={attachments}
                  required={filesRequired}
                  note={attachmentsNote}
                  templateUrl={attachmentsTemplateUrl}
                  onTemplate={() => formTemplate.show(attachmentsTemplateUrl).catch(() => attachments.setNote('לא ניתן לפתוח את הטופס להורדה כעת.'))}
                  invalid={touched && Boolean(filesMissing)}
                  error={serverErrors.files || attachments.note || (touched ? filesMissing : '')}
                />
              ) : null}
            </div>
            )}
            </FadeIn>
            </SmoothSize>
            </div>
            <FormError>{send.isError && !reviewing ? send.error?.message ?? 'שליחת הקריאה נכשלה.' : ''}</FormError>
            <FormError>{!reviewing && touched && problems > 0 ? (problems === 1 ? 'יש שדה אחד להשלמה או תיקון.' : `יש ${problems} שדות להשלמה או תיקון.`) : ''}</FormError>
            {reviewing ? <TicketTear /> : null}
            <div className={reviewing ? 'rq-actions rq-tk-actions' : 'rq-actions'}>
              {reviewing ? (
                <>
                  <Button key="send" type="submit" data-tour="rq-send" className="rq-send" icon="check" loading={send.isPending}>שלח בקשה</Button>
                  <Button key="back" data-tour="rq-edit" variant="ghost" icon="right" onClick={() => setReviewing(false)} disabled={send.isPending}>עריכה</Button>
                  <span className="grow" />
                  <span className="small muted">יש לעבור על הפרטים לפני השליחה</span>
                </>
              ) : (
                <>
                  <Button key="review" type="submit" data-tour="rq-review" className="rq-send" icon="check" disabled={lookup.state === 'busy'}>המשך לסיכום</Button>
                  <Button key="cancel" variant="ghost" onClick={() => void cancel()}>ביטול</Button>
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
