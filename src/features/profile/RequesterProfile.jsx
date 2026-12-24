'use client';

import { Chip } from '@/components/ui/Chips';
import { EmptyState } from '@/components/ui/Feedback';
import { ProfileAccess } from './ProfileAccess';
import { ProfileIdentity } from './ProfileIdentity';

/** The profile of a user with no management role: `user` is the `/user` answer, there is no session behind it. */
export function RequesterProfile({ user }) {
  const roles = (user.roles ?? []).map((role) => role.display_name?.trim()).filter(Boolean);
  return (
    <div className="profile">
      <ProfileIdentity name={user.name || user.personal_number} details={[['מספר אישי', user.personal_number]]} />
      <ProfileAccess title="ההרשאות שלי">
        {roles.length ? (
          <ul className="profile-roles" aria-label="תפקידים">
            {roles.map((role) => (
              <li key={role}><Chip>{role}</Chip></li>
            ))}
          </ul>
        ) : (
          <EmptyState title="אין לך תפקיד מיוחד" />
        )}
      </ProfileAccess>
    </div>
  );
}
