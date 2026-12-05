import { launcherQueryKey } from '@appthrust/app-launcher'
import { QueryClient, QueryClientProvider, type QueryKey } from '@tanstack/react-query'
import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  ApiError,
  announcementKey,
  announcementPagesKey,
  homeAnnouncementsKey,
  meQueryKey,
  type Announcement,
  type AnnouncementPage,
  type AnnouncementSummary,
  type ApiFailure,
  type Me,
} from './announcements'
import { App, PortalPage } from './app'
import { configQuery, type PortalConfig } from './config'
import { mockGuest, mockHome, mockMember, mockPoster } from './dev/mock-portal'
import { HomeError, homeQueryKey, type HomeResponse, type HomeState } from './home'
import { HomeApps } from './home-apps'
import { I18nProvider } from './i18n'
import type { Route } from './router'
import { recentQueryKey } from './recent'
import { JSDOM } from 'jsdom'

const config: PortalConfig = {
  projectId: 'pj-test',
  publicUrl: 'https://home.pj-test.example.test',
  dashboardUrl: 'https://dashboard.example.test/dashboard/projects/pj-test/marketplace',
}

const project = { id: 'pj-test', name: 'app-console-proof' }
const HOME: Route = { name: 'home' }


const summary = (id: string, overrides: Partial<AnnouncementSummary> = {}): AnnouncementSummary => ({
  id,
  title: `お知らせ ${id}`,
  excerpt: `${id} の抜粋`,
  category: 'info',
  pinned: false,
  state: 'published',
  publishedAt: '2026-11-09T01:00:00Z',
  expiresAt: null,
  author: { subject: 'user-somu', name: '総務部 田中' },
  createdAt: '2026-11-09T00:00:00Z',
  updatedAt: '2026-11-09T00:00:00Z',
  read: true,
  ...overrides,
})

const page = (items: AnnouncementSummary[], unreadCount = items.filter((item) => !item.read).length): AnnouncementPage => ({ items, nextCursor: '', unreadCount })

type Seed = (client: QueryClient) => void

/** A query that already failed with `failure`, as the page would see it after the request. */
function seedFailure(client: QueryClient, queryKey: QueryKey, failure: ApiFailure) {
  client
    .getQueryCache()
    .build(client, { queryKey })
    .setState({ status: 'error', error: new ApiError(failure), errorUpdatedAt: 1, fetchStatus: 'idle', data: undefined })
}

const seedMe = (me: Me): Seed => (client) => client.setQueryData(meQueryKey, me)
const seedNews = (news: AnnouncementPage): Seed => (client) => client.setQueryData(homeAnnouncementsKey, news)
const seedHome =
  (home: HomeResponse = mockHome()): Seed =>
  (client) => {
    client.setQueryData(launcherQueryKey, { project, entries: home.installedApps })
    client.setQueryData(homeQueryKey(''), home)
  }

function render(seeds: Seed[], node = <PortalPage config={config} route={HOME} />, language: 'ja' | 'en' = 'ja') {
  // Failed queries stay failed while rendering instead of refetching on mount.
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } })
  client.setQueryData(recentQueryKey, [])
  for (const seed of seeds) seed(client)
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <I18nProvider language={language}>{node}</I18nProvider>
    </QueryClientProvider>
  )
}

const ready = (me: Me = mockMember, news = page([summary('01A')])) => [seedHome(), seedMe(me), seedNews(news)]

describe('home layout', () => {
  test('header carries company, search and user; recent apps precede announcements and the unified grid', () => {
    const html = render([...ready(), (client) => client.setQueryData(recentQueryKey, ['builder-console:expense'])])
    const doc = new JSDOM(html).window.document
    expect(doc.querySelector('header')?.textContent).toContain('app-console-proof')
    expect(doc.querySelector('header input[type="search"]')?.getAttribute('maxlength')).toBe('128')
    expect(doc.querySelector('[data-portal-user]')?.textContent).toBe(mockMember.name)
    const markers = ['data-portal-recent=', 'data-portal-news=', 'data-portal-apps='].map((marker) => html.indexOf(marker))
    expect(markers.every((index) => index >= 0)).toBe(true)
    expect(markers).toEqual([...markers].sort((a, b) => a - b))
    expect(doc.querySelector('[data-portal-manage]')).toBeNull()
  })

  test('no recent history omits the section, and a failed recent endpoint leaves other content', () => {
    expect(render(ready())).not.toContain('data-portal-recent=')
    const html = render([...ready(), (client) => seedFailure(client, recentQueryKey, { kind: 'unavailable' })])
    expect(html).not.toContain('data-portal-recent=')
    expect(html).toContain('data-portal-tile="builder-console:expense"')
    expect(html).toContain('data-portal-news=')
  })

  test('empty actions omit build/manage; write actions expose only their applicable destinations', () => {
    expect(render(ready(mockGuest))).not.toContain('data-portal-manage=')
    const writer = new JSDOM(render(ready(mockPoster))).window.document
    expect(writer.querySelector('[data-portal-manage]')?.textContent).toContain('アプリを作る')
    expect(writer.querySelector(`[data-portal-manage] a[href="${config.dashboardUrl}"]`)?.textContent).toContain('基盤を管理する')
    expect(writer.querySelector('[data-portal-apps] [data-portal-tile="installation:install-builder-console"]')).toBeNull()
    const manager = render(ready({ ...mockMember, actions: ['project.network.write'] }))
    expect(manager).toContain('基盤を管理する')
    expect(manager).not.toContain('アプリを作る')
  })

  test('the page works after config arrives and shows loading status before it', () => {
    expect(render([], <App />)).toContain('role="status"')
    expect(render([(client) => client.setQueryData(configQuery.queryKey, config), ...ready()], <App />)).toContain('data-portal-news=')
  })
})

describe('unified app tiles', () => {
  test('ready tiles open in the same tab, preparing is inert and restricted goes to the request page', () => {
    const doc = new JSDOM(renderApps({ status: 'ready', home: mockHome() })).window.document
    const ready = doc.querySelector('[data-portal-tile="builder-console:expense"]')
    expect(ready?.getAttribute('href')).toBe('https://expense.pj-mock.appthrust.ink')
    expect(ready?.hasAttribute('target')).toBe(false)
    expect(ready?.querySelector('[data-portal-badge]')).toBeNull()
    const preparing = doc.querySelector('[data-portal-tile="builder-console:travel"]')
    expect(preparing?.getAttribute('aria-disabled')).toBe('true')
    expect(preparing?.hasAttribute('href')).toBe(false)
    expect(preparing?.textContent).toContain('準備中')
    const restricted = doc.querySelector('[data-portal-tile="builder-console:sales-dashboard"]')
    expect(restricted?.getAttribute('href')).toBe('https://console.pj-mock.appthrust.ink/apps/sales-dashboard')
    expect(restricted?.textContent).toContain('申請が必要')
  })

  test('installed and provider tiles share localized text and full-description tooltips without visible tags', () => {
    const doc = new JSDOM(renderApps({ status: 'ready', home: mockHome() })).window.document
    const directory = doc.querySelector('[data-portal-tile="installation:install-directory"]')
    expect(directory?.textContent).toContain('ディレクトリ')
    expect(directory?.getAttribute('title')).toBe('メンバーとグループを探す')
    expect(doc.querySelector('[data-portal-tile="builder-console:quote-maker"]')?.textContent).not.toContain('CRM')
    expect(doc.querySelector('[data-portal-tile="installation:install-llm"] [data-portal-badge]')).toBeNull()
  })

  test('search hides recent and news; tags match; no matches links to the Console search', () => {
    const doc = new JSDOM(renderApps({ status: 'ready', home: mockHome() }, 'CRM')).window.document
    expect(doc.querySelectorAll('[data-portal-tile]').length).toBe(3)
    expect(doc.querySelector('[data-portal-recent]')).toBeNull()
    const empty = new JSDOM(renderApps({ status: 'ready', home: mockHome() }, '該当なし')).window.document
    expect(empty.body.textContent).toContain('「該当なし」に合うアプリはありません')
    expect(empty.querySelector('a[href^="https://console."]')?.getAttribute('href')).toBe('https://console.pj-mock.appthrust.ink/?q=%E8%A9%B2%E5%BD%93%E3%81%AA%E3%81%97')
  })

  test('provider failure keeps other tiles and names no provider in the single failure message', () => {
    const doc = new JSDOM(renderApps({ status: 'ready', home: mockHome('', true) })).window.document
    expect(doc.querySelector('[data-portal-tile="installation:install-directory"]')).not.toBeNull()
    expect(doc.querySelectorAll('[data-portal-source-unavailable]').length).toBe(1)
    expect(doc.querySelector('[data-portal-source-unavailable]')?.textContent).toBe('一部のアプリを表示できません。しばらくして開き直してください。')
    expect(renderApps({ status: 'ready', home: mockHome('', true) }, '', 'en')).toContain('Some apps could not be shown. Try again in a moment.')
  })

  test('empty, loading, denied and unavailable states are useful without exposing management links', () => {
    expect(renderApps({ status: 'ready', home: { ...mockHome(), installedApps: [], sections: [] } })).toContain('まだ使えるアプリがありません')
    expect(renderApps({ status: 'loading' })).toContain('role="status"')
    const denied = renderApps(new HomeError({ status: 'denied', httpStatus: 403 }).state)
    expect(denied).toContain('アプリを表示する権限がありません。管理者に連絡してください。')
    expect(denied).not.toContain('data-portal-manage=')
    expect(renderApps({ status: 'unavailable' })).toContain('アプリを今は表示できません')
    expect(renderApps({ status: 'unavailable' })).toContain('もう一度読み込む')
  })
})

describe('お知らせ block', () => {
  const items = [
    summary('a', { read: false }),
    summary('b'),
    summary('c', { category: 'important', read: false }),
    summary('d', { pinned: true }),
    summary('e', { category: 'event' }),
    summary('f'),
    summary('g'),
  ]

  test('pinned and important first, three rows with category, title, date and an unread mark', () => {
    const html = render(ready(mockMember, page(items, 9)))
    const rows = [...html.matchAll(/data-portal-announcement="(\w+)"/g)].map((match) => match[1])
    expect(rows).toEqual(['d', 'c', 'a'])
    expect(html).toContain('href="/announcements/c"')
    expect(html).toMatch(/data-portal-announcement="c" data-portal-unread=""[^>]*>.*?data-portal-category="important"[^>]*><span class="sr-only">種類: <\/span>重要<\/span>/)
    expect(html).toMatch(/data-portal-announcement="d"[^>]*>.*?data-portal-pinned=""/)
    expect(html).toContain('<span class="sr-only">未読: </span>お知らせ c')
    expect(html).toContain('<time dateTime="2026-11-09T01:00:00Z"')
    expect(html).toMatch(/data-portal-unread-count="9"[^>]*>未読 9件</)
    expect(html).toMatch(/<a data-portal-view-all=""[^>]*href="\/announcements">すべて見る/)
  })

  test('only posters see お知らせを書く beside すべて見る', () => {
    const member = render(ready(mockMember, page(items)))
    expect(member).not.toContain('data-portal-write')
    expect(member).toContain('aria-label="すべて既読にする"')
    const poster = render(ready(mockPoster, page([summary('a')])))
    expect(poster).toMatch(/<a data-portal-write=""[^>]*href="\/announcements\/new">.*?お知らせを書く/)
    expect(poster).not.toContain('すべて既読にする')
    expect(poster).not.toContain('data-portal-unread-count')
  })

  test('no announcements is one line, inviting posters to write the first', () => {
    expect(render(ready(mockMember, page([])))).toContain('お知らせはまだありません。')
    expect(render(ready(mockPoster, page([])))).toContain('最初のお知らせを書いて')
  })

  test('without its store the block is one quiet line and the rest of the page still works', () => {
    const html = render([
      seedHome(),
      (client) => seedFailure(client, meQueryKey, { kind: 'storeUnavailable' }),
      (client) => seedFailure(client, homeAnnouncementsKey, { kind: 'storeUnavailable' }),
    ])
    expect(html).toContain('お知らせを今は表示できません')
    expect(html).not.toContain('data-portal-write')
    expect(html).toContain('data-portal-tile="installation:install-directory"')
    expect(html).toContain('data-portal-tile="builder-console:expense"')
  })

  test('denied and network failures follow the home patterns', () => {
    const denied = render([seedHome(), seedMe(mockMember), (client) => seedFailure(client, homeAnnouncementsKey, { kind: 'denied', httpStatus: 403 })])
    expect(denied).toMatch(/<p role="alert"[^>]*>このアカウントではお知らせを表示できません。<\/p>/)
    const down = render([seedHome(), seedMe(mockMember), (client) => seedFailure(client, homeAnnouncementsKey, { kind: 'unavailable' })])
    expect(down).toContain('お知らせを今は表示できません')
    expect(down).toContain('もう一度読み込む')
  })
})

describe('announcement pages', () => {
  const all = page([summary('a', { state: 'scheduled', publishedAt: '2026-12-01T00:00:00Z' }), summary('b', { read: false }), summary('c', { state: 'expired' })])

  test('posters list scope=all with every item state labelled', () => {
    const html = render([seedMe(mockPoster), (client) => client.setQueryData(announcementPagesKey('all'), { pages: [all], pageParams: [''] })], <PortalPage config={config} route={{ name: 'announcements' }} />)
    expect(html).toContain('<h1')
    expect(html).toMatch(/data-portal-state="scheduled"[^>]*><span class="sr-only">状態: <\/span>予約</)
    expect(html).toMatch(/data-portal-state="published"[^>]*><span class="sr-only">状態: <\/span>公開中</)
    expect(html).toMatch(/data-portal-state="expired"[^>]*><span class="sr-only">状態: <\/span>終了</)
    expect(html).toContain('予約中と掲載が終わったお知らせも表示しています。')
    expect(html).toContain('a の抜粋')
    expect(html).toContain('投稿者：総務部 田中')
    expect(html).toContain('data-portal-write')
  })

  test('members list published announcements without state labels', () => {
    const html = render(
      [seedMe(mockMember), (client) => client.setQueryData(announcementPagesKey('published'), { pages: [page([summary('b')])], pageParams: [''] })],
      <PortalPage config={config} route={{ name: 'announcements' }} />
    )
    expect(html).toContain('data-portal-announcement="b"')
    expect(html).not.toContain('data-portal-state')
    expect(html).not.toContain('data-portal-write')
  })

  const announcement: Announcement = {
    ...summary('01A', { title: 'ネットワーク機器の入れ替え', category: 'important', pinned: true, expiresAt: '2026-11-20T00:00:00Z', updatedAt: '2026-11-09T05:00:00Z' }),
    body: '## 作業日時\n\n11月15日',
  }
  const detail = (me: Me) => render([seedMe(me), (client) => client.setQueryData(announcementKey('01A'), announcement)], <PortalPage config={config} route={{ name: 'announcement', id: '01A' }} />)

  test('one announcement shows category, pinned, title, author and dates; only posters get edit and delete', () => {
    const member = detail(mockMember)
    expect(member).toMatch(/<h1 id="announcement-title"[^>]*>ネットワーク機器の入れ替え<\/h1>/)
    expect(member).toContain('重要')
    expect(member).toContain('data-portal-pinned')
    expect(member).toContain('投稿者：総務部 田中')
    expect(member).toMatch(/<time dateTime="2026-11-09T01:00:00Z">2026年11月9日 [\d:]+ 公開<\/time>/)
    expect(member).toMatch(/<time dateTime="2026-11-09T05:00:00Z">[^<]+ 更新<\/time>/)
    expect(member).toMatch(/<time dateTime="2026-11-20T00:00:00Z">[^<]+ まで掲載<\/time>/)
    expect(member).not.toContain('/edit"')
    expect(member).not.toContain('data-portal-state')
    const poster = detail(mockPoster)
    expect(poster).toContain('href="/announcements/01A/edit"')
    expect(poster).toContain('>削除</button>')
    expect(poster).toContain('data-portal-state="published"')
  })

  test('an announcement the viewer cannot see says so', () => {
    const html = render([seedMe(mockMember), (client) => seedFailure(client, announcementKey('gone'), { kind: 'notFound' })], <PortalPage config={config} route={{ name: 'announcement', id: 'gone' }} />)
    expect(html).toContain('このお知らせは表示できません。')
  })

  test('the editor is for posters: labelled fields for title, category, body, pinned, publish and end time', () => {
    const member = render([seedMe(mockMember)], <PortalPage config={config} route={{ name: 'newAnnouncement' }} />)
    expect(member).toContain('お知らせを投稿する権限がありません。')
    expect(member).not.toContain('<form')
    const poster = render([seedMe(mockPoster)], <PortalPage config={config} route={{ name: 'newAnnouncement' }} />)
    expect(poster).toMatch(/<label for="([^"]+)"[^>]*>タイトル<\/label>.*<input id="\1" type="text"/)
    expect(poster).toMatch(/<legend[^>]*>種類<\/legend>.*一般.*重要.*イベント/)
    expect(poster).toMatch(/<label for="([^"]+)"[^>]*>本文<\/label>.*<textarea id="\1"/)
    expect(poster).toContain('先頭に固定する')
    expect(poster).toContain('すぐに公開する')
    expect(poster).toMatch(/<label for="([^"]+)"[^>]*>掲載終了日時（任意）<\/label>.*<input id="\1" type="datetime-local"/)
    expect(poster).toMatch(/<button type="submit"[^>]*>公開する<\/button>/)
  })

  test('the editor loads the announcement it edits', () => {
    const html = render(
      [seedMe(mockPoster), (client) => client.setQueryData(announcementKey('01A'), announcement)],
      <PortalPage config={config} route={{ name: 'editAnnouncement', id: '01A' }} />
    )
    expect(html).toContain('お知らせを編集')
    expect(html).toContain('value="ネットワーク機器の入れ替え"')
    expect(html).toContain('## 作業日時')
    expect(html).toMatch(/<button type="submit"[^>]*>保存する<\/button>/)
  })

  test('an unknown path says the page does not exist', () => {
    expect(render([seedMe(mockMember)], <PortalPage config={config} route={{ name: 'notFound' }} />)).toContain('ページが見つかりません')
  })
})

function renderApps(state: HomeState, search = '', language: 'ja' | 'en' = 'ja') {
  return render([], <HomeApps state={state} search={search} actions={[]} dashboardUrl={config.dashboardUrl} onRetry={() => {}} />, language)
}
