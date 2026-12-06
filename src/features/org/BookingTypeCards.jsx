'use client';

import { CategoryGroup, PendingTag, TOPIC_SECTIONS } from '@/components/booking/CategoryGroup';
import { DomainBadge } from '@/components/booking/DomainBadge';
import { AnimatedText } from '@/components/ui/AnimatedText';
import { Button } from '@/components/ui/Button';
import { domainColor } from '@/lib/labels';
import { useToggleSet } from '@/lib/useToggleSet';

const SECTION_OF_DOMAIN = { camp: 'service', infosec: 'infosec', ict: 'ict' };
const nameOf = (row) => row.display_name || row.name;

// The unit's / department's booking types, laid out like the user permissions dialog: a folding group per main
// category, a card per type with its domain picture, and a click on a card assigns or unassigns it.
export function BookingTypeCards({ rows, checkedOf, disabled, onSet }) {
  const sections = TOPIC_SECTIONS.map((section) => ({
    ...section,
    rows: rows.filter((row) => (SECTION_OF_DOMAIN[row.domain] ?? 'service') === section.id),
  })).filter((section) => section.rows.length);
  const [open, toggle] = useToggleSet(() => (sections.length === 1 ? [sections[0].id] : []));

  return (
    <div className="pp-cards">
      {sections.map((section) => {
        const on = section.rows.filter(checkedOf).length;
        const all = on === section.rows.length;
        const pending = section.rows.some((row) => Boolean(checkedOf(row)) !== Boolean(row.assigned));
        return (
          <CategoryGroup
            key={section.id}
            section={section}
            open={open.has(section.id)}
            onToggle={() => toggle(section.id)}
            className={pending ? 'pending' : ''}
            summary={<AnimatedText>{on ? `${on} מתוך ${section.rows.length} סוגים משויכים` : `${section.rows.length} סוגים, אין שיוך`}</AnimatedText>}
            badge={<PendingTag show={pending} />}
          >
            <div className="org-bt-bar">
              <Button size="sm" variant="ghost" disabled={disabled} onClick={() => onSet(section.rows.map((row) => row.id), !all)}>
                {all ? `ביטול שיוך כל ${section.label}` : `שיוך כל ${section.label}`}
              </Button>
            </div>
            <div className="pp-cards-grid">
              {section.rows.map((row, index) => {
                const checked = Boolean(checkedOf(row));
                const changed = checked !== Boolean(row.assigned);
                return (
                  <button
                    key={row.id}
                    type="button"
                    aria-pressed={checked}
                    aria-label={`${nameOf(row)}: ${checked ? 'משויך' : 'לא משויך'}`}
                    disabled={disabled}
                    onClick={() => onSet([row.id], !checked)}
                    className={`pp-card org-bt-card${checked ? ' set' : ''}${changed ? ' changed' : ''}`}
                    style={{ '--dc': domainColor(row.id), '--i': index }}
                  >
                    <header>
                      <DomainBadge bookingTypeId={row.id} playOn="click" />
                      <b>{nameOf(row)}</b>
                      <span key={checked ? 'on' : 'off'} className={`pp-badge${checked ? '' : ' none'}`}>
                        {checked ? 'משויך' : 'לא משויך'}
                      </span>
                    </header>
                  </button>
                );
              })}
            </div>
          </CategoryGroup>
        );
      })}
    </div>
  );
}
