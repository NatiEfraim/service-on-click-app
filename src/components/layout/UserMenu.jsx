'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { initials } from '@/lib/format';
import { isProfilePath, PROFILE_PATH } from '@/lib/nav';
import { needsUnitList, rolesAnywhere, unitAccess } from '@/lib/userRoles';
import { useSession } from '@/providers/SessionProvider';
import { Icon } from '@/components/ui/Icon';
import { Switch } from '@/components/ui/Switch';
import { endViewAs } from '@/lib/viewAs';
import { useDropdown } from './menuHooks';
import { AccessibilityToggle } from './AccessibilityToggle';
import { accessibilityUserKey, useAccessibilityMode } from '@/lib/accessibilityMode';
import { DomainBadge } from '@/components/booking/DomainBadge';
import { RoleList, UnitRoleList } from '@/components/booking/UnitRoleList';
import { fmtAgo } from '@/lib/format';
import { useBookingDrawer } from '@/features/bookings/useBookingDrawer';
import { useRecentBookings } from '@/features/bookings/useRecentBookings';
import { openPalette, PALETTE_SHORTCUT } from '@/features/palette/openPalette';

export function UserMenu({ alerts = null, onViewAs = null }) {
  const { me, unitName, signOut } = useSession();
  const pathname = usePathname();
  const { open, toggle, ref, hover, presence } = useDropdown();

  const recent = useRecentBookings();
  const a11y = useAccessibilityMode(accessibilityUserKey(me.user));
  const drawer = useBookingDrawer();
  const name = me.user.full_name ?? me.user.personal_number;
  const roles = rolesAnywhere(me);
  const units = unitAccess(me);
  const byUnit = needsUnitList(units);
  const top = roles[0]?.label ?? '';
  const more = roles.length - 1;

  return (
    <div className="dd" ref={ref} {...hover}>
      <button type="button" className="userbtn" aria-label={name} title={name} aria-haspopup="true" aria-expanded={open} onClick={toggle}>
        <span className="avatar">{initials(name)}</span>
        <span className="nm">
          {name}
          <small>{more > 0 ? `${top} · ועוד ${more}` : top}</small>
        </span>
        <Icon name="down" />
      </button>
      {presence.mounted ? (
        <div className="menu end" data-closing={presence.closing || undefined} style={byUnit ? { width: 360 } : { minWidth: 280 }}>
          <div style={{ padding: 10 }}>
            <b>{name}</b>
            {byUnit ? (
              <div className="scroll-y user-units" role="region" aria-label="ההרשאות שלי לפי יחידות" tabIndex={0}>
                <UnitRoleList units={units} />
              </div>
            ) : (
              <>
                <div className="small muted">{unitName(me.user.unit_id)}</div>
                <RoleList roles={roles} />
              </>
            )}
            <div className="small muted">
              מספר אישי <span className="serial">{me.user.personal_number}</span>
            </div>
          </div>
          <Link href={PROFILE_PATH} aria-current={isProfilePath(pathname) ? 'page' : undefined} onClick={toggle}>
            <Icon name="user" />
            הפרופיל שלי
          </Link>
          {recent.items.length ? (
            <div className="user-recent" role="group" aria-labelledby="user-recent-head">
              <div id="user-recent-head" className="user-recent-head small muted">נצפו לאחרונה</div>
              {recent.items.map((item) => (
                <button key={item.key} type="button" className="mi user-recent-item" onClick={() => { toggle(); drawer.open(item.key); }}>
                  {item.typeId ? <DomainBadge bookingTypeId={item.typeId} size="sm" /> : <Icon name="file" />}
                  <span className="user-recent-text">
                    <span>{item.title || 'קריאה ' + item.serial}</span>
                    <span className="small muted">{[item.type, item.serial].filter(Boolean).join(' · ')} · {fmtAgo(item.at)}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : null}
          <button type="button" className="mi" onClick={() => { toggle(); openPalette(); }}>
            <Icon name="search" />
            <span style={{ flex: 1 }}>חיפוש מהיר</span>
            <kbd>{PALETTE_SHORTCUT}</kbd>
          </button>
          {alerts?.supported ? (
            <div className="user-alerts">
              <Switch status checked={alerts.on} disabled={alerts.blocked} onChange={(value) => void alerts.setOn(value)} hint={alerts.blocked ? 'ההתראות חסומות בהגדרות הדפדפן לאתר זה' : 'כשהלשונית ברקע ומגיעות קריאות חדשות שממתינות לך'}>
                התראות בדפדפן
              </Switch>
            </div>
          ) : null}
          <AccessibilityToggle mode={a11y} />
          {onViewAs ? (
            <button type="button" className="mi" onClick={() => { toggle(); onViewAs(); }}>
              <Icon name="eye" />
              {me.view_as ? 'החלפת תצוגה' : 'תצוגה כ…'}
            </button>
          ) : null}
          {me.view_as ? (
            <button type="button" className="mi" onClick={() => endViewAs()}>
              <Icon name="right" />
              חזרה לתצוגה שלי
            </button>
          ) : null}
          <button type="button" className="mi" onClick={() => void signOut()}>
            <Icon name="logout" />
            התנתקות
          </button>
        </div>
      ) : null}
    </div>
  );
}
