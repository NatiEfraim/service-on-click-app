'use client';

import { Switch } from '@/components/ui/Switch';

const HINT = 'טקסט גדול יותר, ניגודיות גבוהה, מסגרת מיקוד בולטת, קישורים מודגשים וללא אנימציות';

export function AccessibilityToggle({ mode }) {
  return (
    <div className="user-alerts">
      <Switch checked={mode.on} onChange={(value) => mode.setOn(value)} hint={HINT}>
        תצוגת נגישות
      </Switch>
    </div>
  );
}
