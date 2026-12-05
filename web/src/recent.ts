import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { HomeFetch } from './home'

export const recentQueryKey = ['portal', 'recent'] as const
const RECENT_PATH = '/api/portal/v1/recent'
export const isRecentKey = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9._:/-]+$/.test(value)

export async function fetchRecent(fetchImpl: HomeFetch, signal?: AbortSignal): Promise<string[]> {
  const response = await fetchImpl(RECENT_PATH, { credentials: 'same-origin', cache: 'no-store', signal })
  if (!response.ok) throw new Error('recent unavailable')
  const body: unknown = await response.json()
  if (!body || typeof body !== 'object' || !('keys' in body) || !Array.isArray(body.keys) || !body.keys.every(isRecentKey)) {
    throw new Error('invalid recent response')
  }
  return body.keys.slice(0, 8)
}

export async function recordRecent(fetchImpl: HomeFetch, key: string): Promise<void> {
  if (!isRecentKey(key)) throw new Error('invalid recent key')
  const response = await fetchImpl(RECENT_PATH, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key }),
    // The app opens in this tab; the small write must survive that navigation.
    keepalive: true,
  })
  if (!response.ok) throw new Error('recent unavailable')
}

export function useRecent() {
  const client = useQueryClient()
  const query = useQuery({ queryKey: recentQueryKey, queryFn: ({ signal }) => fetchRecent(fetch, signal), retry: false })
  const write = useMutation({
    mutationFn: (key: string) => recordRecent(fetch, key),
    onSuccess: (_, key) => client.setQueryData<string[]>(recentQueryKey, (keys = []) => [key, ...keys.filter((item) => item !== key)].slice(0, 8)),
  })
  return { keys: query.data ?? [], loading: query.isPending, failed: query.isError || write.isError, record: write.mutate }
}
