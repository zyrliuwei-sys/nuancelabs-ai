import { useEffect } from 'react';
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import type { MediaType } from '@/config/generation-models';
import { apiGet, type PageResult } from '@/lib/api-client';

export interface Generation {
  id: string;
  mediaType: MediaType;
  mode: string;
  model: string;
  modelName: string;
  prompt: string;
  status: 'pending' | 'processing' | 'success' | 'failed' | 'canceled';
  safety?: 'checking' | 'blocked' | 'unavailable';
  credits: number;
  aspectRatio: string;
  resolution: string;
  duration: number | null;
  audio: boolean | null;
  urls: string[];
  createdAt: string;
}

export const isOpen = (item: Generation) =>
  item.status === 'pending' || item.status === 'processing';

export function useGenerations(params: {
  type: 'all' | MediaType;
  page?: number;
  pageSize?: number;
  enabled?: boolean;
}) {
  const { type, page = 1, pageSize = 12, enabled = true } = params;
  return useQuery({
    queryKey: ['generations', type, page, pageSize],
    queryFn: () =>
      apiGet<PageResult<Generation>>(
        `/api/generations?type=${type}&page=${page}&pageSize=${pageSize}`
      ),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** The latest state of one item, polled until it finishes. */
export function useLiveGeneration(item: Generation): Generation {
  const queryClient = useQueryClient();
  const wasOpen = isOpen(item);
  const query = useQuery({
    queryKey: ['generation', item.id],
    queryFn: () => apiGet<Generation>(`/api/generations/${item.id}`),
    enabled: wasOpen,
    refetchInterval: (q) => {
      if (q.state.data && !isOpen(q.state.data)) return false;
      // Quick at first, then slower: long clips take minutes.
      return Math.min(3000 + q.state.dataUpdateCount * 500, 12_000);
    },
  });
  const current = wasOpen ? (query.data ?? item) : item;
  const finished = wasOpen && !isOpen(current);

  useEffect(() => {
    if (!finished) return;
    // A failed run returned its credits, so the balance may have moved too.
    queryClient.invalidateQueries({ queryKey: ['generations'] });
    queryClient.invalidateQueries({ queryKey: ['user-credits'] });
  }, [finished, queryClient]);

  return current;
}
