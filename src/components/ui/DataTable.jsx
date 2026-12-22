'use client';

import { Fragment, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './Icon';
import { nextSort, sortRows } from './table-sort';
import { useFlipRows } from './useFlipRows';
import { useGutterHover } from './useGutterHover';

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
