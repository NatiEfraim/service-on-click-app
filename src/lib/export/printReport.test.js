import { describe, expect, it } from 'vitest';
import { reportHtml } from './printReport';

describe('reportHtml', () => {
  const columns = [{ header: 'שם', width: 40, value: (row) => row.name }, { header: 'פרטים', width: 60, value: (row) => row.details }];

  it('is a right-to-left page with the headings and a row per booking', () => {
    const html = reportHtml({ title: 'דוח', summary: '2 קריאות', columns, rows: [{ name: 'דנה', details: 'א: 1\nב: 2' }, { name: 'רון', details: null }] });
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('<th>שם</th><th>פרטים</th>');
    expect(html).toContain('<td>דנה</td><td>א: 1\nב: 2</td>');
    expect(html).toContain('<td>רון</td><td></td>');
  });

  it('never lets what a person typed become markup', () => {
    const html = reportHtml({ title: '<b>', summary: '"&', columns, rows: [{ name: '<img src=x onerror=alert(1)>', details: '</td><script>x</script>' }] });
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<script');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });
});
