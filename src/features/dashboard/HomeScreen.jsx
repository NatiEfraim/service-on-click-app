'use client';

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DomainIcon } from '@/components/booking/DomainBadge';
import { Card } from '@/components/ui/Card';
import { Seg } from '@/components/ui/Controls';
import { FadeIn } from '@/components/ui/FadeIn';
import { EmptyState, ErrorNotice, Loading } from '@/components/ui/Feedback';
import { PageHead } from '@/components/ui/PageHead';
import { insightsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { domainColor, STAGE_COLOR } from '@/lib/labels';
import { CHART_STAGE_ORDER, chartStageCounts, chartStageLabel } from './constants';
import { useSession } from '@/providers/SessionProvider';
import { StageDonut } from './StageDonut';
import { Columns, StageColumns } from './StageBars';
import { GroupTile } from './GroupTile';
import { InlineCategoryGroup } from './CategoryTileControls';
import Link from 'next/link';
import { TileBody } from './TileBody';
import { ICT_TYPES, INFOSEC_TYPES } from '@/lib/topicTypes';
import { DomainsList } from './DomainsList';
import { StatusBars } from './StatusBars';
import { ALL_DOMAINS, ALL_DOMAINS_NAME, figuresOf, rankedDomains, stageHref, stagesOfAll, statusHref } from './statistics';

const CHART_FADE_MS = 130;

const HOME_FADE_MS = 260;

const CHART_VIEWS = [
  { value: 'stage', label: 'לפי שלב' },
  { value: 'status', label: 'לפי סטטוס' },
];

const TILE_GROUPS = [
  { name: 'רכב', types: [1, 2], iconType: 1, iconSrc: '/icons/groups/car.svg' },
  { name: 'ציוד', types: [3, 4], iconType: 3, iconSrc: '/icons/groups/equipment.svg' },
  { name: 'מזון', types: [10, 11], iconType: 10, iconSrc: '/icons/groups/food.svg' },
  { name: 'ביטחון מידע', types: INFOSEC_TYPES, iconType: 14, iconSrc: '/icons/requester/infosec.svg' },
  { name: 'תקשוב', types: ICT_TYPES, iconType: 20, iconSrc: '/icons/requester/it.svg' },
];

function subGroups(members) {
  const byName = new Map();
  for (const domain of [...members].sort((a, b) => a.booking_type_id - b.booking_type_id)) {
    const name = domain.group ?? '';
    if (!byName.has(name)) byName.set(name, { name, members: [] });
    byName.get(name).members.push(domain);
  }
  return [...byName.values()];
}

function homeFromOverview(overview, typeIds, typeName) {
  return {
    domains: typeIds.map((id) => ({ booking_type_id: id, name: typeName(id), open: overview.by_type?.[id] ?? 0, overdue: null })),
    by_type_stage: Object.fromEntries(Object.entries(overview.by_type_stage ?? {}).filter(([type]) => typeIds.includes(Number(type)))),
  };
}

export function HomeScreen() {
  const router = useRouter();
  const { me, typeName } = useSession();
  const fullHome = me.is_super_admin || me.is_admin;
  const query = useQuery(
    fullHome
      ? { queryKey: keys.home, queryFn: ({ signal }) => insightsApi.home(signal) }
      : { queryKey: keys.overview, queryFn: ({ signal }) => insightsApi.overview(signal), select: (data) => homeFromOverview(data, me.dashboard_booking_types, typeName) },
  );
  // the figures of every domain the person has permission for; the tiles above do not wait for them
  const statistics = useQuery({ queryKey: keys.statistics, queryFn: ({ signal }) => insightsApi.statistics(signal) });
  // ALL_DOMAINS or a domain's number
  const [pickedType, setPickedType] = useState(ALL_DOMAINS);
  const [chartType, setChartType] = useState(ALL_DOMAINS);
  const [chartView, setChartView] = useState('stage');
  const [fading, setFading] = useState(false);
  const pendingType = useRef(null);
  useEffect(() => {
    if (!fading) return;
    const timer = window.setTimeout(() => {
      setChartType(pendingType.current);
      setFading(false);
    }, CHART_FADE_MS);
    return () => window.clearTimeout(timer);
  }, [fading]);
  const fitRef = useCallback((node) => {
    if (!node) return;
    const fit = () => node.style.setProperty('--home-top', `${node.getBoundingClientRect().top + window.scrollY}px`);
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  if (query.isPending) return <Loading rows={8} />;
  if (query.isError) return <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />;

  const { domains, by_type_stage: byTypeStage } = query.data;

  if (pickedType !== chartType && !fading) setFading(true);
  // eslint-disable-next-line react-hooks/refs -- latest-value ref read by the fade timer; written after the loading returns
  pendingType.current = pickedType;

  const all = chartType === ALL_DOMAINS;
  const byStatus = chartView === 'status';
  const figures = figuresOf(statistics.data, chartType);
  const shownStages = all ? {} : chartStageCounts(chartType, byTypeStage[chartType] ?? {});
  const shownTotal = all ? figures?.open : Object.values(shownStages).reduce((sum, n) => sum + (n ?? 0), 0);
  const allStages = all ? stagesOfAll(statistics.data) : [];
  const chartName = all ? ALL_DOMAINS_NAME : typeName(chartType);
  const goStage = (id) => router.push(`/requests?view=open&types=${chartType}&stage=${id}`);
  // what is drawn from the statistics alone waits for them, and says so when they did not come
  const needsFigures = (draw) => {
    if (statistics.isPending) return <Loading rows={5} />;
    if (statistics.isError) return <ErrorNotice error={statistics.error} title="לא ניתן לטעון את נתוני התחומים." onRetry={() => void statistics.refetch()} />;
    return draw();
  };

  const tiles = [];
  for (const domain of domains) {
    const group = TILE_GROUPS.find((g) => g.types.includes(domain.booking_type_id));
    const key = group ? group.name : String(domain.booking_type_id);
    let tile = tiles.find((t) => t.key === key);
    if (!tile) {
      tile = { key, name: domain.name, iconType: group?.iconType ?? domain.booking_type_id, iconSrc: group?.iconSrc, members: [], open: 0, overdue: 0 };
      tiles.push(tile);
    }
    tile.members.push(domain);
    tile.open += domain.open;
    tile.overdue += domain.overdue ?? 0;
    if (group && tile.members.length > 1) tile.name = group.name;
  }
  const food = tiles.findIndex((t) => t.key === 'מזון');
  const barber = tiles.findIndex((t) => t.members.some((m) => m.booking_type_id === 5));
  if (food >= 0 && barber >= 0) [tiles[food], tiles[barber]] = [tiles[barber], tiles[food]];

  const rows = Math.max(1, Math.ceil(tiles.length / 3));
  const perRow = Math.ceil(tiles.length / rows);
  const expandLastRow = tiles.length === 8;

  return (
    <FadeIn duration={HOME_FADE_MS}>
      <PageHead
        hideTitle
        title="מסך ראשי"
      />
      <div className="home" ref={fitRef}>
      <div className="home-top">
        <section className="tiles stagger" aria-label="תחומי שירות" data-expand-last-row={expandLastRow || undefined} style={{ '--per-row': perRow, '--rows': rows }}>
          {tiles.map((tile, index) =>
            tile.members.length === 1 ? (
              <Link key={tile.key} href={`/dashboard?types=${tile.members[0].booking_type_id}`} className="dtile" style={{ '--dc': domainColor(tile.members[0].booking_type_id), '--i': index }}>
                <TileBody iconType={tile.members[0].booking_type_id} name={tile.name} open={tile.open} overdue={tile.overdue} />
              </Link>
            ) : (
              subGroups(tile.members).length > 1 ? (
                <GroupTile key={tile.key} tile={tile} subs={subGroups(tile.members)} index={index} />
              ) : (
                <InlineCategoryGroup key={tile.key} tile={tile} index={index} />
              )
            ),
          )}
        </section>

        <Card
          className="home-card home-chart home-donut"
          title={
            <span key={chartType} className={`chart-fade${fading ? ' out' : ''}`}>
              {all ? null : <DomainIcon bookingTypeId={chartType} />}
              {shownTotal === undefined ? chartName : `${chartName}: ${shownTotal} קריאות פתוחות`}
            </span>
          }
          hint={figures ? `מתוך ${figures.total} קריאות, ${figures.closed} נסגרו` : undefined}
        >
          <div key={chartType} className={`chart-fade${fading ? ' out' : ''}`}>
            {all ? (
              needsFigures(() => <DomainsList domains={rankedDomains(statistics.data)} typeName={typeName} onPick={setPickedType} />)
            ) : (
              <StageDonut stages={shownStages} bookingTypeId={chartType} onPick={goStage} />
            )}
          </div>
        </Card>
      </div>

      <Card
        className="home-card home-chart home-cols"
        title={
          <span key={`${chartType}-${chartView}`} className={`chart-fade${fading ? ' out' : ''}`}>
            {all ? null : <DomainIcon bookingTypeId={chartType} />}
            {byStatus ? `${chartName}: כל הקריאות לפי סטטוס` : shownTotal === undefined ? `${chartName}: קריאות פתוחות לפי שלב` : `${chartName}: ${shownTotal} קריאות פתוחות לפי שלב`}
          </span>
        }
        hint={`בחירת תחום למטה משנה את שני הגרפים, לחיצה על ${byStatus ? 'סטטוס' : 'עמודה'} פותחת את הקריאות`}
        tools={<Seg label="תצוגת הגרף" options={CHART_VIEWS} value={chartView} onChange={setChartView} />}
      >
        <div className="hcols">
          <div className="hcols-main">
            {/* the stages of one domain have a legend; the columns of all of them, and the statuses, carry their own names */}
            {all || byStatus ? null : (
              <div key={`legend-${chartType}`} className={`legend hcols-legend chart-fade${fading ? ' out' : ''}`}>
                {CHART_STAGE_ORDER.filter((id) => shownStages[id] > 0).map((id) => (
                  <span key={id}>
                    <i style={{ background: STAGE_COLOR[id] }} />
                    {chartStageLabel(id, chartType)}
                  </span>
                ))}
              </div>
            )}
            <div key={`chart-${chartType}-${chartView}`} className={`chart-fade hcols-chart${fading ? ' out' : ''}`}>
              {byStatus ? (
                needsFigures(() => (
                  <div className="scroll-y home-statuses">
                    <StatusBars counts={figures?.by_status ?? {}} onStatus={(id) => router.push(statusHref(id, chartType))} empty="אין קריאות" />
                  </div>
                ))
              ) : all ? (
                needsFigures(() => (allStages.length ? <Columns items={allStages} onPick={(stage) => router.push(stageHref(stage))} /> : <EmptyState title="אין קריאות פתוחות" />))
              ) : (
                <StageColumns stages={shownStages} bookingTypeId={chartType} onPick={goStage} />
              )}
            </div>
          </div>
          <div className="hcols-domains" role="group" aria-label="בחירת תחום">
            <button type="button" aria-pressed={pickedType === ALL_DOMAINS} onClick={() => setPickedType(ALL_DOMAINS)}>
              {ALL_DOMAINS_NAME}
            </button>
            {domains.map((domain) => (
              <button
                key={domain.booking_type_id}
                type="button"
                aria-pressed={pickedType === domain.booking_type_id}
                onClick={() => setPickedType(domain.booking_type_id)}
              >
                <DomainIcon bookingTypeId={domain.booking_type_id} />
                {domain.name}
              </button>
            ))}
          </div>
        </div>
      </Card>
      </div>
    </FadeIn>
  );
}
