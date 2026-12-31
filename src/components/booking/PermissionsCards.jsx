'use client';

import { AnimatedText } from '@/components/ui/AnimatedText';
import { Switch } from '@/components/ui/Switch';
import { cellKey, heldRoles, REQUESTER, roleLabel, rolesAfterPress, roleTip, shownValue } from '@/features/people/permissions';
import { domainColor } from '@/lib/labels';
import { isTopicType } from '@/lib/topicTypes';
import { useToggleSet } from '@/lib/useToggleSet';
import { CategoryGroup, groupBySection, PendingTag } from './CategoryGroup';
import { DomainBadge } from './DomainBadge';

const NOTHING_CHANGED = new Set();

const rolesOf = (row, order) => order.filter((role) => row.cells[role]);

const lockOf = (row) => {
  const roleCells = Object.entries(row.cells).filter(([role]) => role !== REQUESTER).map(([, cell]) => cell);
  return roleCells.length && roleCells.every((cell) => cell.lock) ? roleCells[0].lock : null;
};

const isChanged = (row, changed) => Object.keys(row.cells).some((role) => changed.has(cellKey(role, row.bookingTypeId)));

const REQUESTER_TIP = 'המשתמש יוכל לפתוח קריאות בתחום זה. אינו תפקיד - אפשר להחזיק אותו גם יחד עם תפקיד.';

function DomainCard({ index = 0, row, roles, edits, busy, changed, onSetRoles, onSetRequester, typeName }) {
  const lock = lockOf(row);
  const held = heldRoles(row, roles, edits);
  const requester = isTopicType(row.bookingTypeId) ? null : row.cells[REQUESTER];
  return (
    <article
      className={`pp-card${held.length ? ' set' : ''}${isChanged(row, changed) ? ' changed' : ''}${lock ? ' locked' : ''}`}
      style={{ '--dc': domainColor(row.bookingTypeId), '--i': index }}
      data-tip={lock ?? undefined}
    >
      <header>
        <DomainBadge bookingTypeId={row.bookingTypeId} />
        <b>{typeName(row.bookingTypeId)}</b>
        <span key={held.join() || 'none'} className={`pp-badge${held.length ? '' : ' none'}`}>{held.length ? held.map((role) => roleLabel(role, row.bookingTypeId)).join(' + ') : 'ללא תפקיד'}</span>
      </header>
      <div className="pp-card-roles">
        {rolesOf(row, roles).map((role) => (
          <button
            key={role}
            type="button"
            aria-pressed={held.includes(role)}
            disabled={Boolean(row.cells[role].lock) || busy}
            data-tip={lock ? undefined : (row.cells[role].lock ?? roleTip(role, row.bookingTypeId))}
            onClick={() => onSetRoles(row, rolesAfterPress(held, role))}
          >
            {roleLabel(role, row.bookingTypeId)}
          </button>
        ))}
      </div>
      {requester ? (
        <div className="pp-card-requester" data-tip={requester.lock ? (lock ? undefined : requester.lock) : REQUESTER_TIP}>
          <Switch
            status
            checked={shownValue(row, REQUESTER, edits) === true}
            disabled={Boolean(requester.lock) || busy}
            onChange={(value) => onSetRequester(row, value)}
          >
            פתיחת קריאה
          </Switch>
        </div>
      ) : null}
    </article>
  );
}

export function PermissionsCards({ matrix, edits, busy = false, changed = NOTHING_CHANGED, onSetRoles, onSetRequester, typeName }) {
  const sections = groupBySection(matrix.rows, (row) => row.bookingTypeId).map((section) => ({ ...section, rows: section.items }));
  const [open, toggle] = useToggleSet(() => (sections.length === 1 ? [sections[0].id] : []));

  return (
    <div className="pp-cards">
      {sections.map((section) => {
        const isOpen = open.has(section.id);
        const assigned = section.rows.filter((row) => heldRoles(row, matrix.roles, edits).length).length;
        const pending = section.rows.some((row) => isChanged(row, changed));
        return (
          <CategoryGroup
            key={section.id}
            section={section}
            className={pending ? 'pending' : ''}
            open={isOpen}
            onToggle={() => toggle(section.id)}
            summary={<AnimatedText>{assigned ? `${assigned} מתוך ${section.rows.length} תחומים משובצים` : `${section.rows.length} תחומים, אין שיבוץ`}</AnimatedText>}
            badge={<PendingTag show={pending} />}
          >
            <div className="pp-cards-grid">
              {section.rows.map((row, index) => (
                <DomainCard key={row.bookingTypeId} index={index} row={row} roles={matrix.roles} edits={edits} busy={busy} changed={changed} onSetRoles={onSetRoles} onSetRequester={onSetRequester} typeName={typeName} />
              ))}
            </div>
          </CategoryGroup>
        );
      })}
    </div>
  );
}
