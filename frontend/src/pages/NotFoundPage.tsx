import { MagneticButton } from '../components/MagneticButton'
import { Reveal } from '../components/Reveal'
import { useUiText } from '../i18n/useUiText'

type NotFoundPageProps = {
  attemptedSlug?: string | null
  rootDomain: string
}

export function NotFoundPage({ attemptedSlug, rootDomain }: NotFoundPageProps) {
  const { strings } = useUiText()
  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-10">
      <Reveal className="glass-panel w-full max-w-3xl rounded-[32px] p-8 text-center sm:p-12">
        <p className="text-xs tracking-[0.45em] text-white/45 uppercase">404</p>
        <h1 className="mt-5 font-[var(--font-display)] text-5xl tracking-[-0.06em] text-white sm:text-7xl">
          {strings.subdomainNotFound}
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-sm leading-8 text-white/62 sm:text-base">
          {attemptedSlug
            ? strings.noMatchingSlug.replace('{slug}', attemptedSlug)
            : strings.businessPageNotFound}
        </p>
        <div className="mt-10 flex justify-center">
          <MagneticButton href={`https://${rootDomain}`}>{strings.returnToHub}</MagneticButton>
        </div>
      </Reveal>
    </main>
  )
}
