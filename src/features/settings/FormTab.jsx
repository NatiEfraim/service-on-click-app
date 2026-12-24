'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chips';
import { EmptyState } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';
import { OPTION_FIELD_TYPES } from '@/lib/labels';
import { useSession } from '@/providers/SessionProvider';
import { attachmentsSetting } from './attachments';
import { AttachmentsCard } from './AttachmentsCard';
import { buildFieldTree, flattenNode } from './fieldTree';
import { FieldLabelDialog } from './FieldLabelDialog';
import { FormPreview } from './FormPreview';
import { useReloadSettings } from './useSettings';

function FieldRow({ node, settings, ordinal, onRename }) {
  const { field } = node;
  const choiceCount = OPTION_FIELD_TYPES.includes(field.field_type_id)
    ? settings.options.filter((option) => option.form_field_id === field.id).length
    : null;
  const style = node.depth > 1 ? { paddingInlineStart: 46 + (node.depth - 1) * 24 } : undefined;
  const notes = [
    choiceCount !== null ? `${choiceCount} אפשרויות` : null,
    field.used_by > 0 ? `מופיע ב-${field.used_by} קריאות` : null,
    node.depth > 0 ? 'חלק משדה אחר' : null,
  ].filter(Boolean);

  return (
    <div className={`frow${node.depth > 0 ? ' child' : ''}`} style={style}>
      <span className="st-ord" aria-hidden={ordinal ? undefined : true}>
        {ordinal ?? ''}
      </span>
      <div>
        <div className="t1">
          <span className="st-name">{field.field_display_name}</span>
          {field.is_required ? <Chip>חובה</Chip> : null}
          {field.editable ? <Chip tone="acc">מאשר יכול לעדכן</Chip> : null}
          {field.section === 'handler' ? <Chip tone="hold">למילוי הגורמים המטפלים</Chip> : null}
          {Number(field.col_span) > 1 ? <Chip>רוחב {field.col_span} מתוך 4</Chip> : null}
        </div>
        {notes.length ? <div className="t2">{notes.join(' · ')}</div> : null}
      </div>
      {field.can_rename || field.can_edit_required ? (
        <div className="st-actions">
          <Button size="sm" icon="edit" data-tip="עריכת השדה" aria-label={`עריכת השדה ${field.field_display_name}`} onClick={() => onRename(field)} />
        </div>
      ) : (
        <span className="st-empty-cell" />
      )}
    </div>
  );
}

export function FormTab({ unitId, bookingTypeId, settings }) {
  const { me } = useSession();
  const reload = useReloadSettings(unitId, bookingTypeId);
  const [renaming, setRenaming] = useState(null);
  const [previewing, setPreviewing] = useState(false);

  const { roots, orphans } = useMemo(() => buildFieldTree(settings.form_fields), [settings.form_fields]);
  const total = settings.form_fields.length;

  return (
    <div className="st-form">
      <div className="st-form-list">
        <div className="toolbar">
          <b>{total} שדות בטופס</b>
          <span className="grow" />
          <span className="small muted">מבנה הטופס קבוע.{settings.form_fields.every((field) => field.can_rename === false) ? '' : ' אפשר לשנות שמות שדות ואת אפשרויות הבחירה.'}</span>
          {total > 0 ? (
            <Button size="sm" icon="eye" onClick={() => setPreviewing(true)}>
              תצוגה מקדימה
            </Button>
          ) : null}
        </div>

        {total === 0 ? (
          <EmptyState title="ביחידה הזו עדיין אין שדות בטופס" />
        ) : (
          <div className="fields st-fields">
            {roots.map((node, index) => (
              <div key={node.field.id} className="st-item">
                {flattenNode(node).map((row, rowIndex) => (
                  <FieldRow key={row.field.id} node={row} settings={settings} ordinal={rowIndex === 0 ? index + 1 : undefined} onRename={setRenaming} />
                ))}
              </div>
            ))}
          </div>
        )}
        {orphans.length ? (
          <div className="fields st-fields">
            {orphans.map((field) => (
              <FieldRow key={field.id} node={{ field, depth: 1, children: [] }} settings={settings} onRename={setRenaming} />
            ))}
          </div>
        ) : null}
        <AttachmentsCard isSuper={me.is_super_admin} unitId={unitId} bookingTypeId={bookingTypeId} settings={settings} />
      </div>

      {previewing ? (
        <Modal wide title="כך הטופס ייראה למבקש" onClose={() => setPreviewing(false)}>
          <FormPreview hideTitle roots={roots} options={settings.options} sections={settings.sections} attachments={attachmentsSetting(settings)} />
        </Modal>
      ) : null}

      {renaming ? (
        <FieldLabelDialog
          isSuper={me.is_super_admin}
          field={{
            id: renaming.id,
            label: renaming.field_display_name,
            required: Boolean(renaming.is_required),
            canRename: renaming.can_rename !== false,
            canEditRequired: renaming.can_edit_required !== false,
          }}
          others={settings.form_fields.filter((other) => other.id !== renaming.id)}
          reload={reload}
          onClose={() => setRenaming(null)}
        />
      ) : null}
    </div>
  );
}
