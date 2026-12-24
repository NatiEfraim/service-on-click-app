'use client';

import { CategoryGroup, groupBySection, PendingTag } from '@/components/booking/CategoryGroup';
import { DomainBadge } from '@/components/booking/DomainBadge';
import { AnimatedText } from '@/components/ui/AnimatedText';
import { domainColor } from '@/lib/labels';
import { Switch } from '@/components/ui/Switch';
import { cellKey, REQUESTER, roleLabel, shownValue } from './permissions';
import { isTopicType } from '@/lib/topicTypes';
import { useToggleSet } from '@/lib/useToggleSet';

function currentRole(row, edits) {
  return Object.keys(row.cells).find((role) => role !== REQUESTER && shownValue(row, role, edits)) ?? null;
}

const rolesOf = (row, order) => order.filter((role) => row.cells[role]);

const lockOf = (row) => {
  const roleCells = Object.entries(row.cells).filter(([role]) => role !== REQUESTER).map(([, cell]) => cell);
  return roleCells.length && roleCells.every((cell) => cell.lock) ? roleCells[0].lock : null;
};

const isChanged = (row, changed) => Object.keys(row.cells).some((role) => changed.has(cellKey(role, row.bookingTypeId)));

const REQUESTER_TIP = 'המשתמש יוכל לפתוח קריאות בתחום זה. אינו תפקיד - אפשר להחזיק אותו גם יחד עם תפקיד.';

function DomainCard({ index = 0, row, roles, edits, busy, changed, onSetRole, onSetRequester, typeName, blockedRoles, blockedReason }) {
  const lock = lockOf(row);
  // a blocked role can still be revoked; it only cannot be newly granted
  // an `invalid` cell is a held grant that cannot be saved again: it can only be turned off
  const cellLock = (role) =>
    row.cells[role].lock ?? (row.cells[role].invalid && now !== role ? row.cells[role].invalid : null) ?? (blockedRoles?.has(role) && !row.cells[role].value ? blockedReason : null);
  const now = currentRole(row, edits);
  const labelOf = (role) => row.cells[role]?.label ?? roleLabel(role, row.bookingTypeId);
  const requester = isTopicType(row.bookingTypeId) ? null : row.cells[REQUESTER];
  return (
    <article
      className={`pp-card${now ? ' set' : ''}${isChanged(row, changed) ? ' changed' : ''}${lock ? ' locked' : ''}`}
      style={{ '--dc': domainColor(row.bookingTypeId), '--i': index }}
      data-tip={lock ?? undefined}
    >
      <header>
        <DomainBadge bookingTypeId={row.bookingTypeId} />
        <b>{typeName(row.bookingTypeId)}</b>
        <span key={now ?? 'none'} className={`pp-badge${now ? '' : ' none'}`}>{now ? labelOf(now) : 'ללא תפקיד'}</span>
      </header>
      <div className="pp-card-roles">
        {rolesOf(row, roles).map((role) => (
          <button
            key={role}
            type="button"
            aria-pressed={now === role}
            disabled={Boolean(cellLock(role)) || busy}
            data-tip={(!lock && (cellLock(role) || row.cells[role].invalid)) || undefined}
            onClick={() => onSetRole(row, now === role ? null : role)}
          >
            {labelOf(role)}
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

/** `blockedRoles` may not be newly granted here (`blockedReason` says why); cells already held stay revocable. */
export function PermissionsCards({ matrix, edits, busy, changed, onSetRole, onSetRequester, typeName, blockedRoles, blockedReason }) {
  const sections = groupBySection(matrix.rows, (row) => row.bookingTypeId).map((section) => ({ ...section, rows: section.items }));
  const [open, toggle] = useToggleSet(() => (sections.length === 1 ? [sections[0].id] : []));

  return (
    <div className="pp-cards">
      {sections.map((section) => {
        const isOpen = open.has(section.id);
        const assigned = section.rows.filter((row) => currentRole(row, edits)).length;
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
                <DomainCard key={row.bookingTypeId} index={index} row={row} roles={matrix.roles} edits={edits} busy={busy} changed={changed} onSetRole={onSetRole} onSetRequester={onSetRequester} typeName={typeName} blockedRoles={blockedRoles} blockedReason={blockedReason} />
              ))}
            </div>
          </CategoryGroup>
        );
      })}
    </div>
  );
}
