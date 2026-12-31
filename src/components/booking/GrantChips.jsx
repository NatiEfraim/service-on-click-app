import { Chip } from '@/components/ui/Chips';
import { grantChip, grantsByLabel } from '@/features/people/permissions';

export function GrantChips({ grants, typeName }) {
  return grantsByLabel(grants).map((grant) => {
    const chip = grantChip(grant, typeName);
    return (
      <Chip key={grant.role} tone={grant.role === 'admin' ? 'hold' : 'acc'} title={chip.title}>
        {chip.label}
      </Chip>
    );
  });
}
