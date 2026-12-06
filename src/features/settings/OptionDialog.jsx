'use client';

import { useId, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { fieldErrors, FormError } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
import { Switch } from '@/components/ui/Switch';
import { settingsApi } from '@/lib/api/endpoints';
import { useSaveMutation } from '@/lib/useSaveMutation';
import { useSession } from '@/providers/SessionProvider';

import { optionCodeError, optionNameError } from './fieldRules';
import { useReloadSettings } from './useSettings';

export function OptionDialog({ unitId, bookingTypeId, settings, field, target, siblings, requireCode = false, onClose }) {
  const reload = useReloadSettings(unitId, bookingTypeId);
  const { me } = useSession();
  const isSuper = Boolean(me.is_super_admin);
  const ids = useId();
  const { option, parent } = target;

  const [name, setName] = useState(option?.name ?? '');
  const [code, setCode] = useState(option?.code ?? '');
  const [isCategory, setIsCategory] = useState(false);
  const [extras, setExtras] = useState([]);
  const [problem, setProblem] = useState('');
  const [codeProblem, setCodeProblem] = useState('');
  const { a11y, error: fieldError } = fieldErrors(ids, { name: problem, code: codeProblem });
  const [error, setError] = useState('');
  const savedCode = option?.code ?? '';
  const codeChanged = code.trim() !== savedCode;
  const offerExtras = !option && isCategory;

  const mutation = useSaveMutation({
    mutationFn: async () => {
      const saved = await settingsApi.saveOption(isSuper, field.id, {
        ...(option ? { option_id: option.id } : {}),
        option_name: name.trim(),
        parent_option_id: parent?.id ?? option?.parent_id ?? null,
        has_category: option ? Boolean(option.has_category) : isCategory,
        ...(codeChanged || (!option && code.trim()) ? { code: code.trim() } : {}),
      });
      const savedId = saved.data?.option_id;
      if (offerExtras && savedId) {
        for (const extra of extras.map((value) => value.trim()).filter(Boolean)) {
          await settingsApi.saveOption(isSuper, field.id, { option_name: extra, parent_option_id: savedId, has_category: false });
        }
      }
    },
    success: option ? 'האפשרות עודכנה.' : 'האפשרות נוספה.',
    reload,
    onSaved: onClose,
    onFailed: (shown) => setError(shown.status === 409 ? 'יש לטפל בתתי האפשרויות תחילה.' : shown.message),
    onHandled: onClose,
  });

  function submit() {
    const unchanged = option && name.trim() === option.name && !codeChanged;
    const found = unchanged
      ? 'לא בוצע שינוי.'
      : optionNameError(name, siblings) ?? extras.map((extra, index) => (extra.trim() ? optionNameError(extra, extras.filter((_, other) => other !== index)) : null)).find(Boolean) ?? null;
    const codeFound = optionCodeError(code, requireCode && !option);
    setProblem(found ?? '');
    setCodeProblem(codeFound ?? '');
    if (found || codeFound) return;
    setError('');
    mutation.mutate();
  }

  const where = parent ? `בתוך "${parent.name}"` : `בשדה "${field.field_display_name}"`;

  return (
    <FormDialog
      dirty={name.trim() !== (option?.name ?? '').trim() || codeChanged || (!option && isCategory) || extras.some((extra) => extra.trim() !== '')}
      title={option ? 'עריכת אפשרות' : 'אפשרות חדשה'}
      onClose={onClose}
      busy={mutation.isPending}
      onSubmit={submit}
    >
      <p className="small muted" style={{ margin: 0 }}>{where}</p>
      <Field label="שם האפשרות">
        <input
          className="input"
          maxLength={50}
          value={name}
          autoFocus
          {...a11y('name')}
          onChange={(event) => {
            setName(event.target.value);
            setProblem('');
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') submit();
          }}
        />
      </Field>
      {fieldError('name')}

      {option?.has_category ? (
        <p className="small muted" style={{ margin: 0 }}>אפשרות זו מכילה תתי-אפשרויות.</p>
      ) : !option ? (
        <Switch checked={isCategory} onChange={setIsCategory} hint="אפשרות מסוג קטגוריה מכילה תתי-אפשרויות משלה.">
          אפשרות זו מכילה תתי-אפשרויות
        </Switch>
      ) : null}

      <Field label={requireCode && !option ? 'קוד (חובה בשדה זה)' : 'קוד (רשות)'}>
        <input
          className="input"
          dir="ltr"
          maxLength={50}
          value={code}
          placeholder="secret, career…"
          {...a11y('code')}
          onChange={(event) => {
            setCode(event.target.value);
            setCodeProblem('');
          }}
        />
      </Field>
      {fieldError('code')}
      <p className="small muted" style={{ margin: 0 }}>
        מזהה קבוע של האפשרות למערכת (אותיות באנגלית, ספרות, קו תחתון ומקף), שאינו משתנה כששמה משתנה.
      </p>

      {offerExtras ? (
        <div className="field st-extras">
          <span>תתי-אפשרויות (טקסט סגור)</span>
          {extras.map((extra, index) => (
            <div key={index} className="st-extra-row">
              <input
                className="input"
                maxLength={50}
                value={extra}
                aria-label={`תת-אפשרות ${index + 1}`}
                onChange={(event) => {
                  const next = [...extras];
                  next[index] = event.target.value;
                  setExtras(next);
                  setProblem('');
                }}
              />
              <Button size="sm" variant="danger" icon="trash" aria-label={`הסרת תת-אפשרות ${index + 1}`} onClick={() => setExtras(extras.filter((_, other) => other !== index))} />
            </div>
          ))}
          <Button size="sm" icon="plus" onClick={() => setExtras([...extras, ''])}>
            הוספת תת-אפשרות
          </Button>
        </div>
      ) : null}

      <p className="small muted" style={{ margin: 0 }}>
        השינוי נשמר מיד ונרשם בהיסטוריית השינויים.
      </p>
      <FormError>{error}</FormError>
    </FormDialog>
  );
}
