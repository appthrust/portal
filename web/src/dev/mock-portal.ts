// Dev-only, in-memory Craftsman-shaped data: 11 installed apps, 16 provider
// entries and five announcements. Viewer presets supply capabilities, never
// role-name-based rendering rules. No real credentials are involved.
import { createMockLauncherHandler } from '@appthrust/app-launcher'
import {
  BODY_MAX_BYTES,
  CATEGORIES,
  LIST_LIMIT_MAX,
  TITLE_MAX_LENGTH,
  type Announcement,
  type AnnouncementState,
  type AnnouncementSummary,
  type Author,
  type Category,
  type Me,
} from '../announcements'
import type { PortalConfig } from '../config'
import type { AppEntry, GroupRef, HomeResponse, HomeSection, HomeWireBody, InstalledApp } from '../home'
import { isRecentKey } from '../recent'

const mockProject = { id: 'pj-mock', name: 'Craftsman' }
export const mockConfig: PortalConfig = {
  projectId: mockProject.id,
  publicUrl: 'https://home.pj-mock.appthrust.ink',
  dashboardUrl: 'https://dashboard.appthrust.ink/dashboard/projects/pj-mock/marketplace',
}

const installed = (definitionId: string, name: string, title: string, description: string, category: string, extra: Partial<InstalledApp> = {}): InstalledApp => ({
  installationId: `install-${definitionId}`,
  definitionId,
  name,
  description,
  icon: definitionId,
  url: `https://${definitionId}.pj-mock.appthrust.ink`,
  phase: 'Ready',
  current: false,
  category,
  locales: { ja: { title, tagline: description } },
  ...extra,
})

export const mockInstalledApps: InstalledApp[] = [
  installed('portal', 'Home', 'ホーム', '社内のお知らせとアプリ', 'collaborate', { current: true }),
  installed('builder-console', 'Builder Console', 'ビルダーコンソール', 'アプリを作って公開', 'build', { url: 'https://console.pj-mock.appthrust.ink' }),
  installed('tool-builder', 'Internal Tool Builder', '社内ツールビルダー', '業務のデータでツールを作成', 'develop', { phase: 'Upgrading' }),
  installed('directory', 'Directory', 'ディレクトリ', 'メンバーとグループを探す', 'collaborate'),
  installed('memo', 'Memo', 'Memo', '記事を書いて共有', 'collaborate'),
  installed('knowledge', 'Knowledge', 'Knowledge', '資料をまとめて検索', 'assist', { phase: 'Degraded' }),
  installed('llm', 'LLM Gateway', 'LLM ゲートウェイ', '言語モデルを呼び出す', 'assist', { phase: 'Pending' }),
  installed('peerbonus', 'Peer Bonus', 'ピアボーナス', '感謝をポイントで送る', 'collaborate'),
  installed('vision', 'Vision', 'ビジョン', '書類から文字や表を読む', 'assist'),
  installed('contacts', 'Contacts', '連絡先', '取引先の連絡先を探す', 'collaborate'),
  installed('calendar', 'Calendar', 'カレンダー', '予定を確認する', 'collaborate'),
]
const launcher = createMockLauncherHandler(mockInstalledApps.map((app) => ({ ...app, phase: app.phase === 'Pending' ? 'Installing' as const : app.phase })), mockProject)

const SALES: GroupRef = { id: 'grp-sales', name: '営業部', path: 'Craftsman/営業部' }
const CONSOLE = 'https://console.pj-mock.appthrust.ink'

const app = (id: string, name: string, description: string, icon: string, tags: string[], rest: Partial<AppEntry> = {}): AppEntry => ({
  id,
  name,
  description,
  icon,
  url: `https://${id}.pj-mock.appthrust.ink`,
  state: 'ready',
  relation: 'project',
  tags,
  sourceDefinitionId: 'builder-console',
  ...rest,
})

const SECTIONS: readonly HomeSection[] = [
  {
    relation: 'owner',
    group: null,
    entries: [
      app('expense', '経費精算', '領収書を撮って申請', 'layout-dashboard', ['Finance', 'Workflow'], { relation: 'owner' }),
      app('travel', '出張申請', '出張の予定と費用を申請', 'globe', ['General affairs'], { relation: 'owner', state: 'preparing', url: undefined }),
      app('tasks', 'タスク', '自分の仕事を整理', 'list', ['Workflow'], { relation: 'owner' }),
      app('notes', '作業メモ', '日々の記録を残す', 'memo', ['Notes'], { relation: 'owner' }),
    ],
  },
  {
    relation: 'group',
    group: SALES,
    entries: [
      app('deal-pipeline', '案件一覧', '案件を段階ごとに確認', 'database', ['CRM'], { relation: 'group', group: SALES }),
      app('quote-maker', '見積作成', '価格表から PDF を作る', 'receipt', ['CRM', 'Documents'], { relation: 'group', group: SALES }),
      app('sales-dashboard', '売上集計', '地域と月ごとの売上', 'layout-dashboard', ['Reporting'], {
        relation: 'group', group: SALES, state: 'restricted', url: undefined, detailUrl: `${CONSOLE}/apps/sales-dashboard`,
      }),
      app('customers', '顧客管理', '顧客とのやり取りを記録', 'directory', ['CRM'], { relation: 'group', group: SALES }),
    ],
  },
  {
    relation: 'project',
    group: null,
    entries: [
      app('asset-register', '備品台帳', '誰が何を持っているか', 'database', ['IT']),
      app('company-faq', '社内 FAQ', 'よくある質問を調べる', 'knowledge', []),
      app('room-booking', '会議室予約', '空きを探して予約', 'globe', ['General affairs']),
      app('timesheets', '勤怠記録', '勤務時間を記録する', 'terminal', ['HR', 'Workflow']),
      app('leave', '休暇申請', '休暇を申請して確認', 'calendar', ['HR']),
      app('payslips', '給与明細', '毎月の明細を確認', 'receipt', ['HR']),
      app('helpdesk', '問い合わせ', '社内の困り事を相談', 'message-circle', ['IT']),
      app('assistant', '文章アシスタント', '文章の下書きを作る', 'sparkles', ['AI']),
    ],
  },
]

/** Filtering mirrors provider search; the app itself fetches the full list. */
export function mockHome(q = '', providerDown = false): HomeResponse {
  const needle = q.trim().toLowerCase()
  const sections = SECTIONS.map((section) => ({
    ...section,
    entries: section.entries.filter((entry) => !providerDown && `${entry.name}\n${entry.description}\n${entry.tags.join('\n')}`.toLowerCase().includes(needle)),
  })).filter((section) => section.entries.length > 0)
  return {
    project: mockProject,
    installedApps: mockInstalledApps,
    sections,
    sources: [
      { definitionId: 'builder-console', state: providerDown ? 'unavailable' : 'ready' },
      { definitionId: 'tool-builder', state: 'ready' },
    ],
  }
}

/** `mockHome` as cmd/server sends it (installed apps under the wire key `builtinApps`). */
export function mockHomeBody(q = '', providerDown = false): HomeWireBody {
  const { installedApps, ...rest } = mockHome(q, providerDown)
  return { ...rest, builtinApps: installedApps }
}

export const mockPoster: Me = { subject: 'user-hanako', name: '佐藤 花子', canPost: true, actions: ['project.application.write', 'project.manage'] }
export const mockMember: Me = { subject: 'user-taro', name: '山田 太郎', canPost: false, actions: ['project.application.read'] }
export const mockGuest: Me = { subject: 'user-guest', name: '利用者', canPost: false, actions: [] }

type StoredAnnouncement = Omit<Announcement, 'state' | 'read' | 'excerpt'>

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

/** A ULID for `time`; `seed` stands in for the random part so seeded ids are stable. */
function ulid(time: number, seed: number): string {
  let head = ''
  for (let rest = time, i = 0; i < 10; i += 1, rest = Math.floor(rest / 32)) head = CROCKFORD[rest % 32] + head
  let tail = ''
  for (let rest = seed, i = 0; i < 16; i += 1, rest = Math.floor(rest / 32)) tail = CROCKFORD[rest % 32] + tail
  return head + tail
}

/** Plain text of a Markdown body, first 160 characters, as the server's excerpt. */
export function excerptOf(body: string): string {
  const plain = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^[\s|:-]*-[\s|:-]*$/gm, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
    .replace(/[*_`~|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return [...plain].slice(0, 160).join('')
}

const DAY = 24 * 60 * 60 * 1000
const HANAKO: Author = { subject: mockPoster.subject, name: mockPoster.name }
const SOMU: Author = { subject: 'user-somu', name: '総務部 田中' }

function seedAnnouncements(now: number): StoredAnnouncement[] {
  const seed = (
    n: number,
    title: string,
    body: string,
    category: Category,
    publishedOffset: number,
    rest: { pinned?: boolean; expiresOffset?: number; author?: Author } = {}
  ): StoredAnnouncement => {
    const publishedAt = new Date(now + publishedOffset).toISOString()
    return {
      id: ulid(now + publishedOffset, n),
      title,
      body,
      category,
      pinned: rest.pinned ?? false,
      publishedAt,
      expiresAt: rest.expiresOffset === undefined ? null : new Date(now + rest.expiresOffset).toISOString(),
      author: rest.author ?? SOMU,
      createdAt: new Date(now + Math.min(publishedOffset, 0) - DAY).toISOString(),
      updatedAt: new Date(now + Math.min(publishedOffset, 0) - DAY).toISOString(),
    }
  }
  return [
    seed(
      1,
      '年末年始休業のお知らせ',
      '年末年始は下記のとおり休業します。\n\n- **休業期間**：12月27日（土）〜1月4日（日）\n- 1月5日（月）から通常どおり営業します\n\n休業中の緊急連絡は、[総務部の連絡先一覧](https://directory.pj-mock.appthrust.ink/groups/somu)をご覧ください。',
      'info',
      -5 * DAY,
      { pinned: true, expiresOffset: 50 * DAY }
    ),
    seed(
      2,
      '11月15日（土）にネットワーク機器の入れ替えを行います',
      '## 作業日時\n\n11月15日（土）9:00〜18:00\n\n## 影響\n\n作業中は社内ネットワークと VPN が**断続的に使えなくなります**。前日までに必要なファイルを手元に保存しておいてください。\n\n> ご不明な点は情報システム部までお問い合わせください。',
      'important',
      -1 * DAY,
      { author: HANAKO }
    ),
    seed(3, '社内報 11月号を公開しました', '今月の特集は「新しいオフィスでの1か月」です。各部署の座席表も更新しています。', 'info', -2 * DAY),
    seed(
      4,
      '社内勉強会「はじめての生成 AI 活用」を開催します',
      '業務での生成 AI の使い方を、実例を交えて紹介します。\n\n| 日時 | 場所 |\n| --- | --- |\n| 11月20日（木）17:00〜18:00 | 大会議室とオンライン |\n\n参加申し込みは不要です。',
      'event',
      -3 * DAY
    ),
    seed(5, '健康診断の予約受付を開始しました', '今年度の健康診断の予約を受け付けています。11月末までに予約してください。', 'info', -7 * DAY),
  ]
}

const CONTROL = { 'Cache-Control': 'private, no-store' }
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: CONTROL })
const fail = (status: number, error: string, message: string) => json({ error, message }, status)
const noContent = () => new Response(null, { status: 204, headers: CONTROL })

const POST_FIELDS = ['title', 'body', 'category', 'pinned', 'publishedAt', 'expiresAt']
// cmd/server's wording for a body its JSON decoder rejects (wrong types, unknown fields).
const BAD_FIELDS = 'Request body contains invalid or unknown fields'

export type MockOptions = { viewer?: 'poster' | 'member' | 'guest'; store?: 'up' | 'down'; providerDown?: boolean; recentDown?: boolean; recentKeys?: string[]; now?: () => Date }

/**
 * The whole portal API in memory. Answers `undefined` for anything it does not
 * serve (the server turns that into 404). Each call keeps its own announcements and read marks.
 */
export function createPortalMock({ viewer: preset = 'poster', store = 'up', providerDown = false, recentDown = false, recentKeys = [], now = () => new Date() }: MockOptions = {}) {
  const viewer = preset === 'poster' ? mockPoster : preset === 'guest' ? mockGuest : mockMember
  let recent = recentKeys.slice(0, 8)
  const announcements = seedAnnouncements(now().getTime())
  // Everyone has read the older notices; the viewer has not read the newest ones.
  const reads = new Map<string, Set<string>>([[viewer.subject, new Set(announcements.slice(4).map((item) => item.id))]])
  let sequence = 100

  const readSet = () => {
    let set = reads.get(viewer.subject)
    if (!set) reads.set(viewer.subject, (set = new Set()))
    return set
  }
  const stateOf = (item: StoredAnnouncement, at: number): AnnouncementState => {
    if (Date.parse(item.publishedAt) > at) return 'scheduled'
    if (item.expiresAt !== null && Date.parse(item.expiresAt) <= at) return 'expired'
    return 'published'
  }
  const present = (item: StoredAnnouncement, at: number): Announcement => ({
    ...item,
    excerpt: excerptOf(item.body),
    state: stateOf(item, at),
    read: readSet().has(item.id),
  })
  const summary = ({ body: _body, ...rest }: Announcement): AnnouncementSummary => rest
  const visible = (item: StoredAnnouncement, at: number) => viewer.canPost || stateOf(item, at) === 'published'
  const ordered = () =>
    [...announcements].sort(
      (a, b) => Number(b.pinned) - Number(a.pinned) || Date.parse(b.publishedAt) - Date.parse(a.publishedAt) || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0)
    )

  /** Validates POST/PATCH fields onto `base`; a message for the first problem, else the merged announcement. */
  const apply = (base: StoredAnnouncement, fields: Record<string, unknown>): StoredAnnouncement | string => {
    const unknown = Object.keys(fields).find((key) => !POST_FIELDS.includes(key))
    if (unknown) return BAD_FIELDS
    const next = { ...base }
    if ('title' in fields) {
      if (typeof fields.title !== 'string') return BAD_FIELDS
      next.title = fields.title.trim()
    }
    if ([...next.title].length < 1 || [...next.title].length > TITLE_MAX_LENGTH) return `title must contain 1–${TITLE_MAX_LENGTH} characters after trimming`
    if ('body' in fields) {
      if (typeof fields.body !== 'string') return BAD_FIELDS
      next.body = fields.body
    }
    if (new TextEncoder().encode(next.body).length > BODY_MAX_BYTES) return 'body must not exceed 20 KiB'
    if ('category' in fields) {
      if (typeof fields.category !== 'string' || !CATEGORIES.includes(fields.category as Category)) return 'category must be info, important, or event'
      next.category = fields.category as Category
    }
    if ('pinned' in fields) {
      if (typeof fields.pinned !== 'boolean') return BAD_FIELDS
      next.pinned = fields.pinned
    }
    if ('publishedAt' in fields) {
      if (typeof fields.publishedAt !== 'string' || Number.isNaN(Date.parse(fields.publishedAt))) return BAD_FIELDS
      next.publishedAt = new Date(fields.publishedAt).toISOString()
    }
    if ('expiresAt' in fields) {
      if (fields.expiresAt === null) next.expiresAt = null
      else if (typeof fields.expiresAt !== 'string' || Number.isNaN(Date.parse(fields.expiresAt))) return BAD_FIELDS
      else next.expiresAt = new Date(fields.expiresAt).toISOString()
    }
    if (next.expiresAt !== null && Date.parse(next.expiresAt) <= Date.parse(next.publishedAt)) return 'expiresAt must be after publishedAt'
    return next
  }

  const readJson = async (request: Request): Promise<Record<string, unknown> | Response> => {
    if (!(request.headers.get('content-type') ?? '').startsWith('application/json')) return fail(400, 'invalid', 'body must be application/json')
    try {
      const body: unknown = await request.json()
      if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(400, 'invalid', 'body must be a JSON object')
      return body as Record<string, unknown>
    } catch {
      return fail(400, 'invalid', 'body must be valid JSON')
    }
  }

  async function announcementRoutes(request: Request, url: URL): Promise<Response | undefined> {
    const at = now().getTime()
    const path = url.pathname.slice('/api/portal/v1'.length)
    const method = request.method
    if (path === '/me' && method === 'GET') return json(viewer)
    if (path === '/announcements' && method === 'GET') {
      const scope = url.searchParams.get('scope') ?? 'published'
      if (scope !== 'published' && scope !== 'all') return fail(400, 'invalid', 'scope must be published or all')
      if (scope === 'all' && !viewer.canPost) return fail(403, 'forbidden', 'You do not have permission for this action')
      const limit = Number(url.searchParams.get('limit') ?? 20)
      if (!Number.isInteger(limit) || limit < 1 || limit > LIST_LIMIT_MAX) return fail(400, 'invalid', `limit must be 1-${LIST_LIMIT_MAX}`)
      const offset = Number(url.searchParams.get('cursor') || 0)
      if (!Number.isInteger(offset) || offset < 0) return fail(400, 'invalid', 'cursor is not valid')
      const matching = ordered().filter((item) => scope === 'all' || stateOf(item, at) === 'published')
      const page = matching.slice(offset, offset + limit)
      const unreadCount = announcements.filter((item) => stateOf(item, at) === 'published' && !readSet().has(item.id)).length
      return json({
        items: page.map((item) => summary(present(item, at))),
        nextCursor: offset + limit < matching.length ? String(offset + limit) : '',
        unreadCount,
      })
    }
    if (path === '/announcements' && method === 'POST') {
      if (!viewer.canPost) return fail(403, 'forbidden', 'You do not have permission for this action')
      const body = await readJson(request)
      if (body instanceof Response) return body
      if (typeof body.title !== 'string' || typeof body.body !== 'string') return fail(400, 'invalid', 'title and body are required')
      const created = new Date(at).toISOString()
      sequence += 1
      const base: StoredAnnouncement = {
        id: ulid(at, sequence),
        title: '',
        body: '',
        category: 'info',
        pinned: false,
        publishedAt: created,
        expiresAt: null,
        author: { subject: viewer.subject, name: viewer.name },
        createdAt: created,
        updatedAt: created,
      }
      const result = apply(base, body)
      if (typeof result === 'string') return fail(400, 'invalid', result)
      announcements.push(result)
      return json(present(result, at), 201)
    }
    if (path === '/announcements/read-all' && method === 'POST') {
      for (const item of announcements) if (stateOf(item, at) === 'published') readSet().add(item.id)
      return noContent()
    }
    const match = /^\/announcements\/([^/]+)(\/read)?$/.exec(path)
    if (!match) return undefined
    const id = decodeURIComponent(match[1])
    const index = announcements.findIndex((item) => item.id === id)
    const item = index === -1 ? undefined : announcements[index]
    if (match[2]) {
      if (method !== 'PUT') return undefined
      if (!item || !visible(item, at)) return fail(404, 'not_found', 'The requested resource was not found')
      readSet().add(id)
      return noContent()
    }
    if (method === 'GET') {
      if (!item || !visible(item, at)) return fail(404, 'not_found', 'The requested resource was not found')
      return json(present(item, at))
    }
    if (method !== 'PATCH' && method !== 'DELETE') return undefined
    if (!viewer.canPost) return fail(403, 'forbidden', 'You do not have permission for this action')
    if (!item) return fail(404, 'not_found', 'The requested resource was not found')
    if (method === 'DELETE') {
      announcements.splice(index, 1)
      for (const set of reads.values()) set.delete(id)
      return noContent()
    }
    const body = await readJson(request)
    if (body instanceof Response) return body
    const result = apply(item, body)
    if (typeof result === 'string') return fail(400, 'invalid', result)
    const updated = { ...result, updatedAt: new Date(at).toISOString() }
    announcements[index] = updated
    return json(present(updated, at))
  }

  return async function portalRoutes(request: Request): Promise<Response | undefined> {
    const url = new URL(request.url)
    if (request.method === 'GET' && url.pathname === '/config') return json(mockConfig)
    if (request.method === 'GET' && url.pathname === '/api/portal/v1/home') return json(mockHomeBody(url.searchParams.get('q') ?? '', providerDown))
    if (url.pathname === '/api/portal/v1/recent') {
      if (store === 'down' || recentDown) return fail(503, 'portal_store_unavailable', 'Recent apps are not available')
      if (request.method === 'GET') return json({ keys: recent })
      if (request.method === 'POST') {
        const body = await readJson(request)
        if (body instanceof Response) return body
        if (Object.keys(body).length !== 1 || !isRecentKey(body.key)) return fail(400, 'invalid', 'key is invalid')
        recent = [body.key, ...recent.filter((key) => key !== body.key)].slice(0, 8)
        return noContent()
      }
    }
    if (url.pathname === '/api/portal/v1/me' || url.pathname.startsWith('/api/portal/v1/announcements')) {
      if (store === 'down') return fail(503, 'portal_store_unavailable', 'Announcements are not available yet')
      return announcementRoutes(request, url)
    }
    return launcher(request)
  }
}
