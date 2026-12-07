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
import { Icon } from '@/components/ui/Icon';
import { PageHead } from '@/components/ui/PageHead';
import { SideNav } from '@/components/ui/SideNav';
import { MAX_FILE_BYTES } from '@/features/requester/requesterData';
import { REQUESTER_KEY } from '@/features/requester/useRequester';
import { selectsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { fieldPath } from './options';
import { isTopicType } from '@/lib/topicTypes';
import { useSaveMutation } from '@/lib/useSaveMutation';
import { useConfirm } from '@/providers/UiProvider';
import { useSession } from '@/providers/SessionProvider';
import { FieldLabelDialog } from './FieldLabelDialog';
import { useSettingsQuery } from './useSettings';
import './settings.css';

const ADMINISTERS = ['admin_', 'admin_ict_', 'infosec_officer_'];

const toId = (raw) => {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : 0;
};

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
          disabled={!helpUrl}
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

function FormTemplateFile({ isSuper, bookingTypeId, note, currentUrl, onUploaded }) {
  const picker = useRef(null);
  const popup = useDocumentPopup();
  const [problem, setProblem] = useState('');

  const upload = useSaveMutation({
    mutationFn: (file) => selectsApi.uploadFormTemplate(isSuper, bookingTypeId, file),
    success: (result) => result.message || 'הטופס להורדה הועלה בהצלחה.',
    onSaved: () => { setProblem(''); onUploaded?.(); },
    onFailed: (error) => setProblem(error.message || 'ההעלאה נכשלה.'),
  });

  function pick(list) {
    const file = Array.from(list ?? [])[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      setProblem('ניתן להעלות קובץ PDF בלבד.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setProblem('גודל הקובץ המרבי הוא 10MB.');
      return;
    }
    setProblem('');
    upload.mutate(file);
  }

  return (
    <div className="ch-doc">
      <b>הטופס למילוי</b>
      <span className="small muted">הקובץ שהפונים מורידים, ממלאים בכתב יד וסורקים חזרה כצרופה. PDF, עד 10MB; הקובץ החדש מחליף את הקודם.</span>
      {note.length ? (
        <ul className="small muted ch-doc-note">
          {note.map((line) => <li key={line}>{line}</li>)}
        </ul>
      ) : null}
      <div className="ch-doc-act">
        <Button size="sm" variant="primary" icon="clip" loading={upload.isPending} onClick={() => picker.current?.click()}>
          העלאת הטופס למילוי (PDF)
        </Button>
        <Button
          size="sm"
          icon="eye"
          disabled={!currentUrl}
          onClick={() => void popup.show(currentUrl).catch((error) => setProblem(error?.message || 'לא ניתן לפתוח את הקובץ כעת.'))}
        >
          צפייה בקובץ הנוכחי
        </Button>
        <input ref={picker} type="file" hidden accept="application/pdf" onChange={(event) => { pick(event.target.files); event.target.value = ''; }} />
      </div>
      <FormError>{problem}</FormError>
      <DocumentModal popup={popup} title="הטופס למילוי" />
    </div>
  );
}

export function ChoicesScreen() {
  const params = useParams();
  const { me, typeName } = useSession();

  const unitId = toId(params.unitId);
  const bookingTypeId = toId(params.bookingTypeId);
  const isSuper = Boolean(me.is_super_admin);
  // the מפקדת מחנה domains: their form is view only, so this editing screen is closed for them
  const campType = bookingTypeId > 0 && !isTopicType(bookingTypeId);
  const administers = !campType && (isSuper || ADMINISTERS.some((prefix) => me.permissions.includes(`${prefix}${bookingTypeId}`)));
  const reload = useReloadChoices(bookingTypeId);

  const settings = useSettingsQuery(unitId, bookingTypeId, administers && unitId > 0);

  const canEditGuidelines = Boolean(settings.data?.can_edit_guidelines);
  const attachmentsNote = settings.data?.attachments_note ?? [];
  const attachmentsTemplateUrl = settings.data?.attachments_template_url ?? null;
  const fields = useMemo(() => {
    const rows = settings.data?.form_fields ?? [];
    return [...rows]
      .sort((a, b) => a.position - b.position || a.id - b.id)
      .map((row) => ({
        id: row.id,
        label: fieldPath(row, rows),
        ownLabel: row.field_display_name,
        helpUrl: row.help_url ?? null,
        canRename: Boolean(row.can_rename),
        canManageOptions: Boolean(row.can_manage_options),
      }));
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

  if (!unitId || !bookingTypeId) return <Denied>הכתובת אינה תקינה.</Denied>;
  if (campType) return <Denied>לא ניתן לערוך את מבנה הטופס בתחומי מפקדת מחנה.</Denied>;
  if (!administers) return <Denied>ניהול הבחירות שמור למנהל סוג הקריאה ביחידתו.</Denied>;

  return (
    <>
      <PageHead back={back} title={<span className="st-title"><DomainBadge bookingTypeId={bookingTypeId} />ניהול בחירות - {name}</span>} />
      <Card aria-label={`ניהול בחירות ${name}`} hint="שם שדה או אפשרות שמשתנים כאן משתקפים מיד בטופס פתיחת הקריאה">
        {settings.isPending ? (
          <div className="card-body"><Loading rows={6} /></div>
        ) : settings.isError ? (
          <div className="card-body">
            <ErrorNotice error={settings.error} title="לא ניתן לטעון את שדות הטופס." onRetry={() => void settings.refetch()} />
          </div>
        ) : !fields.length ? (
          <EmptyState title="אין שדות בטופס של סוג קריאה זה" />
        ) : (
          <div className="st-opt-split">
            <SideNav
              className="st-opt-nav"
              label="שדות הטופס"
              items={fields.map((field) => ({ id: field.id, label: field.label, meta: field.canManageOptions ? 'אפשרויות' : undefined }))}
              currentId={current?.id ?? null}
              onSelect={(id) => setPickedId(id)}
            />
            {current ? (
              <div className="ch-panel" key={current.id}>
                <div className="ch-panel-head">
                  <h3>{current.label}</h3>
                  {current.canRename ? (
                    <Button size="sm" icon="edit" onClick={() => setRenaming(current)} data-tip="שינוי שם השדה">
                      שינוי שם
                    </Button>
                  ) : null}
                </div>
                {current.canManageOptions ? (
                  <FieldChoices isSuper={isSuper} field={current} reload={reload} />
                ) : (
                  <p className="small muted" style={{ margin: 0 }}>
                    אפשרויות השדה הזה אינן נערכות במסך זה.
                  </p>
                )}
                {canEditGuidelines && current.helpUrl ? <GuidelinesFile isSuper={isSuper} helpUrl={current.helpUrl} /> : null}
                {attachmentsNote.length && current.id === fields[0]?.id ? (
                  <FormTemplateFile
                    isSuper={isSuper}
                    bookingTypeId={bookingTypeId}
                    note={attachmentsNote}
                    currentUrl={attachmentsTemplateUrl}
                    onUploaded={() => void settings.refetch()}
                  />
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </Card>
      {renaming ? (
        <FieldLabelDialog
          isSuper={isSuper}
          field={{ id: renaming.id, label: renaming.ownLabel }}
          others={fields.filter((field) => field.id !== renaming.id).map((field) => ({ field_display_name: field.ownLabel }))}
          reload={reload}
          onClose={() => setRenaming(null)}
        />
      ) : null}
    </>
  );
}
