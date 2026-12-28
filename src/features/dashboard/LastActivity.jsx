import { fmtAgo, fmtDateTime } from '@/lib/format';
import { ROLE_NAME } from '@/lib/labels';

const ACTIVITY_ROLES = ['approver', 'vice_approver', 'barber'];

function actionText(action, statusLabel) {
  if (action.action === 'booking.status_change' && action.status_id) return `העביר את קריאה ${action.serial} ל"${statusLabel(action.status_id)}"`;
  if (action.action === 'booking.values.update') return `עדכן פרטים בקריאה ${action.serial}`;
  return `פעל בקריאה ${action.serial}`;
}

export function LastActivity({ activity, statusLabel }) {
  return (
    <ul className="last-activity" style={{ listStyle: 'none', margin: '6px 0 0', padding: 0, display: 'grid', gap: 2, fontSize: 13, color: 'var(--ink-2)' }}>
      {ACTIVITY_ROLES.filter((id) => activity[id]).map((id) => {
        const { last_view: view, last_action: action } = activity[id];
        return (
          <li key={id}>
            <strong style={{ color: 'var(--ink)' }}>{ROLE_NAME[id]}</strong>
            {' · '}
            {view ? <span title={fmtDateTime(view.at)}>{view.name} צפה {fmtAgo(view.at)}</span> : 'עדיין לא צפה בתחום'}
            {' · '}
            {action ? <span title={fmtDateTime(action.at)}>פעולה אחרונה: {action.name} {actionText(action, statusLabel)}, {fmtAgo(action.at)}</span> : 'אין פעולות בתחום'}
          </li>
        );
      })}
    </ul>
  );
}
