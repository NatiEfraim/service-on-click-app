'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorNotice, FormError, Loading } from '@/components/ui/Feedback';
import { selectsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { useSaveMutation } from '@/lib/useSaveMutation';
import { useConfirm } from '@/providers/UiProvider';

// The choices-screen option list (select-API shape: option_id / option_name / option_fields).
// Not the same as ./OptionRows, which renders the settings option tree.
function ChoiceOptionRows({ options, depth = 0, onRemove, removingId, busy }) {
  return options.map((option) => (
    <li key={option.option_id} style={depth ? { marginInlineStart: depth * 18 } : undefined}>
      <div className="ch-opt">
        <span className="name">{option.option_name}</span>
        <Button
          size="sm"
          variant="danger"
          icon="trash"
          data-tip="הסרה מהטופס"
          aria-label={`הסרת האפשרות ${option.option_name}`}
          loading={removingId === option.option_id}
          disabled={busy && removingId !== option.option_id}
          onClick={() => onRemove(option)}
        />
      </div>
      {option.option_fields?.length ? (
        <ul className="ch-opts">
          <ChoiceOptionRows options={option.option_fields} depth={depth + 1} onRemove={onRemove} removingId={removingId} busy={busy} />
        </ul>
      ) : null}
    </li>
  ));
}

export function FieldChoices({ isSuper, field, reload }) {
  const confirm = useConfirm();
  const [name, setName] = useState('');
  const [formError, setFormError] = useState('');

  const query = useQuery({
    queryKey: keys.selectOptions(field.id),
    queryFn: ({ signal }) => selectsApi.options(isSuper, field.id, signal),
  });
  const options = query.data ?? [];

  const add = useSaveMutation({
    mutationFn: (optionName) => selectsApi.saveOption(isSuper, field.id, { option_name: optionName }),
    success: (result) => result.message || 'האפשרות נוספה.',
    reload,
    onSaved: () => {
      setName('');
      setFormError('');
    },
    onFailed: (error) => setFormError(error.message || 'השמירה נכשלה.'),
  });

  const removal = useSaveMutation({
    mutationFn: (option) => selectsApi.removeOption(isSuper, field.id, option.option_id),
    success: (result) => result.message || 'האפשרות הוסרה מהטופס. אם נבחרה בקריאות קיימות, היא נשמרת בהן.',
    reload,
    onSaved: () => setFormError(''),
    onFailed: (error) => setFormError(error.message || 'ההסרה נכשלה.'),
  });

  async function askRemove(option) {
    const ok = await confirm({
      title: 'הסרת אפשרות',
      body: `להסיר את "${option.option_name}"? אם היא נבחרה בקריאות קיימות היא תוסר מהטופס בלבד והערכים שנשמרו יישארו; אחרת היא תימחק.`,
      confirmLabel: 'הסרה',
      tone: 'danger',
    });
    if (ok) removal.mutate(option);
  }

  function submitAdd(event) {
    event.preventDefault();
    setFormError('');
    const clean = name.trim();
    if (!clean || add.isPending) return;
    add.mutate(clean);
  }

  return (
    <>
      <form className="ch-add" onSubmit={submitAdd}>
        <input
          className="input"
          value={name}
          maxLength={50}
          placeholder="אפשרות חדשה"
          aria-label={`אפשרות חדשה בשדה ${field.label}`}
          onChange={(event) => setName(event.target.value)}
        />
        <Button type="submit" size="sm" variant="primary" icon="plus" loading={add.isPending} disabled={!name.trim()}>
          הוספה
        </Button>
      </form>
      <FormError>{formError}</FormError>
      {query.isPending ? (
        <Loading rows={4} />
      ) : query.isError ? (
        <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />
      ) : options.length ? (
        <ul className="ch-opts">
          <ChoiceOptionRows
            options={options}
            onRemove={(option) => void askRemove(option)}
            removingId={removal.isPending ? removal.variables?.option_id ?? null : null}
            busy={removal.isPending}
          />
        </ul>
      ) : (
        <EmptyState title="אין אפשרויות בשדה זה">הוסיפו אפשרות ראשונה.</EmptyState>
      )}
    </>
  );
}
