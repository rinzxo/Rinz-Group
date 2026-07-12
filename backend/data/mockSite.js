function createDefaultSiteSettings(brandName) {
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
    navigation_style: 'floating'
  }
}

function createDefaultNavConfig() {
  return {
    style: 'floating',
    sticky: true,
    cta_label: 'Contact',
    cta_url: '/contact',
    show_cta: true,
    transition_preset: 'smooth'
  }
}

function createDefaultFooterConfig(brandName) {
  return {
    style: 'editorial',
    tagline: `Built under ${brandName}.`,
    copyright: `© ${new Date().getFullYear()} ${brandName}`,
    show_socials: true,
    cta_label: 'Start a project',
    cta_url: '/contact'
  }
}

function createBlock(type) {
  const id = `${type.toLowerCase()}-${Math.random().toString(36).slice(2, 9)}`

  switch (type) {
    case 'Hero':
      return {
        id,
        type: 'Hero',
        variant: 'split',
        content: {
          eyebrow: 'Hero section',
          title: 'Write a strong headline here.',
          description: 'Explain the value proposition clearly.',
          primary_cta_label: 'Get started',
          primary_cta_url: '/contact',
          secondary_cta_label: 'Learn more',
          secondary_cta_url: '#next'
        }
      }
    case 'RichText':
      return { id, type: 'RichText', content: { title: 'Rich text section', body_html: '<p>Start writing here.</p>' } }
    case 'SplitContent':
      return { id, type: 'SplitContent', content: { title: 'Split content', body: 'Explain this section.', image_public_id: '', reverse: false } }
    case 'ServiceList':
      return { id, type: 'ServiceList', variant: 'cards', content: { title: 'Services', services: [{ name: 'Service one', description: 'Describe the service.', detail: '' }] } }
    case 'BentoGrid':
      return { id, type: 'BentoGrid', content: { title: 'Highlights', items: [{ title: 'Fast delivery', description: 'Describe the value.', span: '1x1' }] } }
    case 'StatsStrip':
      return { id, type: 'StatsStrip', content: { stats: [{ label: 'Projects', value: '24' }, { label: 'Clients', value: '18' }] } }
    case 'LogoCloud':
      return { id, type: 'LogoCloud', content: { title: 'Trusted by', logos: [{ name: 'Brand One', public_id: '' }] } }
    case 'TestimonialCards':
      return { id, type: 'TestimonialCards', content: { title: 'Testimonials', testimonials: [{ quote: 'Great collaboration.', author: 'Client Name', role: 'Founder' }] } }
    case 'PortfolioGallery':
      return { id, type: 'PortfolioGallery', content: { title: 'Gallery', cloudinary_folder_path: '', image_ids: [] } }
    case 'FAQ':
      return { id, type: 'FAQ', content: { title: 'FAQ', items: [{ question: 'How do you work?', answer: 'Explain your process here.' }] } }
    case 'CTASection':
      return { id, type: 'CTASection', content: { title: 'Ready to work together?', description: 'Invite the visitor to act.', cta_label: 'Contact us', cta_url: '/contact' } }
    case 'InteractiveContact':
      return { id, type: 'InteractiveContact', content: { title: 'Start a conversation', description: 'Send a short brief.', success_message: 'Message received.', button_label: 'Send inquiry' } }
    default:
      return { id, type: 'RichText', content: { body_html: '<p>New block</p>' } }
  }
}

function createPage(title, isHome = false) {
  const slug = isHome ? '' : title.toLowerCase().replace(/\s+/g, '-')
  return {
    id: `page-${Math.random().toString(36).slice(2, 9)}`,
    slug,
    title,
    show_in_nav: true,
    is_home: isHome,
    seo: { title, description: '' },
    layout_config: isHome ? [createBlock('Hero'), createBlock('CTASection')] : [createBlock('RichText')]
  }
}

function createTemplateSite(template, brandName) {
  const siteSettings = createDefaultSiteSettings(brandName)
  const pages = template === 'blank'
    ? []
    : [createPage('Home', true), createPage('About'), createPage('Services'), createPage('Portfolio'), createPage('Contact')]

  if (pages.length) {
    pages[0].layout_config = [createBlock('Hero'), createBlock('StatsStrip'), createBlock('ServiceList'), createBlock('CTASection')]
    pages[1].layout_config = [createBlock('SplitContent'), createBlock('RichText')]
    pages[2].layout_config = [createBlock('ServiceList'), createBlock('BentoGrid')]
    pages[3].layout_config = [createBlock('PortfolioGallery'), createBlock('LogoCloud')]
    pages[4].layout_config = [createBlock('InteractiveContact'), createBlock('FAQ')]
  }

  if (template === 'minimalist') {
    Object.assign(siteSettings, {
      primary_color: '#111111',
      background_color: '#f6f4ef',
      text_color: '#111111',
      muted_text_color: 'rgba(17,17,17,0.65)',
      mode: 'light',
      surface_style: 'solid'
    })
  }

  if (template === 'editorial') {
    Object.assign(siteSettings, {
      primary_color: '#f1c27d',
      secondary_color: '#7b5f2e',
      navigation_style: 'topbar',
      animation_preset: 'slide-elevation'
    })
  }

  if (template === 'luxury') {
    Object.assign(siteSettings, {
      primary_color: '#d9c58f',
      secondary_color: '#75633c',
      site_radius: '20px',
      surface_style: 'outline'
    })
  }

  return {
    template_key: template,
    site_settings: siteSettings,
    nav_config: { ...createDefaultNavConfig(), style: siteSettings.navigation_style },
    footer_config: createDefaultFooterConfig(brandName),
    pages
  }
}

export const mockSite = {
  company: {
    name: 'Rinz Group',
    label: 'Company Portfolio',
    headline: 'A portfolio company shaping business units, strategic partners, and modern growth systems.',
    description:
      'Rinz Group introduces the parent company first, then guides visitors into each business unit and partner ecosystem with deliberate storytelling.',
    story:
      'Rinz Group was built to connect sharp operators, creative builders, and disciplined commercial systems under one clear umbrella.',
    mission:
      'Create an ecosystem where focused companies and trusted partners can move faster together without losing brand clarity.',
    vision:
      'Become a modern holding group known for clean execution, durable brands, and coordinated growth.',
    pillars: [
      'Brand clarity before expansion.',
      'Operational systems that scale quietly.',
      'Partnerships that strengthen distribution and execution.'
    ],
    logo_library: [],
    stats: [
      { label: 'Business Units', value: '02' },
      { label: 'Strategic Partners', value: '02' },
      { label: 'Active Sectors', value: '04' }
    ]
  },
  logo_library: [],
  coverage_map: {
    title: 'Rinz Group sudah terkoneksi di titik-titik penting Indonesia.',
    description:
      'Kami membangun koneksi operasional dan komersial lintas provinsi, lalu memperdalamnya lewat kota dan kabupaten yang sudah aktif berinteraksi dengan ekosistem Rinz Group.',
    provinces: [
      {
        province_code: 'ACEH',
        province_name: 'Aceh',
        status: 'active',
        cities: [{ name: 'Banda Aceh' }, { name: 'Lhokseumawe' }]
      },
      {
        province_code: 'SUMUT',
        province_name: 'Sumatera Utara',
        status: 'active',
        cities: [{ name: 'Medan' }, { name: 'Deli Serdang' }, { name: 'Pematangsiantar' }]
      },
      {
        province_code: 'RIAU',
        province_name: 'Riau',
        status: 'active',
        cities: [{ name: 'Pekanbaru' }, { name: 'Dumai' }]
      },
      {
        province_code: 'SUMBAR',
        province_name: 'Sumatera Barat',
        status: 'active',
        cities: [{ name: 'Padang' }, { name: 'Bukittinggi' }]
      },
      {
        province_code: 'SUMSEL',
        province_name: 'Sumatera Selatan',
        status: 'active',
        cities: [{ name: 'Palembang' }, { name: 'Prabumulih' }]
      },
      {
        province_code: 'DKI',
        province_name: 'DKI Jakarta',
        status: 'active',
        cities: [{ name: 'Jakarta Selatan' }, { name: 'Jakarta Pusat' }]
      },
      {
        province_code: 'BANTEN',
        province_name: 'Banten',
        status: 'active',
        cities: [{ name: 'Tangerang' }, { name: 'Tangerang Selatan' }, { name: 'Serang' }]
      },
      {
        province_code: 'JABAR',
        province_name: 'Jawa Barat',
        status: 'active',
        cities: [{ name: 'Bekasi' }, { name: 'Bandung' }, { name: 'Bogor' }]
      },
      {
        province_code: 'JATENG',
        province_name: 'Jawa Tengah',
        status: 'active',
        cities: [{ name: 'Semarang' }, { name: 'Solo' }, { name: 'Cilacap' }]
      },
      {
        province_code: 'DIY',
        province_name: 'DI Yogyakarta',
        status: 'active',
        cities: [{ name: 'Kota Yogyakarta' }, { name: 'Sleman' }]
      },
      {
        province_code: 'JATIM',
        province_name: 'Jawa Timur',
        status: 'active',
        cities: [{ name: 'Surabaya' }, { name: 'Malang' }, { name: 'Sidoarjo' }]
      },
      {
        province_code: 'BALI',
        province_name: 'Bali',
        status: 'active',
        cities: [{ name: 'Denpasar' }, { name: 'Badung' }]
      },
      {
        province_code: 'KALTIM',
        province_name: 'Kalimantan Timur',
        status: 'active',
        cities: [{ name: 'Balikpapan' }, { name: 'Samarinda' }]
      },
      {
        province_code: 'SULSEL',
        province_name: 'Sulawesi Selatan',
        status: 'active',
        cities: [{ name: 'Makassar' }, { name: 'Maros' }]
      },
      {
        province_code: 'PAPUA',
        province_name: 'Papua',
        status: 'active',
        cities: [{ name: 'Jayapura' }]
      }
    ]
  },
  entries: [
    {
      slug: 'desainkita',
      name: 'DesainKita',
      tagline: 'Brand and digital systems for businesses that want clarity.',
      description: 'DesainKita leads identity design, websites, and visual storytelling for modern Indonesian brands.',
      industry: 'Brand & Digital Design',
      kind: 'business',
      cloudinary_folder_path: 'rinzgroup/desainkita',
      social_links: {
        instagram: 'https://instagram.com/desainkita',
        website: 'https://desainkita.rinzgroup.com'
      },
      display_order: 1,
      show_on_home: true,
      ...createTemplateSite('modern', 'DesainKita')
    },
    {
      slug: 'growthlab',
      name: 'GrowthLab',
      tagline: 'Performance systems for disciplined revenue growth.',
      description: 'GrowthLab handles paid media, conversion strategy, and analytics for companies inside the Rinz network.',
      industry: 'Growth Marketing',
      kind: 'business',
      cloudinary_folder_path: 'rinzgroup/growthlab',
      social_links: {
        linkedin: 'https://linkedin.com/company/growthlab',
        website: 'https://growthlab.rinzgroup.com'
      },
      display_order: 2,
      show_on_home: true,
      ...createTemplateSite('editorial', 'GrowthLab')
    },
    {
      slug: 'studioharu',
      name: 'Studio Haru',
      tagline: 'Creative production partner for launches and campaigns.',
      description: 'Studio Haru collaborates with Rinz Group teams for motion content, campaign assets, and launch storytelling.',
      industry: 'Creative Production',
      kind: 'partner',
      cloudinary_folder_path: 'rinzgroup/studioharu',
      social_links: {
        instagram: 'https://instagram.com/studioharu',
        website: 'https://studioharu.rinzgroup.com'
      },
      display_order: 1,
      show_on_home: true,
      ...createTemplateSite('minimalist', 'Studio Haru')
    },
    {
      slug: 'datapulse',
      name: 'DataPulse',
      tagline: 'Analytics and reporting partner for high-visibility operations.',
      description: 'DataPulse supports dashboards, attribution, and executive reporting across group initiatives.',
      industry: 'Analytics Partner',
      kind: 'partner',
      cloudinary_folder_path: 'rinzgroup/datapulse',
      social_links: {
        linkedin: 'https://linkedin.com/company/datapulse',
        website: 'https://datapulse.rinzgroup.com'
      },
      project_mode: 'external',
      external_url: 'https://datapulse-insights.example.com',
      external_cta_label: 'Visit analytics hub',
      external_link_behavior: 'subdomain-alias',
      display_order: 2,
      show_on_home: true,
      ...createTemplateSite('blank', 'DataPulse')
    }
  ],
  people: [
    {
      slug: 'rizky-nanda',
      name: 'Rizky Nanda',
      role: 'Group Director',
      bio: 'Leads the overall direction of Rinz Group, aligning portfolio strategy, brand standards, and growth priorities across the ecosystem.',
      focus: 'Holding strategy, partnership development, and operational coordination.',
      contribution: 'Built the group structure so each company can preserve its own market identity while still benefiting from a shared growth engine.',
      cloudinary_public_id: 'rinzgroup/people/rizky-nanda',
      organization_logo_public_id: '',
      social_links: { linkedin: 'https://linkedin.com/in/rizkynanda' },
      display_order: 1
    }
  ],
  featuredNews: [
    {
      slug: 'rinz-group-expands-brand-ecosystem',
      title: 'Rinz Group Expands Its Brand Ecosystem With New Strategic Partnerships',
      category: 'Corporate Update',
      excerpt: 'The group strengthens its creative and analytics network to support a broader range of portfolio services.',
      published_at: '2026-03-14',
      read_time: '4 min read',
      cloudinary_public_id: 'rinzgroup/news/ecosystem-expansion',
      featured: true,
      display_order: 1
    }
  ]
}

export const mockNewsArticles = [
  {
    ...mockSite.featuredNews[0],
    body_html: '<p>Rinz Group announced an expansion of its operating ecosystem.</p>',
    related_slugs: []
  }
]
