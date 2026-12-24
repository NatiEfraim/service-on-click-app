'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { insightsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { useWaitingAlerts, useWaitingAlertsSetting, WAITING_POLL_MS } from '@/lib/useWaitingAlerts';
import { buildNav, isActivePath } from '@/lib/nav';
import { APP_NAME } from '@/lib/config';
import { useSession } from '@/providers/SessionProvider';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { PaletteHost } from '@/features/palette/PaletteHost';
import { TutorialsHost } from '@/features/tutorials/TutorialsHost';
import { setTutorialsOpen } from '@/features/tutorials/tutorialStore';
import { catalogDepartmentsOf } from '@/features/people/departmentOptions';
import { BASE_UNIT_ID } from '@/features/org/rules';
import { GlobalSearch } from './GlobalSearch';
import { Logo } from './Logo';
import { ManageMenu } from './ManageMenu';
import { UserMenu } from './UserMenu';
import { ViewAsBanner, ViewAsDialog, viewAsOptions } from './ViewAs';

export function TopBar() {
  const { me, catalog } = useSession();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [choosingView, setChoosingView] = useState(false);
  const nav = buildNav(me);
  // the tutorials' dummy bookings borrow a real type and unit of this user, so routes and chips draw as usual
  const tutorialData = useCallback(() => {
    const type = catalog.booking_types.find((item) => me.managed_booking_types.includes(item.id)) ?? catalog.booking_types[0];
    const unitId = me.user?.unit_id ?? null;
    const newUnit = me.is_super_admin ? BASE_UNIT_ID : unitId;
    return {
      typeId: type?.id,
      typeLabel: type?.name ?? type?.display_name,
      unitId,
      typeIds: me.managed_booking_types ?? [],
      unitName: catalog.units?.find((unit) => unit.id === unitId)?.name ?? '',
      departments: catalogDepartmentsOf(catalog, unitId).map((department) => ({ id: department.id, name: department.name })),
      newUserDepartment: catalogDepartmentsOf(catalog, newUnit)[0]?.name ?? null,
      userName: me.user?.full_name,
      statusLabel: (id) => catalog.statuses?.find((status) => status.id === id)?.display_name ?? null,
    };
  }, [catalog, me]);
  const hasQueue = nav.some((entry) => entry.kind === 'link' && entry.counter === 'queue');

  // with browser alerts on, the count is refreshed every minute, also while the tab is in the background
  const alerts = useWaitingAlertsSetting();
  const overview = useQuery({
    queryKey: keys.overview,
    queryFn: ({ signal }) => insightsApi.overview(signal),
    enabled: hasQueue,
    staleTime: 60_000,
    refetchInterval: alerts.on ? WAITING_POLL_MS : false,
    refetchIntervalInBackground: alerts.on,
  });
  const waiting = overview.data?.awaiting_me.count ?? 0;
  useWaitingAlerts(overview.data ?? null, hasQueue);

  const navRef = useRef(null);
  const indicatorRef = useRef(null);
  useLayoutEffect(() => {
    const navEl = navRef.current;
    const pill = indicatorRef.current;
    if (!navEl || !pill) return;
    const place = () => {
      const active = navEl.querySelector(':scope > a[aria-current="page"], :scope > .dd.current > button');
      if (!active) {
        pill.style.opacity = '0';
        return;
      }
      const box = active.getBoundingClientRect();
      const origin = navEl.getBoundingClientRect();
      pill.style.opacity = '1';
      pill.style.width = `${box.width}px`;
      pill.style.transform = `translateX(${box.left - origin.left}px)`;
    };
    place();
    const frame = requestAnimationFrame(() => pill.classList.add('ready'));
    const sizes = new ResizeObserver(place);
    sizes.observe(navEl);
    navEl.querySelectorAll(':scope > a, :scope > .dd').forEach((item) => sizes.observe(item));
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
    };
  }, [pathname, nav.length]);

  return (
    <>
    <header className="topbar">
      <div className="topbar-in">
        <Button className="icon menu-btn" aria-label="תפריט" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
          <Icon name="menu" />
        </Button>
        <Link className="brand" href="/">
          <Logo />
          <div>
            <b>{APP_NAME}</b>
            <span>ניהול ובקרה</span>
          </div>
        </Link>
        <nav ref={navRef} className={`tabs-nav${menuOpen ? ' open' : ''}`} aria-label="ניווט ראשי">
          <span ref={indicatorRef} className="nav-indicator" aria-hidden="true" />
          {nav.map((entry) =>
            entry.kind === 'action' ? (
              // shares the menu button look (.dd > button); opens the tutorials picker
              <div key={entry.id} className="dd" data-tour={`nav-${entry.id}`}>
                <button type="button" onClick={() => {
                  setMenuOpen(false);
                  setTutorialsOpen(true);
                }}>
                  {entry.label}
                </button>
              </div>
            ) : entry.kind === 'group' ? (
              <ManageMenu key={entry.id} group={entry} pathname={pathname} onNavigate={() => setMenuOpen(false)} />
            ) : (
              <Link key={entry.id} data-tour={`nav-${entry.id}`} href={entry.href} aria-current={isActivePath(pathname, entry.href, entry.also) ? 'page' : undefined} onClick={() => setMenuOpen(false)}>
                {entry.label}
                {entry.counter === 'queue' ? (
                  <span className="nav-count-slot" data-visible={waiting > 0} aria-hidden={waiting <= 0 || undefined}>
                    <span className="nav-count-clip">
                      <span className="count" aria-label={`${waiting} קריאות ממתינות`}>{waiting}</span>
                    </span>
                  </span>
                ) : null}
              </Link>
            ),
          )}
        </nav>
        <div className="top-tools">
          {!me.is_handler_only ? <GlobalSearch /> : null}
          <UserMenu alerts={hasQueue ? alerts : null} onViewAs={viewAsOptions(me).length ? () => setChoosingView(true) : null} />
        </div>
      </div>
    </header>
    <ViewAsBanner onEdit={() => setChoosingView(true)} />
    {choosingView ? <ViewAsDialog onClose={() => setChoosingView(false)} /> : null}
    <PaletteHost />
    <TutorialsHost me={me} dataOptions={tutorialData} />
    </>
  );
}
