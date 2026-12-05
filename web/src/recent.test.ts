import { describe, expect, test } from 'bun:test'
import { fetchRecent, recordRecent } from './recent'

describe('recent transport', () => {
  test('recording uses a same-origin keepalive write so navigation does not cancel it', async () => {
    const calls: Array<[string, RequestInit | undefined]> = []
    await recordRecent(async (url, init) => {
      calls.push([url, init])
      return new Response(null, { status: 204 })
    }, 'installation:install-directory')
    expect(calls).toEqual([['/api/portal/v1/recent', {
      method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: 'installation:install-directory' }), keepalive: true,
    }]])
  })

  test('read and write failures reject without pretending history was saved', async () => {
    const failed = async () => new Response(null, { status: 503 })
    await expect(fetchRecent(failed)).rejects.toThrow('recent unavailable')
    await expect(recordRecent(failed, 'builder-console:expense')).rejects.toThrow('recent unavailable')
    await expect(fetchRecent(async () => Response.json({ keys: [5] }))).rejects.toThrow('invalid recent response')
    let called = false
    await expect(recordRecent(async () => { called = true; return new Response(null, { status: 204 }) }, 'bad key')).rejects.toThrow('invalid recent key')
    expect(called).toBe(false)
  })
})
