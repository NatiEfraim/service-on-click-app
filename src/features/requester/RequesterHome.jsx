'use client';

import { useQuery } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';
import { Logo } from '@/components/layout/Logo';
import { Button } from '@/components/ui/Button';
import { TutorialsHost } from '@/features/tutorials/TutorialsHost';
import { setTutorialsOpen } from '@/features/tutorials/tutorialStore';
import { Loading } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { requesterApi } from '@/lib/api/endpoints';
import { APP_NAME } from '@/lib/config';
import { initials } from '@/lib/format';
import { RequesterContent, useRequesterView } from './RequesterContent';
import { useCatalog } from './useRequester';
import './requester.css';
import { TypePicture } from '@/components/booking/TypePicture';
import { matchTypes } from '@/lib/typeMatch';
import { HighlightedName } from './TypeFinder';
import { accessibilityUserKey, useAccessibilityMode } from '@/lib/accessibilityMode';

function TypeSearch({ topics, onPick }) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const term = text.trim();
  const hits = useMemo(() => matchTypes(topics, term).map((hit) => ({ ...hit.type, path: hit.path, range: hit.range })), [term, topics]);
  const pick = (id) => {
    setText('');
    setOpen(false);
    onPick(id);
  };
  return (
    <div className="search" onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}>
      <Icon name="search" className="ico" />
      <input
        value={text}
        onChange={(event) => { setText(event.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setOpen(false);
          if (event.key === 'Enter' && hits[0]) pick(hits[0].id);
        }}
        placeholder="חיפוש טופס או סוג קריאה"
        aria-label="חיפוש טופס או סוג קריאה"
      />
      {open && term ? (
        <div className="search-results">
          {hits.length ? hits.map((type) => (
            <button key={type.id} type="button" onClick={() => pick(type.id)}>
              <span className="rq-hit-pic"><TypePicture typeId={type.id} src={type.img} /></span>
              <span>
                <b><HighlightedName text={type.name} range={type.range} /></b>
                <span className="small muted rq-hit-path">{type.path}</span>
              </span>
            </button>
          )) : <div className="rq-no-hits small muted">לא נמצא טופס מתאים</div>}
        </div>
      ) : null}
    </div>
  );
}

export function useRequesterUser() {
  const user = useQuery({ queryKey: ['requester', 'user'], queryFn: ({ signal }) => requesterApi.user(signal), retry: false });
  const name = user.data?.name || user.data?.full_name || user.data?.personal_number || '';
  const role = user.data?.roles?.[0]?.display_name || 'משתמש';
  return { user, name, role };
}

// the tutorials' view of a requester-only user: no management roles, the requester menu
function requesterProfile(data) {
  const id = data?.uuid ?? data?.personal_number ?? null;
  return { requesterOnly: true, user: id ? { uuid: String(id) } : null, permissions: [], is_super_admin: false, is_admin: false, is_handler_only: false };
}

export function RequesterHome({ onSignOut, fallback }) {
  const { user, name, role } = useRequesterUser();
  const { view, go, openType } = useRequesterView();
  const catalog = useCatalog();
  const a11y = useAccessibilityMode(accessibilityUserKey(user.data));
  const tutorialProfile = useMemo(() => requesterProfile(user.data), [user.data]);
  const tutorialData = useCallback(() => ({ userName: name }), [name]);

  if (user.isError) return fallback;
  if (user.isPending) return <div className="login-wrap"><Loading rows={3} /></div>;
  const topics = catalog.data?.topics ?? [];

  return (
    <>
      <header className="topbar">
        <div className="topbar-in">
          <span className="brand">
            <Logo />
            <div>
              <b>{APP_NAME}</b>
              <span>פתיחת קריאה</span>
            </div>
          </span>
          <nav className="tabs-nav" aria-label="ניווט ראשי">
            <a href="?" data-tour="nav-start" aria-current={view === 'home' ? 'page' : undefined} onClick={(event) => { event.preventDefault(); go({}); }}>
              <Icon name="home" />
              דף הבית
            </a>
            <a href="?rq=mine" data-tour="nav-mine" aria-current={view === 'mine' ? 'page' : undefined} onClick={(event) => { event.preventDefault(); go({ rq: 'mine' }); }}>
              <Icon name="list" />
              הקריאות שלי
            </a>
            {/* same look as the top bar's menu button (.dd > button); opens the tutorials picker */}
            <div className="dd" data-tour="nav-tutorials">
              <button type="button" onClick={() => setTutorialsOpen(true)}>
                מדריכים
              </button>
            </div>
          </nav>
          <div className="top-tools">
            <TypeSearch topics={topics} onPick={openType} />
            <span className="userbtn" style={{ cursor: 'default' }}>
              <span className="avatar">{initials(name)}</span>
              <span className="nm">
                {name}
                <small>{role}</small>
              </span>
            </span>
            <Button size="sm" icon="eye" variant={a11y.on ? 'primary' : 'default'} aria-pressed={a11y.on} data-tip="טקסט גדול, ניגודיות גבוהה, מיקוד בולט וללא אנימציות" onClick={() => a11y.setOn(!a11y.on)}>
              תצוגת נגישות
            </Button>
            <Button size="sm" icon="logout" onClick={() => void onSignOut()}>
              התנתקות
            </Button>
          </div>
        </div>
      </header>
      <main className="page">
        <RequesterContent name={name} />
      </main>
      <TutorialsHost me={tutorialProfile} dataOptions={tutorialData} />
    </>
  );
}
