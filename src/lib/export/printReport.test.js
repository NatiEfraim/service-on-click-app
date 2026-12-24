import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { printHtml, reportHtml } from './printReport';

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

describe('printHtml', () => {
  let frames; // the frames on the page now
  let timers;
  let print; // what print() does

  const flush = () => timers.splice(0).forEach((run) => run());
  /** Starts a print and lets its page load. */
  const start = (fileName) => {
    const cancel = printHtml('<p></p>', fileName);
    const frame = frames.at(-1);
    return { frame, cancel, load: () => frame.onload(), afterprint: () => frame.afterprint?.() };
  };

  beforeEach(() => {
    frames = [];
    timers = [];
    print = vi.fn();
    vi.stubGlobal('window', { setTimeout: (run) => timers.push(run) });
    vi.stubGlobal('document', {
      title: 'המסך',
      getElementById: (id) => frames.find((frame) => frame.id === id) ?? null,
      createElement: () => {
        const frame = { style: {}, setAttribute() {}, remove: () => { frames = frames.filter((other) => other !== frame); } };
        frame.contentWindow = { focus: vi.fn(), print: () => print(), addEventListener: (_name, run) => { frame.afterprint = run; } };
        return frame;
      },
      body: { append: (frame) => frames.push(frame) },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('offers the file name while the print window is open, then gives the title back and removes the frame', () => {
    const report = start('דוח');
    print = vi.fn(() => expect(document.title).toBe('דוח'));
    report.load();
    expect(print).toHaveBeenCalledTimes(1);
    expect(document.title).toBe('דוח');
    expect(frames).toHaveLength(1);
    report.afterprint();
    flush();
    expect(document.title).toBe('המסך');
    expect(frames).toHaveLength(0);
  });

  it.each(['focus', 'print'])('%s() that throws leaves nothing behind, and the error is not swallowed', (name) => {
    const report = start('דוח');
    report.frame.contentWindow[name] = () => { throw new Error('blocked'); };
    expect(report.load).toThrow('blocked');
    flush();
    expect(document.title).toBe('המסך');
    expect(frames).toHaveLength(0);
  });

  it('a second print before the first one ended gives back the title from before both', () => {
    start('ראשון').load();
    const second = start('שני');
    second.load();
    expect(document.title).toBe('שני');
    expect(frames).toEqual([second.frame]);
    second.afterprint();
    flush();
    expect(document.title).toBe('המסך');
    expect(frames).toHaveLength(0);
  });

  it('gives back the title of the screen on view when the page loaded, not when the print was asked for', () => {
    const report = start('דוח');
    document.title = 'מסך אחר';
    report.load();
    report.afterprint();
    expect(document.title).toBe('מסך אחר');
  });

  it('a second print before the first one loaded leaves the title alone and drops the first frame', () => {
    const first = start('ראשון');
    const second = start('שני');
    flush();
    expect(document.title).toBe('המסך');
    expect(frames).toEqual([second.frame]);
    first.load(); // a late load of the replaced one
    expect(print).not.toHaveBeenCalled();
    second.load();
    second.afterprint();
    flush();
    expect(document.title).toBe('המסך');
    expect(frames).toHaveLength(0);
  });

  it('called off while its page loads: no print, no frame, the title as it is', () => {
    const report = start('דוח');
    document.title = 'מסך אחר';
    report.cancel();
    flush();
    report.load();
    expect(print).not.toHaveBeenCalled();
    expect(document.title).toBe('מסך אחר');
    expect(frames).toHaveLength(0);
  });

  it('calling off does nothing once the print began, or once another replaced it', () => {
    const first = start('ראשון');
    const second = start('שני');
    first.cancel();
    flush();
    expect(frames).toEqual([second.frame]);
    second.load();
    second.cancel();
    first.cancel();
    flush();
    expect(print).toHaveBeenCalledTimes(1);
    expect(document.title).toBe('שני');
    expect(frames).toEqual([second.frame]);
    second.afterprint();
    second.cancel();
    expect(document.title).toBe('המסך');
  });

  it('a late end of a print that was replaced changes nothing', () => {
    const first = start('ראשון');
    first.load();
    const second = start('שני');
    first.afterprint(); // before the second one loaded
    second.load();
    first.afterprint(); // and after
    flush();
    expect(document.title).toBe('שני');
    expect(frames).toEqual([second.frame]);
    second.afterprint();
    flush();
    expect(document.title).toBe('המסך');
  });
});
