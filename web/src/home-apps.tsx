// Every source uses the same tile; permission decisions stay with the server.
import { iconFor } from '@appthrust/app-launcher'
import { ArrowUpRight } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { appFilters, buildAndManage, homeTiles, matchesFilter, recentTiles, searchTiles, type AppFilter, type AppTileModel, type HomeState } from './home'
import { useText, type Translate } from './i18n'
import { useRecent } from './recent'
import { Link, useLocationSearch } from './router'
import { BUTTON_GHOST, FailureNotice, NOTICE } from './ui'

const GRID = 'grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4'
const TILE = 'flex min-h-[72px] w-full min-w-0 items-center gap-2 rounded-lg border border-stone-200 bg-white p-2.5 text-stone-900'

function TileSkeletons({ count }: { count: number }) {
  const { t } = useText()
  return (
    <div role="status" aria-label={t('portal.apps.loading')} className={GRID}>
      {Array.from({ length: count }, (_, index) => <div key={index} className="h-[72px] animate-pulse rounded-lg bg-stone-200" />)}
    </div>
  )
}

function AppTile({ app, record }: { app: AppTileModel; record: (key: string) => void }) {
  const { t } = useText()
  const Icon = iconFor(app.icon)
  const body = (
    <>
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700">
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span data-portal-app-title="" title={app.name} className="block truncate text-sm leading-5 font-medium">{app.name}</span>
        <span data-portal-app-tagline="" title={app.description} className="block truncate text-xs leading-4 text-stone-500">{app.description}</span>
        {app.state !== 'ready' ? (
          <span data-portal-badge={app.state} className="mt-0.5 inline-block max-w-full truncate rounded-full border border-stone-200 px-1.5 text-xs leading-4 text-stone-600">
            {t(app.state === 'restricted' ? 'portal.apps.restricted' : 'portal.apps.preparing')}
          </span>
        ) : null}
      </span>
    </>
  )
  return app.url && app.state !== 'preparing' ? (
    <a href={app.url} data-portal-tile={app.key} title={app.description || undefined} onClick={() => record(app.key)} className={`${TILE} hover:border-stone-400 hover:shadow-sm`}>
      {body}
    </a>
  ) : (
    <div aria-disabled="true" data-portal-tile={app.key} title={app.description || undefined} className={`${TILE} opacity-60`}>{body}</div>
  )
}

function TileGrid({ apps, record }: { apps: AppTileModel[]; record: (key: string) => void }) {
  return <ul className={GRID}>{apps.map((app) => <li key={app.key} className="flex min-w-0"><AppTile app={app} record={record} /></li>)}</ul>
}

function filterLabel(filter: AppFilter, t: Translate): string {
  if (filter.kind === 'group') return filter.group ? t('portal.apps.filter.group', { name: filter.group.name }) : t('portal.apps.filter.groupUnnamed')
  return t(`portal.apps.filter.${filter.kind}`)
}

function filterPath(locationSearch: string, filter: string): string {
  const query = new URLSearchParams(locationSearch)
  if (filter === 'all') query.delete('filter')
  else query.set('filter', filter)
  return query.size ? `/?${query}` : '/'
}

export function HomeApps({ state, search, actions, dashboardUrl, onRetry, children }: {
  state: HomeState
  search: string
  actions: readonly string[]
  dashboardUrl: string
  onRetry: () => void
  children?: ReactNode
}) {
  const { t, language } = useText()
  const headingId = useId()
  const recentId = useId()
  const manageId = useId()
  const locationSearch = useLocationSearch()
  const recent = useRecent()
  const searching = search.trim() !== ''
  const home = state.status === 'ready' ? state.home : undefined
  const tiles = home ? homeTiles(home, language) : []
  const matching = searchTiles(tiles, search, language)
  const filters = appFilters(matching)
  const filterId = new URLSearchParams(locationSearch).get('filter')
  const selected = filters.find((filter) => filter.id === filterId) ?? filters[0]
  const shown = selected && selected.kind !== 'all' ? matching.filter((app) => matchesFilter(app, selected)) : matching
  const frequent = recentTiles(tiles, recent.keys)
  const manage = home ? buildAndManage(home.installedApps, actions) : { canManage: false }
  const consoleApp = home?.installedApps.find((app) => app.definitionId === 'builder-console')
  const discoverUrl = searching && shown.length === 0 && consoleApp?.url ? new URL(`/?${new URLSearchParams({ q: search.trim() })}`, consoleApp.url).href : undefined
  return (
    <div className="space-y-4 sm:space-y-6">
      {!searching && !recent.failed && (state.status === 'loading' || (home && recent.loading) || frequent.length > 0) ? (
        <section aria-labelledby={recentId} data-portal-recent="">
          <h2 id={recentId} className="mb-2 text-base font-semibold text-stone-900">{t('portal.recent.title')}</h2>
          {state.status === 'loading' || recent.loading ? <TileSkeletons count={4} /> : <TileGrid apps={frequent} record={recent.record} />}
        </section>
      ) : null}
      {!searching ? children : null}
      <section aria-labelledby={headingId} data-portal-apps="">
        <h2 id={headingId} className="mb-2 text-base font-semibold text-stone-900">{t('portal.apps.title')}</h2>
        {state.status === 'loading' ? <TileSkeletons count={8} /> : null}
        {state.status === 'denied' ? <p role="alert" className={NOTICE}>{t('portal.apps.denied')}</p> : null}
        {state.status === 'unavailable' ? <FailureNotice message={t('portal.apps.unavailable')} retryLabel={t('portal.retry')} onRetry={onRetry} /> : null}
        {home ? (
          <>
            {filters.length > 0 ? (
              <nav aria-label={t('portal.apps.title')} className="mb-3 flex flex-wrap gap-1.5">
                {filters.map((filter) => (
                  <Link key={filter.id} to={filterPath(locationSearch, filter.id)} aria-current={selected?.id === filter.id ? 'true' : undefined}
                    className={`inline-flex min-h-8 max-w-full items-center rounded-full border px-3 text-xs ${selected?.id === filter.id ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100'}`}>
                    <span className="truncate">{filterLabel(filter, t)}</span>
                  </Link>
                ))}
              </nav>
            ) : null}
            {!searching && shown.length > 0 && !tiles.some((app) => app.state === 'ready' && app.url) ? <p className="mb-3 text-sm text-stone-600">{t('portal.apps.empty')}</p> : null}
            {shown.length > 0 ? <TileGrid apps={shown} record={recent.record} /> : (
              <div className="text-sm text-stone-600">
                <p>{searching ? t('portal.apps.noMatches', { query: search.trim() }) : t('portal.apps.empty')}</p>
                {searching && discoverUrl ? <a href={discoverUrl} className={`${BUTTON_GHOST} mt-1 -ml-2.5`}>{t('portal.apps.discover')}<ArrowUpRight aria-hidden /></a> : null}
              </div>
            )}
            {home.sources.some((source) => source.state === 'unavailable') ? <p data-portal-source-unavailable="" className="mt-3 text-sm text-stone-500">{t('portal.apps.sourceUnavailable')}</p> : null}
          </>
        ) : null}
      </section>
      {manage.buildUrl || manage.canManage ? (
        <section aria-labelledby={manageId} data-portal-manage="" className="flex flex-wrap items-center gap-x-3 border-t border-stone-200 pt-3">
          <h2 id={manageId} className="text-sm font-semibold text-stone-900">{t('portal.apps.manageTitle')}</h2>
          {manage.buildUrl ? <a href={manage.buildUrl} className={BUTTON_GHOST}>{t('portal.apps.build')}<ArrowUpRight aria-hidden /></a> : null}
          {manage.canManage ? <a href={dashboardUrl} className={BUTTON_GHOST}>{t('portal.apps.manage')}<ArrowUpRight aria-hidden /></a> : null}
        </section>
      ) : null}
    </div>
  )
}
