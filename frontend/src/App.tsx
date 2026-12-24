import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { LocaleProvider } from './context/LocaleContext'
import { MainSiteLayout } from './components/MainSiteLayout'
import { MainHubSkeleton } from './components/Skeleton'
import { SubdomainRouter } from './components/SubdomainRouter'
import { useSubdomain } from './hooks/useSubdomain'
import { MainHub } from './pages/MainHub'
import { getSiteData } from './services/site'
import type { SitePayload } from './types/portfolio'
import { useUiText } from './i18n/useUiText'

const AboutPage = lazy(() => import('./pages/AboutPage').then(m => ({ default: m.AboutPage })))
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })))
const MemberPanelApp = lazy(() => import('./pages/member/MemberPanelApp').then((m) => ({ default: m.MemberPanelApp })))
const NewsDetailPage = lazy(() => import('./pages/NewsDetailPage').then(m => ({ default: m.NewsDetailPage })))
const NewsPage = lazy(() => import('./pages/NewsPage').then(m => ({ default: m.NewsPage })))
const PeoplePage = lazy(() => import('./pages/PeoplePage').then(m => ({ default: m.PeoplePage })))
const SiteNotFoundPage = lazy(() => import('./pages/SiteNotFoundPage').then(m => ({ default: m.SiteNotFoundPage })))
const PartnershipApplyPage = lazy(() => import('./pages/PartnershipApplyPage').then(m => ({ default: m.PartnershipApplyPage })))
const KitaAturDocsPage = lazy(() => import('./pages/KitaAturDocsPage').then(m => ({ default: m.KitaAturDocsPage })))
const InternalGuidePage = lazy(() => import('./pages/InternalGuidePage').then(m => ({ default: m.InternalGuidePage })))
const DownloadAppPage = lazy(() => import('./pages/DownloadAppPage').then(m => ({ default: m.DownloadAppPage })))

function MainSiteApp() {
  const { rootDomain } = useSubdomain()
  const { locale } = useUiText()
  const [siteDataState, setSiteDataState] = useState<{
    locale: string
    payload: SitePayload | null
  }>({
    locale,
    payload: null,
  })

  useEffect(() => {
    let active = true

    void getSiteData(locale).then((payload) => {
      if (active) {
        setSiteDataState({ locale, payload })
      }
    })

    return () => {
      active = false
    }
  }, [locale])

  if (siteDataState.locale !== locale || !siteDataState.payload) {
    return <MainHubSkeleton />
  }

  const siteData = siteDataState.payload

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<MainSiteLayout logoLibrary={siteData.logo_library} company={siteData.company} />}>
          <Route
            path="/"
            element={
              <MainHub
                company={siteData.company}
                coverageMap={siteData.coverage_map}
                entries={siteData.entries}
                featuredNews={siteData.featuredNews}
                rootDomain={rootDomain}
              />
            }
          />
          <Route
            path="/*"
            element={
              <Suspense fallback={<MainHubSkeleton />}>
                <Routes>
                  <Route path="/about" element={<AboutPage company={siteData.company} people={siteData.people} entries={siteData.entries} />} />
                  <Route path="/admin" element={<AdminPage />} />
                  <Route path="/people" element={<PeoplePage />} />
                  <Route path="/news" element={<NewsPage />} />
                  <Route path="/news/:slug" element={<NewsDetailPage />} />
                  <Route path="/apply-partnership" element={<PartnershipApplyPage />} />
                  <Route path="/panduan-kitaatur" element={<KitaAturDocsPage />} />
                  <Route path="*" element={<SiteNotFoundPage />} />
                </Routes>
              </Suspense>
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

import { UIProvider } from './context/UIContext'
import { initNativeShell } from './services/nativeApp'

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  state = { hasError: false, message: '' }

  static getDerivedStateFromError(error: unknown) {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Terjadi kesalahan saat memuat aplikasi.',
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F6F5] p-6 text-center text-[#0B0B0D]">
          <p className="text-base font-bold">Gagal memuat aplikasi</p>
          <p className="mt-2 max-w-sm text-xs text-[#4B4B52]">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 min-h-[42px] rounded-lg bg-[#0B0B0D] px-5 text-xs font-bold text-white"
          >
            Muat Ulang
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

function App() {
  const { mode } = useSubdomain()

  useEffect(() => {
    initNativeShell()
  }, [])

  return (
    <AppErrorBoundary>
      <UIProvider>
        <LocaleProvider>
          <Suspense fallback={<MainHubSkeleton />}>
            {window.location.pathname === '/download' ? (
              <BrowserRouter>
                <Routes>
                  <Route path="/download" element={<DownloadAppPage />} />
                </Routes>
              </BrowserRouter>
            ) : window.location.pathname === '/panduan-kitaatur' ? (
              <BrowserRouter>
                <Routes>
                  <Route path="/panduan-kitaatur" element={<KitaAturDocsPage />} />
                </Routes>
              </BrowserRouter>
            ) : window.location.pathname.startsWith('/guide') ? (
              <BrowserRouter>
                <Routes>
                  <Route path="/guide" element={<InternalGuidePage />} />
                  <Route path="/guide/:slug" element={<InternalGuidePage />} />
                </Routes>
              </BrowserRouter>
            ) : (
              <>
                {mode === 'hub' && <MainSiteApp />}
                {mode === 'member' && <MemberPanelApp />}
                {mode === 'business' && <SubdomainRouter />}
              </>
            )}
          </Suspense>
        </LocaleProvider>
      </UIProvider>
    </AppErrorBoundary>
  )
}

export default App
