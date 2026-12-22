'use client';

import { AnimatedText } from '@/components/ui/AnimatedText';
import { Button } from '@/components/ui/Button';
import { domainColor } from '@/lib/labels';
import { useToggleSet } from '@/lib/useToggleSet';
import { CategoryGroup, PendingTag, sectionOf, TOPIC_SECTIONS } from './CategoryGroup';
import { DomainBadge } from './DomainBadge';

const nameOf = (row) => row.display_name || row.name;

const DEFAULT_WORDS = { on: 'משויך', off: 'לא משויך', allOn: 'שיוך כל', allOff: 'ביטול שיוך כל', some: 'סוגים משויכים', none: 'סוגים, אין שיוך' };

export function DomainToggleCards({ rows, isOn, savedOn, disabled, onSet, sectionOfRow = (row) => sectionOf(row.id), words: given }) {
  const words = { ...DEFAULT_WORDS, ...given };
  const sections = TOPIC_SECTIONS.map((section) => ({ ...section, rows: rows.filter((row) => sectionOfRow(row) === section.id) })).filter(
    (section) => section.rows.length,
  );
  const [open, toggle] = useToggleSet(() => (sections.length === 1 ? [sections[0].id] : []));
  const changed = (row) => (savedOn ? Boolean(isOn(row)) !== Boolean(savedOn(row)) : false);

  return (
    <div className="pp-cards">
      {sections.map((section) => {
        const on = section.rows.filter(isOn).length;
        const all = on === section.rows.length;
        const pending = section.rows.some(changed);
        return (
          <CategoryGroup
            key={section.id}
            section={section}
            open={open.has(section.id)}
            onToggle={() => toggle(section.id)}
            className={pending ? 'pending' : ''}
            summary={<AnimatedText>{on ? `${on} מתוך ${section.rows.length} ${words.some}` : `${section.rows.length} ${words.none}`}</AnimatedText>}
            badge={<PendingTag show={pending} />}
          >
            <div className="dt-bar">
              <Button size="sm" variant="ghost" disabled={disabled} onClick={() => onSet(section.rows.map((row) => row.id), !all)}>
                {all ? `${words.allOff} ${section.label}` : `${words.allOn} ${section.label}`}
              </Button>
            </div>
            <div className="pp-cards-grid">
              {section.rows.map((row, index) => {
                const checked = Boolean(isOn(row));
                return (
                  <button
                    key={row.id}
                    type="button"
                    aria-pressed={checked}
                    aria-label={`${nameOf(row)}: ${checked ? words.on : words.off}`}
                    disabled={disabled}
                    onClick={() => onSet([row.id], !checked)}
                    className={`pp-card dt-card${checked ? ' set' : ''}${changed(row) ? ' changed' : ''}`}
                    style={{ '--dc': domainColor(row.id), '--i': index }}
                  >
                    <header>
                      <DomainBadge bookingTypeId={row.id} playOn="click" />
                      <b>{nameOf(row)}</b>
                      <span key={checked ? 'on' : 'off'} className={`pp-badge${checked ? '' : ' none'}`}>
                        {checked ? words.on : words.off}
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
