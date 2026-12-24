'use client';

import { Field } from '@/components/ui/Field';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { STAGE_SHORT } from '@/lib/labels';

export const optionId = (item) => item.id;
export const optionName = (item) => item.display_name ?? item.name;
const stageId = (stage) => stage;
const stageName = (stage) => STAGE_SHORT[stage] ?? stage;

/**
 * The domain, stage and status filters, several of each at once (comma lists in filters.types / stage / statuses).
 * options: workflowFilterOptions(). labelled: a caption above each one (off in a toolbar).
 */
export function WorkflowFilterFields({ filters, types, options, onChange, labelled = true }) {
  const field = (label, select) => (labelled ? <Field as="div" label={label}>{select}</Field> : select);
  return (
    <>
      {field('תחום', <SearchSelect multiple aria-label="תחום" value={filters.types} onChange={(value) => onChange({ types: value })} all="כל התחומים" options={types} optionValue={optionId} optionLabel={optionName} />)}
      {field('שלב', <SearchSelect multiple aria-label="שלב" value={filters.stage} onChange={(value) => onChange({ stage: value })} all="כל השלבים" options={options.stages} optionValue={stageId} optionLabel={stageName} />)}
      {field('סטטוס', <SearchSelect multiple aria-label="סטטוס" value={filters.statuses} onChange={(value) => onChange({ statuses: value })} all="כל הסטטוסים" options={options.statuses} optionValue={optionId} optionLabel={optionName} />)}
    </>
  );
}
