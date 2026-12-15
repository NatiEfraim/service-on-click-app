'use client';

import { useQuery } from '@tanstack/react-query';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { requesterApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';

/**
 * The request form's rank field when SAP gave none: picked from the active ranks, like the users screen's RankField.
 * The form keeps the rank's name (the value the field always held), so value / onChange carry the name ('' = none).
 */
export function RankSelect({ value, onChange, ...buttonProps }) {
  const ranks = useQuery({ queryKey: keys.requesterRanks, queryFn: ({ signal }) => requesterApi.ranks(signal), staleTime: 5 * 60_000 });
  const names = (ranks.data ?? []).map((rank) => rank.name);
  // a name typed or filled in earlier that is not in the list still shows as chosen
  const options = value && !names.includes(value) ? [value, ...names] : names;

  return (
    <SearchSelect
      value={value}
      disabled={!ranks.isSuccess}
      placeholder={ranks.isPending ? 'טוען דרגות…' : ranks.isError ? 'לא ניתן לטעון את הדרגות' : 'בחרו דרגה'}
      searchPlaceholder="חיפוש דרגה"
      emptyText="לא נמצאו דרגות"
      options={options}
      optionValue={(name) => name}
      optionLabel={(name) => name}
      onChange={onChange}
      {...buttonProps}
    />
  );
}
