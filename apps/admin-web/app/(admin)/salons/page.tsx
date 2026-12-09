'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AdminSalonRow } from '@soliton/api-contract';
import { api } from '../../lib/api';
import { qk } from '../../lib/queries';
import { useDebouncedValue } from '../../lib/hooks';
import { errorMessage, formatDate, formatMoney, formatNumber, humanize } from '../../lib/format';
import { queueTone, salonTone } from '../../lib/status';
import { Button, Card, Input, InlineAlert, Segmented, Select, StatusBadge } from '../../components/ui/primitives';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState, ErrorState, SidePanel, Skeleton, SkeletonRows, useConfirm, useToast } from '../../components/ui/feedback';

type StatusFilter = 'all' | 'pending' | 'active' | 'suspended';
type SalonAction = 'approve' | 'decline' | 'suspend' | 'reactivate';

const BATCH = 100; // the API's maximum page size

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function SalonsPage() {
  return (
    <Suspense fallback={<SkeletonRows rows={8} />}>
      <SalonsDirectory />
    </Suspense>
  );
}

function SalonsDirectory() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { ask, element: confirmDialog } = useConfirm();

  const initialStatus = (params.get('status') as StatusFilter | null) ?? 'all';
  const [status, setStatus] = useState<StatusFilter>(
    ['all', 'pending', 'active', 'suspended'].includes(initialStatus) ? initialStatus : 'all',
  );
  const [search, setSearch] = useState('');
  const [city, setCity] = useState('');
  const [batch, setBatch] = useState(0);
  const [openId, setOpenId] = useState<string | null>(params.get('open'));
  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  // Keep the URL shareable: ?status=pending&open=<id>
  useEffect(() => {
    const next = new URLSearchParams();
    if (status !== 'all') next.set('status', status);
    if (openId) next.set('open', openId);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [status, openId, pathname, router]);

  useEffect(() => setBatch(0), [status, debouncedSearch]);

  const listParams = {
    search: debouncedSearch || undefined,
    status: status === 'all' ? undefined : status,
    limit: BATCH,
    offset: batch * BATCH,
  };
  const list = useQuery({
    queryKey: qk.salons(listParams),
    queryFn: () => api.admin.listSalons(listParams),
    placeholderData: (prev) => prev,
  });
  // Status counts come from the platform overview (not time-scoped for salons).
  const counts = useQuery({ queryKey: qk.overview('today'), queryFn: () => api.admin.analyticsOverview({ preset: 'today' }) });

  const items = list.data?.items ?? [];
  const cities = useMemo(
    () => [...new Set(items.map((s) => s.city).filter((c): c is string => Boolean(c)))].sort(),
    [items],
  );
  const rows = city ? items.filter((s) => s.city === city) : items;
  const selected = items.find((s) => s.id === openId) ?? null;

  const runAction = (salon: AdminSalonRow, action: SalonAction) => {
    const copy = ACTION_COPY[action];
    ask(
      {
        title: `${copy.verb} ${salon.name}?`,
        body: copy.body,
        confirmLabel: copy.verb,
        tone: copy.tone,
        note: copy.note,
      },
      async (note) => {
        try {
          await api.admin.updateSalonStatus(salon.id, {
            status: copy.status,
            reason: note ? (action === 'decline' ? `Declined at verification: ${note}` : note) : undefined,
          });
          toast.success(copy.done(salon.name));
          setOpenId(null);
          await queryClient.invalidateQueries({ queryKey: ['admin'] });
        } catch (err) {
          toast.error(errorMessage(err, `Could not ${copy.verb.toLowerCase()} ${salon.name}.`));
          throw err;
        }
      },
    );
  };

  const columns: Column<AdminSalonRow>[] = [
    {
      key: 'name',
      header: 'Salon',
      mobileLabel: false,
      sortValue: (s) => s.name.toLowerCase(),
      cell: (s) => (
        <>
          <button type="button" className="cell-link" onClick={() => setOpenId(s.id)}>
            {s.name}
          </button>
          <span className="cell-secondary">{s.city ?? 'City not set'}</span>
        </>
      ),
    },
    {
      key: 'owner',
      header: 'Owner',
      sortValue: (s) => s.ownerName?.toLowerCase() ?? null,
      cell: (s) => (
        <>
          <span>{s.ownerName ?? '—'}</span>
          {s.ownerEmail ? <span className="cell-secondary">{s.ownerEmail}</span> : null}
        </>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      mobileLabel: false, // shown in the mobile card title
      sortValue: (s) => s.status,
      cell: (s) => <StatusBadge tone={salonTone(s.status)}>{humanize(s.status)}</StatusBadge>,
    },
    {
      key: 'queue',
      header: 'Queue',
      sortValue: (s) => s.queueStatus,
      cell: (s) => <StatusBadge tone={queueTone(s.queueStatus)}>{humanize(s.queueStatus)}</StatusBadge>,
    },
    {
      key: 'services',
      header: 'Services',
      align: 'right',
      sortValue: (s) => s.serviceCount,
      cell: (s) => <span className="num">{s.serviceCount}</span>,
    },
    {
      key: 'rating',
      header: 'Rating',
      align: 'right',
      sortValue: (s) => s.averageRating,
      cell: (s) =>
        s.averageRating !== null ? (
          <span className="num">
            {s.averageRating.toFixed(1)} <span className="cell-secondary" style={{ display: 'inline' }}>({s.reviewCount})</span>
          </span>
        ) : (
          <span className="cell-secondary" style={{ display: 'inline' }}>No reviews</span>
        ),
    },
    {
      key: 'created',
      header: 'Registered',
      sortValue: (s) => s.createdAt,
      cell: (s) => <span style={{ whiteSpace: 'nowrap' }}>{formatDate(s.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      mobileFull: true,
      cell: (s) => <RowActions salon={s} onAction={runAction} onOpen={() => setOpenId(s.id)} />,
    },
  ];

  const c = counts.data?.salons;
  const filterOptions = [
    { value: 'all' as const, label: 'All', count: c?.total },
    { value: 'pending' as const, label: 'Pending', count: c?.pending },
    { value: 'active' as const, label: 'Active', count: c?.active },
    { value: 'suspended' as const, label: 'Suspended', count: c?.suspended },
  ];
  const total = list.data?.total ?? 0;

  return (
    <>
      <div className="page-head">
        <div className="page-head__text">
          <p className="page-head__eyebrow">Salon management</p>
          <h2 className="page-head__title">Salon directory</h2>
          <p className="page-head__lede">Search, review and verify salons. Status changes are recorded in the audit log.</p>
        </div>
      </div>

      <Card flush>
        <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16, borderBottom: '1px solid var(--sl-color-line)' }}>
          <div className="toolbar">
            <Input
              label="Search salons"
              hideLabel
              icon="search"
              type="search"
              placeholder="Search by salon, city or owner name"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div style={{ minWidth: 180 }}>
              <Select
                label="City"
                hideLabel
                value={city}
                onChange={(e) => setCity(e.target.value)}
                options={[{ value: '', label: 'All cities' }, ...cities.map((x) => ({ value: x, label: x }))]}
              />
            </div>
          </div>
          <Segmented label="Filter by status" options={filterOptions} value={status} onChange={setStatus} />
        </div>

        <div aria-live="polite" className="sr-only">
          {list.data ? `${rows.length} salons shown` : ''}
        </div>

        {list.isError ? (
          <ErrorState message={errorMessage(list.error, 'The salon directory could not be loaded.')} onRetry={() => list.refetch()} />
        ) : !list.data ? (
          <SkeletonRows rows={8} />
        ) : (
          <div style={{ opacity: list.isFetching && list.isPlaceholderData ? 0.6 : 1 }}>
            <DataTable
              caption="Salons"
              rows={rows}
              columns={columns}
              rowKey={(s) => s.id}
              initialSort={{ key: 'created', dir: 'desc' }}
              onRowOpen={(s) => setOpenId(s.id)}
              mobileTitle={(s) => (
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
                  <button type="button" className="cell-link" onClick={() => setOpenId(s.id)}>
                    {s.name}
                  </button>
                  <StatusBadge tone={salonTone(s.status)}>{humanize(s.status)}</StatusBadge>
                </div>
              )}
              empty={
                <EmptyState
                  mascot="searching"
                  title={debouncedSearch || city || status !== 'all' ? 'No salons match' : 'No salons yet'}
                  body={
                    debouncedSearch || city || status !== 'all'
                      ? 'Try a different search or clear the filters.'
                      : 'Salons appear here as owners register them.'
                  }
                  action={
                    debouncedSearch || city || status !== 'all' ? (
                      <Button
                        size="sm"
                        onClick={() => {
                          setSearch('');
                          setCity('');
                          setStatus('all');
                        }}
                      >
                        Clear filters
                      </Button>
                    ) : undefined
                  }
                />
              }
            />
            {total > BATCH ? (
              <div className="pager">
                <span>
                  Records {batch * BATCH + 1}–{Math.min(total, (batch + 1) * BATCH)} of {formatNumber(total)} (sorting applies within this set)
                </span>
                <div className="pager__buttons">
                  <Button size="sm" disabled={batch === 0} onClick={() => setBatch((b) => b - 1)}>
                    Previous set
                  </Button>
                  <Button size="sm" disabled={(batch + 1) * BATCH >= total} onClick={() => setBatch((b) => b + 1)}>
                    Next set
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </Card>

      <SalonDetailPanel
        salon={selected}
        missingId={openId && list.data && !selected ? openId : null}
        onClose={() => setOpenId(null)}
        onAction={runAction}
      />
      {confirmDialog}
    </>
  );
}

// ── Actions ────────────────────────────────────────────────────────────────

const ACTION_COPY: Record<
  SalonAction,
  {
    verb: string;
    status: 'active' | 'suspended';
    tone: 'primary' | 'danger' | 'success';
    body: string;
    note: { label: string; hint?: string; required?: boolean; maxLength: number };
    done: (name: string) => string;
  }
> = {
  approve: {
    verb: 'Approve',
    status: 'active',
    tone: 'success',
    body: 'The salon becomes visible to customers and can start taking queue entries and appointments.',
    note: { label: 'Note for the audit log (optional)', maxLength: 450 },
    done: (n) => `${n} approved and now live.`,
  },
  decline: {
    verb: 'Decline',
    status: 'suspended',
    tone: 'danger',
    body: 'The salon stays hidden from customers. The API has no separate "rejected" state, so a declined salon is stored as suspended with your reason in the audit log. You can reactivate it later.',
    note: { label: 'Reason for declining', hint: 'Recorded in the audit log.', required: true, maxLength: 450 },
    done: (n) => `${n} declined.`,
  },
  suspend: {
    verb: 'Suspend',
    status: 'suspended',
    tone: 'danger',
    body: 'Customers will no longer see this salon or be able to join its queue until it is reactivated.',
    note: { label: 'Reason for suspending', hint: 'Recorded in the audit log.', required: true, maxLength: 450 },
    done: (n) => `${n} suspended.`,
  },
  reactivate: {
    verb: 'Reactivate',
    status: 'active',
    tone: 'success',
    body: 'The salon becomes visible to customers again.',
    note: { label: 'Note for the audit log (optional)', maxLength: 450 },
    done: (n) => `${n} reactivated.`,
  },
};

function actionsFor(status: string): SalonAction[] {
  if (status === 'pending') return ['approve', 'decline'];
  if (status === 'active') return ['suspend'];
  if (status === 'suspended') return ['reactivate'];
  return [];
}

function RowActions({
  salon,
  onAction,
  onOpen,
}: {
  salon: AdminSalonRow;
  onAction: (s: AdminSalonRow, a: SalonAction) => void;
  onOpen: () => void;
}) {
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
      {actionsFor(salon.status).map((a) => (
        <Button
          key={a}
          size="sm"
          variant={a === 'approve' || a === 'reactivate' ? 'success' : 'outline'}
          onClick={() => onAction(salon, a)}
          aria-label={`${ACTION_COPY[a].verb} ${salon.name}`}
        >
          {ACTION_COPY[a].verb}
        </Button>
      ))}
      <Button size="sm" variant="ghost" onClick={onOpen} aria-label={`View details for ${salon.name}`}>
        Details
      </Button>
    </div>
  );
}

// ── Detail panel ───────────────────────────────────────────────────────────

function SalonDetailPanel({
  salon,
  missingId,
  onClose,
  onAction,
}: {
  salon: AdminSalonRow | null;
  missingId: string | null;
  onClose: () => void;
  onAction: (s: AdminSalonRow, a: SalonAction) => void;
}) {
  const id = salon?.id ?? '';
  const detail = useQuery({ queryKey: [...qk.salonDetail(id), 'profile'], queryFn: () => api.salons.detail(id), enabled: !!salon });
  const hours = useQuery({ queryKey: [...qk.salonDetail(id), 'hours'], queryFn: () => api.salons.hours(id), enabled: !!salon });
  const services = useQuery({ queryKey: [...qk.salonDetail(id), 'services'], queryFn: () => api.services.list(id), enabled: !!salon });

  if (missingId) {
    return (
      <SidePanel open onClose={onClose} title="Salon not in this list">
        <EmptyState
          icon="search"
          title="This salon is not in the current view"
          body="It may have changed status. Switch the status filter to All and try again."
        />
      </SidePanel>
    );
  }
  if (!salon) return null;

  const todayIdx = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })).getDay();

  return (
    <SidePanel
      open
      onClose={onClose}
      title={salon.name}
      subtitle={
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <StatusBadge tone={salonTone(salon.status)}>{humanize(salon.status)}</StatusBadge>
          <StatusBadge tone={queueTone(salon.queueStatus)}>Queue {salon.queueStatus}</StatusBadge>
        </div>
      }
      footer={
        actionsFor(salon.status).length ? (
          actionsFor(salon.status).map((a) => (
            <Button
              key={a}
              variant={a === 'approve' || a === 'reactivate' ? 'success' : 'danger'}
              onClick={() => onAction(salon, a)}
              style={{ flex: '1 1 140px' }}
            >
              {ACTION_COPY[a].verb} salon
            </Button>
          ))
        ) : undefined
      }
    >
      <section>
        <p className="section-label">Owner</p>
        <dl className="dl">
          <dt>Name</dt>
          <dd>{salon.ownerName ?? '—'}</dd>
          <dt>Email</dt>
          <dd>{salon.ownerEmail ? <a href={`mailto:${salon.ownerEmail}`}>{salon.ownerEmail}</a> : '—'}</dd>
          <dt>Registered</dt>
          <dd>{formatDate(salon.createdAt)}</dd>
        </dl>
      </section>

      <section>
        <p className="section-label">Profile &amp; location</p>
        {detail.isError ? (
          <InlineAlert tone="danger">{errorMessage(detail.error, 'The salon profile could not be loaded.')}</InlineAlert>
        ) : !detail.data ? (
          <Skeleton height={90} />
        ) : (
          <dl className="dl">
            <dt>Category</dt>
            <dd>{humanize(detail.data.category)}</dd>
            <dt>Phone</dt>
            <dd>{detail.data.phone ?? '—'}</dd>
            <dt>Address</dt>
            <dd>{detail.data.address ?? '—'}</dd>
            <dt>City</dt>
            <dd>{detail.data.city ?? '—'}</dd>
            <dt>Coordinates</dt>
            <dd className="num">
              {detail.data.location
                ? `${detail.data.location.latitude.toFixed(5)}, ${detail.data.location.longitude.toFixed(5)}`
                : '—'}
            </dd>
            <dt>Rating</dt>
            <dd>
              {detail.data.rating ? `${detail.data.rating.average.toFixed(1)} from ${detail.data.rating.count} reviews` : 'No reviews yet'}
            </dd>
            {detail.data.description ? (
              <>
                <dt>About</dt>
                <dd>{detail.data.description}</dd>
              </>
            ) : null}
          </dl>
        )}
      </section>

      <section>
        <p className="section-label">Services ({salon.serviceCount} active)</p>
        {services.isError ? (
          <InlineAlert tone="danger">{errorMessage(services.error, 'Services could not be loaded.')}</InlineAlert>
        ) : !services.data ? (
          <Skeleton height={80} />
        ) : services.data.length === 0 ? (
          <EmptyState compact icon="scissors" title="No services listed" body="The owner has not added any services yet." />
        ) : (
          <ul className="service-list">
            {services.data.map((s) => (
              <li key={s.id}>
                <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                  <strong>{s.name}</strong>
                  <span className="cell-secondary">{s.estimatedMinutes} min{s.active ? '' : ' · inactive'}</span>
                </span>
                <span className="num">{formatMoney(s.priceCents, s.currency)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <p className="section-label">Opening hours</p>
        {hours.isError ? (
          <InlineAlert tone="danger">{errorMessage(hours.error, 'Opening hours could not be loaded.')}</InlineAlert>
        ) : !hours.data ? (
          <Skeleton height={140} />
        ) : !hours.data.configured ? (
          <EmptyState compact icon="clock" title="Hours not set" body="The owner has not configured opening hours." />
        ) : (
          <ul className="hours">
            {[...hours.data.days]
              .sort((a, b) => a.weekday - b.weekday)
              .map((d) => (
                <li key={d.weekday} data-today={d.weekday === todayIdx}>
                  <span>
                    {WEEKDAYS[d.weekday]}
                    {d.weekday === todayIdx ? <span className="sr-only"> (today)</span> : null}
                  </span>
                  <span className="num">{d.isOpen ? `${d.openTime} – ${d.closeTime}` : 'Closed'}</span>
                </li>
              ))}
          </ul>
        )}
        {hours.data ? <p className="field__hint" style={{ marginTop: 8 }}>Times in {hours.data.timezone}</p> : null}
      </section>

      <section>
        <p className="section-label">Verification documents</p>
        <EmptyState
          compact
          icon="note"
          title="Not available yet"
          body="The API does not store or expose verification documents, so they cannot be reviewed here."
        />
      </section>
    </SidePanel>
  );
}
