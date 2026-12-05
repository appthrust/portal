import { describe, expect, test } from 'bun:test'
import { mockHome, mockHomeBody } from './dev/mock-portal'
import {
  HomeError, appFilters, buildAndManage, fetchHome, homePath, homeQueryKey,
  homeRetryLimit, homeStateOf, homeTiles, installedAppText, isNavigable,
  matchesFilter, parseHome, recentTiles, searchTiles, shouldRetryHome,
  type AppEntry, type HomeFetch, type HomeResponse, type HomeState, type InstalledApp,
} from './home'

async function stateFor(fetchImpl: HomeFetch, q = ''): Promise<HomeState> {
  try {
    return homeStateOf(await fetchHome(fetchImpl, q), null)
  } catch (error) {
    return homeStateOf(undefined, error)
  }
}

const respond = (status: number, body: unknown = { error: 'x', message: 'x' }): HomeFetch => async () => Response.json(body, { status })

describe('home request', () => {
  test('a blank search asks for the plain home; a search sends q, trimmed and encoded', () => {
    expect(homePath('')).toBe('/api/portal/v1/home')
    expect(homePath('   ')).toBe('/api/portal/v1/home')
    expect(homePath(' 経費 & co ')).toBe('/api/portal/v1/home?q=%E7%B5%8C%E8%B2%BB+%26+co')
  })

  test('the query key is one entry per search as sent', () => {
    expect(homeQueryKey('')).toEqual(['portal', 'home', ''])
    expect(homeQueryKey(' deal ')).toEqual(['portal', 'home', 'deal'])
  })

  test('fetchHome is a same-origin, uncached GET of the path for q', async () => {
    const seen: Array<{ input: string; init?: RequestInit }> = []
    const state = await stateFor(async (input, init) => {
      seen.push({ input, init })
      return Response.json(mockHomeBody('deal'))
    }, 'deal')
    expect(state.status).toBe('ready')
    expect(seen).toHaveLength(1)
    expect(seen[0].input).toBe('/api/portal/v1/home?q=deal')
    expect(seen[0].init?.credentials).toBe('same-origin')
    expect(seen[0].init?.cache).toBe('no-store')
  })
})

describe('home state', () => {
  test('401 and 403 are denied with their status', async () => {
    expect(await stateFor(respond(401))).toEqual({ status: 'denied', httpStatus: 401 })
    expect(await stateFor(respond(403))).toEqual({ status: 'denied', httpStatus: 403 })
  })

  test('503, other failures, network errors and invalid bodies are unavailable', async () => {
    expect(await stateFor(respond(503))).toEqual({ status: 'unavailable' })
    expect(await stateFor(respond(400))).toEqual({ status: 'unavailable' })
    expect(await stateFor(respond(200, { ...mockHomeBody(), sections: [{ relation: 'team', group: null, entries: [] }] }))).toEqual({
      status: 'unavailable',
    })
    expect(await stateFor(async () => new Response('<html>', { status: 200 }))).toEqual({ status: 'unavailable' })
    expect(
      await stateFor(async () => {
        throw new TypeError('network down')
      })
    ).toEqual({ status: 'unavailable' })
  })

  test('the latest failure wins over older data; nothing yet is loading', () => {
    expect(homeStateOf(undefined, null)).toEqual({ status: 'loading' })
    expect(homeStateOf(mockHome(), new Error('boom'))).toEqual({ status: 'unavailable' })
  })

  test('unavailable retries like /launcher; denied never retries', () => {
    const unavailable = new HomeError({ status: 'unavailable' })
    expect(shouldRetryHome(0, unavailable)).toBe(true)
    expect(shouldRetryHome(homeRetryLimit - 1, unavailable)).toBe(true)
    expect(shouldRetryHome(homeRetryLimit, unavailable)).toBe(false)
    expect(shouldRetryHome(0, new HomeError({ status: 'denied', httpStatus: 401 }))).toBe(false)
  })

  test('Go nil slices and omitted optional fields parse as empty / absent', () => {
    const home = parseHome({
      project: { id: 'pj-x', name: '' },
      builtinApps: null,
      sources: null,
      sections: [
        {
          relation: 'project',
          group: null,
          entries: [{ id: 'a', name: 'A', description: '', icon: '', state: 'preparing', relation: 'project', tags: null, sourceDefinitionId: 'c' }],
        },
      ],
    })
    expect(home.installedApps).toEqual([])
    expect(home.sources).toEqual([])
    expect(home.sections[0].entries[0]).toEqual({
      id: 'a',
      name: 'A',
      description: '',
      icon: '',
      state: 'preparing',
      relation: 'project',
      tags: [],
      sourceDefinitionId: 'c',
    })
  })
})

const installed = (definitionId: string, overrides: Partial<InstalledApp> = {}): InstalledApp => ({
  installationId: `install-${definitionId}`,
  category: 'collaborate',
  definitionId,
  name: 'Directory',
  description: 'People, groups and profiles of this organisation.',
  icon: 'directory',
  url: `https://${definitionId}.pj-x.example.test`,
  phase: 'Ready',
  current: false,
  ...overrides,
})

const wireApp = (extra: Record<string, unknown>) => ({
  project: { id: 'pj-x', name: 'x' },
  builtinApps: [{ ...installed('directory'), ...extra }],
  sections: [],
  sources: [],
})

describe('installed app locales', () => {
  test('the home parser keeps the catalog locales of each installed app', () => {
    const home = parseHome(
      wireApp({ locales: { ja: { title: 'ディレクトリ', tagline: 'この組織のメンバー。' }, en: { title: 'Directory' }, fr: {} } })
    )
    expect(home.installedApps[0].locales).toEqual({ ja: { title: 'ディレクトリ', tagline: 'この組織のメンバー。' }, en: { title: 'Directory' }, fr: {} })
    expect(home.installedApps[0].definitionId).toBe('directory')
  })

  test('absent or null locales parse as no locales; blank fields count as not localized', () => {
    expect(parseHome(wireApp({})).installedApps[0]).not.toHaveProperty('locales')
    expect(parseHome(wireApp({ locales: null })).installedApps[0]).not.toHaveProperty('locales')
    expect(parseHome(wireApp({ locales: { ja: { title: '  ', tagline: null } } })).installedApps[0].locales).toEqual({ ja: {} })
  })

  test('a locales shape the page cannot trust makes the home unavailable', async () => {
    for (const locales of [[], 'ja', { ja: 'ディレクトリ' }, { ja: { title: 1 } }]) {
      expect(() => parseHome(wireApp({ locales }))).toThrow()
      expect(await stateFor(async () => Response.json(wireApp({ locales })))).toEqual({ status: 'unavailable' })
    }
  })

  test('tile text is the localized title and tagline, each falling back on its own to name and description', () => {
    const app = installed('directory', { locales: { ja: { title: 'ディレクトリ' }, en: { tagline: 'Everyone in the company.' } } })
    expect(installedAppText(app, 'ja')).toEqual({ title: 'ディレクトリ', tagline: 'People, groups and profiles of this organisation.' })
    expect(installedAppText(app, 'en')).toEqual({ title: 'Directory', tagline: 'Everyone in the company.' })
    expect(installedAppText(installed('memo', { name: 'Memo', description: 'Notes.' }), 'ja')).toEqual({ title: 'Memo', tagline: 'Notes.' })
  })

  test('only an app being removed cannot be opened', () => {
    const phases: InstalledApp['phase'][] = ['Pending', 'Installing', 'Ready', 'Upgrading', 'Degraded']
    for (const phase of phases) expect(isNavigable(installed('x', { phase }))).toBe(true)
    expect(isNavigable(installed('x', { phase: 'Uninstalling' }))).toBe(false)
  })

  test('a Pending app or a phase Portal does not know parses as Pending instead of failing the home', () => {
    expect(parseHome(wireApp({ phase: 'Pending' })).installedApps[0].phase).toBe('Pending')
    expect(parseHome(wireApp({ phase: 'UpdateAvailable' })).installedApps[0].phase).toBe('Ready')
    expect(parseHome(wireApp({ phase: 'NeedsConfiguration' })).installedApps[0].phase).toBe('Degraded')
    expect(parseHome(wireApp({ phase: 'Migrating' })).installedApps[0].phase).toBe('Ready')
    expect(parseHome(wireApp({ phase: 'Degraded', dependencyOf: 'builder-console' })).installedApps[0]).toMatchObject({ phase: 'Degraded', dependencyOf: 'builder-console' })
  })

  test('an installed app missing a required field still makes the home unavailable', () => {
    for (const broken of [{ phase: 1 }, { current: 'no' }, { url: undefined }, { name: null }]) {
      expect(() => parseHome(wireApp(broken))).toThrow()
    }
  })

  test('search matches the shown title, tagline and catalog name but not untranslated description', () => {
    const app = installed('directory', { locales: { ja: { title: 'ディレクトリ', tagline: '社員名簿とグループ' } } })
    const home: HomeResponse = { ...mockHome(), installedApps: [app], sections: [] }
    const tiles = homeTiles(home, 'ja')
    for (const term of ['  ', 'ディレクトリ', '名簿', 'DIRECTORY']) expect(searchTiles(tiles, term, 'ja').map((tile) => tile.key)).toEqual(['installation:install-directory'])
    expect(searchTiles(tiles, 'profiles', 'ja')).toEqual([])
    expect(searchTiles(homeTiles(home, 'en'), 'profiles', 'en').map((tile) => tile.key)).toEqual(['installation:install-directory'])
  })
})

describe('app groups', () => {
  test('the parser keeps a catalog category; absent, blank or non-string reads as none', () => {
    expect(parseHome(wireApp({ category: 'collaborate' })).installedApps[0].category).toBe('collaborate')
    for (const category of [undefined, null, '', '  ', 3, { id: 'assist' }]) {
      expect(parseHome(wireApp({ category })).installedApps[0]).not.toHaveProperty('category')
    }
  })

})

describe('unified home model', () => {
  const entry = (id: string, name: string, relation: AppEntry['relation'], rest: Partial<AppEntry> = {}): AppEntry => ({
    id, name, relation, description: 'Description', icon: 'database', state: 'ready', url: `https://${id}.example.test`, tags: [],
    sourceDefinitionId: 'builder-console', ...rest,
  })
  const home: HomeResponse = {
    project: { id: 'pj-test', name: 'Company' },
    installedApps: [
      installed('portal', { current: true }),
      installed('builder-console', { category: 'build' }),
      installed('tool-builder', { category: 'develop' }),
      installed('directory', { name: 'Directory' }),
      installed('knowledge', { name: 'Knowledge', category: 'assist' }),
    ],
    sections: [{ relation: 'project', group: null, entries: [
      entry('z', 'Zulu', 'owner'),
      entry('company', 'Alpha', 'project'),
      entry('group', 'Group', 'group', { group: { id: 'sales', name: 'Sales', path: 'Company/Sales' } }),
      entry('a', 'Alpha', 'owner', { tags: ['Receipts'] }),
    ] }],
    sources: [],
  }

  test('one grid orders by supplied relation then localized name and excludes build/manage apps', () => {
    expect(homeTiles(home, 'en').map((tile) => tile.key)).toEqual([
      'builder-console:a', 'builder-console:z', 'builder-console:group', 'builder-console:company',
      'installation:install-directory', 'installation:install-knowledge',
    ])
  })

  test('chips exist only with matches and group filters do not leak another relation', () => {
    const tiles = homeTiles(home, 'en')
    const filters = appFilters(tiles)
    expect(filters.map((filter) => filter.id)).toEqual(['all', 'mine', 'group:sales', 'company', 'ai'])
    expect(tiles.filter((tile) => matchesFilter(tile, filters[2])).map((tile) => tile.key)).toEqual(['builder-console:group'])
    expect(appFilters(searchTiles(tiles, 'receipts', 'en')).map((filter) => filter.id)).toEqual(['all', 'mine'])
    expect(appFilters([])).toEqual([])
  })

  test('recents use installation identity, drop removed or unopenable entries and keep newest four', () => {
    const tiles = homeTiles(home, 'en')
    expect(recentTiles(tiles, ['gone:a', 'installation:directory', 'installation:install-knowledge', 'builder-console:a', 'builder-console:z', 'builder-console:group', 'builder-console:company']).map((tile) => tile.key))
      .toEqual(['installation:install-knowledge', 'builder-console:a', 'builder-console:z', 'builder-console:group'])
    expect(recentTiles([{ ...tiles[0], state: 'preparing', url: undefined }], [tiles[0].key])).toEqual([])
  })

  test('build needs the Console entry and application.write; management uses actions alone', () => {
    expect(buildAndManage(home.installedApps, [])).toEqual({ buildUrl: undefined, canManage: false })
    expect(buildAndManage(home.installedApps, ['project.application.read'])).toEqual({ buildUrl: undefined, canManage: false })
    expect(buildAndManage(home.installedApps, ['project.application.write'])).toEqual({ buildUrl: 'https://builder-console.pj-x.example.test', canManage: true })
    expect(buildAndManage([], ['project.application.write'])).toEqual({ buildUrl: undefined, canManage: true })
    expect(buildAndManage(home.installedApps, ['project.network.write'])).toEqual({ buildUrl: undefined, canManage: true })
    expect(buildAndManage(home.installedApps, ['project.manage'])).toEqual({ buildUrl: undefined, canManage: true })
    expect(buildAndManage(home.installedApps, ['project.application.write.extra'])).toEqual({ buildUrl: undefined, canManage: false })
  })
})
