'use client';

import { StatusChip } from '@/components/ui/Chips';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { useSession } from '@/providers/SessionProvider';
import { fullRoute } from './workflow-steps';

const CANCEL_NOTE = {
  free: (exceptWaits) => `המבקש יכול לבטל את הקריאה בעצמו עד שהיא נסגרת${exceptWaits}.`,
  approval: (exceptWaits) => `המבקש יכול לבקש ביטול עד שהקריאה נסגרת${exceptWaits}. הביטול ממתין לאישור מפקד התחום, ובינתיים הקריאה נשארת בשלב שלה.`,
};

function Moves({ step }) {
  return (
    <ul className="way-moves">
      {step.moves.map((move) => (
        <li key={move.id}>
          <b className={`way-act ${move.tone}`}>{move.label}</b>
          <span className="way-who">{move.who.join(', ')}</span>
          <span className="way-to">
            {move.to ? <Icon name="left" /> : null}
            {move.to ?? 'נשארת באותו שלב'}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function FullRouteDialog({ bookingTypeId, onClose }) {
  const { catalog, typeName } = useSession();
  const { steps, commander, requesterCancel, hasWaits } = fullRoute(bookingTypeId, catalog);
  const cancelNote = CANCEL_NOTE[requesterCancel]?.(hasWaits ? ', חוץ מהזמן שבו היא בהמתנה' : '');

  return (
    <Modal wide title={`המסלול המלא: ${typeName(bookingTypeId)}`} onClose={onClose}>
      <p className="muted">כל השלבים, מפתיחת הבקשה ועד שהיא נסגרת: באילו סטטוסים היא נמצאת בכל שלב, מי יכול לפעול ולאן היא עוברת.</p>
      <ol className="way">
        {steps.map((step, index) => (
          <li key={step.id} style={{ '--c': step.color }}>
            <span className="way-no" aria-hidden="true">{index + 1}</span>
            <h4>{step.label}</h4>
            {step.id === 'received' ? <p>המבקש שולח בקשה, והיא מגיעה אל: <b>{steps[index + 1]?.label}</b>.</p> : null}
            {step.statuses.length ? (
              <div className="way-statuses">
                <span className="muted small">{step.id === 'closed' ? 'הקריאה נסגרת באחד מהסטטוסים:' : 'סטטוסים בשלב:'}</span>
                {step.statuses.map((status) => <StatusChip key={status.id} statusId={status.id} label={status.label} bookingTypeId={bookingTypeId} />)}
              </div>
            ) : null}
            {step.moves.length ? <Moves step={step} /> : null}
          </li>
        ))}
      </ol>
      <ul className="way-notes">
        {commander ? <li>{commander} יכול לבצע כל פעולה בכל שלב.</li> : null}
        {cancelNote ? <li>{cancelNote}</li> : null}
      </ul>
    </Modal>
  );
}
