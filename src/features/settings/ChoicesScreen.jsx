'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { DomainBadge } from '@/components/booking/DomainBadge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Denied, EmptyState, ErrorNotice, FormError, Loading } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { PageHead } from '@/components/ui/PageHead';
import { SideNav } from '@/components/ui/SideNav';
import { REQUESTER_KEY } from '@/features/requester/useRequester';
import { selectsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { useSaveMutation } from '@/lib/useSaveMutation';
import { useConfirm } from '@/providers/UiProvider';
import { useSession } from '@/providers/SessionProvider';
import './settings.css';

const toId = (raw) => {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : 0;
};

/** The editable fields flat, a nested one named through its parents ("ציוד › ביגוד"); a field with sub-fields only groups them. */
function flattenDetails(details, trail = []) {
  return (details ?? []).flatMap((detail) => {
    const path = [...trail, detail.form_field_name];
    const children = detail.form_fields ?? [];
    return children.length ? flattenDetails(children, path) : [{ id: detail.id, label: path.join(' › ') }];
  });
}

/** One option and its children (a category's sub-choices), each removable on its own. */
function OptionRows({ options, depth = 0, onRemove, removingId, busy }) {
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
          <OptionRows options={option.option_fields} depth={depth + 1} onRemove={onRemove} removingId={removingId} busy={busy} />
        </ul>
      ) : null}
    </li>
  ));
}

/** One field's options: the active list, an add input, a remove per row. The requester form follows immediately. */
function FieldChoices({ isSuper, field, bookingTypeId }) {
  const confirm = useConfirm();
  const client = useQueryClient();
  const [name, setName] = useState('');
  const [formError, setFormError] = useState('');

  const query = useQuery({
    queryKey: keys.selectOptions(field.id),
    queryFn: ({ signal }) => selectsApi.options(isSuper, field.id, signal),
  });
  const options = query.data ?? [];

  // the requester form only ever shows active options, so it follows every change here on its next load
  const reload = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: keys.selectsAll }),
      client.invalidateQueries({ queryKey: keys.settingsAll }),
      client.invalidateQueries({ queryKey: [...REQUESTER_KEY, 'form', bookingTypeId] }),
    ]);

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
    <div className="ch-panel">
      <h3>{field.label}</h3>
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
          <OptionRows
            options={options}
            onRemove={(option) => void askRemove(option)}
            removingId={removal.isPending ? removal.variables?.option_id ?? null : null}
            busy={removal.isPending}
          />
        </ul>
      ) : (
        <EmptyState title="אין אפשרויות בשדה זה">הוסיפו אפשרות ראשונה.</EmptyState>
      )}
    </div>
  );
}

/**
 * The choice-list editor (ניהול בחירות): per booking type, the SELECT fields of its requester form - add a choice,
 * remove a choice - and the requester form follows immediately. A SUPER_ADMIN edits any type anywhere; an ADMIN or
 * the ICT desk commander only the types they administer, in their own unit - the server refuses the rest (403), and
 * the רמ"ד תו"ב contract fields and org-driven choices are never listed on either base.
 */
export function ChoicesScreen() {
  const params = useParams();
  const { me, catalog, typeName } = useSession();

  const unitId = toId(params.unitId);
  const bookingTypeId = toId(params.bookingTypeId);
  const isSuper = Boolean(me.is_super_admin);
  const administers = isSuper || me.permissions.includes(`admin_${bookingTypeId}`) || me.permissions.includes(`admin_ict_${bookingTypeId}`);
  // index-selects takes the type's route name: its server name with dashes (in_unit_food_booking → in-unit-food-booking)
  const typeRoute = (catalog.booking_types.find((type) => type.id === bookingTypeId)?.name ?? '').replaceAll('_', '-');

  const query = useQuery({
    queryKey: keys.selectFields(unitId, bookingTypeId),
    queryFn: ({ signal }) => selectsApi.fields(isSuper, unitId, typeRoute, signal),
    enabled: administers && unitId > 0 && typeRoute !== '',
  });

  const fields = flattenDetails(query.data?.details);
  const [pickedId, setPickedId] = useState(null);
  const current = fields.find((field) => field.id === pickedId) ?? fields[0] ?? null;

  const name = typeName(bookingTypeId);
  const back = (
    <Link href={`/manage/domains${isSuper ? `?unit=${unitId}` : ''}`} className="btn sm ghost back">
      <Icon name="right" />
      חזרה לתחומי שירות
    </Link>
  );

  if (!unitId || !bookingTypeId || !typeRoute) return <Denied>הכתובת אינה תקינה.</Denied>;
  if (!administers) return <Denied>ניהול הבחירות שמור למנהל סוג הקריאה ביחידתו.</Denied>;

  return (
    <>
      <PageHead back={back} title={<span className="st-title"><DomainBadge bookingTypeId={bookingTypeId} />ניהול בחירות - {name}</span>} />
      <Card aria-label={`ניהול בחירות ${name}`} hint="אפשרות שנוספת או מוסרת כאן משתקפת מיד בטופס פתיחת הקריאה">
        {query.isPending && administers ? (
          <div className="card-body"><Loading rows={6} /></div>
        ) : query.isError ? (
          <div className="card-body"><ErrorNotice error={query.error} title="לא ניתן לטעון את שדות הבחירה." onRetry={() => void query.refetch()} /></div>
        ) : !fields.length ? (
          <EmptyState title="אין שדות בחירה לעריכה בסוג קריאה זה" />
        ) : (
          <div className="st-opt-split">
            <SideNav
              className="st-opt-nav"
              label="שדות בחירה"
              items={fields.map((field) => ({ id: field.id, label: field.label }))}
              currentId={current?.id ?? null}
              onSelect={(id) => setPickedId(id)}
            />
            {current ? <FieldChoices key={current.id} isSuper={isSuper} field={current} bookingTypeId={bookingTypeId} /> : null}
          </div>
        )}
      </Card>
    </>
  );
}
