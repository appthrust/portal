// Dev-only API mock: `bun src/dev/mock-server.ts` (or `bun run mock`). Serves
// the portal contract (`/config`, `/launcher`, `/api/portal/v1/*`,
// ./mock-portal) on one port; Vite proxies those paths here (vite.config.ts).
// PORTAL_MOCK_VIEWER=guest has no actions; member can read, poster can write.
// PORTAL_MOCK_PROVIDER=down drops provider entries; PORTAL_MOCK_RECENT=down
// fails only recents. All state is local to this process.
import { createPortalMock } from './mock-portal'

const port = Number(process.env.PORTAL_MOCK_PORT ?? 5226)
const viewer = process.env.PORTAL_MOCK_VIEWER === 'guest' ? 'guest' : process.env.PORTAL_MOCK_VIEWER === 'member' ? 'member' : 'poster'
const store = process.env.PORTAL_MOCK_STORE === 'down' ? 'down' : 'up'
const portalRoutes = createPortalMock({
  viewer, store,
  providerDown: process.env.PORTAL_MOCK_PROVIDER === 'down',
  recentDown: process.env.PORTAL_MOCK_RECENT === 'down',
})

const server = Bun.serve({
  port,
  hostname: '127.0.0.1',
  async fetch(request) {
    const url = new URL(request.url)
    return (
      (await portalRoutes(request)) ?? Response.json({ error: 'not_found', message: `no mock for ${request.method} ${url.pathname}` }, { status: 404 })
    )
  },
})

console.log(`portal mock API on http://${server.hostname}:${server.port} (viewer: ${viewer}, store: ${store})`)
