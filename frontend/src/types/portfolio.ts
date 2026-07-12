export type SocialLinks = Record<string, string>

export type PortfolioEntryKind = 'business' | 'partner'
export type PortfolioProjectMode = 'builder' | 'external'
export type ExternalLinkBehavior = 'direct' | 'subdomain-alias'
export type SubdomainMode = 'hub' | 'business' | 'member'
export type SubsidiaryTemplateKey = 'blank' | 'modern' | 'minimalist' | 'editorial' | 'luxury'
export type AnimationPreset = 'smooth' | 'soft-fade' | 'slide-elevation'
export type NavigationStyle = 'topbar' | 'floating' | 'sidebar'
export type SurfaceStyle = 'glass' | 'solid' | 'outline'
export type PreviewDevice = 'desktop' | 'tablet' | 'mobile'
export type Locale = 'id' | 'en'

export type CompanyStat = {
  label: string
  value: string
}

export type LogoLibraryItem = {
  name: string
  public_id: string
}

export type CoverageCity = {
  name: string
}

export type CoverageProvinceStatus = 'active' | 'planned'

export type CoverageProvince = {
  province_code: string
  province_name: string
  status: CoverageProvinceStatus
  cities: CoverageCity[]
}

export type CoverageMap = {
  title: string
  description: string
  provinces: CoverageProvince[]
}

export type WebsiteSection = {
  heading: string
  body: string
}

export type SiteStyleProps = {
  backgroundColor?: string
  color?: string
  padding?: string
  paddingTop?: string
  paddingBottom?: string
  borderRadius?: string
  gap?: string
  minHeight?: string
}

export type BrandingConfig = {
  primary_color: string
  font_heading: string
  site_radius: string
  mode: 'dark' | 'light'
}

export type SubsidiarySiteSettings = {
  brand_name: string
  mode: 'dark' | 'light'
  primary_color: string
  secondary_color: string
  background_color: string
  text_color: string
  muted_text_color: string
  font_heading: string
  font_body: string
  site_radius: string
  surface_style: SurfaceStyle
  spacing_scale: 'compact' | 'balanced' | 'airy'
  animation_preset: AnimationPreset
  navigation_style: NavigationStyle
}

export type SubsidiaryPageSeo = {
  title: string
  description: string
}

export type SubsidiaryPage = {
  id: string
  slug: string
  title: string
  show_in_nav: boolean
  is_home: boolean
  seo: SubsidiaryPageSeo
  layout_config: LayoutBlock[]
}

export type SubsidiaryNavConfig = {
  style: NavigationStyle
  sticky: boolean
  cta_label: string
  cta_url: string
  show_cta: boolean
  transition_preset: AnimationPreset
}

export type SubsidiaryFooterConfig = {
  style: 'simple' | 'stacked' | 'editorial'
  tagline: string
  copyright: string
  show_socials: boolean
  cta_label: string
  cta_url: string
}

export type HeroSectionBlock = {
  id?: string
  type: 'Hero'
  variant?: 'split' | 'fullscreen' | 'video'
  content: {
    eyebrow?: string
    title: string
    description?: string
    image_public_id?: string
    video_public_id?: string
    primary_cta_label?: string
    primary_cta_url?: string
    secondary_cta_label?: string
    secondary_cta_url?: string
  }
  style_props?: SiteStyleProps
  custom_css?: string
}

export type BentoGridItem = {
  title: string
  description: string
  metric?: string
  cloudinary_public_id?: string
  span?: '1x1' | '2x1' | '1x2' | '2x2'
}

export type BentoGridBlock = {
  id?: string
  type: 'BentoGrid'
  content: {
    eyebrow?: string
    title?: string
    items: BentoGridItem[]
  }
  style_props?: SiteStyleProps
  custom_css?: string
}

export type ServiceListItem = {
  name: string
  description: string
  detail?: string
}

export type ServiceListBlock = {
  id?: string
  type: 'ServiceList'
  variant?: 'list' | 'cards'
  content: {
    eyebrow?: string
    title?: string
    services: ServiceListItem[]
  }
  style_props?: SiteStyleProps
  custom_css?: string
}

export type PortfolioGalleryBlock = {
  id?: string
  type: 'PortfolioGallery'
  content: {
    eyebrow?: string
    title?: string
    cloudinary_folder_path?: string
    image_ids?: string[]
  }
  style_props?: SiteStyleProps
  custom_css?: string
}

export type InteractiveContactBlock = {
  id?: string
  type: 'InteractiveContact'
  content: {
    eyebrow?: string
    title?: string
    description?: string
    success_message?: string
    button_label?: string
  }
  style_props?: SiteStyleProps
  custom_css?: string
}

export type RichTextBlock = {
  id?: string
  type: 'RichText'
  content: {
    eyebrow?: string
    title?: string
    body_html: string
  }
  style_props?: SiteStyleProps
  custom_css?: string
}

export type StatsStripBlock = {
  id?: string
  type: 'StatsStrip'
  content: {
    eyebrow?: string
    stats: Array<{ label: string; value: string }>
  }
  style_props?: SiteStyleProps
  custom_css?: string
}

export type TestimonialCardsBlock = {
  id?: string
  type: 'TestimonialCards'
  content: {
    eyebrow?: string
    title?: string
    testimonials: Array<{ quote: string; author: string; role?: string }>
  }
  style_props?: SiteStyleProps
  custom_css?: string
}

export type LogoCloudBlock = {
  id?: string
  type: 'LogoCloud'
  content: {
    eyebrow?: string
    title?: string
    logos: Array<{ name: string; public_id?: string }>
  }
  style_props?: SiteStyleProps
  custom_css?: string
}

export type SplitContentBlock = {
  id?: string
  type: 'SplitContent'
  content: {
    eyebrow?: string
    title?: string
    body?: string
    image_public_id?: string
    reverse?: boolean
  }
  style_props?: SiteStyleProps
  custom_css?: string
}

export type FAQBlock = {
  id?: string
  type: 'FAQ'
  content: {
    eyebrow?: string
    title?: string
    items: Array<{ question: string; answer: string }>
  }
  style_props?: SiteStyleProps
  custom_css?: string
}

export type CTASectionBlock = {
  id?: string
  type: 'CTASection'
  content: {
    eyebrow?: string
    title?: string
    description?: string
    cta_label?: string
    cta_url?: string
  }
  style_props?: SiteStyleProps
  custom_css?: string
}

export type LayoutBlock =
  | HeroSectionBlock
  | BentoGridBlock
  | ServiceListBlock
  | PortfolioGalleryBlock
  | InteractiveContactBlock
  | RichTextBlock
  | StatsStripBlock
  | TestimonialCardsBlock
  | LogoCloudBlock
  | SplitContentBlock
  | FAQBlock
  | CTASectionBlock

export type BlockLibraryItem = {
  type: LayoutBlock['type']
  label: string
  description: string
  category: 'Hero' | 'Content' | 'Conversion' | 'Social proof' | 'Media'
}

export type EntrySiteConfig = {
  hero_label: string
  hero_title: string
  hero_description: string
  primary_cta_label: string
  primary_cta_url: string
  feature_points: string[]
  sections: WebsiteSection[]
}

export type PortfolioEntry = {
  id?: string
  slug: string
  name: string
  tagline: string
  description: string
  industry: string
  kind: PortfolioEntryKind
  cloudinary_folder_path: string
  logo_image_public_id?: string
  banner_image_public_id?: string
  social_links: SocialLinks
  project_mode?: PortfolioProjectMode
  external_url?: string
  external_cta_label?: string
  external_link_behavior?: ExternalLinkBehavior
  display_order?: number
  show_on_home?: boolean
  site_config?: EntrySiteConfig
  branding?: BrandingConfig
  layout_config?: LayoutBlock[]
  template_key?: SubsidiaryTemplateKey
  site_settings?: SubsidiarySiteSettings
  pages?: SubsidiaryPage[]
  nav_config?: SubsidiaryNavConfig
  footer_config?: SubsidiaryFooterConfig
}

export type CompanyProfile = {
  name: string
  label: string
  headline: string
  description: string
  story: string
  mission: string
  vision: string
  pillars: string[]
  stats: CompanyStat[]
  logo_library: LogoLibraryItem[]
}

export type PersonProfile = {
  id?: string
  slug: string
  name: string
  role: string
  bio: string
  focus: string
  contribution: string
  cloudinary_public_id: string
  organization_logo_public_id?: string
  social_links: SocialLinks
  display_order?: number
}

export type NewsArticleSummary = {
  id?: string
  slug: string
  title: string
  category: string
  excerpt: string
  published_at: string
  read_time: string
  cloudinary_public_id: string
  featured?: boolean
  display_order?: number
}

export type NewsArticleDetail = NewsArticleSummary & {
  body_html: string
  related_slugs: string[]
}

export type SitePayload = {
  company: CompanyProfile
  logo_library: LogoLibraryItem[]
  coverage_map?: CoverageMap
  entries: PortfolioEntry[]
  people: PersonProfile[]
  featuredNews: NewsArticleSummary[]
}

export type PortfolioPayload = {
  company: CompanyProfile
  logo_library: LogoLibraryItem[]
  entries: PortfolioEntry[]
}

export type AdminContentPayload = {
  company: CompanyProfile
  logo_library: LogoLibraryItem[]
  coverage_map?: CoverageMap
  entries: PortfolioEntry[]
  people: PersonProfile[]
  news: NewsArticleDetail[]
}

export type LeadPayload = {
  slug: string
  name: string
  email: string
  message: string
  company?: string
}
