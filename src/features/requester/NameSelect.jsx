'use client';

import { SearchSelect } from '@/components/ui/SearchSelect';

const itself = (name) => name;

export function NameSelect({ value, names, ...props }) {
  return <SearchSelect value={value} options={value && !names.includes(value) ? [value, ...names] : names} optionValue={itself} optionLabel={itself} {...props} />;
}
