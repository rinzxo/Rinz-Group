import { Link } from 'react-router-dom'
import { useUiText } from '../i18n/useUiText'

export function SiteNotFoundPage() {
  const { strings } = useUiText()
  return (
    <main className="mx-auto flex min-h-screen max-w-7xl items-center justify-center px-6 py-24 sm:px-10 lg:px-12">
      <div className="glass-panel max-w-xl rounded-[30px] p-8 text-center">
        <p className="text-xs tracking-[0.35em] text-white/42 uppercase">404</p>
        <h1 className="mt-4 font-[var(--font-display)] text-4xl text-white">{strings.pageNotFound}</h1>
        <p className="mt-4 text-sm leading-7 text-white/62">
          {strings.pageNotFoundDescription}
        </p>
        <Link to="/" className="mt-6 inline-block text-sm text-white/70 underline">
          {strings.returnHome}
        </Link>
      </div>
    </main>
  )
}
