'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { DomainIcon } from '@/components/booking/DomainBadge';
import { EmptyState } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';
import { useChartTooltip } from '@/components/ui/ChartTooltip';

import { STAGE_COLOR } from '@/lib/labels';
import { CHART_STAGE_ORDER, chartStageCounts, chartStageLabel, workflowColumns } from './constants';
import { stageHref } from './statistics';
import { useSession } from '@/providers/SessionProvider';

export function StageBars({ byTypeStage, onlyTypes, onPickType, pickedType }) {
  const router = useRouter();
  const { typeName } = useSession();
  const [chartType, setChartType] = useState(null);
  const tip = useChartTooltip();

  const rows = Object.entries(byTypeStage)
    .map(([type, stages]) => ({ type: Number(type), stages: chartStageCounts(type, stages), total: Object.values(stages).reduce((sum, n) => sum + (n ?? 0), 0) }))
    .filter((row) => row.total > 0 && (!onlyTypes || onlyTypes.includes(row.type)))
    .sort((a, b) => b.total - a.total);
  const widest = Math.max(1, ...rows.map((row) => row.total));
  const usedStages = CHART_STAGE_ORDER.filter((id) => rows.some((row) => row.stages[id]));

  const chartRow = rows.find((row) => row.type === chartType);

  if (rows.length === 0) return <EmptyState title="אין קריאות פתוחות" />;

  return (
    <>
      <div className="sbars">
        <div className="sbars-plot">
          {rows.map((row) => (
            <div className="sbar" key={row.type}>
              <b className="num">{row.total}</b>
              <span className="stack" style={{ height: `${Math.max(4, (row.total / widest) * 100)}%` }}>
                {CHART_STAGE_ORDER.filter((id) => row.stages[id]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    style={{ flex: row.stages[id], background: STAGE_COLOR[id] }}
                    {...tip.bind({
                      color: STAGE_COLOR[id],
                      title: chartStageLabel(id, row.type),
                      value: row.stages[id],
                      unit: 'קריאות',
                      sub: `${typeName(row.type)} · ${Math.round((row.stages[id] / row.total) * 100)}% מהפתוחות · לחיצה פותחת אותן`,
                    })}
                    aria-label={`${typeName(row.type)} - ${chartStageLabel(id, row.type)}: ${row.stages[id]}`}
                    onClick={() => router.push(stageHref({ id, types: [row.type] }))}
                  />
                ))}
              </span>
              <button
                type="button"
                className={`lab${pickedType === row.type ? ' on' : ''}`}
                data-tip="הצגת גרף עמודות לפי שלב"
                aria-pressed={onPickType ? pickedType === row.type : undefined}
                onClick={() => (onPickType ? onPickType(row.type) : setChartType(row.type))}
              >
                <DomainIcon bookingTypeId={row.type} />
                <span>{typeName(row.type)}</span>
              </button>
            </div>
          ))}
        </div>
        <div className="legend sbars-legend">
          {usedStages.map((id) => (
            <span key={id}>
              <i style={{ background: STAGE_COLOR[id] }} />
              {chartStageLabel(id)}
            </span>
          ))}
        </div>
      </div>
      {tip.node}
      {chartRow ? (
        <Modal title={`${typeName(chartRow.type)}: ${chartRow.total} קריאות פתוחות לפי שלב`} onClose={() => setChartType(null)} wide>
          <StageColumns
            stages={chartRow.stages}
            bookingTypeId={chartRow.type}
            onPick={(id) => router.push(stageHref({ id, types: [chartRow.type] }))}
          />
        </Modal>
      ) : null}
    </>
  );
}

export function StageColumns({ stages, onPick, bookingTypeId }) {
  const { catalog } = useSession();
  const items = workflowColumns(bookingTypeId, catalog, stages, CHART_STAGE_ORDER)
    .map((id) => ({ id, label: chartStageLabel(id, bookingTypeId), count: stages[id] ?? 0, color: STAGE_COLOR[id] }));
  return <Columns items={items} onPick={(item) => onPick(item.id)} />;
}

/** One column per item, its count above it and its name below. items: [{ id, label, count, color }]. */
export function Columns({ items, onPick }) {
  const tallest = Math.max(1, ...items.map((item) => item.count));

  return (
    <div className="vbars">
      {items.map((item) => (
        <button key={item.id} type="button" className="vbar" disabled={item.count === 0} aria-label={`${item.label}: ${item.count}`} onClick={() => onPick(item)}>
          <b className="num">{item.count}</b>
          <span className="col" style={{ height: `${(item.count / tallest) * 100}%`, background: item.color }} />
          <span className="lab">{item.label}</span>
        </button>
      ))}
    </div>
  );
}
