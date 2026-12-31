import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SyncPreview } from './SyncPreview';

const html = (props) => renderToStaticMarkup(createElement(SyncPreview, props));

describe('SyncPreview', () => {
  it('tells of people who came twice from Vatican, and only of them', () => {
    expect(html({ counts: { created: 4, merged: 2 } })).toContain('2 אנשים הגיעו פעמיים מ-Vatican, וכל אחד מהם יישמר פעם אחת');
    expect(html({ counts: { created: 4, merged: 1 } })).toContain('<li>אדם אחד הגיע פעמיים מ-Vatican, ויישמר פעם אחת</li>');
    expect(html({ counts: { created: 4, merged: 0 } })).not.toContain('פעמיים');
  });

  it('says that who moves here is a plain user, unless roles are divided by rank', () => {
    expect(html({ counts: { moved: 3 } })).toContain('כמשתמשים רגילים');
    const divided = html({ counts: { moved: 3 }, byRank: true });
    expect(divided).toContain('בלי התפקידים והמחלקה הקודמים');
    expect(divided).not.toContain('כמשתמשים רגילים');
  });
});
