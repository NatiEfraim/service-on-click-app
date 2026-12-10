import { Guard } from '@/components/layout/Guard';
import { UsersScreen } from '@/features/people/UsersScreen';

export default function UsersPage() {
  return (
    <Guard title={'משתמשים והרשאות'} capability="users.manage">
      <UsersScreen />
    </Guard>
  );
}
