'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLayoutEffect, useRef, useState } from 'react';
import { insightsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { useWaitingAlerts, useWaitingAlertsSetting, WAITING_POLL_MS } from '@/lib/useWaitingAlerts';
import { buildNav, isActivePath } from '@/lib/nav';
import { APP_NAME } from '@/lib/config';
import { useSession } from '@/providers/SessionProvider';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { GlobalSearch } from './GlobalSearch';
import { Logo } from './Logo';
import { ManageMenu } from './ManageMenu';
import { UserMenu } from './UserMenu';
// VIEW-AS DISABLED for production (2026-12-07): commented out, not deleted. To bring it back, uncomment every "VIEW-AS DISABLED" block.
// import { ViewAsBanner, ViewAsDialog, viewAsOptions } from './ViewAs';

export function TopBar() {
  const { me } = useSession();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  // VIEW-AS DISABLED
  // const [choosingView, setChoosingView] = useState(false);
  const nav = buildNav(me);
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
            entry.kind === 'group' ? (
              <ManageMenu key={entry.id} group={entry} pathname={pathname} onNavigate={() => setMenuOpen(false)} />
            ) : (
              <Link key={entry.id} href={entry.href} aria-current={isActivePath(pathname, entry.href, entry.also) ? 'page' : undefined} onClick={() => setMenuOpen(false)}>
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
          <UserMenu alerts={hasQueue ? alerts : null} /* VIEW-AS DISABLED: onViewAs={viewAsOptions(me).length ? () => setChoosingView(true) : null} */ />
        </div>
      </div>
    </header>
    {/* VIEW-AS DISABLED
    <ViewAsBanner onEdit={() => setChoosingView(true)} />
    {choosingView ? <ViewAsDialog onClose={() => setChoosingView(false)} /> : null}
    */}
    </>
  );
}
