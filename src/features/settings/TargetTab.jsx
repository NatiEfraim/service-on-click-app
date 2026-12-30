'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ErrorNotice, Loading } from '@/components/ui/Feedback';
import { nextRange } from '@/features/targets/target-form';
import { TargetDialog } from '@/features/targets/TargetDialog';
import { TargetList } from '@/features/targets/TargetList';
import { insightsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { fmtLongHours } from '@/lib/format';
import { DEFAULT_TARGET_HOURS } from '@/lib/targets';
import { useSession } from '@/providers/SessionProvider';

export function TargetTab({ bookingTypeId }) {
  const { me, can } = useSession();
  const [range, setRange] = useState(null);

  const canSet = can('targets.manage') && (me.is_super_admin || me.permissions.includes(`admin_${bookingTypeId}`));
  const query = useQuery({ queryKey: keys.targetForm(bookingTypeId), queryFn: ({ signal }) => insightsApi.targetForm(bookingTypeId, signal), enabled: canSet, staleTime: 60_000 });

  if (!canSet) {
    return (
      <div className="st-panel-body st-readable-settings">
        <p style={{ margin: 0 }}>יעד הטיפול של התחום מוגדר על ידי מפקד המחנה או מנהל המערכת.</p>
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

  const { targets } = query.data;

  return (
    <div className="st-panel-body st-readable-settings">
      <div className="setting" style={{ padding: 0, border: 0 }}>
        <div className="what">
          <b>{targets.length ? 'יעדי הטיפול של התחום' : `יעד טיפול לתחום: ${fmtLongHours(DEFAULT_TARGET_HOURS)} (ברירת מחדל)`}</b>
          <span>
            {targets.length
              ? 'תוך כמה זמן קריאה בתחום צריכה להגיע מתחנה לתחנה. קריאה שעברה את היעד מסומנת כחורגת.'
              : 'הזמן מפתיחת הקריאה ועד סגירתה. אפשר לקבוע יעד אחר, מאיזו תחנה עד איזו תחנה, וגם יעד שונה לפי בחירה בטופס.'}
          </span>
        </div>
        <Button variant="primary" icon={targets.length ? 'plus' : 'edit'} onClick={() => setRange(nextRange(query.data))}>
          {targets.length ? 'יעד נוסף' : 'הגדרת יעד'}
        </Button>
      </div>
      {targets.length ? <TargetList targets={targets} onEdit={setRange} /> : null}
      {range ? <TargetDialog bookingTypeId={bookingTypeId} range={range} onClose={() => setRange(null)} /> : null}
    </div>
  );
}
