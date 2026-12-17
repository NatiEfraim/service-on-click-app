'use client';

import { SearchSelect } from '@/components/ui/SearchSelect';

const itself = (name) => name;

/**
 * A searchable list of names for a field that keeps the name itself: value / onChange carry the name ('' = none), and a name that is not
 * in the list - filled in by the lookup, or kept in a draft - still shows as chosen. Other props go to SearchSelect.
 */
export function NameSelect({ value, names, ...props }) {
  return <SearchSelect value={value} options={value && !names.includes(value) ? [value, ...names] : names} optionValue={itself} optionLabel={itself} {...props} />;
}
