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
import { administersForm, editsSharedFiles } from '@/lib/unitPermissions';
import { useSession } from '@/providers/SessionProvider';
import { FieldLabelDialog } from './FieldLabelDialog';
import { FieldChoices } from './FieldChoices';
import { FormTemplateFile, GuidelinesFile } from './ChoicesDocs';
import { reloadSettings, useReloadSettings, useSettingsQuery } from './useSettings';
import { toId } from './constants';
import './settings.css';

/** After a save: this unit's settings, the changed field's choices, and the request form when it is the user's own unit's. */
function useReloadChoices(unitId, bookingTypeId, fieldId, ownUnit) {
  const client = useQueryClient();
  return useCallback(
    () =>
      Promise.all([
        client.invalidateQueries({ queryKey: keys.selectOptions(fieldId) }),
        reloadSettings(client, unitId, bookingTypeId),
        ownUnit ? client.invalidateQueries({ queryKey: [...REQUESTER_KEY, 'form', bookingTypeId] }) : null,
      ]),
    [client, unitId, bookingTypeId, fieldId, ownUnit],
  );
}

export function ChoicesScreen() {
  const params = useParams();
  const { me, typeName } = useSession();

  const unitId = toId(params.unitId);
  const bookingTypeId = toId(params.bookingTypeId);
  const isSuper = Boolean(me.is_super_admin);
  const campType = bookingTypeId > 0 && !isTopicType(bookingTypeId);
  const administers = !campType && administersForm(me, unitId, bookingTypeId);
  const reloadEveryUnit = useReloadSettings(unitId, bookingTypeId, true);
  const sharedFiles = editsSharedFiles(me, bookingTypeId);

  const settings = useSettingsQuery(unitId, bookingTypeId, administers && unitId > 0);

  const canEditGuidelines = sharedFiles && Boolean(settings.data?.can_edit_guidelines);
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
  const reload = useReloadChoices(unitId, bookingTypeId, current?.id, unitId === me.user.unit_id);

  const name = typeName(bookingTypeId);
  const back = (
    <Link href={`/manage/domains?unit=${unitId}`} className="btn sm ghost back">
      <Icon name="right" />
      חזרה לתחומי שירות
    </Link>
  );

  if (!unitId || !bookingTypeId) return <Denied>הכתובת אינה תקינה.</Denied>;
  if (campType) return <Denied>לא ניתן לערוך את מבנה הטופס בתחומי מפקדת מחנה.</Denied>;
  if (!administers) return <Denied>ניהול הבחירות שמור למנהל סוג הקריאה ביחידה הזו.</Denied>;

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
          <EmptyState title="ביחידה הזו עדיין אין טופס לסוג הקריאה" />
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
                {sharedFiles && attachmentsNote.length && current.id === fields[0]?.id ? (
                  <FormTemplateFile
                    isSuper={isSuper}
                    bookingTypeId={bookingTypeId}
                    note={attachmentsNote}
                    currentUrl={attachmentsTemplateUrl}
                    onUploaded={() => void reloadEveryUnit()}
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
