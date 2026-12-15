import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DataTable } from './DataTable';

const columns = [
  { id: 'name', header: 'Name', cell: (row) => row.name },
  { id: 'n', header: 'N', className: 'num', cellStyle: { whiteSpace: 'nowrap' }, cell: (row) => row.n },
];
const rows = [{ id: 1, name: 'a', n: 2 }];
const render = (props) => renderToStaticMarkup(h(DataTable, { columns, rows, rowKey: (row) => row.id, ...props }));

describe('DataTable', () => {
  it('keeps the plain markup when no option is set', () => {
    const html = render();
    expect(html.startsWith('<div class="tbl-wrap"><table class="t">')).toBe(true);
    expect(html).toContain('<th scope="col" class="num">N</th>');
  });

  it('returns `empty` without rows, or a full-width row when emptyRow is given', () => {
    expect(render({ rows: [], empty: h('p', null, 'none') })).toBe('<p>none</p>');
    expect(render({ rows: [], emptyRow: 'none' })).toContain('<td colSpan="2">none</td>');
  });

  it('scroll makes the wrapper the scroller and puts the footer after the table', () => {
    const html = render({ scroll: true, className: 'x', footer: h('i', null, 'end') });
    expect(html).toMatch(/^<div class="queue-scroll tbl-scroll x"><table class="t">/);
    expect(html.endsWith('</table><i>end</i></div>')).toBe(true);
  });

  it('wrap={false}, head={false}, tableClassName, colWidths, cellStyle', () => {
    const html = render({ wrap: false, head: false, tableClassName: 'diff', colWidths: ['10%', '90%'] });
    expect(html).toMatch(/^<table class="t diff"><colgroup><col style="width:10%"\/>/);
    expect(html).not.toContain('<thead');
    expect(html).toContain('<td class="num" style="white-space:nowrap">2</td>');
  });

  it('renderRow draws the row itself, after adds rows under it', () => {
    const html = render({ renderRow: (row) => h('tr', { className: 'own' }), after: () => h('tr', { className: 'more' }) });
    expect(html).toContain('<tbody><tr class="own"></tr><tr class="more"></tr></tbody>');
  });
});
