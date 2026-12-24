'use client';

import { useEffect, useRef, useState } from 'react';
import { awaitsExport, PendingExportTag } from '@/components/ui/PendingExportTag';
import { TimePicker } from '@/components/ui/TimePicker';
import { AnimatedText } from '@/components/ui/AnimatedText';
import { Button } from '@/components/ui/Button';
import { EmptyState, Notice } from '@/components/ui/Feedback';
import { settingsApi } from '@/lib/api/endpoints';
import { useSaveMutation } from '@/lib/useSaveMutation';
import { useToast } from '@/providers/UiProvider';

import { draftFromValue, draftProblems, draftToValue, isDatesReference, isDraftDirty, refInputKind, refKeyLabel } from './refs';
import { Switch } from '@/components/ui/Switch';
import { useReloadSettings } from './useSettings';
import { Field } from '@/components/ui/Field';

function RefRow({ reference, draft, problems = {}, dirty, readOnly, onChange }) {
  return (
    <div className={`setting${dirty && !readOnly ? ' dirty' : ''}${readOnly ? ' st-locked-row' : ''}`}>
      <div className="what">
        <b>{reference.title}</b>
        {awaitsExport(reference.is_exported) ? <PendingExportTag /> : null}
        {reference.description ? <span>{reference.description}</span> : null}
      </div>
      <div className="vals">
        {Object.entries(reference.value).map(([key, current]) => {
          const kind = refInputKind(key, current);
          const value = draft[key];
          const label = refKeyLabel(key);
          if (kind === 'boolean') {
            return (
              <div key={key} className="st-bool">
                <Switch checked={value === true} disabled={readOnly} onChange={(checked) => onChange(key, checked)}>
                  {label}
                </Switch>
              </div>
            );
          }
          const problem = problems[key];
          if (kind === 'time') return <Field key={key} as="div" label={label}><TimePicker label={label} value={typeof value === 'string' ? value : ''} onChange={(time) => onChange(key, time)} disabled={readOnly} invalid={Boolean(problem)} title={problem || undefined} /></Field>;
          return (
            <label key={key} className="field">
              <span>{label}</span>
              <input
                className="input"
                type={kind === 'number' ? 'number' : kind === 'phone' ? 'tel' : 'text'}
                {...(kind === 'number' ? { min: 1, step: 1, inputMode: 'numeric', dir: 'ltr' } : {})}
                {...(kind === 'phone' ? { dir: 'ltr', inputMode: 'numeric', maxLength: 10, pattern: '[0-9]{1,10}' } : {})}
                style={{ width: kind === 'phone' ? 150 : 110, textAlign: kind === 'number' ? 'right' : undefined }}
                value={typeof value === 'string' ? value : ''}
                disabled={readOnly}
                aria-invalid={problem ? true : undefined}
                data-tip={problem || undefined}
                onChange={(event) => onChange(key, kind === 'phone' ? event.target.value.replace(/[^0-9]/g, '').slice(0, 10) : event.target.value)}
              />
            </label>
          );
        })}
      </div>
      {Object.values(problems).some(Boolean) ? (
        <div className="err" role="alert">
          {Object.entries(problems)
            .filter(([, text]) => text)
            .map(([key, text]) => `${refKeyLabel(key)}: ${text}`)
            .join(' · ')}
        </div>
      ) : null}
    </div>
  );
}

export function OperationsTab({ unitId, bookingTypeId, settings, onDirtyChange }) {
  const references = settings.system_references.filter((reference) => !isDatesReference(reference));
  const canEdit = Boolean(settings.can_edit_references);
  // each row by its own flag: one that acts on every unit is closed to a role held only here, and would fail the whole save
  const locked = (reference) => !(reference.can_edit ?? canEdit);
  const someLocked = canEdit && references.some(locked);
  const reload = useReloadSettings(unitId, bookingTypeId);
  const [drafts, setDrafts] = useState({});
  const [problems, setProblems] = useState({});
  const [error, setError] = useState('');

  const serverKey = JSON.stringify(references.map((reference) => [reference.id, reference.value]));
  const [seenKey, setSeenKey] = useState(serverKey);
  if (serverKey !== seenKey) {
    setSeenKey(serverKey);
    setDrafts({});
    setProblems({});
  }

  const draftOf = (reference) => drafts[reference.id] ?? draftFromValue(reference.value);
  const changed = references.filter((reference) => !locked(reference) && drafts[reference.id] && isDraftDirty(reference.value, drafts[reference.id]));

  const toast = useToast();
  const shownRef = useRef(false);
  useEffect(() => {
    shownRef.current = true;
    return () => { shownRef.current = false; };
  }, []);

  const mutation = useSaveMutation({
    mutationFn: (details) => settingsApi.saveSystemReferences(unitId, bookingTypeId, details),
    success: (_result, details) => (Object.keys(details).length === 1 ? 'ההגדרה נשמרה ונרשמה בהיסטוריית השינויים.' : `${Object.keys(details).length} הגדרות נשמרו ונרשמו בהיסטוריית השינויים.`),
    reload,
    onSaved: () => setDrafts({}),
    // the save goes on after leaving the tab or the unit: its failure is then told over whatever is on screen
    onFailed: (shown) => (shownRef.current ? setError(shown.message) : toast(`הגדרות התפעול לא נשמרו. ${shown.message}`, 'bad')),
  });

  const unsaved = changed.length > 0 && !mutation.isPending; // what is being saved is not lost by leaving
  useEffect(() => {
    onDirtyChange?.(unsaved);
  }, [unsaved, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

  function change(reference, key, value) {
    setDrafts((current) => ({ ...current, [reference.id]: { ...(current[reference.id] ?? draftFromValue(reference.value)), [key]: value } }));
    setError('');
    if (problems[reference.id]?.[key]) setProblems((current) => ({ ...current, [reference.id]: { ...current[reference.id], [key]: '' } }));
  }

  function save() {
    const found = {};
    for (const reference of changed) {
      const rowProblems = draftProblems(reference.value, drafts[reference.id]);
      if (Object.keys(rowProblems).length) found[reference.id] = rowProblems;
    }
    setProblems(found);
    if (Object.keys(found).length) return;
    setError('');
    mutation.mutate(Object.fromEntries(changed.map((reference) => [reference.id, draftToValue(reference.value, drafts[reference.id])])));
  }

  const why = someLocked
    ? 'ההגדרות הנעולות חלות על כל היחידות. משנים אותן מנהל היחידה או מנהל מערכת.'
    : 'עריכת הגדרות התפעול שמורה למפקד המחנה, למאשר ולמאשר המשנה של התחום. כאן מוצגים הערכים לצפייה בלבד.';
  const count = changed.length;
  return (
    <div className="st-readable-settings">
      {references.length && (!canEdit || someLocked) ? (
        <div className="st-readonly-bar">
          <Notice>{why}</Notice>
        </div>
      ) : null}
      {references.length ? (
        references.map((reference) => (
          <RefRow
            key={reference.id}
            reference={reference}
            draft={draftOf(reference)}
            problems={problems[reference.id]}
            dirty={changed.includes(reference)}
            readOnly={locked(reference) || mutation.isPending}
            onChange={(key, value) => change(reference, key, value)}
          />
        ))
      ) : (
        <EmptyState title="עדיין אין הגדרות תפעול ביחידה הזו">הערכים יופיעו כאן אחרי שיוגדרו ליחידה בתחום הזה.</EmptyState>
      )}
      {references.some((reference) => !locked(reference)) ? (
        <div className={`st-savebar${count ? ' has-changes' : ''}`}>
          <span className={`st-savebar-note${error ? ' is-error' : ''}`} aria-live="polite">
            <AnimatedText>{error || (count === 0 ? 'אין שינויים לשמירה' : count === 1 ? 'הגדרה אחת שונתה' : `${count} הגדרות שונו`)}</AnimatedText>
          </span>
          {count ? (
            <Button size="sm" onClick={() => { setDrafts({}); setProblems({}); setError(''); }} disabled={mutation.isPending}>
              ביטול
            </Button>
          ) : null}
          <Button variant="primary" icon="check" loading={mutation.isPending} disabled={!count} onClick={save}>
            שמירה
          </Button>
        </div>
      ) : null}
    </div>
  );
}
