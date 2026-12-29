'use client';

import { ClosedUnitHint } from '@/features/org/ClosedUnitHint';
import { STEP_REASON, stepAction } from '@/features/org/unitReadiness';
import { VaticanUnitSelect } from '@/features/org/VaticanUnitSelect';

const valueOf = (choice) => choice.value;
const labelOf = (choice) => choice.label;
const isClosed = (choice) => choice.missing !== null;
const whyClosed = (choice) => <ClosedUnitHint text={STEP_REASON[choice.missing]} action={stepAction(choice.missing, choice)} />;

export function UnitSelect(props) {
  return <VaticanUnitSelect optionValue={valueOf} optionLabel={labelOf} optionDisabled={isClosed} optionHint={whyClosed} {...props} />;
}
