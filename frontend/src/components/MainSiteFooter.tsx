import { Link } from 'react-router-dom'
import { useUiText } from '../i18n/useUiText'

export function MainSiteFooter() {
  const { strings } = useUiText()

  return (
    <footer className="relative w-full border-t border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.08),rgba(255,255,255,0.04))]">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-10 px-6 py-10 sm:px-10 lg:px-12 lg:py-14">
        <div className="grid gap-8 lg:grid-cols-[1.3fr_0.7fr] lg:items-start">
          <div>
            <p className="text-xs tracking-[0.35em] text-white/42 uppercase">Rinz Group</p>
            <h2 className="mt-4 max-w-3xl font-(--font-display) text-3xl leading-none tracking-[-0.05em] text-white sm:text-4xl lg:text-5xl">
              {strings.aboutGroup}
            </h2>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-white/62 sm:text-base">
              {strings.footerIntro}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <div className="rounded-[20px] border border-white/10 bg-white/5 p-5">
              <p className="text-[10px] tracking-[0.3em] text-white/42 uppercase">{strings.footerContact}</p>
              <a
                href="mailto:contact.rinzgroup@gmail.com"
                className="mt-3 block break-all text-sm font-medium text-white transition-colors hover:text-white/80"
              >
                contact.rinzgroup@gmail.com
              </a>
            </div>

            <div className="rounded-[20px] border border-white/10 bg-white/5 p-5">
              <p className="text-[10px] tracking-[0.3em] text-white/42 uppercase">{strings.phone}</p>
              <a
                href="tel:+6285282695970"
                className="mt-3 block text-sm font-medium text-white transition-colors hover:text-white/80"
              >
                +62 852-8269-5970
              </a>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-white/10 pt-5 text-xs tracking-[0.22em] text-white/40 uppercase sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-6">
            <span>Rinz Group</span>
            <Link to="/panduan-kitaatur" className="hover:text-white transition-colors">
              Panduan KitaAtur
            </Link>
          </div>
          <span>{strings.footerRights}</span>
        </div>
      </div>
    </footer>
  )
}
