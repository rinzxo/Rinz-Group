import type {
  BlockLibraryItem,
  LayoutBlock,
  PortfolioEntry,
  SubsidiaryFooterConfig,
  SubsidiaryNavConfig,
  SubsidiaryPage,
  SubsidiarySiteSettings,
  SubsidiaryTemplateKey,
} from '../types/portfolio'

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export const blockLibrary: BlockLibraryItem[] = [
  { type: 'Hero', label: 'Hero', description: 'Main introduction with CTA.', category: 'Hero' },
  { type: 'RichText', label: 'Rich Text', description: 'Formatted intro or article block.', category: 'Content' },
  { type: 'SplitContent', label: 'Split Content', description: 'Text and media side-by-side.', category: 'Content' },
  { type: 'ServiceList', label: 'Service List', description: 'Service cards or service list.', category: 'Content' },
  { type: 'BentoGrid', label: 'Bento Grid', description: 'Feature highlights in a responsive grid.', category: 'Content' },
  { type: 'StatsStrip', label: 'Stats Strip', description: 'Key metrics and numbers.', category: 'Social proof' },
  { type: 'LogoCloud', label: 'Logo Cloud', description: 'Partner or client logos.', category: 'Social proof' },
  { type: 'TestimonialCards', label: 'Testimonials', description: 'Quotes and endorsements.', category: 'Social proof' },
  { type: 'PortfolioGallery', label: 'Gallery', description: 'Cloudinary-powered image gallery.', category: 'Media' },
  { type: 'FAQ', label: 'FAQ', description: 'Questions and answers section.', category: 'Content' },
  { type: 'CTASection', label: 'CTA', description: 'Focused call-to-action section.', category: 'Conversion' },
  { type: 'InteractiveContact', label: 'Contact Form', description: 'Lead capture form.', category: 'Conversion' },
]

export function createDefaultSiteSettings(brandName: string): SubsidiarySiteSettings {
  return {
    brand_name: brandName,
    mode: 'dark',
    primary_color: '#ffffff',
    secondary_color: '#6d6d6d',
    background_color: '#000000',
    text_color: '#ffffff',
    muted_text_color: 'rgba(255,255,255,0.65)',
    font_heading: '"Space Grotesk", "Satoshi", sans-serif',
    font_body: '"Instrument Sans", "Inter", sans-serif',
    site_radius: '28px',
    surface_style: 'glass',
    spacing_scale: 'balanced',
    animation_preset: 'smooth',
    navigation_style: 'floating',
  }
}

export function createDefaultNavConfig(): SubsidiaryNavConfig {
  return {
    style: 'floating',
    sticky: true,
    cta_label: 'Contact',
    cta_url: '/contact',
    show_cta: true,
    transition_preset: 'smooth',
  }
}

export function createDefaultFooterConfig(brandName: string): SubsidiaryFooterConfig {
  return {
    style: 'editorial',
    tagline: `Built under ${brandName}.`,
    copyright: `(c) ${new Date().getFullYear()} ${brandName}`,
    show_socials: true,
    cta_label: 'Start a project',
    cta_url: '/contact',
  }
}

export function createEmptyBlock(type: LayoutBlock['type']): LayoutBlock {
  const id = `${type.toLowerCase()}-${Math.random().toString(36).slice(2, 9)}`

  switch (type) {
    case 'Hero':
      return {
        id,
        type: 'Hero',
        variant: 'split',
        content: {
          eyebrow: 'New hero',
          title: 'Write a strong headline here.',
          description: 'Explain the value proposition clearly.',
          primary_cta_label: 'Get started',
          primary_cta_url: '/contact',
          secondary_cta_label: 'Learn more',
          secondary_cta_url: '#next',
        },
      }
    case 'RichText':
      return { id, type: 'RichText', content: { title: 'Rich text section', body_html: '<p>Start writing here.</p>' } }
    case 'SplitContent':
      return {
        id,
        type: 'SplitContent',
        content: { title: 'Split content', body: 'Explain this section.', image_public_id: '', reverse: false },
      }
    case 'ServiceList':
      return {
        id,
        type: 'ServiceList',
        variant: 'cards',
        content: {
          title: 'Services',
          services: [{ name: 'Service one', description: 'Describe the service.', detail: '' }],
        },
      }
    case 'BentoGrid':
      return {
        id,
        type: 'BentoGrid',
        content: {
          title: 'Highlights',
          items: [{ title: 'Fast delivery', description: 'Describe the value.', span: '1x1' }],
        },
      }
    case 'StatsStrip':
      return {
        id,
        type: 'StatsStrip',
        content: { stats: [{ label: 'Projects', value: '24' }, { label: 'Clients', value: '18' }] },
      }
    case 'LogoCloud':
      return {
        id,
        type: 'LogoCloud',
        content: { title: 'Trusted by', logos: [{ name: 'Brand One', public_id: '' }] },
      }
    case 'TestimonialCards':
      return {
        id,
        type: 'TestimonialCards',
        content: { title: 'Testimonials', testimonials: [{ quote: 'Great collaboration.', author: 'Client Name', role: 'Founder' }] },
      }
    case 'PortfolioGallery':
      return { id, type: 'PortfolioGallery', content: { title: 'Gallery', cloudinary_folder_path: '', image_ids: [] } }
    case 'FAQ':
      return {
        id,
        type: 'FAQ',
        content: { title: 'FAQ', items: [{ question: 'How do you work?', answer: 'Explain your process here.' }] },
      }
    case 'CTASection':
      return {
        id,
        type: 'CTASection',
        content: { title: 'Ready to work together?', description: 'Invite the visitor to act.', cta_label: 'Contact us', cta_url: '/contact' },
      }
    case 'InteractiveContact':
      return {
        id,
        type: 'InteractiveContact',
        content: {
          title: 'Start a conversation',
          description: 'Send a short brief.',
          success_message: 'Message received.',
          button_label: 'Send inquiry',
        },
      }
    default:
      return {
        id,
        type: 'RichText',
        content: { body_html: '<p>New block</p>' },
      }
  }
}

export function createPage(title: string, isHome = false): SubsidiaryPage {
  const baseSlug = slugify(title) || 'page'
  return {
    id: `page-${Math.random().toString(36).slice(2, 9)}`,
    slug: isHome ? '' : baseSlug,
    title,
    show_in_nav: true,
    is_home: isHome,
    seo: {
      title,
      description: '',
    },
    layout_config: isHome ? [createEmptyBlock('Hero'), createEmptyBlock('CTASection')] : [createEmptyBlock('RichText')],
  }
}

function createTemplatePages(template: SubsidiaryTemplateKey, brandName: string): SubsidiaryPage[] {
  if (template === 'blank') {
    return []
  }

  const home = createPage('Home', true)
  const about = createPage('About')
  const services = createPage('Services')
  const portfolio = createPage('Portfolio')
  const contact = createPage('Contact')

  home.layout_config =
    template === 'minimalist'
      ? [createEmptyBlock('Hero'), createEmptyBlock('RichText'), createEmptyBlock('CTASection')]
      : [createEmptyBlock('Hero'), createEmptyBlock('StatsStrip'), createEmptyBlock('ServiceList'), createEmptyBlock('CTASection')]

  about.layout_config = [createEmptyBlock('SplitContent'), createEmptyBlock('RichText')]
  services.layout_config = [createEmptyBlock('ServiceList'), createEmptyBlock('BentoGrid')]
  portfolio.layout_config = [createEmptyBlock('PortfolioGallery'), createEmptyBlock('LogoCloud')]
  contact.layout_config = [createEmptyBlock('InteractiveContact'), createEmptyBlock('FAQ')]

  const pages = [home, about, services, portfolio, contact]
  pages[0].seo.title = `${brandName} | Home`
  return pages
}

export function createTemplateSite(
  template: SubsidiaryTemplateKey,
  brandName: string,
): Pick<PortfolioEntry, 'template_key' | 'site_settings' | 'nav_config' | 'footer_config' | 'pages'> {
  const baseSettings = createDefaultSiteSettings(brandName)

  const themedSettings: SubsidiarySiteSettings =
    template === 'minimalist'
      ? { ...baseSettings, primary_color: '#111111', background_color: '#f6f4ef', text_color: '#111111', muted_text_color: 'rgba(17,17,17,0.65)', mode: 'light', surface_style: 'solid' as const }
      : template === 'editorial'
        ? { ...baseSettings, primary_color: '#f1c27d', secondary_color: '#7b5f2e', navigation_style: 'topbar' as const, animation_preset: 'slide-elevation' as const }
        : template === 'luxury'
          ? { ...baseSettings, primary_color: '#d9c58f', secondary_color: '#75633c', site_radius: '20px', surface_style: 'outline' as const }
          : { ...baseSettings }

  return {
    template_key: template,
    site_settings: themedSettings,
    nav_config: { ...createDefaultNavConfig(), style: themedSettings.navigation_style },
    footer_config: createDefaultFooterConfig(brandName),
    pages: createTemplatePages(template, brandName),
  }
}

export function normalizeEntrySite(entry: PortfolioEntry) {
  const brandName = entry.site_settings?.brand_name || entry.name
  const baseSettings = createDefaultSiteSettings(brandName)
  const legacyBranding = entry.branding

  const site_settings: SubsidiarySiteSettings = {
    ...baseSettings,
    ...(entry.site_settings ?? {}),
    brand_name: entry.site_settings?.brand_name || entry.name,
    mode: entry.site_settings?.mode || legacyBranding?.mode || baseSettings.mode,
    primary_color: entry.site_settings?.primary_color || legacyBranding?.primary_color || baseSettings.primary_color,
    font_heading: entry.site_settings?.font_heading || legacyBranding?.font_heading || baseSettings.font_heading,
    site_radius: entry.site_settings?.site_radius || legacyBranding?.site_radius || baseSettings.site_radius,
  }

  const nav_config = {
    ...createDefaultNavConfig(),
    ...(entry.nav_config ?? {}),
    style: entry.nav_config?.style || site_settings.navigation_style,
  }

  const footer_config = {
    ...createDefaultFooterConfig(entry.name),
    ...(entry.footer_config ?? {}),
  }

  const pages =
    entry.pages?.length
      ? entry.pages.map((page, index) => ({
          ...page,
          id: page.id || `page-${index + 1}`,
          slug: page.is_home ? '' : page.slug,
          seo: page.seo ?? { title: page.title, description: '' },
          layout_config: page.layout_config ?? [],
        }))
      : [
          {
            id: 'page-home',
            slug: '',
            title: 'Home',
            show_in_nav: true,
            is_home: true,
            seo: { title: entry.name, description: entry.description },
            layout_config: entry.layout_config ?? [],
          },
        ]

  if (!pages.some((page) => page.is_home)) {
    pages[0] = { ...pages[0], is_home: true, slug: '' }
  }

  const projectMode: PortfolioEntry['project_mode'] =
    entry.project_mode === 'external' ? 'external' : 'builder'
  const externalLinkBehavior: PortfolioEntry['external_link_behavior'] =
    entry.external_link_behavior === 'direct' ? 'direct' : 'subdomain-alias'

  return {
    ...entry,
    project_mode: projectMode,
    external_url: entry.external_url ?? '',
    external_cta_label: entry.external_cta_label ?? 'Visit project',
    external_link_behavior: externalLinkBehavior,
    banner_image_public_id: entry.banner_image_public_id ?? '',
    site_settings,
    nav_config,
    footer_config,
    pages,
    template_key: entry.template_key ?? 'blank',
  }
}
