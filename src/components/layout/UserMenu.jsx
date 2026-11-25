'use client';

import { initials } from '@/lib/format';
import { userRoles } from '@/lib/userRoles';
import { useSession } from '@/providers/SessionProvider';
import { Icon } from '@/components/ui/Icon';
import { useDropdown } from './menuHooks';

export function UserMenu() {
  const { me, unitName, typeName, signOut } = useSession();
  const { open, toggle, ref, hover, presence } = useDropdown();

  const name = me.user.full_name ?? me.user.personal_number;
  // the bar shows the highest role; the menu (it opens on hover) lists every role with its categories
  const roles = userRoles(me);
  const top = roles[0]?.label ?? '';
  const more = roles.length - 1;

  return (
    <div className="dd" ref={ref} {...hover}>
      <button type="button" className="userbtn" aria-haspopup="true" aria-expanded={open} onClick={toggle}>
        <span className="avatar">{initials(name)}</span>
        <span className="nm">
          {name}
          <small>{more > 0 ? `${top} · ועוד ${more}` : top}</small>
        </span>
        <Icon name="down" />
      </button>
      {presence.mounted ? (
        <div className="menu end" data-closing={presence.closing || undefined} style={{ minWidth: 280 }}>
          <div style={{ padding: 10 }}>
            <b>{name}</b>
            <div className="small muted">{unitName(me.user.unit_id)}</div>
            {roles.length ? (
              <ul className="user-roles">
                {roles.map((role) => (
                  <li key={role.label}>
                    <b>{role.label}</b>
                    {role.typeIds.length ? <span className="muted">{role.typeIds.map((id) => typeName(id)).join(', ')}</span> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="small muted">ללא תפקיד</div>
            )}
            <div className="small muted">
              מספר אישי <span className="serial">{me.user.personal_number}</span>
            </div>
          </div>
          <button type="button" className="mi" onClick={() => void signOut()}>
            <Icon name="logout" />
            התנתקות
          </button>
        </div>
      ) : null}
    </div>
  );
}
