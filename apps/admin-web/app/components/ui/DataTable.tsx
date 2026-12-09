'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { Button } from './primitives';
import { Icon } from './Icon';

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Provide to make the column sortable. */
  sortValue?: (row: T) => string | number | null;
  align?: 'left' | 'right';
  /** Label used in the mobile card view (defaults to `header`). Set `false` to omit. */
  mobileLabel?: string | false;
  /** Render this cell full-width without a label at the bottom of the mobile card (actions). */
  mobileFull?: boolean;
  width?: string;
}

export type SortState = { key: string; dir: 'asc' | 'desc' } | null;

/**
 * Accessible data table with client-side sorting and pagination.
 *
 * - Sortable headers are real buttons and expose `aria-sort` on the column header.
 * - On narrow screens (<768px) rows render as stacked cards, so nothing is clipped or
 *   forced into horizontal scrolling.
 */
export function DataTable<T>({
  caption,
  rows,
  columns,
  rowKey,
  pageSize = 10,
  initialSort = null,
  onRowOpen,
  mobileTitle,
  empty,
}: {
  caption: string;
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  pageSize?: number;
  initialSort?: SortState;
  /** Row activation (detail view). Rows stay keyboard reachable via their own buttons. */
  onRowOpen?: (row: T) => void;
  /** Card heading on mobile. */
  mobileTitle?: (row: T) => ReactNode;
  empty?: ReactNode;
}) {
  const [sort, setSort] = useState<SortState>(initialSort);
  const [page, setPage] = useState(0);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return rows;
    const factor = sort.dir === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      const va = col.sortValue!(a);
      const vb = col.sortValue!(b);
      if (va === vb) return 0;
      if (va === null) return 1; // nulls always last
      if (vb === null) return -1;
      return (va < vb ? -1 : 1) * factor;
    });
  }, [rows, columns, sort]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const visible = sorted.slice(safePage * pageSize, safePage * pageSize + pageSize);

  const toggleSort = (key: string) => {
    setPage(0);
    setSort((s) =>
      s?.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' },
    );
  };

  if (rows.length === 0) return <>{empty}</>;

  return (
    <>
      <div className="table-wrap" data-has-cards="true">
        <table className="table">
          <caption className="sr-only">
            {caption}
            {sort
              ? `, sorted by ${columns.find((c) => c.key === sort.key)?.header} ${sort.dir === 'asc' ? 'ascending' : 'descending'}`
              : ''}
          </caption>
          <thead>
            <tr>
              {columns.map((c) => {
                const active = sort?.key === c.key;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    data-align={c.align}
                    style={c.width ? { width: c.width } : undefined}
                    aria-sort={
                      active
                        ? sort!.dir === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : c.sortValue
                          ? 'none'
                          : undefined
                    }
                  >
                    {c.sortValue ? (
                      <button
                        type="button"
                        className="table__sort"
                        aria-pressed={active}
                        onClick={() => toggleSort(c.key)}
                      >
                        {c.header}
                        <Icon
                          name={
                            active ? (sort!.dir === 'asc' ? 'chevronUp' : 'chevronDown') : 'sort'
                          }
                          size={14}
                        />
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr
                key={rowKey(row)}
                data-clickable={onRowOpen ? 'true' : undefined}
                onClick={
                  onRowOpen
                    ? (e) => {
                        // Let buttons/links inside the row handle their own clicks.
                        if ((e.target as HTMLElement).closest('button, a, input, select, textarea'))
                          return;
                        onRowOpen(row);
                      }
                    : undefined
                }
              >
                {columns.map((c) => (
                  <td key={c.key} data-align={c.align}>
                    {c.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="table-cards" aria-label={caption}>
        {visible.map((row) => (
          <li key={rowKey(row)} className="table-card">
            {mobileTitle ? <div>{mobileTitle(row)}</div> : null}
            {columns
              .filter((c) => c.mobileLabel !== false && !c.mobileFull)
              .map((c) => (
                <div key={c.key} className="table-card__row">
                  <span className="table-card__label">{c.mobileLabel || c.header}</span>
                  <span style={{ textAlign: 'right', minWidth: 0 }}>{c.cell(row)}</span>
                </div>
              ))}
            {columns
              .filter((c) => c.mobileFull)
              .map((c) => (
                <div key={c.key}>{c.cell(row)}</div>
              ))}
          </li>
        ))}
      </ul>

      {sorted.length > pageSize ? (
        <nav className="pager" aria-label={`${caption} pages`}>
          <span aria-live="polite">
            Showing {safePage * pageSize + 1}–{Math.min(sorted.length, (safePage + 1) * pageSize)}{' '}
            of {sorted.length}
          </span>
          <div className="pager__buttons">
            <Button
              size="sm"
              icon="chevronLeft"
              onClick={() => setPage(safePage - 1)}
              disabled={safePage === 0}
            >
              Previous
            </Button>
            <Button
              size="sm"
              onClick={() => setPage(safePage + 1)}
              disabled={safePage >= pageCount - 1}
            >
              Next
              <Icon name="chevronRight" size={18} />
            </Button>
          </div>
        </nav>
      ) : null}
    </>
  );
}
