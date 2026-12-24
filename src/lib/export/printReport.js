const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (text) => String(text ?? '').replace(/[&<>"']/g, (char) => ENTITIES[char]);

const STYLE = `
@page { size: A4 landscape; margin: 10mm; }
* { box-sizing: border-box; }
body { margin: 0; font: 9pt/1.35 Arial, sans-serif; color: #222; }
h1 { margin: 0 0 2mm; font-size: 15pt; }
p { margin: 0 0 4mm; color: #555; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; }
thead { display: table-header-group; }
tr { break-inside: avoid; }
th, td { padding: 1.5mm; border: 1px solid #bbb; text-align: start; vertical-align: top; overflow-wrap: anywhere; white-space: pre-line; }
th { background: #3d314a; color: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
tbody tr:nth-child(even) { background: #f5f3f7; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
`;

/** A right-to-left page with one table. columns: [{ header, width, value(row) }]; every text is escaped. */
export function reportHtml({ title, summary, columns, rows }) {
  const cells = (tag, texts) => texts.map((text) => `<${tag}>${escapeHtml(text)}</${tag}>`).join('');
  return `<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${STYLE}</style></head><body>
<h1>${escapeHtml(title)}</h1><p>${escapeHtml(summary)}</p>
<table><colgroup>${columns.map((column) => `<col style="width:${Number(column.width)}%">`).join('')}</colgroup>
<thead><tr>${cells('th', columns.map((column) => column.header))}</tr></thead>
<tbody>${rows.map((row) => `<tr>${cells('td', columns.map((column) => column.value(row)))}</tr>`).join('')}</tbody></table></body></html>`;
}

const FRAME_ID = 'print-report';
let endCurrent = null; // ends the print under way: only one at a time holds the page's title

/** Opens the browser's print window ("save as PDF" is one of its printers) over a page of its own. fileName: the name it offers.
 * Returns a function that calls it off while the page still loads; once the print began, or another replaced it, that does nothing. */
export function printHtml(html, fileName) {
  endCurrent?.();
  document.getElementById(FRAME_ID)?.remove();
  const frame = document.createElement('iframe');
  frame.id = FRAME_ID;
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.style.cssText = 'position:fixed;inset-inline-start:-10000px;top:0;width:297mm;height:210mm;border:0';
  let pageTitle = null; // the title to give back; null: the print has not begun, and the title was not touched
  const end = () => {
    if (endCurrent !== end) return; // replaced by a later print: the title and the frame are that one's
    endCurrent = null;
    if (pageTitle !== null) document.title = pageTitle;
    window.setTimeout(() => frame.remove(), 0);
  };
  endCurrent = end;
  frame.onload = () => {
    if (endCurrent !== end) return;
    try {
      frame.contentWindow.addEventListener('afterprint', end);
      pageTitle = document.title;
      document.title = fileName;
      frame.contentWindow.focus();
      frame.contentWindow.print();
    } catch (error) {
      end();
      throw error;
    }
  };
  frame.srcdoc = html;
  document.body.append(frame);
  return () => {
    if (pageTitle === null) end();
  };
}
