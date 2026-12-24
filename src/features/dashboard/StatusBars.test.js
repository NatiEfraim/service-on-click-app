import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { StatusBars } from './StatusBars';

const catalog = { statuses: [{ id: 1, display_name: 'ההזמנה נשלחה' }, { id: 5, display_name: 'סיום טיפול' }, { id: 12, display_name: 'בוטלה ע"י הספר' }] };
vi.mock('@/providers/SessionProvider', () => ({ useSession: () => ({ catalog }) }));

const render = (counts) => renderToStaticMarkup(h(StatusBars, { counts, onStatus: () => {} }));

describe('StatusBars', () => {
  it('says beside every bar what its number counts', () => {
    const html = render({ 1: 25, 12: 1 });
    expect(html).toContain('<b>25</b> קריאות');
    expect(html).toContain('<b>1</b> קריאה');
  });

  it('names a status by its display_name, the most requests first, and leaves out the empty ones', () => {
    const html = render({ 1: 25, 5: 33, 12: 0 });
    expect(html.indexOf('סיום טיפול')).toBeLessThan(html.indexOf('ההזמנה נשלחה'));
    expect(html).not.toContain('בוטלה');
    expect(html).toContain('--share:1');
  });

  it('says so when there are none', () => {
    expect(render({})).toContain('אין קריאות פתוחות');
  });
});
