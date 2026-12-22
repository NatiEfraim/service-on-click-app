'use client';

import { useQuery } from '@tanstack/react-query';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { requesterApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';

export function RankSelect({ value, onChange, ...buttonProps }) {
  const ranks = useQuery({ queryKey: keys.requesterRanks, queryFn: ({ signal }) => requesterApi.ranks(signal), staleTime: 5 * 60_000 });
  const names = (ranks.data ?? []).map((rank) => rank.name);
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
