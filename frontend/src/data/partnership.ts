import type { PartnershipTier } from '../types/partnership'

export const mockPartnershipTiers: PartnershipTier[] = [
  {
    id: 'tier-umkm',
    level: 'UMKM',
    title: 'UMKM Partnership',
    description: 'Solusi digital esensial untuk bisnis skala menengah dan kecil agar dapat tampil profesional dan menjangkau lebih banyak pelanggan.',
    requirements: [
      'Bisnis sudah berjalan minimal 6 bulan',
      'Memiliki produk atau jasa yang jelas',
      'Berkomitmen untuk bertransformasi ke digital',
    ],
    benefits: [
      'Pembuatan Website Profil Profesional',
      'Setup & Optimasi Google Business',
      'Dukungan Teknis Dasar',
    ],
    cta_label: 'Mulai Transformasi',
  },
  {
    id: 'tier-network',
    level: 'NETWORK',
    title: 'Network & Franchise',
    description: 'Sistem operasional dan digital terintegrasi untuk bisnis dengan banyak cabang, agen, atau model franchise.',
    requirements: [
      'Memiliki minimal 3 cabang/mitra',
      'Model bisnis terbukti dan siap direplikasi',
      'Kebutuhan sistem pendataan terpusat',
    ],
    benefits: [
      'Pembuatan Sistem Manajemen Cabang/Agen',
      'Integrasi Pemasaran Digital Lanjutan',
      'Analitik dan Pelaporan Performa Jaringan',
      'Dukungan Tim Dedicated',
    ],
    cta_label: 'Perluas Jaringan',
  },
  {
    id: 'tier-enterprise',
    level: 'ENTERPRISE',
    title: 'Enterprise Solutions',
    description: 'Arsitektur teknologi kompleks, pengembangan aplikasi kustom, dan solusi infrastruktur untuk perusahaan berskala besar.',
    requirements: [
      'Kebutuhan integrasi dengan sistem legacy',
      'Skala operasi nasional/internasional',
      'Keamanan dan kepatuhan data tingkat tinggi',
    ],
    benefits: [
      'Pengembangan Aplikasi / ERP Kustom',
      'Konsultasi Arsitektur Teknologi Tingkat Tinggi',
      'Dukungan SLA 24/7 dengan Account Manager',
      'Infrastruktur Cloud yang Scalable',
    ],
    cta_label: 'Jadwalkan Konsultasi',
  },
]
