'use client';

import { Fragment, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './Icon';
import { nextSort, sortRows } from './table-sort';
import { useFlipRows } from './useFlipRows';
import { useGutterHover } from './useGutterHover';

/*
 * The one table of the app. Every option is off by default.
 * columns: { id, header, cell(row), className (th + td), headerClassName / cellClassName (one side only),
 *            style (th + td), cellStyle (td only), sortValue (client sort) / sortable (controlled sort) }
 * tableClassName: extra classes on <table class="t">.   colWidths: fixed widths, as a <colgroup>.
 * head={false}: no header row.   emptyRow: with no rows, still draw the table with this in one full-width row
 *   (without it, `empty` is returned instead of the table).
 * after(row): extra rows under a row (an <ExpandRow colSpan={columns.length}> for an expandable row).
 * renderRow(row): draw a row's whole <tr> yourself (a row with its own hooks); columns still give the header.
 * footer: rendered after the table, inside the wrapper (an infinite-scroll <ListEnd>).
 * wrap={false}: no wrapper <div> at all (a small table inside another, whose shadow a scroll box would clip).
 * scroll: the wrapper becomes the scroller (.queue-scroll: bar on the right via tokens.css, stable gutter) with a
 *   sticky header. scrollRef reaches it (useInfiniteScroll's scroller). Height still comes from the screen:
 *   put it in a .fit-fill, or straight in a .fit-card measured by useFitToWindow.
 * bodyClassName: extra classes on <tbody> only (the header row is left alone).   bodyKey: a new value remounts
 *   the <tbody> (a keyed swap like ui/useSwapOut + .swap-fade replays its fade-in on the body rows only).
 * A sort change makes the rows glide to their new places (useFlipRows; reduced motion: instant).
 */
export function DataTable({
  columns,
  rows,
  rowKey,
  rowProps,
  after,
  renderRow,
  empty = null,
  emptyRow,
  label,
  className = '',
  tableClassName = '',
  colWidths,
  head = true,
  footer = null,
  scroll = false,
  scrollRef,
  wrap = true,
  sort: controlledSort,
  onSortChange,
  bodyClassName,
  bodyKey,
}) {
  const controlled = typeof onSortChange === 'function';
  const [ownSort, setOwnSort] = useState(null);
  const sort = controlled ? (controlledSort ?? null) : ownSort;

  const sorted = useMemo(() => {
    if (controlled || !sort) return rows;
    const column = columns.find((candidate) => candidate.id === sort.id);
    return column?.sortValue ? sortRows(rows, column.sortValue, sort.dir) : rows;
  }, [rows, columns, sort, controlled]);
  const { bodyRef, capture } = useFlipRows(sorted);
  const gutterHover = useGutterHover(bodyRef);

  // scroll: the header row's height, as --th-h on the scroller, so the bar's kept room (stable gutter) is painted
  // in the header colour beside the header and white beside the rows (.tbl-scroll background in screens.css)
  const headRef = useRef(null);
  const drawn = rows.length > 0 || emptyRow !== undefined;
  useLayoutEffect(() => {
    const headRow = headRef.current;
    const box = headRow?.closest('.tbl-scroll');
    if (!scroll || !headRow || !box) return undefined;
    const measure = () => box.style.setProperty('--th-h', `${headRow.getBoundingClientRect().height}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(headRow);
    return () => {
      observer.disconnect();
      box.style.removeProperty('--th-h');
    };
  }, [scroll, head, drawn]);

  if (!rows.length && emptyRow === undefined) return empty;

  const choose = (id) => {
    const next = nextSort(sort, id);
    capture();
    if (controlled) onSortChange(next);
    else setOwnSort(next);
  };

  const wrapClass = `${scroll ? 'queue-scroll tbl-scroll' : 'tbl-wrap'}${className ? ` ${className}` : ''}`;

  const table = (
    <table className={`t${tableClassName ? ` ${tableClassName}` : ''}`} aria-label={label}>
      {colWidths ? (
        <colgroup>
          {colWidths.map((width, index) => (
            <col key={index} style={{ width }} />
          ))}
        </colgroup>
      ) : null}
      {head ? (
        <thead ref={headRef}>
          <tr>
            {columns.map((column) => {
              const canSort = controlled ? Boolean(column.sortable) : Boolean(column.sortValue);
              const active = sort?.id === column.id;
              return (
                <th
                  key={column.id}
                  scope="col"
                  className={column.headerClassName ?? column.className}
                  style={column.style}
                  aria-sort={canSort ? (active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none') : undefined}
                >
                  {canSort ? (
                    <button type="button" className={`th-sort${active ? ' on' : ''}`} onClick={() => choose(column.id)}>
                      {column.header}
                      <Icon name={active && sort.dir === 'desc' ? 'down' : 'up'} />
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
      ) : null}
      <tbody ref={bodyRef} key={bodyKey} className={bodyClassName || undefined}>
        {!rows.length ? (
          <tr>
            <td colSpan={columns.length}>{emptyRow}</td>
          </tr>
        ) : null}
        {sorted.map((row) => {
          const key = rowKey(row);
          return (
            <Fragment key={key}>
              {renderRow ? (
                renderRow(row)
              ) : (
                <tr {...(rowProps ? rowProps(row) : {})}>
                  {columns.map((column) => (
                    <td key={column.id} className={column.cellClassName ?? column.className} style={column.cellStyle ?? column.style}>
                      {column.cell(row)}
                    </td>
                  ))}
                </tr>
              )}
              {after ? after(row) : null}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );

  if (!wrap)
    return (
      <>
        {table}
        {footer}
      </>
    );
  return (
    <div ref={scroll ? scrollRef : undefined} className={wrapClass} {...(scroll ? gutterHover : {})}>
      {table}
      {footer}
    </div>
  );
}
