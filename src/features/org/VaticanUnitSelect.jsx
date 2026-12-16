'use client';

import { useQuery } from '@tanstack/react-query';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { orgApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';

/** Vatican's units, as the units sync saved them: [{ vatican_id, name, used }]. */
export const useVaticanUnits = (enabled = true) =>
  useQuery({ queryKey: keys.vaticanUnits, queryFn: ({ signal }) => orgApi.vaticanUnits(signal), enabled });

const unitId = (choice) => choice.vatican_id;
const unitName = (choice) => choice.name;

/** One of Vatican's units out of the whole list, by its `vatican_id`: the new-unit window and the people sync. */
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
