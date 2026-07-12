import {
  createTemplateSite,
  normalizeEntrySite,
} from '../lib/siteBuilder'
import type {
  AdminContentPayload,
  NewsArticleDetail,
  NewsArticleSummary,
  PersonProfile,
  SitePayload,
} from '../types/portfolio'

export const mockSite: SitePayload = {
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
      'Partnerships that strengthen distribution and execution.',
    ],
    logo_library: [],
    stats: [
      { label: 'Business Units', value: '02' },
      { label: 'Strategic Partners', value: '02' },
      { label: 'Active Sectors', value: '04' },
    ],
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
        cities: [{ name: 'Banda Aceh' }, { name: 'Lhokseumawe' }],
      },
      {
        province_code: 'SUMUT',
        province_name: 'Sumatera Utara',
        status: 'active',
        cities: [{ name: 'Medan' }, { name: 'Deli Serdang' }, { name: 'Pematangsiantar' }],
      },
      {
        province_code: 'RIAU',
        province_name: 'Riau',
        status: 'active',
        cities: [{ name: 'Pekanbaru' }, { name: 'Dumai' }],
      },
      {
        province_code: 'SUMBAR',
        province_name: 'Sumatera Barat',
        status: 'active',
        cities: [{ name: 'Padang' }, { name: 'Bukittinggi' }],
      },
      {
        province_code: 'SUMSEL',
        province_name: 'Sumatera Selatan',
        status: 'active',
        cities: [{ name: 'Palembang' }, { name: 'Prabumulih' }],
      },
      {
        province_code: 'DKI',
        province_name: 'DKI Jakarta',
        status: 'active',
        cities: [{ name: 'Jakarta Selatan' }, { name: 'Jakarta Pusat' }],
      },
      {
        province_code: 'BANTEN',
        province_name: 'Banten',
        status: 'active',
        cities: [{ name: 'Tangerang' }, { name: 'Tangerang Selatan' }, { name: 'Serang' }],
      },
      {
        province_code: 'JABAR',
        province_name: 'Jawa Barat',
        status: 'active',
        cities: [{ name: 'Bekasi' }, { name: 'Bandung' }, { name: 'Bogor' }],
      },
      {
        province_code: 'JATENG',
        province_name: 'Jawa Tengah',
        status: 'active',
        cities: [{ name: 'Semarang' }, { name: 'Solo' }, { name: 'Cilacap' }],
      },
      {
        province_code: 'DIY',
        province_name: 'DI Yogyakarta',
        status: 'active',
        cities: [{ name: 'Kota Yogyakarta' }, { name: 'Sleman' }],
      },
      {
        province_code: 'JATIM',
        province_name: 'Jawa Timur',
        status: 'active',
        cities: [{ name: 'Surabaya' }, { name: 'Malang' }, { name: 'Sidoarjo' }],
      },
      {
        province_code: 'BALI',
        province_name: 'Bali',
        status: 'active',
        cities: [{ name: 'Denpasar' }, { name: 'Badung' }],
      },
      {
        province_code: 'KALTIM',
        province_name: 'Kalimantan Timur',
        status: 'active',
        cities: [{ name: 'Balikpapan' }, { name: 'Samarinda' }],
      },
      {
        province_code: 'SULSEL',
        province_name: 'Sulawesi Selatan',
        status: 'active',
        cities: [{ name: 'Makassar' }, { name: 'Maros' }],
      },
      {
        province_code: 'PAPUA',
        province_name: 'Papua',
        status: 'active',
        cities: [{ name: 'Jayapura' }],
      },
    ],
  },
  entries: [
    normalizeEntrySite({
      slug: 'desainkita',
      name: 'DesainKita',
      tagline: 'Brand and digital systems for businesses that want clarity.',
      description:
        'DesainKita leads identity design, websites, and visual storytelling for modern Indonesian brands.',
      industry: 'Brand & Digital Design',
      kind: 'business',
      cloudinary_folder_path: 'rinzgroup/desainkita',
      social_links: {
        instagram: 'https://instagram.com/desainkita',
        website: 'https://desainkita.rinzgroup.com',
      },
      display_order: 1,
      show_on_home: true,
      ...createTemplateSite('modern', 'DesainKita'),
    }),
    normalizeEntrySite({
      slug: 'growthlab',
      name: 'GrowthLab',
      tagline: 'Performance systems for disciplined revenue growth.',
      description:
        'GrowthLab handles paid media, conversion strategy, and analytics for companies inside the Rinz network.',
      industry: 'Growth Marketing',
      kind: 'business',
      cloudinary_folder_path: 'rinzgroup/growthlab',
      social_links: {
        linkedin: 'https://linkedin.com/company/growthlab',
        website: 'https://growthlab.rinzgroup.com',
      },
      display_order: 2,
      show_on_home: true,
      ...createTemplateSite('editorial', 'GrowthLab'),
    }),
    normalizeEntrySite({
      slug: 'studioharu',
      name: 'Studio Haru',
      tagline: 'Creative production partner for launches and campaigns.',
      description:
        'Studio Haru collaborates with Rinz Group teams for motion content, campaign assets, and launch storytelling.',
      industry: 'Creative Production',
      kind: 'partner',
      cloudinary_folder_path: 'rinzgroup/studioharu',
      social_links: {
        instagram: 'https://instagram.com/studioharu',
        website: 'https://studioharu.rinzgroup.com',
      },
      display_order: 1,
      show_on_home: true,
      ...createTemplateSite('minimalist', 'Studio Haru'),
    }),
    normalizeEntrySite({
      slug: 'datapulse',
      name: 'DataPulse',
      tagline: 'Analytics and reporting partner for high-visibility operations.',
      description:
        'DataPulse supports dashboards, attribution, and executive reporting across group initiatives.',
      industry: 'Analytics Partner',
      kind: 'partner',
      cloudinary_folder_path: 'rinzgroup/datapulse',
      social_links: {
        linkedin: 'https://linkedin.com/company/datapulse',
        website: 'https://datapulse.rinzgroup.com',
      },
      project_mode: 'external' as const,
      external_url: 'https://datapulse-insights.example.com',
      external_cta_label: 'Visit analytics hub',
      external_link_behavior: 'subdomain-alias' as const,
      display_order: 2,
      show_on_home: true,
      ...createTemplateSite('blank', 'DataPulse'),
    }),
  ],
  people: [
    {
      slug: 'rizky-nanda',
      name: 'Rizky Nanda',
      role: 'Group Director',
      bio: 'Leads the overall direction of Rinz Group, aligning portfolio strategy, brand standards, and growth priorities across the ecosystem.',
      focus: 'Holding strategy, partnership development, and operational coordination.',
      contribution:
        'Built the group structure so each company can preserve its own market identity while still benefiting from a shared growth engine.',
      cloudinary_public_id: 'rinzgroup/people/rizky-nanda',
      organization_logo_public_id: '',
      social_links: { linkedin: 'https://linkedin.com/in/rizkynanda' },
      display_order: 1,
    },
    {
      slug: 'anindya-pratiwi',
      name: 'Anindya Pratiwi',
      role: 'Head of Brand Systems',
      bio: 'Oversees brand articulation, visual governance, and the consistency layer across businesses under Rinz Group.',
      focus: 'Brand systems, market positioning, and creative direction.',
      contribution:
        "Helped define a premium black-and-white language that can scale across the group without flattening each unit's personality.",
      cloudinary_public_id: 'rinzgroup/people/anindya-pratiwi',
      organization_logo_public_id: '',
      social_links: { instagram: 'https://instagram.com/anindyapratiwi' },
      display_order: 2,
    },
    {
      slug: 'bagas-ramadhan',
      name: 'Bagas Ramadhan',
      role: 'Head of Growth',
      bio: 'Leads go-to-market systems, acquisition experiments, and data-informed scaling across the portfolio.',
      focus: 'Acquisition strategy, performance marketing, and reporting.',
      contribution:
        'Established a disciplined experimentation framework that lets the group scale offers without depending on ad-hoc campaigns.',
      cloudinary_public_id: 'rinzgroup/people/bagas-ramadhan',
      organization_logo_public_id: '',
      social_links: { linkedin: 'https://linkedin.com/in/bagasramadhan' },
      display_order: 3,
    },
  ],
  featuredNews: [
    {
      slug: 'rinz-group-expands-brand-ecosystem',
      title: 'Rinz Group Expands Its Brand Ecosystem With New Strategic Partnerships',
      category: 'Corporate Update',
      excerpt:
        'The group strengthens its creative and analytics network to support a broader range of portfolio services.',
      published_at: '2026-03-14',
      read_time: '4 min read',
      cloudinary_public_id: 'rinzgroup/news/ecosystem-expansion',
      featured: true,
      display_order: 1,
    },
    {
      slug: 'desainkita-launches-new-identity-program',
      title: 'DesainKita Launches a New Identity Program for Emerging Brands',
      category: 'Business Unit',
      excerpt:
        'A new service line focused on sharper positioning, faster rollout cycles, and stronger digital consistency.',
      published_at: '2026-03-08',
      read_time: '5 min read',
      cloudinary_public_id: 'rinzgroup/news/desainkita-identity-program',
      featured: true,
      display_order: 2,
    },
    {
      slug: 'inside-rinz-group-operating-model',
      title: 'Inside the Operating Model Behind Rinz Group',
      category: 'Insights',
      excerpt:
        'A closer look at how the group structures collaboration between business units, partners, and leadership.',
      published_at: '2026-02-27',
      read_time: '6 min read',
      cloudinary_public_id: 'rinzgroup/news/operating-model',
      featured: true,
      display_order: 3,
    },
  ],
}

export const mockNewsArticles: NewsArticleDetail[] = [
  {
    ...mockSite.featuredNews[0],
    body_html:
      '<p>Rinz Group announced an expansion of its operating ecosystem through a tighter partnership layer in creative production and analytics.</p>',
    related_slugs: ['inside-rinz-group-operating-model', 'desainkita-launches-new-identity-program'],
  },
  {
    ...mockSite.featuredNews[1],
    body_html:
      '<p>DesainKita introduced a new identity program aimed at founders and growing teams that need sharper visual systems.</p>',
    related_slugs: ['rinz-group-expands-brand-ecosystem', 'inside-rinz-group-operating-model'],
  },
  {
    ...mockSite.featuredNews[2],
    body_html:
      '<p>Rinz Group operates with a parent-company model that prioritizes shared leverage without erasing category-specific identity.</p>',
    related_slugs: ['rinz-group-expands-brand-ecosystem', 'desainkita-launches-new-identity-program'],
  },
]

export const mockPeople: PersonProfile[] = mockSite.people
export const mockNews: NewsArticleSummary[] = mockSite.featuredNews

export const mockAdminContent: AdminContentPayload = {
  company: mockSite.company,
  logo_library: mockSite.logo_library,
  coverage_map: mockSite.coverage_map,
  entries: mockSite.entries,
  people: mockSite.people,
  news: mockNewsArticles,
}
