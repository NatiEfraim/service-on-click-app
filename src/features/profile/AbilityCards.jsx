import { DomainBadge } from '@/components/booking/DomainBadge';
import { Chip } from '@/components/ui/Chips';

/** A role's sentence as its separate actions: split at commas and at a joined "ול…", an "עם…" tail stays with its action. */
export function actionsOf(text) {
  const parts = text.replace(/\.$/, '').split(/,\s*|\s+ו(?=ל)/);
  const actions = [];
  for (const part of parts) {
    if (actions.length && !part.startsWith('ל')) actions[actions.length - 1] += `, ${part}`;
    else actions.push(part);
  }
  return actions;
}

/** Each domain under the highest role held in it (abilities come highest first); a role left with no domain is dropped. */
export function groupsOf(abilities) {
  const seen = new Set();
  return abilities
    .map((ability) => {
      const types = ability.types.filter((type) => !seen.has(type.id));
      types.forEach((type) => seen.add(type.id));
      return { ...ability, types };
    })
    .filter((group) => group.types.length);
}

function Check() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--ok)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12.5l4.2 4.2L19 7" />
    </svg>
  );
}

/** What a role lets the person do, beside the domains they hold it in: one pair of cards per role. `abilities`: [{ key, label, text, types: [{ id, name }] }]. */
export function AbilityCards({ abilities }) {
  const groups = groupsOf(abilities);
  const several = groups.length > 1;
  return groups.map((group) => (
    <div className="profile-cards" key={group.key}>
      <section className="profile-card">
        <h3>{several ? `מה אתה יכול לעשות כ${group.label}` : 'מה אתה יכול לעשות'}</h3>
        <ul className="profile-can">
          {actionsOf(group.text).map((action) => <li key={action}><Check />{action}</li>)}
        </ul>
      </section>
      <section className="profile-card">
        <h3>{several ? `התחומים שבהם אתה ${group.label}` : 'התחומים שבאחריותך'} ({group.types.length})</h3>
        <ul className="profile-chips">
          {group.types.map((type) => <li key={type.id}><Chip><DomainBadge bookingTypeId={type.id} src={type.img} size="sm" />{type.name}</Chip></li>)}
        </ul>
      </section>
    </div>
  ));
}
