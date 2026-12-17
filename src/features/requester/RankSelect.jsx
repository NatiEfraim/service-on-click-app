'use client';

import { useQuery } from '@tanstack/react-query';
import { requesterApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { NameSelect } from './NameSelect';

/**
 * The request form's rank field when SAP gave none: picked from the active ranks, like the users screen's RankField.
 * The form keeps the rank's name (the value the field always held), so value / onChange carry the name ('' = none).
 */
export function RankSelect(props) {
  const ranks = useQuery({ queryKey: keys.requesterRanks, queryFn: ({ signal }) => requesterApi.ranks(signal), staleTime: 5 * 60_000 });

  return (
    <NameSelect
      names={(ranks.data ?? []).map((rank) => rank.name)}
      disabled={!ranks.isSuccess}
      placeholder={ranks.isPending ? 'טוען דרגות…' : ranks.isError ? 'לא ניתן לטעון את הדרגות' : 'בחרו דרגה'}
      searchPlaceholder="חיפוש דרגה"
      emptyText="לא נמצאו דרגות"
      {...props}
    />
  );
}
