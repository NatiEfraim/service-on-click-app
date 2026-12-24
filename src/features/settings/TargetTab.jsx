'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ErrorNotice, Loading } from '@/components/ui/Feedback';
import { TargetDialog } from '@/features/targets/TargetDialog';
import { insightsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { fmtLongHours } from '@/lib/format';
import { DEFAULT_TARGET_HOURS } from '@/lib/targets';
import { useSession } from '@/providers/SessionProvider';

/** One target per type for every unit. The API tells it to whoever commands or approves the type in their own unit. */
export function TargetTab({ bookingTypeId, ownUnit = true }) {
  const { me, can } = useSession();
  const [editing, setEditing] = useState(false);

  // elsewhere the role on view may be of another unit: without an own-unit one the answer would lack this type
  const known = ownUnit || me.is_super_admin || ['admin_', 'approver_'].some((prefix) => me.permissions.includes(`${prefix}${bookingTypeId}`));
  const canSee = can('targets.manage') && known;
  const readOnly = !canSee && me.permissions.includes(`approver_${bookingTypeId}`);
  const canEdit = canSee && (me.is_super_admin || me.permissions.includes(`admin_${bookingTypeId}`));
  const query = useQuery({ queryKey: keys.targets, queryFn: ({ signal }) => (canSee ? insightsApi.targets(signal) : insightsApi.targetsView(signal)), enabled: canSee || readOnly, staleTime: 60_000 });

  if (!canSee && !readOnly) {
    return (
      <div className="st-panel-body st-readable-settings">
        <p style={{ margin: 0 }}>{known ? 'יעד הטיפול של התחום מוגדר על ידי מפקד המחנה או מנהל המערכת.' : 'יעד הטיפול זהה בכל היחידות, ואפשר לצפות בו כאן רק עם תפקיד בתחום הזה ביחידה שלך.'}</p>
        {can('dashboard.view') ? (
          <p style={{ margin: 0 }}>
            <Link href={`/dashboard?types=${bookingTypeId}`}>לדשבורד התחום, שבו מוצג היעד והחריגות ממנו</Link>
          </p>
        ) : null}
      </div>
    );
  }
  if (query.isPending) return <div className="st-panel-body st-readable-settings"><Loading rows={2} /></div>;
  if (query.isError) return <div className="st-panel-body st-readable-settings"><ErrorNotice error={query.error} onRetry={() => void query.refetch()} /></div>;

  const target = query.data.find((item) => item.booking_type_id === bookingTypeId) ?? null;
  const text = target ? fmtLongHours(target.target_hours) : `${fmtLongHours(DEFAULT_TARGET_HOURS)} (ברירת מחדל)`;

  return (
    <div className="st-panel-body st-readable-settings">
      <div className="setting" style={{ padding: 0, border: 0 }}>
        <div className="what">
          <b>יעד טיפול לתחום: {text}</b>
          <span>
            הזמן שבו קריאה בתחום צריכה להיסגר, מרגע פתיחתה. קריאה שעוברת אותו מסומנת כחורגת
            {target ? `, והתראה מוקדמת מופיעה ב-${Math.round((target.warn_ratio ?? 0.8) * 100)}% מהיעד` : ''}.
          </span>
        </div>
        {canEdit ? (
          <Button variant="primary" icon="edit" data-tour="target-edit" onClick={() => setEditing(true)}>
            {target ? 'עריכת היעד' : 'הגדרת יעד'}
          </Button>
        ) : (
          <span className="small muted">הגדרת היעד שמורה למנהל מערכת ולמפקד המחנה של התחום</span>
        )}
      </div>
      {editing ? <TargetDialog bookingTypeId={bookingTypeId} current={target} onClose={() => setEditing(false)} /> : null}
    </div>
  );
}
