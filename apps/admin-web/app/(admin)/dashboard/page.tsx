'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AnalyticsDatePreset, ComplaintDto, ReviewDto, AdminSalonRow } from '@soliton/api-contract';
import { api } from '../../lib/api';
import { qk, useAttentionCounts } from '../../lib/queries';
import { useSession } from '../../lib/session';
import {
  dayLabel,
  errorMessage,
  formatDate,
  formatNumber,
  formatPercent,
  formatRelative,
  formatTime,
  humanize,
  istDateKey,
} from '../../lib/format';
import { Card, CardHeader, KpiTile, Segmented, StatusBadge, Button, Stars } from '../../components/ui/primitives';
import { EmptyState, ErrorState, Skeleton, SkeletonRows } from '../../components/ui/feedback';
import { BarChart, BreakdownBars, LineChart, SERIES } from '../../components/ui/charts';
import { Icon, type IconName } from '../../components/ui/Icon';
import { Puff } from '../../components/ui/Puff';
import { complaintTone, salonTone } from '../../lib/status';

const PRESETS: { label: string; value: AnalyticsDatePreset }[] = [
  { label: 'Today', value: 'today' },
  { label: 'Yesterday', value: 'yesterday' },
  { label: '7 days', value: '7d' },
  { label: '30 days', value: '30d' },
];

const RANGE_TEXT: Record<AnalyticsDatePreset, string> = {
  today: 'today',
  yesterday: 'yesterday',
  '7d': 'in the last 7 days',
  '30d': 'in the last 30 days',
};

interface Bucket {
  label: string;
  from: string;
  to: string;
}

/**
 * Trend buckets in IST. Short ranges show the last 7 days day-by-day; 30 days shows six
 * 5-day buckets so the chart stays legible and the request count stays small.
 */
function trendBuckets(preset: AnalyticsDatePreset): Bucket[] {
  const dayMs = 86_400_000;
  const todayKey = istDateKey(new Date());
  const today = new Date(`${todayKey}T00:00:00+05:30`).getTime();
  const span = preset === '30d' ? 5 : 1;
  const count = preset === '30d' ? 6 : 7;
  const out: Bucket[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const start = today - (i * span + (span - 1)) * dayMs;
    const end = today - i * span * dayMs + dayMs - 1;
    const startKey = istDateKey(new Date(start));
    const endKey = istDateKey(new Date(end));
    out.push({
      label: span === 1 ? dayLabel(startKey) : `${dayLabel(startKey)}–${dayLabel(endKey).split(' ')[1]}`,
      from: new Date(start).toISOString(),
      to: new Date(end).toISOString(),
    });
  }
  return out;
}

function greeting(): string {
  const hour = Number(new Date().toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }));
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function DashboardPage() {
  const { user } = useSession();
  const queryClient = useQueryClient();
  const [preset, setPreset] = useState<AnalyticsDatePreset>('today');

  const overview = useQuery({
    queryKey: qk.overview(preset),
    queryFn: () => api.admin.analyticsOverview({ preset }),
  });
  const queues = useQuery({ queryKey: qk.queues(preset), queryFn: () => api.admin.analyticsQueues({ preset }) });
  const appts = useQuery({
    queryKey: qk.appointments(preset),
    queryFn: () => api.admin.analyticsAppointments({ preset }),
  });
  const trendKey = preset === '30d' ? '30d' : '7d';
  const trend = useQuery({
    queryKey: qk.trend(trendKey),
    queryFn: async () => {
      const buckets = trendBuckets(preset);
      const results = await Promise.all(
        buckets.map((b) => api.admin.analyticsOverview({ from: b.from, to: b.to })),
      );
      return buckets.map((b, i) => ({ label: b.label, data: results[i]! }));
    },
    staleTime: 60_000,
  });
  const salons = useQuery({
    queryKey: qk.salons({ scope: 'dashboard', limit: 100 }),
    queryFn: () => api.admin.listSalons({ limit: 100, offset: 0 }),
  });
  const pending = useQuery({
    queryKey: qk.salons({ scope: 'dashboard', status: 'pending' }),
    queryFn: () => api.admin.listSalons({ status: 'pending', limit: 5, offset: 0 }),
  });
  const complaints = useQuery({
    queryKey: [...qk.complaints(), 'recent'],
    queryFn: () => api.admin.listComplaints(undefined, 5),
  });
  const reviews = useQuery({
    queryKey: [...qk.reviews(), 'recent'],
    queryFn: () => api.admin.listReviews(undefined, 5),
  });
  const attention = useAttentionCounts();

  const refreshAll = () => queryClient.invalidateQueries({ queryKey: ['admin'] });
  const name = (user.name ?? user.email ?? 'there').split(/[\s@]/)[0];
  const o = overview.data;

  return (
    <>
      {/* ── Welcome ─────────────────────────────────────────────────────── */}
      <section className="hero" aria-labelledby="welcome-title">
        <div style={{ minWidth: 0 }}>
          <p className="page-head__eyebrow">Platform overview</p>
          <h2 id="welcome-title" className="hero__title" style={{ marginTop: 6 }}>
            {greeting()}, {name}
          </h2>
          <p className="hero__lede">
            {attention.data
              ? attention.data.pendingSalons + attention.data.openComplaints === 0
                ? 'Nothing is waiting on you right now. Here is how the platform is moving.'
                : `${attention.data.pendingSalons} salon${attention.data.pendingSalons === 1 ? ' is' : 's are'} waiting for approval and ${attention.data.openComplaints}${attention.data.openComplaintsMore ? '+' : ''} complaint${attention.data.openComplaints === 1 ? ' is' : 's are'} open.`
              : 'Here is how the platform is moving.'}
          </p>
          <div className="hero__controls">
            <Segmented label="Date range" options={PRESETS} value={preset} onChange={setPreset} />
            <Button variant="ghost" icon="refresh" onClick={refreshAll} aria-label="Refresh dashboard data">
              Refresh
            </Button>
          </div>
          {o ? (
            <p className="meta-line" style={{ marginTop: 12 }}>
              {formatDate(o.period.from)}
              {formatDate(o.period.from) !== formatDate(o.period.to) ? ` – ${formatDate(o.period.to)}` : ''} · updated{' '}
              {formatTime(o.generatedAt)}
            </p>
          ) : null}
        </div>
        <div className="hero__art" aria-hidden>
          <span className="hero__art-card hero__art-card--a" />
          <span className="hero__art-card hero__art-card--b" />
          <Puff state="welcome" size={124} decorative />
        </div>
      </section>

      {/* ── KPIs ────────────────────────────────────────────────────────── */}
      <section aria-labelledby="kpi-title">
        <h2 id="kpi-title" className="sr-only">
          Key numbers
        </h2>
        {overview.isError ? (
          <Card>
            <ErrorState
              message={errorMessage(overview.error, 'Platform numbers could not be loaded.')}
              onRetry={() => overview.refetch()}
            />
          </Card>
        ) : (
          <div className="grid-kpi">
            <KpiTile pastel="lavender" icon="store" label="Total salons" value={o?.salons.total ?? null} loading={!o} hint="All time" />
            <KpiTile pastel="brand" icon="check" label="Active salons" value={o?.salons.active ?? null} loading={!o} hint={o ? `${o.salons.suspended} suspended` : undefined} />
            <KpiTile pastel="butter" icon="shield" label="Pending approvals" value={o?.salons.pending ?? null} loading={!o} hint="Waiting for review" />
            <KpiTile pastel="cream" icon="users" label="Customers" value={o?.customers ?? null} loading={!o} hint="Registered, all time" />
            <KpiTile pastel="sky" icon="queue" label="Queue entries" value={o?.queueEntries ?? null} loading={!o} hint={humanize(RANGE_TEXT[preset])} />
            <KpiTile pastel="lavender" icon="scissors" label="Completed services" value={o?.queueCompleted ?? null} loading={!o} hint={humanize(RANGE_TEXT[preset])} />
            <KpiTile pastel="cream" icon="calendar" label="Appointments" value={o?.appointments ?? null} loading={!o} hint={o ? `${o.appointmentsCompleted} completed` : undefined} />
            <KpiTile pastel="coral" icon="flag" label="Complaints" value={o?.complaints ?? null} loading={!o} hint={humanize(RANGE_TEXT[preset])} />
          </div>
        )}
      </section>

      {/* ── Analytics ───────────────────────────────────────────────────── */}
      <section aria-labelledby="analytics-title" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <h2 id="analytics-title">Analytics</h2>
        <div className="grid-2">
          <SalonGrowth query={salons} />
          <Card>
            <CardHeader
              title="Queue activity"
              subtitle={trendKey === '30d' ? 'Last 30 days, in 5-day steps' : 'Last 7 days'}
            />
            <TrendChart
              query={trend}
              title="Queue activity"
              series={[
                { name: 'Queue entries', pick: (d) => d.queueEntries },
                { name: 'Completed', pick: (d) => d.queueCompleted },
              ]}
              emptyText="No one has joined a queue in this period."
            />
            {queues.data ? (
              <div className="stat-row">
                <span>
                  {humanize(RANGE_TEXT[preset])}: <strong>{formatNumber(queues.data.totalEntries)}</strong> entries
                </span>
                <span>
                  Avg wait <strong>{queues.data.avgWaitMinutes === null ? '—' : `${queues.data.avgWaitMinutes} min`}</strong>
                </span>
                <span>
                  Drop-off <strong>{formatPercent(queues.data.abandonmentRate)}</strong>
                </span>
              </div>
            ) : null}
          </Card>
          <Card>
            <CardHeader
              title="Appointment trends"
              subtitle={trendKey === '30d' ? 'Last 30 days, in 5-day steps' : 'Last 7 days'}
            />
            <TrendChart
              query={trend}
              title="Appointment trends"
              series={[
                { name: 'Scheduled', pick: (d) => d.appointments },
                { name: 'Completed', pick: (d) => d.appointmentsCompleted },
              ]}
              emptyText="No appointments were scheduled in this period."
            />
            {appts.data ? (
              <>
                <div style={{ marginTop: 20 }}>
                  <p className="section-label">Outcomes {RANGE_TEXT[preset]}</p>
                  <BreakdownBars
                    label={`Appointment outcomes ${RANGE_TEXT[preset]}`}
                    items={[
                      { label: 'Completed', value: appts.data.completed, color: SERIES[0] },
                      { label: 'Cancelled', value: appts.data.cancelled, color: SERIES[1] },
                      { label: 'No-shows', value: appts.data.noShows, color: SERIES[2] },
                    ]}
                  />
                </div>
                <div className="stat-row">
                  <span>
                    Completion <strong>{formatPercent(appts.data.completionRate)}</strong>
                  </span>
                  <span>
                    Cancellation <strong>{formatPercent(appts.data.cancellationRate)}</strong>
                  </span>
                  <span>
                    No-show <strong>{formatPercent(appts.data.noShowRate)}</strong>
                  </span>
                </div>
              </>
            ) : appts.isError ? (
              <ErrorState compact message={errorMessage(appts.error, 'Appointment outcomes could not be loaded.')} onRetry={() => appts.refetch()} />
            ) : null}
          </Card>
          <Card>
            <CardHeader
              title="Customer activity"
              subtitle={`Reviews and complaints customers submitted · ${trendKey === '30d' ? 'last 30 days' : 'last 7 days'}`}
            />
            <TrendChart
              query={trend}
              title="Customer activity"
              series={[
                { name: 'Reviews', pick: (d) => d.reviews },
                { name: 'Complaints', pick: (d) => d.complaints },
              ]}
              emptyText="Customers have not posted reviews or complaints in this period."
            />
            <div className="stat-row">
              <span>
                Registered customers <strong>{o ? formatNumber(o.customers) : '—'}</strong>
              </span>
              <span>
                Avg rating {RANGE_TEXT[preset]}{' '}
                <strong>{o?.averageRating != null ? o.averageRating.toFixed(2) : '—'}</strong>
              </span>
            </div>
            <p className="field__hint" style={{ marginTop: 12 }}>
              Sign-up history per day is not available from the API yet, so new-customer growth is not charted.
            </p>
          </Card>
        </div>
      </section>

      {/* ── Operations ──────────────────────────────────────────────────── */}
      <section aria-labelledby="ops-title" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <h2 id="ops-title">Operational overview</h2>
        <div className="grid-2">
          <Card>
            <CardHeader
              title="Pending verifications"
              subtitle={pending.data ? `${pending.data.total} waiting` : undefined}
              actions={
                <Link className="btn btn--sm" href="/salons?status=pending">
                  View all
                </Link>
              }
            />
            <ListArea
              query={pending}
              isEmpty={(d) => d.items.length === 0}
              empty={<EmptyState compact mascot="happy" title="All caught up" body="No salons are waiting for approval." />}
            >
              {(d) => (
                <ul className="feed">
                  {d.items.map((s) => (
                    <SalonFeedItem key={s.id} salon={s} action />
                  ))}
                </ul>
              )}
            </ListArea>
          </Card>

          <Card>
            <CardHeader
              title="Recent complaints"
              actions={
                <Link className="btn btn--sm" href="/complaints">
                  View all
                </Link>
              }
            />
            <ListArea
              query={complaints}
              isEmpty={(d) => d.items.length === 0}
              empty={<EmptyState compact icon="flag" title="No complaints" body="Customers have not filed any complaints." />}
            >
              {(d) => (
                <ul className="feed">
                  {d.items.map((c) => (
                    <li key={c.id} className="feed__item">
                      <span className="feed__icon" aria-hidden>
                        <Icon name="flag" size={18} />
                      </span>
                      <div className="feed__body">
                        <p className="cell-primary">{c.salonName ?? 'No salon linked'}</p>
                        <p className="feed__meta" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                          {c.body}
                        </p>
                        <p className="feed__meta">{formatRelative(c.createdAt)}</p>
                      </div>
                      <div className="feed__aside">
                        <StatusBadge tone={complaintTone(c.status)}>{humanize(c.status)}</StatusBadge>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </ListArea>
          </Card>

          <Card>
            <CardHeader
              title="Recent registrations"
              actions={
                <Link className="btn btn--sm" href="/salons">
                  Directory
                </Link>
              }
            />
            <ListArea
              query={salons}
              isEmpty={(d) => d.items.length === 0}
              empty={<EmptyState compact icon="store" title="No salons yet" body="New salon registrations will appear here." />}
            >
              {(d) => (
                <ul className="feed">
                  {d.items.slice(0, 5).map((s) => (
                    <SalonFeedItem key={s.id} salon={s} />
                  ))}
                </ul>
              )}
            </ListArea>
          </Card>

          <LatestActivity reviews={reviews.data?.items} complaints={complaints.data?.items} salons={salons.data?.items} loading={reviews.isLoading || complaints.isLoading || salons.isLoading} failed={reviews.isError && complaints.isError && salons.isError} />
        </div>
      </section>

      {/* ── Quick actions ───────────────────────────────────────────────── */}
      <section aria-labelledby="qa-title" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h2 id="qa-title">Quick actions</h2>
        <div className="quick-actions">
          <QuickAction href="/salons?status=pending" icon="shield" title="Review pending salons" text={attention.data ? `${attention.data.pendingSalons} waiting` : 'Approve or decline'} />
          <QuickAction href="/complaints?status=open" icon="flag" title="Handle complaints" text={attention.data ? `${attention.data.openComplaints}${attention.data.openComplaintsMore ? '+' : ''} open` : 'Resolve or dismiss'} />
          <QuickAction href="/reviews" icon="star" title="Moderate reviews" text="Hide, flag or restore" />
          <QuickAction href="/payments" icon="receipt" title="Payment records" text="Read-only history" />
        </div>
      </section>
    </>
  );
}

// ── Pieces ─────────────────────────────────────────────────────────────────

type QueryLike<T> = { data?: T; isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown };

function ListArea<T>({
  query,
  isEmpty,
  empty,
  children,
}: {
  query: QueryLike<T>;
  isEmpty: (d: T) => boolean;
  empty: React.ReactNode;
  children: (d: T) => React.ReactNode;
}) {
  if (query.isError) return <ErrorState compact message={errorMessage(query.error, 'This list could not be loaded.')} onRetry={() => query.refetch()} />;
  if (!query.data) return <SkeletonRows rows={4} />;
  if (isEmpty(query.data)) return <>{empty}</>;
  return <>{children(query.data)}</>;
}

function SalonFeedItem({ salon, action }: { salon: AdminSalonRow; action?: boolean }) {
  return (
    <li className="feed__item">
      <span className="feed__icon" aria-hidden>
        <Icon name="store" size={18} />
      </span>
      <div className="feed__body">
        <p className="cell-primary">{salon.name}</p>
        <p className="feed__meta">
          {[salon.ownerName, salon.city].filter(Boolean).join(' · ') || 'No owner details'} · {formatRelative(salon.createdAt)}
        </p>
      </div>
      <div className="feed__aside">
        {action ? (
          <Link className="btn btn--sm btn--primary" href={`/salons?status=pending&open=${salon.id}`} aria-label={`Review ${salon.name}`}>
            Review
          </Link>
        ) : (
          <StatusBadge tone={salonTone(salon.status)}>{humanize(salon.status)}</StatusBadge>
        )}
      </div>
    </li>
  );
}

function QuickAction({ href, icon, title, text }: { href: string; icon: IconName; title: string; text: string }) {
  return (
    <Link href={href} className="quick-action">
      <span className="quick-action__icon" aria-hidden>
        <Icon name={icon} size={20} />
      </span>
      <span className="quick-action__text">
        <strong>{title}</strong>
        <span>{text}</span>
      </span>
    </Link>
  );
}

type OverviewPoint = { label: string; data: import('@soliton/api-contract').PlatformOverviewDto };

function TrendChart({
  query,
  title,
  series,
  emptyText,
}: {
  query: QueryLike<OverviewPoint[]>;
  title: string;
  series: { name: string; pick: (d: OverviewPoint['data']) => number }[];
  emptyText: string;
}) {
  if (query.isError)
    return <ErrorState compact message={errorMessage(query.error, 'Trend data could not be loaded.')} onRetry={() => query.refetch()} />;
  if (!query.data) return <Skeleton height={220} />;
  const built = series.map((s) => ({ name: s.name, values: query.data!.map((p) => s.pick(p.data)) }));
  const total = built.reduce((sum, s) => sum + s.values.reduce((a, b) => a + b, 0), 0);
  if (total === 0) return <EmptyState compact icon="clock" title="No activity yet" body={emptyText} />;
  return <BarChart title={title} categories={query.data.map((p) => p.label)} series={built} />;
}

function SalonGrowth({ query }: { query: QueryLike<{ items: AdminSalonRow[]; total: number }> }) {
  const points = useMemo(() => {
    const items = query.data?.items ?? [];
    if (items.length === 0) return [];
    const byDay = new Map<string, number>();
    for (const s of items) {
      const key = istDateKey(new Date(s.createdAt));
      byDay.set(key, (byDay.get(key) ?? 0) + 1);
    }
    const keys = [...byDay.keys()].sort();
    // Salons older than the fetched page still count toward the running total.
    let running = (query.data?.total ?? items.length) - items.length;
    return keys.map((k) => {
      running += byDay.get(k)!;
      return { label: dayLabel(k), value: running };
    });
  }, [query.data]);

  return (
    <Card>
      <CardHeader title="Salon growth" subtitle="Total salons on the platform, by registration date" />
      {query.isError ? (
        <ErrorState compact message={errorMessage(query.error, 'Salon history could not be loaded.')} onRetry={() => query.refetch()} />
      ) : !query.data ? (
        <Skeleton height={200} />
      ) : points.length === 0 ? (
        <EmptyState compact icon="store" title="No salons yet" body="Growth appears once salons register." />
      ) : (
        <>
          <LineChart title="Salon growth" points={points} valueLabel="Total salons" />
          <div className="stat-row">
            <span>
              Total <strong>{formatNumber(query.data.total)}</strong>
            </span>
            <span>
              First registration <strong>{points[0]!.label}</strong>
            </span>
            {query.data.total > query.data.items.length ? (
              <span>Chart covers the newest {query.data.items.length} registrations</span>
            ) : null}
          </div>
        </>
      )}
    </Card>
  );
}

function LatestActivity({
  reviews,
  complaints,
  salons,
  loading,
  failed,
}: {
  reviews?: ReviewDto[];
  complaints?: ComplaintDto[];
  salons?: AdminSalonRow[];
  loading: boolean;
  failed: boolean;
}) {
  const events = useMemo(() => {
    const list: { id: string; at: string; icon: IconName; title: React.ReactNode; meta: string }[] = [];
    for (const r of reviews ?? [])
      list.push({
        id: `r-${r.id}`,
        at: r.createdAt,
        icon: 'star',
        title: (
          <>
            {r.customerName ?? 'A customer'} reviewed <strong>{r.salonName}</strong> <Stars rating={r.rating} />
          </>
        ),
        meta: humanize(r.status),
      });
    for (const c of complaints ?? [])
      list.push({
        id: `c-${c.id}`,
        at: c.createdAt,
        icon: 'flag',
        title: (
          <>
            Complaint filed{c.salonName ? <> about <strong>{c.salonName}</strong></> : null}
          </>
        ),
        meta: humanize(c.category),
      });
    for (const s of (salons ?? []).slice(0, 5))
      list.push({
        id: `s-${s.id}`,
        at: s.createdAt,
        icon: 'store',
        title: (
          <>
            <strong>{s.name}</strong> registered
          </>
        ),
        meta: s.city ?? humanize(s.status),
      });
    return list.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 7);
  }, [reviews, complaints, salons]);

  return (
    <Card>
      <CardHeader title="Latest activity" subtitle="Reviews, complaints and registrations, newest first" />
      {failed ? (
        <ErrorState compact message="Activity could not be loaded." />
      ) : loading ? (
        <SkeletonRows rows={5} />
      ) : events.length === 0 ? (
        <EmptyState compact icon="sparkle" title="Quiet so far" body="New activity will show up here." />
      ) : (
        <ul className="feed">
          {events.map((e) => (
            <li key={e.id} className="feed__item">
              <span className="feed__icon" aria-hidden>
                <Icon name={e.icon} size={18} />
              </span>
              <div className="feed__body">
                <p>{e.title}</p>
                <p className="feed__meta">
                  {e.meta} · {formatRelative(e.at)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
