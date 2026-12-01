'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useRef, useState } from 'react';
import { DomainBadge } from '@/components/booking/DomainBadge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DocumentModal, useDocumentPopup } from '@/components/ui/DocumentModal';
import { Denied, EmptyState, ErrorNotice, FormError, Loading } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
import { Icon } from '@/components/ui/Icon';
import { PageHead } from '@/components/ui/PageHead';
import { SideNav } from '@/components/ui/SideNav';
import { MAX_FILE_BYTES } from '@/features/requester/requesterData';
import { REQUESTER_KEY } from '@/features/requester/useRequester';
import { selectsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { fieldPath } from './options';
import { useSaveMutation } from '@/lib/useSaveMutation';
import { useConfirm } from '@/providers/UiProvider';
import { useSession } from '@/providers/SessionProvider';
import { useSettingsQuery } from './useSettings';
import './settings.css';

/** A field's Hebrew name may hold up to 255 characters (the server's own rule). */
const LABEL_MAX = 255;

/** The commanders who may replace the הנחיות PDF: the super admin, מפקד תקשוב and מפקד ביטחון המידע - never a camp admin. */
const GUIDELINES_COMMANDER = /^(?:admin_ict|infosec_officer)_\d+$/;

/** The permissions that make someone the manager of one booking type: a camp admin, the desk commander, the infosec commander. */
const ADMINISTERS = ['admin_', 'admin_ict_', 'infosec_officer_'];

const toId = (raw) => {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : 0;
};

/** The ids `index-selects` served: exactly the fields whose OPTIONS may be edited. A field with sub-fields only groups them. */
function selectableIds(details, into = new Set()) {
  for (const detail of details ?? []) {
    const children = detail.form_fields ?? [];
    if (children.length) selectableIds(children, into);
    else into.add(detail.id);
  }
  return into;
}

/** After any change here: this screen, the card's settings, and the requester's own copy of the form. */
function useReloadChoices(bookingTypeId) {
  const client = useQueryClient();
  return useCallback(
    () =>
      Promise.all([
        client.invalidateQueries({ queryKey: keys.selectsAll }),
        client.invalidateQueries({ queryKey: keys.settingsAll }),
        client.invalidateQueries({ queryKey: [...REQUESTER_KEY, 'form', bookingTypeId] }),
      ]),
    [client, bookingTypeId],
  );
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
function FieldChoices({ isSuper, field, reload }) {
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
    </>
  );
}

/** A field's Hebrew name, as the requesters read it. Works on every field of the type; the mobile contract's answer 403. */
function FieldLabelDialog({ isSuper, field, reload, onClose }) {
  const [name, setName] = useState(field.label);
  const [formError, setFormError] = useState('');
  const clean = name.trim();

  const save = useSaveMutation({
    mutationFn: (displayName) => selectsApi.saveFieldLabel(isSuper, field.id, displayName),
    success: (result) => result.message || 'שם השדה נשמר.',
    reload,
    onSaved: onClose,
    onFailed: (error) => setFormError(error.message || 'השמירה נכשלה.'),
    onHandled: onClose,
  });

  return (
    <FormDialog
      title={`שינוי שם השדה "${field.label}"`}
      dirty={clean !== field.label && clean !== ''}
      busy={save.isPending}
      submitDisabled={clean === '' || clean === field.label}
      onClose={onClose}
      onSubmit={() => {
        setFormError('');
        save.mutate(clean);
      }}
    >
      <Field label="שם השדה">
        <input className="input" value={name} maxLength={LABEL_MAX} autoFocus onChange={(event) => setName(event.target.value)} />
      </Field>
      <p className="small muted" style={{ margin: 0 }}>
        השם מופיע לפונים בטופס פתיחת הקריאה ובצפייה בקריאה, ומשתנה אצלם מיד עם השמירה.
      </p>
      <FormError>{formError}</FormError>
    </FormDialog>
  );
}

/**
 * The real הנחיות ביטחון המידע PDF (`help_url` beside the declaration): from the moment it is uploaded, every
 * requester's popup serves it instead of the placeholder. Shown only to the commanders the server lets upload.
 */
function GuidelinesFile({ isSuper, helpUrl }) {
  const picker = useRef(null);
  const popup = useDocumentPopup();
  const [note, setNote] = useState('');

  const upload = useSaveMutation({
    mutationFn: (file) => selectsApi.uploadGuidelines(isSuper, file),
    success: (result) => result.message || 'קובץ ההנחיות הועלה בהצלחה.',
    onSaved: () => setNote(''),
    onFailed: (error) => setNote(error.message || 'ההעלאה נכשלה.'),
  });

  function pick(list) {
    const file = Array.from(list ?? [])[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      setNote('ניתן להעלות קובץ PDF בלבד.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setNote('גודל הקובץ המרבי הוא 10MB.');
      return;
    }
    setNote('');
    upload.mutate(file);
  }

  return (
    <div className="ch-doc">
      <b>קובץ ההנחיות</b>
      <span className="small muted">הקובץ שהפונים רואים בחלון ההנחיות שליד ההצהרה. PDF, עד 10MB; הקובץ החדש מחליף את הקודם לכל היחידות.</span>
      <div className="ch-doc-act">
        <Button size="sm" variant="primary" icon="clip" loading={upload.isPending} onClick={() => picker.current?.click()}>
          העלאת קובץ הנחיות (PDF)
        </Button>
        <Button
          size="sm"
          icon="eye"
          onClick={() => void popup.show(helpUrl).catch((error) => setNote(error?.message || 'לא ניתן לפתוח את הקובץ כעת.'))}
        >
          צפייה בקובץ הנוכחי
        </Button>
        <input ref={picker} type="file" hidden accept="application/pdf" onChange={(event) => { pick(event.target.files); event.target.value = ''; }} />
      </div>
      <FormError>{note}</FormError>
      <DocumentModal popup={popup} title="הנחיות ביטחון המידע" />
    </div>
  );
}

/**
 * The choice-list editor (ניהול בחירות): per booking type, every field of its requester form - rename a field's Hebrew
 * name, and on a real choice list add or remove a choice, which the requester form follows immediately. A SUPER_ADMIN
 * edits any type anywhere; an ADMIN, the ICT desk commander or the infosec commander only the types they administer, in
 * their own unit - the server refuses the rest (403). Options are offered only for the fields `index-selects` serves
 * (never the declaration checkbox, the רמ"ד תו"ב contract fields or org-driven choices), and the הנחיות PDF is
 * uploaded here by the three commanders the server allows.
 */
export function ChoicesScreen() {
  const params = useParams();
  const { me, catalog, typeName } = useSession();

  const unitId = toId(params.unitId);
  const bookingTypeId = toId(params.bookingTypeId);
  const isSuper = Boolean(me.is_super_admin);
  const administers = isSuper || ADMINISTERS.some((prefix) => me.permissions.includes(`${prefix}${bookingTypeId}`));
  const mayUploadGuidelines = isSuper || (me.permissions ?? []).some((permission) => GUIDELINES_COMMANDER.test(permission));
  // index-selects takes the type's route name: its server name with dashes (in_unit_food_booking → in-unit-food-booking)
  const typeRoute = (catalog.booking_types.find((type) => type.id === bookingTypeId)?.name ?? '').replaceAll('_', '-');
  const reload = useReloadChoices(bookingTypeId);

  // the choice LISTS, as the server offers them for editing
  const selects = useQuery({
    queryKey: keys.selectFields(unitId, bookingTypeId),
    queryFn: ({ signal }) => selectsApi.fields(isSuper, unitId, typeRoute, signal),
    enabled: administers && unitId > 0 && typeRoute !== '',
  });
  // every field of the type (its names are what the rename edits), from the card's own settings
  const settings = useSettingsQuery(unitId, bookingTypeId, administers && unitId > 0);

  const editableIds = useMemo(() => selectableIds(selects.data?.details), [selects.data]);
  const fields = useMemo(() => {
    const rows = settings.data?.form_fields ?? [];
    return [...rows]
      .sort((a, b) => a.position - b.position || a.id - b.id)
      .map((row) => ({ id: row.id, label: fieldPath(row, rows), ownLabel: row.field_display_name, helpUrl: row.help_url ?? null }));
  }, [settings.data]);

  const [pickedId, setPickedId] = useState(null);
  const [renaming, setRenaming] = useState(null);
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

  const loading = settings.isPending || selects.isPending;
  const failed = settings.isError ? settings : selects.isError ? selects : null;

  return (
    <>
      <PageHead back={back} title={<span className="st-title"><DomainBadge bookingTypeId={bookingTypeId} />ניהול בחירות - {name}</span>} />
      <Card aria-label={`ניהול בחירות ${name}`} hint="שם שדה או אפשרות שמשתנים כאן משתקפים מיד בטופס פתיחת הקריאה">
        {loading ? (
          <div className="card-body"><Loading rows={6} /></div>
        ) : failed ? (
          <div className="card-body">
            <ErrorNotice error={failed.error} title="לא ניתן לטעון את שדות הטופס." onRetry={() => void failed.refetch()} />
          </div>
        ) : !fields.length ? (
          <EmptyState title="אין שדות בטופס של סוג קריאה זה" />
        ) : (
          <div className="st-opt-split">
            <SideNav
              className="st-opt-nav"
              label="שדות הטופס"
              items={fields.map((field) => ({ id: field.id, label: field.label, meta: editableIds.has(field.id) ? 'אפשרויות' : undefined }))}
              currentId={current?.id ?? null}
              onSelect={(id) => setPickedId(id)}
            />
            {current ? (
              <div className="ch-panel" key={current.id}>
                <div className="ch-panel-head">
                  <h3>{current.label}</h3>
                  <Button size="sm" icon="edit" onClick={() => setRenaming(current)} data-tip="שינוי שם השדה">
                    שינוי שם
                  </Button>
                </div>
                {editableIds.has(current.id) ? (
                  <FieldChoices isSuper={isSuper} field={current} reload={reload} />
                ) : (
                  <p className="small muted" style={{ margin: 0 }}>
                    שדה זה אינו רשימת בחירה, ולכן אין בו אפשרויות לעריכה - אפשר לשנות את שמו בעברית.
                  </p>
                )}
                {current.helpUrl && mayUploadGuidelines ? <GuidelinesFile isSuper={isSuper} helpUrl={current.helpUrl} /> : null}
              </div>
            ) : null}
          </div>
        )}
      </Card>
      {renaming ? (
        <FieldLabelDialog isSuper={isSuper} field={{ id: renaming.id, label: renaming.ownLabel }} reload={reload} onClose={() => setRenaming(null)} />
      ) : null}
    </>
  );
}
