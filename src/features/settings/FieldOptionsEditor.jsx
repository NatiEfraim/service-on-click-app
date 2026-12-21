'use client';

import { useMutation } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/Feedback';
import { settingsApi } from '@/lib/api/endpoints';
import { isTopicType } from '@/lib/topicTypes';
import { useSession } from '@/providers/SessionProvider';
import { useConfirm, useToast } from '@/providers/UiProvider';
import { OptionDialog } from './OptionDialog';
import { buildOptionTree } from './options';
import { collapseOptionRow, OptionRows } from './OptionRows';
import { handleWriteError, useReloadSettings } from './useSettings';

export function FieldOptionsEditor({ unitId, bookingTypeId, settings, field, canEdit = false }) {
  const toast = useToast();
  const confirm = useConfirm();
  const reload = useReloadSettings(unitId, bookingTypeId);
  const { me } = useSession();
  const isSuper = Boolean(me.is_super_admin);
  const campForm = !isTopicType(bookingTypeId);
  const [target, setTarget] = useState(null);
  const tree = useMemo(() => buildOptionTree(settings.options ?? [], field.id), [settings.options, field.id]);

  const removal = useMutation({
    mutationFn: (option) => settingsApi.removeOption(isSuper, option.form_field_id, option.id),
    onSuccess: async (_data, option) => {
      await collapseOptionRow(option.id);
      toast('האפשרות הוסרה מהטופס. אם נבחרה בקריאות קיימות, היא נשמרת בהן.', 'ok');
      await reload();
    },
    onError: async (e) => {
      const shown = await handleWriteError(e, toast, reload);
      if (shown) toast(shown.message, 'bad');
    },
  });

  async function askRemove(node) {
    const ok = await confirm({
      title: 'הסרת אפשרות',
      // A camp option is never deleted: it is switched off, and the mobile app gets it as removed.
      body: campForm
        ? `להסיר את "${node.option.name}"? היא תוסר מהטופס כאן ובאפליקציה. ערכים שכבר נבחרו בקריאות קיימות יישארו.`
        : `להסיר את "${node.option.name}"? אם היא נבחרה בקריאות קיימות היא תוסר מהטופס בלבד והערכים שנשמרו יישארו; אחרת היא תימחק.`,
      confirmLabel: 'הסרה',
      tone: 'danger',
    });
    if (ok) removal.mutate(node.option);
  }

  const siblingOptions = ({ option, parent }) => {
    const parentId = parent?.id ?? option?.parent_id ?? null;
    return (settings.options ?? []).filter((other) => other.form_field_id === field.id && other.parent_id === parentId && other.id !== option?.id);
  };
  const siblingsFor = (target) => siblingOptions(target).map((other) => other.name);
  const requireCodeFor = (target) => {
    const others = siblingOptions(target);
    return others.length > 0 && others.every((other) => other.code);
  };

  return (
    <div className="st-field-options">
      <div className="st-field-options-list">
      {tree.length ? (
        <OptionRows
          nodes={tree}
          depth={0}
          canEdit={canEdit}
          onEdit={(option) => setTarget({ option, parent: null })}
          onAddChild={(parent) => setTarget({ parent })}
          onRemove={(node) => void askRemove(node)}
          lastRoot={tree.length === 1}
          removingId={removal.isPending ? removal.variables?.id ?? null : null}
        />
      ) : (
        <EmptyState title="אין אפשרויות בשדה זה">{canEdit ? 'הוסיפו אפשרות ראשונה.' : null}</EmptyState>
      )}
      </div>
      {canEdit ? (
        <div className="st-field-options-add">
          <Button size="sm" icon="plus" iconEnd onClick={() => setTarget({ parent: null })}>
            הוספת אפשרות
          </Button>
        </div>
      ) : null}
      {target ? (
        <OptionDialog
          key={`${target.option?.id ?? 'new'}-${target.parent?.id ?? 'root'}`}
          unitId={unitId}
          bookingTypeId={bookingTypeId}
          settings={settings}
          field={field}
          target={target}
          siblings={siblingsFor(target)}
          requireCode={requireCodeFor(target)}
          onClose={() => setTarget(null)}
        />
      ) : null}
    </div>
  );
}
