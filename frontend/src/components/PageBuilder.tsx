import { SectionRenderer } from './SectionRenderer'
import { useUiText } from '../i18n/useUiText'
import type { PortfolioEntry, SubsidiaryPage } from '../types/portfolio'

type PageBuilderProps = {
  entry: PortfolioEntry
  page: SubsidiaryPage
}

export function PageBuilder({ entry, page }: PageBuilderProps) {
  const { strings } = useUiText()
  const blocks = page.layout_config ?? []
  const themeMode = entry.site_settings?.mode ?? entry.branding?.mode ?? 'dark'

  if (!blocks.length) {
    return (
      <div className="rounded-[var(--site-radius)] border border-white/10 bg-white/4 p-8 text-sm text-white/60">
        {strings.pageEmpty}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {blocks.map((block, index) => (
        <SectionRenderer
          key={block.id || `${block.type}-${index}`}
          block={block}
          entry={entry}
          page={page}
          themeMode={themeMode}
        />
      ))}
    </div>
  )
}
