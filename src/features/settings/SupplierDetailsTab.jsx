'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Notice } from '@/components/ui/Feedback';
import { Switch } from '@/components/ui/Switch';
import { settingsApi } from '@/lib/api/endpoints';
import { invalidateWork } from '@/lib/api/keys';
import { useSaveMutation } from '@/lib/useSaveMutation';
import { reloadSettings } from './useSettings';

function whenEmpty(detail) {
  if (!detail.can_be_required) return 'תמיד רשות.';
  return detail.is_required ? 'אי אפשר לסיים קריאה כל עוד הוא ריק.' : 'אפשר לסיים קריאה גם בלעדיו.';
}

export function SupplierDetailsTab({ unitId, bookingTypeId, settings }) {
  const client = useQueryClient();
  const canEdit = Boolean(settings.can_edit_supplier_details);

  const save = useSaveMutation({
    mutationFn: ({ name, isRequired }) => settingsApi.saveRequiredSupplierDetail(unitId, bookingTypeId, name, isRequired),
    success: 'ההגדרה נשמרה ונרשמה בהיסטוריית השינויים.',
    reload: () => Promise.all([reloadSettings(client, unitId, bookingTypeId), invalidateWork(client)]),
  });

  return (
    <div className="st-readable-settings">
      <div className="st-readonly-bar">
        <Notice>
          מפקד התחום ממלא את הפרטים האלה באישור הסופי או אחריו. המבקש רואה אותם באתר, והם לא עוברים לאפליקציה.
          {canEdit ? '' : ' מפקד המחנה קובע מה חובה, וכאן זה מוצג לצפייה בלבד.'}
        </Notice>
      </div>
      {settings.supplier_details.map((detail) => (
        <div key={detail.name} className="setting">
          <div className="what">
            <b>{detail.label}</b>
            <span>{whenEmpty(detail)}</span>
          </div>
          {detail.can_be_required ? (
            <div className="vals">
              <Switch checked={detail.is_required} disabled={!canEdit || save.isPending} onChange={(isRequired) => save.mutate({ name: detail.name, isRequired })}>
                חובה לפני סיום
              </Switch>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
