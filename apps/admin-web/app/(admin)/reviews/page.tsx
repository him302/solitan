'use client';

import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ReviewDto, ReviewStatus } from '@soliton/api-contract';
import { api } from '../../lib/api';
import { qk, useCursorList } from '../../lib/queries';
import { errorMessage, formatDateTime, humanize } from '../../lib/format';
import { reviewTone } from '../../lib/status';
import { Button, Card, Input, Segmented, Stars, StatusBadge } from '../../components/ui/primitives';
import { EmptyState, ErrorState, SkeletonRows, useConfirm, useToast } from '../../components/ui/feedback';
import type { ButtonVariant } from '../../components/ui/primitives';

type Filter = 'all' | ReviewStatus;

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'under_review', label: 'Under review' },
  { value: 'published', label: 'Published' },
  { value: 'hidden', label: 'Hidden' },
  { value: 'removed', label: 'Removed' },
];

const ACTIONS: Record<
  ReviewStatus,
  { verb: string; title: string; body: string; variant: ButtonVariant; tone: 'primary' | 'danger' | 'success'; done: string; noteRequired?: boolean }
> = {
  published: {
    verb: 'Publish',
    title: 'Publish this review?',
    body: 'The review becomes visible on the salon profile and counts toward its rating.',
    variant: 'success',
    tone: 'success',
    done: 'Review published.',
  },
  under_review: {
    verb: 'Flag',
    title: 'Flag this review for review?',
    body: 'The review is held while it is checked. Use this when you need more context before deciding.',
    variant: 'outline',
    tone: 'primary',
    done: 'Review flagged for review.',
  },
  hidden: {
    verb: 'Hide',
    title: 'Hide this review?',
    body: 'Customers will no longer see this review. It can be published again later.',
    variant: 'outline',
    tone: 'primary',
    done: 'Review hidden.',
  },
  removed: {
    verb: 'Remove',
    title: 'Remove this review?',
    body: 'Use this for reviews that break the content rules. The review is taken down from the salon profile.',
    variant: 'danger',
    tone: 'danger',
    done: 'Review removed.',
    noteRequired: true,
  },
};

const ORDER: ReviewStatus[] = ['published', 'under_review', 'hidden', 'removed'];

export default function ReviewsPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { ask, element: confirmDialog } = useConfirm();
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');

  const status = filter === 'all' ? undefined : filter;
  const list = useCursorList<ReviewDto>(qk.reviews(status), (cursor) => api.admin.listReviews(cursor, 50, status));

  const term = search.trim().toLowerCase();
  const visible = useMemo(
    () =>
      term
        ? list.items.filter((r) =>
            [r.salonName, r.customerName ?? '', r.comment ?? ''].some((v) => v.toLowerCase().includes(term)),
          )
        : list.items,
    [list.items, term],
  );

  const moderate = (review: ReviewDto, next: ReviewStatus) => {
    const a = ACTIONS[next];
    ask(
      {
        title: a.title,
        body: (
          <>
            <p>{a.body}</p>
            <p style={{ marginTop: 8 }}>
              {review.customerName ?? 'A customer'} on <strong style={{ color: 'var(--sl-color-ink)' }}>{review.salonName}</strong> ·{' '}
              {review.rating}/5
            </p>
          </>
        ),
        confirmLabel: a.verb,
        tone: a.tone,
        note: {
          label: a.noteRequired ? 'Admin note (required)' : 'Admin note (optional)',
          hint: 'Stored with the moderation decision.',
          required: a.noteRequired,
          maxLength: 500,
        },
      },
      async (note) => {
        try {
          await api.admin.moderateReview(review.id, { status: next, adminNote: note || undefined });
          toast.success(a.done);
          await queryClient.invalidateQueries({ queryKey: qk.reviewsAll });
        } catch (err) {
          toast.error(errorMessage(err, 'The review could not be updated.'));
          throw err;
        }
      },
    );
  };

  return (
    <>
      <div className="page-head">
        <div className="page-head__text">
          <p className="page-head__eyebrow">Moderation</p>
          <h2 className="page-head__title">Reviews</h2>
          <p className="page-head__lede">Keep reviews honest and kind. Every decision can carry a note and can be reversed.</p>
        </div>
      </div>

      <Card>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="toolbar">
            <Input
              label="Search loaded reviews"
              hideLabel
              icon="search"
              type="search"
              placeholder="Search salon, customer or text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Segmented label="Filter by status" options={FILTERS} value={filter} onChange={setFilter} />
        </div>
      </Card>

      <div aria-live="polite" className="sr-only">
        {list.data ? `${visible.length} reviews shown` : ''}
      </div>

      {list.isError ? (
        <Card>
          <ErrorState message={errorMessage(list.error, 'Reviews could not be loaded.')} onRetry={() => list.refetch()} />
        </Card>
      ) : !list.data ? (
        <Card>
          <SkeletonRows rows={6} />
        </Card>
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState
            mascot={term || filter !== 'all' ? 'searching' : 'success'}
            title={term || filter !== 'all' ? 'No reviews match' : 'No reviews yet'}
            body={term || filter !== 'all' ? 'Try another filter or search.' : 'Customer reviews will appear here for moderation.'}
          />
        </Card>
      ) : (
        <ul className="mod-list" aria-label="Reviews">
          {visible.map((r) => (
            <li key={r.id} className="mod-card">
              <div style={{ minWidth: 0 }}>
                <div className="mod-card__head">
                  <Stars rating={r.rating} />
                  <StatusBadge tone={reviewTone(r.status)}>{humanize(r.status)}</StatusBadge>
                </div>
                <h3 style={{ marginTop: 10, overflowWrap: 'anywhere' }}>{r.salonName}</h3>
                {r.comment ? (
                  <p className="mod-card__text">{r.comment}</p>
                ) : (
                  <p className="mod-card__text" style={{ color: 'var(--sl-color-ink-muted)', fontStyle: 'italic' }}>
                    Rating only, no written comment.
                  </p>
                )}
                <div className="mod-card__meta">
                  <span>By {r.customerName ?? 'a customer'}</span>
                  <span>{formatDateTime(r.createdAt)}</span>
                  {r.updatedAt !== r.createdAt ? <span>Updated {formatDateTime(r.updatedAt)}</span> : null}
                </div>
              </div>
              <div className="mod-card__actions" role="group" aria-label={`Moderate review of ${r.salonName}`}>
                {ORDER.filter((s) => s !== r.status).map((s) => (
                  <Button key={s} size="sm" variant={ACTIONS[s].variant} onClick={() => moderate(r, s)}>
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
            Load more reviews
          </Button>
        </div>
      ) : null}
      {confirmDialog}
    </>
  );
}
