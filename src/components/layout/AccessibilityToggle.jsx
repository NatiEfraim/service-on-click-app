'use client';

import { Switch } from '@/components/ui/Switch';

const HINT = 'טקסט גדול יותר, ניגודיות גבוהה, מסגרת מיקוד בולטת, קישורים מודגשים וללא אנימציות';

// The switch for the accessibility view; the state comes from useAccessibilityMode in the shell that owns it.
export function AccessibilityToggle({ mode }) {
  return (
    <div className="user-alerts">
      <Switch checked={mode.on} onChange={(value) => mode.setOn(value)} hint={HINT}>
        תצוגת נגישות
      </Switch>
    </div>
  );
}
