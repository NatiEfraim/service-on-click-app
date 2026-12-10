'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
import { Modal } from '@/components/ui/Modal';
import { cleanViewName, VIEW_NAME_MAX, viewNameError, viewQuery } from '@/lib/localList';
import { useConfirm } from '@/providers/UiProvider';
import { useSavedViews } from './useSavedViews';

function NameDialog({ title, submitLabel, initial = '', views, exceptKey = null, onSave, onClose }) {
  const [name, setName] = useState(initial);
  const [tried, setTried] = useState(false);
  const error = viewNameError(views, name, exceptKey);
  const submit = (event) => {
    event?.preventDefault();
    setTried(true);
    if (error) return;
    onSave(cleanViewName(name));
    onClose();
  };
  return (
    <FormDialog title={title} submitLabel={submitLabel} formId="saved-view-form" dirty={name !== initial} onClose={onClose}>
      <form id="saved-view-form" onSubmit={submit} noValidate>
        <Field label="שם התצוגה">
          <input className="input" value={name} maxLength={VIEW_NAME_MAX} autoComplete="off" aria-invalid={tried && Boolean(error)} onChange={(event) => setName(event.target.value)} />
        </Field>
        {tried && error ? <FormError>{error}</FormError> : null}
      </form>
    </FormDialog>
  );
}

function ManageDialog({ views, onRename, onRemove, onClose }) {
  const confirm = useConfirm();
  const [renaming, setRenaming] = useState(null);
  const remove = async (view) => {
    const ok = await confirm({ title: `למחוק את התצוגה "${view.name}"?`, body: 'הסינון עצמו לא משתנה, רק הקיצור אליו נמחק.', confirmLabel: 'מחיקה', tone: 'danger' });
    if (ok) onRemove(view.key);
  };
  return (
    <>
      <Modal title="תצוגות שמורות" onClose={onClose} footer={<Button onClick={onClose}>סגירה</Button>}>
        {views.length ? (
          <ul className="saved-views-list">
            {views.map((view) => (
              <li key={view.key}>
                <b>{view.name}</b>
                <Button size="sm" variant="ghost" icon="edit" onClick={() => setRenaming(view)}>
                  שינוי שם
                </Button>
                <Button size="sm" variant="ghost" icon="trash" aria-label={`מחיקת ${view.name}`} onClick={() => void remove(view)} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty small">אין תצוגות שמורות.</div>
        )}
      </Modal>
      {renaming ? (
        <NameDialog title="שינוי שם תצוגה" submitLabel="שמירה" initial={renaming.name} views={views} exceptKey={renaming.key} onSave={(name) => onRename(renaming.key, name)} onClose={() => setRenaming(null)} />
      ) : null}
    </>
  );
}

/** The user's named filter combinations: one click applies one; the current filters can be saved under a name. */
export function SavedViews() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const views = useSavedViews();
  const [dialog, setDialog] = useState(null);
  const current = viewQuery(search.toString());
  const match = views.items.find((view) => view.query === current);

  const apply = (view) => router.replace(view.query ? `${pathname}?${view.query}` : pathname, { scroll: false });

  return (
    <div className="saved-views" role="group" aria-label="תצוגות שמורות">
      {views.items.map((view) => (
        <Button key={view.key} size="sm" className="view-pill" aria-pressed={view === match} onClick={() => apply(view)}>
          {view.name}
        </Button>
      ))}
      <Button size="sm" variant="ghost" icon="plus" disabled={Boolean(match)} data-tip={match ? `הסינון הזה שמור בשם "${match.name}"` : undefined} onClick={() => setDialog('save')}>
        שמירת התצוגה
      </Button>
      {views.items.length ? (
        <Button size="sm" variant="ghost" icon="edit" aria-label="ניהול התצוגות השמורות" data-tip="שינוי שם ומחיקה" onClick={() => setDialog('manage')} />
      ) : null}
      {dialog === 'save' ? <NameDialog title="שמירת התצוגה הנוכחית" submitLabel="שמירה" views={views.items} onSave={(name) => views.save(name, current)} onClose={() => setDialog(null)} /> : null}
      {dialog === 'manage' ? <ManageDialog views={views.items} onRename={views.rename} onRemove={views.remove} onClose={() => setDialog(null)} /> : null}
    </div>
  );
}
