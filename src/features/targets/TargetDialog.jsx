'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, FormError, Loading } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
import { SearchField } from '@/components/ui/SearchField';
import { Select } from '@/components/ui/Select';
import { toApiError } from '@/lib/api/client';
import { insightsApi } from '@/lib/api/endpoints';
import { invalidateWork, keys } from '@/lib/api/keys';
import { measuredText, startMoment, stationName, WHOLE_WAY } from '@/lib/targets';
import { useSession } from '@/providers/SessionProvider';
import { useConfirm, useToast } from '@/providers/UiProvider';
import { choiceKey, draftOf, draftProblem, endStagesAfter, filledCount, questionsOf, targetBody, timeOf } from './target-form';
import { TargetList } from './TargetList';
import { acceptsWarningInput, warningExplanation } from './validation';

const UNITS = [
  { value: 'd', label: 'ימים' },
  { value: 'h', label: 'שעות' },
];
const SEARCH_FROM = 12;

function TimeInput({ label, time, onChange }) {
  return (
    <span className="target-time">
      <input className="input" type="text" inputMode="numeric" maxLength={3} value={time.value} aria-label={`יעד: ${label}`} onChange={(event) => { if (/^\d{0,3}$/.test(event.target.value)) onChange({ ...time, value: event.target.value }); }} />
      <Select value={time.unit} aria-label={`יחידת זמן: ${label}`} onChange={(event) => onChange({ ...time, unit: event.target.value })} options={UNITS} />
    </span>
  );
}

function ChoiceTimes({ questions, draft, onChange }) {
  const [index, setIndex] = useState(0);
  const [search, setSearch] = useState('');
  const question = questions[index] ?? questions[0];
  const words = search.trim();
  const choices = words ? question.choices.filter((choice) => choice.label.includes(words)) : question.choices;

  return (
    <section className="target-choices">
      <div className="target-choices-head">
        <b>יעד שונה לפי בחירה בטופס</b>
        {questions.length > 1 ? (
          <Select
            autoWidth
            value={String(index)}
            aria-label="השאלה בטופס"
            onChange={(event) => { setIndex(Number(event.target.value)); setSearch(''); }}
            options={questions.map((item, at) => ({ value: String(at), label: filledCount(item, draft) ? `${item.label} (${filledCount(item, draft)})` : item.label }))}
          />
        ) : (
          <span className="muted">{question.label}</span>
        )}
        {question.choices.length > SEARCH_FROM ? <SearchField width={220} value={search} placeholder="חיפוש בחירה" aria-label="חיפוש בחירה" onChange={setSearch} /> : null}
      </div>
      <p className="small muted">בחירה שנשארת ריקה מקבלת את היעד של כל התחום.</p>
      {choices.length ? (
        <ul className="target-choice-list">
          {choices.map((choice) => (
            <li key={choiceKey(choice)}>
              <span>{choice.label}</span>
              <TimeInput label={choice.label} time={draft.choices[choiceKey(choice)] ?? timeOf(null)} onChange={(time) => onChange({ ...draft.choices, [choiceKey(choice)]: time })} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="small muted">לא נמצאה בחירה מתאימה.</p>
      )}
    </section>
  );
}

export function TargetDialog({ bookingTypeId, range = WHOLE_WAY, onClose }) {
  const client = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const { typeName } = useSession();
  const query = useQuery({ queryKey: keys.targetForm(bookingTypeId), queryFn: ({ signal }) => insightsApi.targetForm(bookingTypeId, signal) });
  const [picked, setPicked] = useState(range);
  const [edited, setEdited] = useState(null);
  const [error, setError] = useState('');

  const form = query.data;
  const saved = form ? draftOf(form, picked) : null;
  const draft = edited ?? saved;
  const dirty = edited !== null && JSON.stringify(edited) !== JSON.stringify(saved);
  const questions = form ? questionsOf(form) : [];

  const mutation = useMutation({
    mutationFn: (body) => insightsApi.setTarget(body),
    onSuccess: async () => {
      toast('יעד הטיפול נשמר ונרשם בהיסטוריית השינויים.', 'ok');
      await Promise.all([invalidateWork(client), client.invalidateQueries({ queryKey: keys.targets }), client.invalidateQueries({ queryKey: keys.settingsAll })]);
      onClose();
    },
    onError: (e) => setError(toApiError(e, 'השמירה נכשלה.').message),
  });

  const change = (patch) => setEdited({ ...draft, ...patch });

  async function pick(next) {
    if (dirty && !(await confirm({ title: 'לעבור ליעד אחר בלי לשמור?', body: 'השינויים שעשיתם ביעד הזה לא נשמרו ויאבדו.', confirmLabel: 'מעבר בלי שמירה', cancelLabel: 'המשך עריכה', tone: 'danger' }))) return;
    setPicked({ from_stage: next.from_stage, to_stage: next.to_stage });
    setEdited(null);
    setError('');
  }

  function submit() {
    if (mutation.isPending || !form) return;
    const problem = draftProblem(form, picked, draft);
    setError(problem ?? '');
    if (!problem) mutation.mutate(targetBody(form, picked, draft));
  }

  const warning = draft ? warningExplanation(draft.time.value, draft.time.unit, draft.warnPercent, startMoment(picked.from_stage)) : '';

  return (
    <FormDialog wide dirty={dirty} title={`יעדי טיפול: ${typeName(bookingTypeId)}`} onClose={onClose} busy={mutation.isPending} submitDisabled={!form} onSubmit={submit}>
      {query.isError ? (
        <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />
      ) : !form ? (
        <Loading rows={5} />
      ) : (
        <div className="target-dialog-body">
          <p className="muted">
            קובעים תוך כמה זמן קריאה בתחום צריכה להגיע מתחנה לתחנה. קריאה שעברה את היעד מסומנת כחורגת, וגם זמן ההמתנה לגורם חיצוני נספר. אם כמה יעדים מתאימים לאותה קריאה, קובע היעד שהכי קרוב לחריגה.
          </p>
          {form.targets.length ? <TargetList targets={form.targets} picked={picked} onEdit={pick} /> : null}
          <div className="target-fields">
            <Field label="מאיזו תחנה">
              <Select
                value={picked.from_stage}
                onChange={(event) => {
                  const ends = endStagesAfter(form, event.target.value);
                  void pick({ from_stage: event.target.value, to_stage: ends.includes(picked.to_stage) ? picked.to_stage : ends[ends.length - 1] });
                }}
                options={form.from_stages.map((stage) => ({ value: stage, label: stationName(stage) }))}
              />
            </Field>
            <Field label="עד איזו תחנה">
              <Select value={picked.to_stage} onChange={(event) => void pick({ ...picked, to_stage: event.target.value })} options={endStagesAfter(form, picked.from_stage).map((stage) => ({ value: stage, label: stationName(stage) }))} />
            </Field>
            <Field label="יעד לכל התחום" as="div">
              <TimeInput label="כל התחום" time={draft.time} onChange={(time) => change({ time })} />
            </Field>
            <Field label="התראה מוקדמת">
              <span className="target-warn">
                <input className="input" type="text" inputMode="numeric" maxLength={2} value={draft.warnPercent} aria-label="אחוז מהיעד להתראה מוקדמת" onChange={(event) => { if (acceptsWarningInput(event.target.value)) change({ warnPercent: event.target.value }); }} />
                <span aria-hidden="true">%</span>
              </span>
            </Field>
          </div>
          <p className="small" aria-live="polite">{measuredText(picked)} {warning}</p>
          {questions.length ? <ChoiceTimes questions={questions} draft={draft} onChange={(choices) => change({ choices })} /> : null}
          <p className="small muted">עד 999 שעות או 180 ימים. השארת כל השדות ריקים מסירה את היעד בין שתי התחנות שנבחרו.</p>
          <FormError>{error}</FormError>
        </div>
      )}
    </FormDialog>
  );
}
