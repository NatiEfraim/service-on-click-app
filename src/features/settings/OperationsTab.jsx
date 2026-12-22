'use client';

import { useEffect, useState } from 'react';
import { awaitsExport, PendingExportTag } from '@/components/ui/PendingExportTag';
import { TimePicker } from '@/components/ui/TimePicker';
import { AnimatedText } from '@/components/ui/AnimatedText';
import { Button } from '@/components/ui/Button';
import { EmptyState, Notice } from '@/components/ui/Feedback';
import { settingsApi } from '@/lib/api/endpoints';
import { useSaveMutation } from '@/lib/useSaveMutation';

import { draftFromValue, draftProblems, draftToValue, isDatesReference, isDraftDirty, refInputKind, refKeyLabel } from './refs';
import { Switch } from '@/components/ui/Switch';
import { useReloadSettings } from './useSettings';
import { Field } from '@/components/ui/Field';

/** One setting's fields. The draft and its problems belong to the tab, which saves every changed setting at once. */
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

/**
 * The domain's operation settings, saved together: any setting can be changed, and the one save button (always shown,
 * pressable once something changed) sends every changed setting in one request; the server saves them all or none.
 */
export function OperationsTab({ unitId, bookingTypeId, settings, ownUnit, onDirtyChange }) {
  const references = settings.system_references.filter((reference) => !isDatesReference(reference));
  // can_edit_references: whoever runs the type, in their own unit (the API decides); an older API knew only the super admin
  const canEdit = Boolean(settings.can_edit_references ?? (settings.can_edit_global && ownUnit));
  const reload = useReloadSettings(unitId, bookingTypeId);
  // id -> draft, only for the settings that were touched; the others show the server's value
  const [drafts, setDrafts] = useState({});
  const [problems, setProblems] = useState({});
  const [error, setError] = useState('');

  // the server's values changed (a save, or someone else's): drop drafts that were made against older values
  const serverKey = JSON.stringify(references.map((reference) => [reference.id, reference.value]));
  const [seenKey, setSeenKey] = useState(serverKey);
  if (serverKey !== seenKey) {
    setSeenKey(serverKey);
    setDrafts({});
    setProblems({});
  }

  const draftOf = (reference) => drafts[reference.id] ?? draftFromValue(reference.value);
  const changed = references.filter((reference) => drafts[reference.id] && isDraftDirty(reference.value, drafts[reference.id]));

  // the screen warns before these changes are lost (useLeaveGuard); leaving the tab clears it
  const hasChanges = changed.length > 0;
  useEffect(() => {
    onDirtyChange?.(hasChanges);
  }, [hasChanges, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

  const mutation = useSaveMutation({
    mutationFn: (details) => settingsApi.saveSystemReferences(bookingTypeId, details),
    success: (_result, details) => (Object.keys(details).length === 1 ? 'ההגדרה נשמרה ונרשמה בהיסטוריית השינויים.' : `${Object.keys(details).length} הגדרות נשמרו ונרשמו בהיסטוריית השינויים.`),
    reload,
    onSaved: () => setDrafts({}),
    onFailed: (shown) => setError(shown.message),
  });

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

  const why = !ownUnit
    ? 'ניתן לערוך הגדרות תפעול ליחידה שלך בלבד. כאן מוצגים הערכים של היחידה שנבחרה.'
    : 'עריכת הגדרות התפעול שמורה למפקד המחנה, למאשר ולמאשר המשנה של התחום. כאן מוצגים הערכים לצפייה בלבד.';
  const count = changed.length;
  return (
    <div className="st-readable-settings">
      {!canEdit ? (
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
            readOnly={!canEdit || mutation.isPending}
            onChange={(key, value) => change(reference, key, value)}
          />
        ))
      ) : (
        <EmptyState title="אין הגדרות תפעול לתחום זה" />
      )}
      {canEdit && references.length ? (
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
