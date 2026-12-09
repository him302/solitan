'use client';

import { useMemo, useState } from 'react';
import type { PaymentDto, PaymentStatus } from '@soliton/api-contract';
import { api } from '../../lib/api';
import { qk, useCursorList } from '../../lib/queries';
import { errorMessage, formatDateTime, formatMoney, humanize } from '../../lib/format';
import { paymentTone } from '../../lib/status';
import { Button, Card, InlineAlert, Segmented, StatusBadge } from '../../components/ui/primitives';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/feedback';

type Filter = 'all' | Exclude<PaymentStatus, 'none'>;

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'paid', label: 'Paid' },
  { value: 'pending', label: 'Pending' },
  { value: 'refunded', label: 'Refunded' },
  { value: 'failed', label: 'Failed' },
  { value: 'cancelled', label: 'Cancelled' },
];

export default function PaymentsPage() {
  const [filter, setFilter] = useState<Filter>('all');
  const status = filter === 'all' ? undefined : filter;
  const list = useCursorList<PaymentDto>(qk.payments(status), (cursor) => api.admin.listPayments(cursor, 50, status));

  // Totals of the records loaded on this page, per currency. Real sums, clearly scoped.
  const totals = useMemo(() => {
    const byCurrency = new Map<string, { paid: number; count: number }>();
    for (const p of list.items) {
      const t = byCurrency.get(p.currency) ?? { paid: 0, count: 0 };
      t.count += 1;
      if (p.status === 'paid') t.paid += p.amountCents;
      byCurrency.set(p.currency, t);
    }
    return [...byCurrency.entries()];
  }, [list.items]);

  const columns: Column<PaymentDto>[] = [
    {
      key: 'ref',
      header: 'Reference',
      mobileLabel: false,
      cell: (p) => (
        <>
          <span className="mono">{p.id.slice(0, 8)}</span>
          {p.providerRef ? <span className="cell-secondary mono">{p.providerRef}</span> : null}
        </>
      ),
    },
    {
      key: 'salon',
      header: 'Salon',
      sortValue: (p) => p.salonName?.toLowerCase() ?? null,
      cell: (p) => <span className="cell-primary">{p.salonName ?? '—'}</span>,
    },
    {
      key: 'for',
      header: 'For',
      cell: (p) => (p.appointmentId ? 'Appointment' : p.entryId ? 'Queue visit' : '—'),
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      sortValue: (p) => p.amountCents,
      cell: (p) => <span className="num cell-primary">{formatMoney(p.amountCents, p.currency)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (p) => p.status,
      cell: (p) => <StatusBadge tone={paymentTone(p.status)}>{humanize(p.status)}</StatusBadge>,
    },
    {
      key: 'provider',
      header: 'Provider',
      sortValue: (p) => p.provider,
      cell: (p) => <span className="tag">{humanize(p.provider)}</span>,
    },
    {
      key: 'date',
      header: 'Date',
      sortValue: (p) => p.createdAt,
      cell: (p) => <span style={{ whiteSpace: 'nowrap' }}>{formatDateTime(p.createdAt)}</span>,
    },
  ];

  return (
    <>
      <div className="page-head">
        <div className="page-head__text">
          <p className="page-head__eyebrow">Records</p>
          <h2 className="page-head__title">Payments</h2>
          <p className="page-head__lede">A read-only history of payment records across salons.</p>
        </div>
      </div>

      <InlineAlert>
        Real payment processing is turned off on this platform. Records here come from the local mock provider, and no
        money moves. There are no payment actions in the admin console.
      </InlineAlert>

      {totals.length > 0 ? (
        <section aria-label="Totals for loaded records" className="summary-strip">
          {totals.map(([currency, t]) => (
            <div key={currency} className="summary-chip" style={{ background: "var(--sl-color-lavender)" }}>
              <p className="summary-chip__value">{formatMoney(t.paid, currency)}</p>
              <p className="summary-chip__label">Paid, in the {t.count} loaded record{t.count === 1 ? '' : 's'}</p>
            </div>
          ))}
        </section>
      ) : null}

      <Card flush>
        <div style={{ padding: 20, borderBottom: '1px solid var(--sl-color-line)' }}>
          <Segmented label="Filter by status" options={FILTERS} value={filter} onChange={setFilter} />
        </div>
        {list.isError ? (
          <ErrorState message={errorMessage(list.error, 'Payment records could not be loaded.')} onRetry={() => list.refetch()} />
        ) : !list.data ? (
          <SkeletonRows rows={6} />
        ) : (
          <DataTable
            caption="Payment records"
            rows={list.items}
            columns={columns}
            rowKey={(p) => p.id}
            initialSort={{ key: 'date', dir: 'desc' }}
            mobileTitle={(p) => (
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <strong className="num">{formatMoney(p.amountCents, p.currency)}</strong>
                <span className="mono">{p.id.slice(0, 8)}</span>
              </div>
            )}
            empty={
              <EmptyState
                icon="receipt"
                title={filter === 'all' ? 'No payment records yet' : 'No records match'}
                body={filter === 'all' ? 'Records appear here when customers pay through the app.' : 'Try another status.'}
              />
            }
          />
        )}
        {list.hasNextPage ? (
          <div className="pager" style={{ justifyContent: 'center' }}>
            <Button size="sm" onClick={() => list.fetchNextPage()} loading={list.isFetchingNextPage}>
              Load more records
            </Button>
          </div>
        ) : null}
      </Card>
    </>
  );
}
