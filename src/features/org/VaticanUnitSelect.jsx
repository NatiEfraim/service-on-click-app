'use client';

import { useQuery } from '@tanstack/react-query';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { orgApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';

export const useVaticanUnits = (enabled = true) =>
  useQuery({ queryKey: keys.vaticanUnits, queryFn: ({ signal }) => orgApi.vaticanUnits(signal), enabled });

const unitId = (choice) => choice.vatican_id;
const unitName = (choice) => choice.name;

export function VaticanUnitSelect({ loading, options, disabled = false, ...props }) {
  return (
    <SearchSelect
      disabled={disabled || loading || options.length === 0}
      placeholder={loading ? 'טוען את רשימת היחידות…' : 'בחרו יחידה'}
      searchPlaceholder="חיפוש לפי שם יחידה"
      emptyText="לא נמצאו יחידות"
      options={options}
      optionValue={unitId}
      optionLabel={unitName}
      {...props}
    />
  );
}
