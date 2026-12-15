'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';
import { DomainBadge } from '@/components/booking/DomainBadge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Denied, EmptyState, ErrorNotice, Loading } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { PageHead } from '@/components/ui/PageHead';
import { SideNav } from '@/components/ui/SideNav';
import { REQUESTER_KEY } from '@/features/requester/useRequester';
import { keys } from '@/lib/api/keys';
import { fieldPath } from './options';
import { isTopicType } from '@/lib/topicTypes';
import { useSession } from '@/providers/SessionProvider';
import { FieldLabelDialog } from './FieldLabelDialog';
import { FieldChoices } from './FieldChoices';
import { FormTemplateFile, GuidelinesFile } from './ChoicesDocs';
import { useSettingsQuery } from './useSettings';
import { toId } from './constants';
import './settings.css';

const ADMINISTERS = ['admin_', 'admin_ict_', 'infosec_officer_'];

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
