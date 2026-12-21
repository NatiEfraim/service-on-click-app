import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Donut } from './Donut';

const item = (id, label, count) => ({ id, label, count, color: '#123456' });
const render = (items, props) => renderToStaticMarkup(h(Donut, { items, name: 'כל התחומים', onPick: () => {}, ...props }));

describe('Donut', () => {
  const html = render([item(1, 'ההזמנה נשלחה', 55), item(5, 'סיום טיפול', 93), item(12, 'בוטלה ע"י הספר', 1)], { caption: 'קריאות' });

  it('draws a slice per item, with the total in the middle and what it counts', () => {
    expect(html.match(/<path /g)).toHaveLength(3);
    expect(html).toContain('class="donut-total">149</text>');
    expect(html).toContain('class="donut-cap">קריאות</text>');
  });

  it('writes the name and the number of every slice', () => {
    expect(html).toContain('<span>ההזמנה נשלחה</span>\u00a0<b>55</b>');
    expect(html).toContain('<span>סיום טיפול</span>\u00a0<b>93</b>');
  });

  it('gives a screen reader and the keyboard one button per slice, with the unit', () => {
    expect(html.match(/<button /g)).toHaveLength(3);
    expect(html).toContain('aria-label="ההזמנה נשלחה: 55 קריאות"');
    expect(html).toContain('aria-label="בוטלה ע&quot;י הספר: 1 קריאה"');
    expect(html).not.toContain('tabindex');
  });

  it('draws one item as a full ring, and says so when there is nothing to draw', () => {
    expect(render([item(1, 'ההזמנה נשלחה', 4)])).toContain('<circle ');
    expect(render([])).toContain('אין קריאות פתוחות');
    expect(render([], { empty: 'אין קריאות' })).toContain('אין קריאות');
  });
});
