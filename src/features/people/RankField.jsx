'use client';

import { useQuery } from '@tanstack/react-query';
import { FormError } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { peopleApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';

const NO_RANK = { id: '', name: 'ללא דרגה' };

/**
 * A person's rank. Given by Vatican (vaticanRank, its name; null = none) it is shown locked, and so is rankName when readOnly;
 * otherwise it is picked from the active ranks, 'ללא דרגה' included. value / onChange carry the rank id ('' = none).
 */
export function RankField({ vaticanRank, value, onChange, disabled, readOnly = false, rankName, a11y, error }) {
  const editable = vaticanRank == null && !readOnly;
  const ranks = useQuery({ queryKey: keys.userRanks, queryFn: ({ signal }) => peopleApi.ranks(signal), enabled: editable, staleTime: 5 * 60_000 });

  return (
    <div>
      {editable ? (
        <Field as="div" label="דרגה (לא חובה)" hint="Vatican לא מסר דרגה למשתמש זה, אפשר לבחור אותה ידנית.">
          <SearchSelect
            value={value}
            disabled={disabled || !ranks.isSuccess}
            placeholder={ranks.isPending ? 'טוען דרגות…' : 'בחרו דרגה'}
            searchPlaceholder="חיפוש דרגה"
            emptyText="לא נמצאו דרגות"
            options={ranks.data ? [NO_RANK, ...ranks.data] : []}
            optionValue={(rank) => rank.id}
            optionLabel={(rank) => rank.name}
            onChange={onChange}
            {...a11y}
          />
        </Field>
      ) : (
        <Field label="דרגה" hint={vaticanRank == null ? undefined : 'הדרגה מגיעה מ־Vatican ולא ניתן לשנות אותה.'}>
          <input className="input" value={vaticanRank ?? rankName ?? NO_RANK.name} disabled />
        </Field>
      )}
      {editable && ranks.isError ? <FormError>{ranks.error?.message || 'לא ניתן לטעון את רשימת הדרגות.'}</FormError> : null}
      {error}
    </div>
  );
}
