import type { Locale } from '../types/portfolio'

type UiDictionary = {
  loadingMainSite: string
  loadingBusinessPage: string
  loadingArticle: string
  exploreUnits: string
  explore: string
  visitProject: string
  navigate: string
  openMenu: string
  close: string
  home: string
  about: string
  people: string
  news: string
  latestNews: string
  readAllNews: string
  businessUnits: string
  partners: string
  business: string
  partner: string
  link: string
  exploreNetwork: string
  aboutGroup: string
  peoplePageTitle: string
  peoplePageSubtitle: string
  newsPageTitle: string
  newsPageSubtitle: string
  aboutPageTitle: string
  showLess: string
  readMore: string
  mission: string
  vision: string
  operatingPillars: string
  groupSnapshot: string
  bio: string
  contribution: string
  relatedArticles: string
  articleNotFound: string
  backToNews: string
  returnHome: string
  returnToHub: string
  subdomainNotFound: string
  pageNotFound: string
  pageNotFoundDescription: string
  businessPageNotFound: string
  noMatchingSlug: string
  pageEmpty: string
  addFirstBlock: string
  name: string
  email: string
  companyLabel: string
  message: string
  sendInquiry: string
  messageSent: string
  messageFailed: string
  phone: string
  footerIntro: string
  footerContact: string
  footerRights: string
  socialLinks: string
  languageLabel: string
  indonesian: string
  english: string
  noEntriesAvailable: string
  redirecting: string
  openingProject: string
  dataError: string
  hub: string
  footer: string
  connectedCoverage: string
  provinceCoverage: string
  activeProvince: string
  activeProvinces: string
  cityCoverage: string
  citiesCoverage: string
  connectedCities: string
  connectedCity: string
  tapProvincePrompt: string
  hoverProvincePrompt: string
  noCoverageCities: string
  coveragePlanned: string
  selectedProvinceLabel: string
  inactiveCoverage: string
  mapLegendTitle: string
  resetMap: string
  zoomIn: string
  zoomOut: string
  dragMapPrompt: string
}

const dictionary: Record<Locale, UiDictionary> = {
  id: {
    loadingMainSite: 'Memuat situs utama',
    loadingBusinessPage: 'Memuat halaman unit bisnis',
    loadingArticle: 'Memuat artikel',
    exploreUnits: 'Jelajahi unit',
    explore: 'Jelajahi',
    visitProject: 'Kunjungi proyek',
    navigate: 'Navigasi',
    openMenu: 'Buka menu',
    close: 'Tutup',
    home: 'Beranda',
    about: 'Tentang',
    people: 'Tokoh',
    news: 'Berita',
    latestNews: 'Berita terbaru',
    readAllNews: 'Baca semua berita',
    businessUnits: 'Unit Bisnis',
    partners: 'Mitra',
    business: 'Bisnis',
    partner: 'Mitra',
    link: 'tautan',
    exploreNetwork: 'Jelajahi jaringan',
    aboutGroup: 'Tentang grup',
    peoplePageTitle: 'Orang-orang yang membentuk arah Rinz Group.',
    peoplePageSubtitle:
      'Melihat lebih dekat lapisan kepemimpinan yang mengoordinasikan arah merek, pertumbuhan, dan penyelarasan operasional di seluruh grup.',
    newsPageTitle: 'Pembaruan, peluncuran, dan catatan perusahaan dari ekosistem Rinz Group.',
    newsPageSubtitle: '',
    aboutPageTitle: 'Tentang',
    showLess: 'Tampilkan lebih sedikit',
    readMore: 'Baca selengkapnya',
    mission: 'Misi',
    vision: 'Visi',
    operatingPillars: 'Pilar Operasional',
    groupSnapshot: 'Snapshot Grup',
    bio: 'Biografi',
    contribution: 'Kontribusi',
    relatedArticles: 'Artikel terkait',
    articleNotFound: 'Artikel tidak ditemukan.',
    backToNews: 'Kembali ke berita',
    returnHome: 'Kembali ke beranda',
    returnToHub: 'Kembali ke hub',
    subdomainNotFound: 'Subdomain tidak ditemukan.',
    pageNotFound: 'Halaman tidak ditemukan.',
    pageNotFoundDescription: 'Halaman yang kamu cari tidak ada di situs utama Rinz Group.',
    businessPageNotFound: 'Halaman bisnis yang diminta belum tersedia.',
    noMatchingSlug: 'Tidak ada unit bisnis atau mitra yang cocok dengan slug "{slug}" dari API portofolio.',
    pageEmpty: 'Halaman ini masih kosong. Tambahkan blok pertama dari builder.',
    addFirstBlock: 'Tambahkan blok pertama',
    name: 'Nama',
    email: 'Email',
    companyLabel: 'Perusahaan',
    message: 'Pesan',
    sendInquiry: 'Kirim pertanyaan',
    messageSent: 'Pesan berhasil dikirim.',
    messageFailed: 'Gagal mengirim pesan.',
    phone: 'Telepon',
    footerIntro:
      'Rinz Group adalah ekosistem perusahaan yang menaungi unit bisnis dan mitra strategis dengan fokus pada arah merek, eksekusi, dan pertumbuhan yang rapi.',
    footerContact: 'Kontak',
    footerRights: 'Seluruh hak cipta dilindungi.',
    socialLinks: 'Tautan sosial',
    languageLabel: 'Bahasa',
    indonesian: 'ID',
    english: 'EN',
    noEntriesAvailable: 'Belum ada unit yang tersedia di bagian ini.',
    redirecting: 'Mengarahkan',
    openingProject: 'Membuka proyek {name}...',
    dataError: 'Kesalahan data',
    hub: 'Hub',
    footer: 'Footer',
    connectedCoverage: 'Jangkauan koneksi',
    provinceCoverage: 'Provinsi tercakup',
    activeProvince: 'Provinsi aktif',
    activeProvinces: 'Provinsi aktif',
    cityCoverage: 'Kota/kabupaten',
    citiesCoverage: 'Kota/kabupaten',
    connectedCities: 'Kota/kabupaten terkoneksi',
    connectedCity: 'Kota/kabupaten terkoneksi',
    tapProvincePrompt: 'Pilih provinsi untuk melihat kota/kabupaten yang sudah terkoneksi.',
    hoverProvincePrompt: 'Hover atau pilih provinsi untuk melihat detail jangkauan.',
    noCoverageCities: 'Belum ada rincian kota/kabupaten untuk provinsi ini.',
    coveragePlanned: 'Tahap pengembangan',
    selectedProvinceLabel: 'Provinsi terpilih',
    inactiveCoverage: 'Belum aktif',
    mapLegendTitle: 'Legenda',
    resetMap: 'Reset peta',
    zoomIn: 'Perbesar',
    zoomOut: 'Perkecil',
    dragMapPrompt: 'Geser atau cubit peta untuk melihat area lain.',
  },
  en: {
    loadingMainSite: 'Loading main site',
    loadingBusinessPage: 'Loading business page',
    loadingArticle: 'Loading article',
    exploreUnits: 'Explore units',
    explore: 'Explore',
    visitProject: 'Visit project',
    navigate: 'Navigate',
    openMenu: 'Open menu',
    close: 'Close',
    home: 'Home',
    about: 'About',
    people: 'People',
    news: 'News',
    latestNews: 'Latest news',
    readAllNews: 'Read all news',
    businessUnits: 'Business Units',
    partners: 'Partners',
    business: 'Business',
    partner: 'Partner',
    link: 'link',
    exploreNetwork: 'Explore network',
    aboutGroup: 'About group',
    peoplePageTitle: 'The people shaping how Rinz Group moves.',
    peoplePageSubtitle:
      'A closer look at the leadership layer that coordinates brand direction, growth, and operational alignment across the group.',
    newsPageTitle: 'Updates, launches, and company notes from the Rinz Group ecosystem.',
    newsPageSubtitle: '',
    aboutPageTitle: 'About',
    showLess: 'Show less',
    readMore: 'Read more',
    mission: 'Mission',
    vision: 'Vision',
    operatingPillars: 'Operating pillars',
    groupSnapshot: 'Group snapshot',
    bio: 'Bio',
    contribution: 'Contribution',
    relatedArticles: 'Related articles',
    articleNotFound: 'Article not found.',
    backToNews: 'Back to news',
    returnHome: 'Return home',
    returnToHub: 'Return to hub',
    subdomainNotFound: 'Subdomain not found.',
    pageNotFound: 'Page not found.',
    pageNotFoundDescription: 'The page you are looking for does not exist on the main Rinz Group site.',
    businessPageNotFound: 'The requested business page does not exist yet.',
    noMatchingSlug: 'No business unit or partner matched the slug "{slug}" from the portfolio API.',
    pageEmpty: 'This page is empty. Add your first block from the builder.',
    addFirstBlock: 'Add first block',
    name: 'Name',
    email: 'Email',
    companyLabel: 'Company',
    message: 'Message',
    sendInquiry: 'Send inquiry',
    messageSent: 'Message sent successfully.',
    messageFailed: 'Failed to send your message.',
    phone: 'Phone',
    footerIntro:
      'Rinz Group is a company ecosystem that brings together business units and strategic partners with a focus on brand direction, execution, and disciplined growth.',
    footerContact: 'Contact',
    footerRights: 'All rights reserved.',
    socialLinks: 'Social links',
    languageLabel: 'Language',
    indonesian: 'ID',
    english: 'EN',
    noEntriesAvailable: 'No entries available in this section yet.',
    redirecting: 'Redirecting',
    openingProject: 'Opening {name} project...',
    dataError: 'Data error',
    hub: 'Hub',
    footer: 'Footer',
    connectedCoverage: 'Coverage footprint',
    provinceCoverage: 'Covered provinces',
    activeProvince: 'Active province',
    activeProvinces: 'Active provinces',
    cityCoverage: 'Cities/regencies',
    citiesCoverage: 'Cities/regencies',
    connectedCities: 'Connected cities/regencies',
    connectedCity: 'Connected city/regency',
    tapProvincePrompt: 'Select a province to see the cities and regencies already connected.',
    hoverProvincePrompt: 'Hover or select a province to inspect the current coverage.',
    noCoverageCities: 'No city or regency details have been listed for this province yet.',
    coveragePlanned: 'Planned coverage',
    selectedProvinceLabel: 'Selected province',
    inactiveCoverage: 'Inactive',
    mapLegendTitle: 'Legend',
    resetMap: 'Reset map',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    dragMapPrompt: 'Drag or pinch the map to inspect other areas.',
  },
}

export function getUiText(locale: Locale) {
  return dictionary[locale] ?? dictionary.id
}

export function formatUiText(text: string, params: Record<string, string>) {
  return Object.entries(params).reduce(
    (result, [key, value]) => result.replaceAll(`{${key}}`, value),
    text,
  )
}
