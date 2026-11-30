'use client';

import { CategoryGroup, groupBySection } from '@/components/booking/CategoryGroup';
import { DomainBadge } from '@/components/booking/DomainBadge';
import { AnimatedText } from '@/components/ui/AnimatedText';
import { usePresence } from '@/components/ui/usePresence';

/** How long "שינויים ממתינים" takes to fade out (matches .pp-group-pending[data-closing] in people.css). */
const PENDING_EXIT_MS = 150;

/** "שינויים ממתינים": fades in when a change waits in the category, and fades out (instead of vanishing) when none does. */
function PendingTag({ show }) {
  const presence = usePresence(show, PENDING_EXIT_MS);
  if (!presence.mounted) return null;
  return <span className="pp-group-pending" data-closing={presence.closing || undefined}>שינויים ממתינים</span>;
}
import { domainColor } from '@/lib/labels';
import { Switch } from '@/components/ui/Switch';
import { cellKey, REQUESTER, roleLabel, shownValue } from './permissions';
import { useToggleSet } from '@/lib/useToggleSet';

/**
 * The permissions grid as domain cards, inside three main categories that open and close: מפקדת מחנה, ביטחון מידע,
 * תקשוב. A person holds at most one role per domain, so each card is a choice among the roles that domain actually has
 * (no column per role, no "—" for the roles it does not have). Built on the same matrix, edits and locks as before.
 */

/** The role a domain is set to now (with the edits), or null; the requester flag is not a role. */
function currentRole(row, edits) {
  return Object.keys(row.cells).find((role) => role !== REQUESTER && shownValue(row, role, edits)) ?? null;
}

/** The roles of a domain, in the matrix's column order. */
const rolesOf = (row, order) => order.filter((role) => row.cells[role]);

/**
 * A domain's lock: only when every one of its roles is closed to the caller (their own row, a domain they do not manage,
 * or roles only the super admin grants); a role that alone is closed disables just its own button.
 */
const lockOf = (row) => {
  const roleCells = Object.entries(row.cells).filter(([role]) => role !== REQUESTER).map(([, cell]) => cell);
  return roleCells.length && roleCells.every((cell) => cell.lock) ? roleCells[0].lock : null;
};

/** Whether this domain's choice differs from what is saved. */
const isChanged = (row, changed) => Object.keys(row.cells).some((role) => changed.has(cellKey(role, row.bookingTypeId)));

/** The tooltip of the requester switch when it is open: what turning it on gives the person. */
const REQUESTER_TIP = 'המשתמש יוכל לפתוח קריאות בתחום זה. אינו תפקיד - אפשר להחזיק אותו גם יחד עם תפקיד.';

/**
 * One domain: its icon and name, its role as a badge, a button for each of its roles (again to remove), and - where the
 * domain's requester is the plain user - a switch for whether the person may open requests in it (is_user).
 */
function DomainCard({ index = 0, row, roles, edits, busy, changed, onSetRole, onSetRequester, typeName }) {
  const lock = lockOf(row);
  const now = currentRole(row, edits);
  // the requester flag exists only on a domain whose requester is the plain user (the server sends `is_user` there)
  const requester = row.cells[REQUESTER];
  return (
    <article
      className={`pp-card${now ? ' set' : ''}${isChanged(row, changed) ? ' changed' : ''}${lock ? ' locked' : ''}`}
      style={{ '--dc': domainColor(row.bookingTypeId), '--i': index }}
      data-tip={lock ?? undefined}
    >
      <header>
        {/* the site's domain tile (as in the requests list): the picture at a size where its outline stays sharp */}
        <DomainBadge bookingTypeId={row.bookingTypeId} />
        <b>{typeName(row.bookingTypeId)}</b>
        {/* a role as this domain's route names it (the desk's vice approver is its נציג מוקד) */}
        <span key={now ?? 'none'} className={`pp-badge${now ? '' : ' none'}`}>{now ? roleLabel(now, row.bookingTypeId) : 'ללא תפקיד'}</span>
      </header>
      <div className="pp-card-roles">
        {rolesOf(row, roles).map((role) => (
          <button
            key={role}
            type="button"
            aria-pressed={now === role}
            disabled={Boolean(row.cells[role].lock) || busy}
            data-tip={!lock && row.cells[role].lock ? row.cells[role].lock : undefined}
            onClick={() => onSetRole(row, now === role ? null : role)}
          >
            {roleLabel(role, row.bookingTypeId)}
          </button>
        ))}
      </div>
      {/* Not one of the domain's roles: a person may hold a role and still open requests, so it is a switch of its own.
          Its hint says why it is closed (unless the whole card already says so), or what turning it on gives. */}
      {requester ? (
        <div className="pp-card-requester" data-tip={requester.lock ? (lock ? undefined : requester.lock) : REQUESTER_TIP}>
          <Switch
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

/**
 * The three main categories, closed at first: each header says how many of its domains hold a role and whether any has a
 * change waiting; pressing it opens (or closes) its domain cards.
 */
export function PermissionsCards({ matrix, edits, busy, changed, onSetRole, onSetRequester, typeName }) {
  // the main categories (CategoryGroup): the service domains, ביטחון מידע, תקשוב
  const sections = groupBySection(matrix.rows, (row) => row.bookingTypeId).map((section) => ({ ...section, rows: section.items }));
  // a single category (a camp commander has only מפקדת מחנה) starts open: there is nothing to choose between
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
            // the count crossfades when it changes (the old text fades out as the new one fades in)
            summary={<AnimatedText>{assigned ? `${assigned} מתוך ${section.rows.length} תחומים משובצים` : `${section.rows.length} תחומים, אין שיבוץ`}</AnimatedText>}
            badge={<PendingTag show={pending} />}
          >
            <div className="pp-cards-grid">
              {section.rows.map((row, index) => (
                <DomainCard key={row.bookingTypeId} index={index} row={row} roles={matrix.roles} edits={edits} busy={busy} changed={changed} onSetRole={onSetRole} onSetRequester={onSetRequester} typeName={typeName} />
              ))}
            </div>
          </CategoryGroup>
        );
      })}
    </div>
  );
}
