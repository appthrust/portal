// The app entrance and announcement routes share a compact company header.
import { AppSwitcher, projectDisplayName, useLauncher, type LauncherProject } from '@appthrust/app-launcher'
import { useQuery } from '@tanstack/react-query'
import { Languages, Search } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { AnnouncementEditor } from './announcement-editor'
import { AnnouncementDetail, AnnouncementsBlock, AnnouncementsPage } from './announcement-views'
import { failureOf, useMe } from './announcements'
import { configQuery, type PortalConfig } from './config'
import { useHome } from './home'
import { HomeApps } from './home-apps'
import { setLanguage, useText } from './i18n'
import { Link, matchRoute, paths, usePathname, type Route } from './router'
import { BackLink, BUTTON_GHOST, useDocumentTitle } from './ui'

/** The server rejects longer searches (`invalid_query`). */
const SEARCH_MAX_LENGTH = 128

function Shell({ project, name, search, children }: { project?: LauncherProject; name?: string; search?: ReactNode; children: ReactNode }) {
  const { t, language } = useText()
  const other = language === 'ja' ? 'en' : 'ja'
  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only z-50 rounded-md bg-white px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">{t('portal.skipToMain')}</a>
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-white/95">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-2 px-4 py-2 sm:px-6">
          <Link to={paths.home} className="min-w-0 flex-1 truncate text-[15px] font-semibold text-stone-900 sm:flex-none sm:max-w-48">
            {project ? <span data-portal-project="">{projectDisplayName(project)}</span> : t('portal.apps.title')}
          </Link>
          {search ? <div className="order-last mt-1 w-full sm:order-none sm:mx-auto sm:mt-0 sm:w-auto sm:min-w-0 sm:flex-1 sm:max-w-xs">{search}</div> : null}
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <AppSwitcher language={language} />
            <button type="button" className={BUTTON_GHOST} aria-label={`${t('portal.language')}: ${t(`portal.language.${other}`)}`} onClick={() => setLanguage(other)}>
              <Languages aria-hidden />
              <span lang={other} className="hidden md:inline">{t(`portal.language.${other}`)}</span>
            </button>
            {name ? <span data-portal-user="" title={name} className="max-w-20 truncate text-xs text-stone-600 sm:max-w-28">{name}</span> : null}
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-5xl px-4 py-4 focus:outline-none sm:px-6 sm:py-6">{children}</main>
    </div>
  )
}

function AppSearch({ search, onSearch }: { search: string; onSearch: (value: string) => void }) {
  const { t } = useText()
  const searchId = useId()
  return (
    <div role="search" className="relative w-full">
      <label htmlFor={searchId} className="sr-only">{t('portal.search.label')}</label>
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" />
      <input id={searchId} type="search" value={search} onChange={(event) => onSearch(event.target.value)}
        maxLength={SEARCH_MAX_LENGTH} placeholder={t('portal.search.placeholder')} autoComplete="off" spellCheck={false} enterKeyHint="search"
        className="h-9 w-full rounded-lg border border-stone-300 bg-white pr-3 pl-9 text-base text-stone-900 placeholder:text-stone-400 sm:text-sm" />
    </div>
  )
}

function HomePage({ config, canPost, actions, now, search }: { config: PortalConfig; canPost: boolean; actions: readonly string[]; now: Date; search: string }) {
  const { t } = useText()
  useDocumentTitle(t('portal.apps.title'))
  const home = useHome()
  return (
    <HomeApps state={home.state} search={search} actions={actions} dashboardUrl={config.dashboardUrl} onRetry={home.refetch}>
      <AnnouncementsBlock canPost={canPost} now={now} />
    </HomeApps>
  )
}

function NotFoundPage() {
  const { t } = useText()
  useDocumentTitle(t('portal.notFound.title'), t('portal.apps.title'))
  return (
    <div>
      <BackLink to={paths.home}>{t('portal.backHome')}</BackLink>
      <h1 className="text-xl font-semibold tracking-tight text-stone-900">{t('portal.notFound.title')}</h1>
      <p className="mt-2 text-stone-600">{t('portal.notFound.body')}</p>
    </div>
  )
}

/** The page once `/config` is known; exported as the test seam for composition. */
export function PortalPage({ config, route }: { config: PortalConfig; route: Route }) {
  const launcher = useLauncher()
  const project = launcher.status === 'ready' ? launcher.project : undefined
  const me = useMe()
  const [search, setSearch] = useState('')
  // Unknown until `/me` answers; a failed `/me` (store not ready, network) means "cannot post".
  const canPost = me.data ? me.data.canPost : me.isError ? false : undefined
  const storeUnavailable = !me.data && me.isError && failureOf(me.error).kind === 'storeUnavailable'
  const now = new Date()
  return (
    <Shell project={project} name={me.data?.name} search={route.name === 'home' ? <AppSearch search={search} onSearch={setSearch} /> : undefined}>
      {route.name === 'home' ? <HomePage config={config} canPost={canPost === true} actions={me.data?.actions ?? []} now={now} search={search} /> : null}
      {route.name === 'announcements' ? <AnnouncementsPage canPost={canPost} now={now} /> : null}
      {route.name === 'announcement' ? <AnnouncementDetail id={route.id} canPost={canPost === true} /> : null}
      {route.name === 'newAnnouncement' ? <AnnouncementEditor canPost={canPost} storeUnavailable={storeUnavailable} /> : null}
      {route.name === 'editAnnouncement' ? <AnnouncementEditor id={route.id} canPost={canPost} storeUnavailable={storeUnavailable} /> : null}
      {route.name === 'notFound' ? <NotFoundPage /> : null}
    </Shell>
  )
}

export function App() {
  const { t } = useText()
  const config = useQuery(configQuery)
  const pathname = usePathname()
  // After an in-app navigation, move focus to the new page so screen readers start there; the first load keeps the browser's focus.
  const lastPath = useRef(pathname)
  useEffect(() => {
    if (lastPath.current === pathname) return
    lastPath.current = pathname
    document.getElementById('main')?.focus()
  }, [pathname])
  if (config.data) return <PortalPage config={config.data} route={matchRoute(pathname)} />
  return (
    <Shell>
      {config.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800">
          <p className="min-w-0 flex-1">{t('portal.configFailed')}</p>
          <button
            type="button"
            className="min-h-9 rounded-md border border-red-300 bg-white px-3 text-sm font-medium text-red-800 hover:bg-red-100"
            onClick={() => void config.refetch()}
          >
            {t('portal.retry')}
          </button>
        </div>
      ) : (
        <p role="status" className="text-stone-500">
          {t('portal.loading')}
        </p>
      )}
    </Shell>
  )
}
