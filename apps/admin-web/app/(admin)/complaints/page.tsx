'use client';

import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import type { ComplaintDto, ComplaintStatus } from '@soliton/api-contract';
import { api } from '../../lib/api';
import { qk, useCursorList } from '../../lib/queries';
import { errorMessage, formatDateTime, humanize } from '../../lib/format';
import { complaintTone } from '../../lib/status';
import { Button, Card, Input, Segmented, StatusBadge, type ButtonVariant } from '../../components/ui/primitives';
import { EmptyState, ErrorState, SkeletonRows, useConfirm, useToast } from '../../components/ui/feedback';

type Filter = 'all' | ComplaintStatus;

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'in_review', label: 'In review' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'dismissed', label: 'Dismissed' },
];

const CATEGORY_LABELS: Record<string, string> = {
  service: 'Service',
  wait_time: 'Wait time',
  booking: 'Booking',
  staff_behaviour: 'Staff behaviour',
  payment: 'Payment',
  other: 'Other',
};

const ACTIONS: Record<
  ComplaintStatus,
  { verb: string; title: string; body: string; variant: ButtonVariant; tone: 'primary' | 'danger' | 'success'; done: string; note: 'optional' | 'required' }
> = {
  in_review: {
    verb: 'Start review',
    title: 'Start reviewing this complaint?',
    body: 'Marks the complaint as being looked into.',
    variant: 'outline',
    tone: 'primary',
    done: 'Complaint moved to in review.',
    note: 'optional',
  },
  resolved: {
    verb: 'Resolve',
    title: 'Resolve this complaint?',
    body: 'Describe what was done so the outcome is on record.',
    variant: 'success',
    tone: 'success',
    done: 'Complaint resolved.',
    note: 'required',
  },
  dismissed: {
    verb: 'Dismiss',
    title: 'Dismiss this complaint?',
    body: 'Use this when no action is needed. Explain why so the decision is on record.',
    variant: 'outline',
    tone: 'danger',
    done: 'Complaint dismissed.',
    note: 'required',
  },
  open: {
    verb: 'Reopen',
    title: 'Reopen this complaint?',
    body: 'Moves the complaint back to open.',
    variant: 'ghost',
    tone: 'primary',
    done: 'Complaint reopened.',
    note: 'optional',
  },
};

const NEXT: Record<ComplaintStatus, ComplaintStatus[]> = {
  open: ['in_review', 'resolved', 'dismissed'],
  in_review: ['resolved', 'dismissed', 'open'],
  resolved: ['open'],
  dismissed: ['open'],
};

export default function ComplaintsPage() {
  return (
    <Suspense fallback={<SkeletonRows rows={6} />}>
      <Complaints />
    </Suspense>
  );
}

function Complaints() {
  const params = useSearchParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { ask, element: confirmDialog } = useConfirm();
  const initial = params.get('status') as Filter | null;
  const [filter, setFilter] = useState<Filter>(initial && FILTERS.some((f) => f.value === initial) ? initial : 'all');
  const [search, setSearch] = useState('');

  const status = filter === 'all' ? undefined : filter;
  const list = useCursorList<ComplaintDto>(qk.complaints(status), (cursor) => api.admin.listComplaints(cursor, 50, status));

  const term = search.trim().toLowerCase();
  const visible = useMemo(
    () =>
      term
        ? list.items.filter((c) =>
            [c.salonName ?? '', c.body, c.adminNote ?? '', CATEGORY_LABELS[c.category] ?? c.category].some((v) =>
              v.toLowerCase().includes(term),
            ),
          )
        : list.items,
    [list.items, term],
  );

  const update = (complaint: ComplaintDto, next: ComplaintStatus) => {
    const a = ACTIONS[next];
    ask(
      {
        title: a.title,
        body: a.body,
        confirmLabel: a.verb,
        tone: a.tone,
        note: {
          label: a.note === 'required' ? 'Admin note (required)' : 'Admin note (optional)',
          hint: complaint.adminNote ? `Current note: “${complaint.adminNote}”` : 'Saved on the complaint.',
          required: a.note === 'required',
          maxLength: 500,
        },
      },
      async (note) => {
        try {
          await api.admin.updateComplaint(complaint.id, { status: next, adminNote: note || undefined });
          toast.success(a.done);
          await queryClient.invalidateQueries({ queryKey: ['admin'] });
        } catch (err) {
          toast.error(errorMessage(err, 'The complaint could not be updated.'));
          throw err;
        }
      },
    );
  };

  return (
    <>
      <div className="page-head">
        <div className="page-head__text">
          <p className="page-head__eyebrow">Customer care</p>
          <h2 className="page-head__title">Complaints</h2>
          <p className="page-head__lede">Look into what customers reported and record how each case was settled.</p>
        </div>
      </div>

      <Card>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="toolbar">
            <Input
              label="Search loaded complaints"
              hideLabel
              icon="search"
              type="search"
              placeholder="Search salon, category or text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Segmented label="Filter by status" options={FILTERS} value={filter} onChange={setFilter} />
        </div>
      </Card>

      <div aria-live="polite" className="sr-only">
        {list.data ? `${visible.length} complaints shown` : ''}
      </div>

      {list.isError ? (
        <Card>
          <ErrorState message={errorMessage(list.error, 'Complaints could not be loaded.')} onRetry={() => list.refetch()} />
        </Card>
      ) : !list.data ? (
        <Card>
          <SkeletonRows rows={6} />
        </Card>
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState
            mascot={term || filter !== 'all' ? 'searching' : 'success'}
            title={term || filter !== 'all' ? 'No complaints match' : 'No complaints'}
            body={term || filter !== 'all' ? 'Try another filter or search.' : 'Customers have not filed any complaints.'}
          />
        </Card>
      ) : (
        <ul className="mod-list" aria-label="Complaints">
          {visible.map((c) => (
            <li key={c.id} className="mod-card">
              <div style={{ minWidth: 0 }}>
                <div className="mod-card__head">
                  <StatusBadge tone={complaintTone(c.status)}>{humanize(c.status)}</StatusBadge>
                  <span className="tag">{CATEGORY_LABELS[c.category] ?? humanize(c.category)}</span>
                </div>
                <h3 style={{ marginTop: 10, overflowWrap: 'anywhere' }}>{c.salonName ?? 'No salon linked'}</h3>
                <p className="mod-card__text">{c.body}</p>
                {c.adminNote ? (
                  <div className="mod-card__note">
                    <strong>Admin note:</strong> {c.adminNote}
                  </div>
                ) : null}
                <div className="mod-card__meta">
                  <span>Filed {formatDateTime(c.createdAt)}</span>
                  {c.updatedAt !== c.createdAt ? <span>Updated {formatDateTime(c.updatedAt)}</span> : null}
                  {c.appointmentId ? <span>Linked to an appointment</span> : null}
                  {c.entryId ? <span>Linked to a queue visit</span> : null}
                  {c.reviewId ? <span>Linked to a review</span> : null}
                  <span className="mono">Ref {c.id.slice(0, 8)}</span>
                </div>
              </div>
              <div className="mod-card__actions" role="group" aria-label={`Actions for complaint ${c.id.slice(0, 8)}`}>
                {NEXT[c.status].map((s) => (
                  <Button key={s} size="sm" variant={ACTIONS[s].variant} onClick={() => update(c, s)}>
                    {ACTIONS[s].verb}
                  </Button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}

      {list.hasNextPage ? (
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <Button onClick={() => list.fetchNextPage()} loading={list.isFetchingNextPage}>
            Load more complaints
          </Button>
        </div>
      ) : null}
      {confirmDialog}
    </>
  );
}
