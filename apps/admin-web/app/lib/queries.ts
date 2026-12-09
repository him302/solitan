'use client';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { api } from './api';

/** Shared query keys so a mutation on one page refreshes every view that shows that data. */
export const qk = {
  overview: (range: string) => ['admin', 'overview', range] as const,
  queues: (range: string) => ['admin', 'queues', range] as const,
  appointments: (range: string) => ['admin', 'appointments', range] as const,
  trend: (range: string) => ['admin', 'trend', range] as const,
  salons: (params: object) => ['admin', 'salons', params] as const,
  salonsAll: ['admin', 'salons'] as const,
  salonDetail: (id: string) => ['admin', 'salon-detail', id] as const,
  reviews: (status?: string) => ['admin', 'reviews', status ?? 'all'] as const,
  reviewsAll: ['admin', 'reviews'] as const,
  complaints: (status?: string) => ['admin', 'complaints', status ?? 'all'] as const,
  complaintsAll: ['admin', 'complaints'] as const,
  payments: (status?: string) => ['admin', 'payments', status ?? 'all'] as const,
  attention: ['admin', 'attention'] as const,
};

export interface AttentionCounts {
  pendingSalons: number;
  openComplaints: number;
  /** true when there are more open complaints than one page returned. */
  openComplaintsMore: boolean;
}

/**
 * "Needs attention" counts for the notification bell and nav badges. Both numbers are
 * real API results: the salon total comes from the paginated directory, open
 * complaints from the complaints queue (first page of 50).
 */
export function useAttentionCounts() {
  return useQuery({
    queryKey: qk.attention,
    queryFn: async (): Promise<AttentionCounts> => {
      const [salons, complaints] = await Promise.all([
        api.admin.listSalons({ status: 'pending', limit: 1, offset: 0 }),
        api.admin.listComplaints(undefined, 50, 'open'),
      ]);
      return {
        pendingSalons: salons.total,
        openComplaints: complaints.items.length,
        openComplaintsMore: complaints.nextCursor !== null,
      };
    },
    staleTime: 30_000,
  });
}

/**
 * Cursor-paginated admin lists (reviews, complaints, payments). The API caps a page at
 * 50; "Load more" fetches the next cursor page.
 */
export function useCursorList<T>(
  key: readonly unknown[],
  fetchPage: (cursor: string | undefined) => Promise<{ items: T[]; nextCursor: string | null }>,
) {
  const query = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  return { ...query, items };
}
