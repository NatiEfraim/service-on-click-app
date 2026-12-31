import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Field } from './Field';

const html = (props) => renderToStaticMarkup(createElement(Field, { label: 'יחידה', ...props }, createElement('input', { disabled: true })));
const SAP = 'נתון נגזר מהמערכת SAP';

describe('Field', () => {
  it('writes next to its name that the value came from Vatican, inside the label', () => {
    expect(html({ fromVatican: true })).toBe(`<label class="field"><span>יחידה<span class="sap-tag">${SAP}</span></span><input disabled=""/></label>`);
  });

  it('says nothing about the source of any other value', () => {
    expect(html({})).toBe('<label class="field"><span>יחידה</span><input disabled=""/></label>');
    expect(html({ fromVatican: false, hint: 'רמז' })).not.toContain(SAP);
  });

  it('keeps the hint and the error of a field that came from Vatican', () => {
    const markup = html({ fromVatican: true, hint: 'רמז', error: 'שגיאה' });
    expect(markup).toContain(SAP);
    expect(markup).toContain('רמז');
    expect(markup).toContain('שגיאה');
  });
});
