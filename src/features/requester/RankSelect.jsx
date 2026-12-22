'use client';

import { useQuery } from '@tanstack/react-query';
import { requesterApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { NameSelect } from './NameSelect';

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
