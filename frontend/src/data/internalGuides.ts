// Auto-generated from Rinz Group handbook source. Do not edit manually.
export type CoordinationDirection = 'out' | 'in' | 'both'

export interface CoordinationItem {
  who: string
  what: string
  direction: CoordinationDirection
}

export interface RoleGuide {
  slug: string
  title: string
  name: string
  unit: string
  division: string
  reportsTo: string
  tujuan: string
  tugasHarian: string[]
  otonom: string[]
  batas: string[]
  koordinasi: CoordinationItem[]
  kpi: string[]
  pdfUrl: string
  markdown: string
}

export const MASTER_GUIDE = {
  slug: 'master-struktur-rinz-group',
  title: 'Dokumen Induk: Peta Struktur & Desentralisasi Rinz Group',
  subtitle: 'Panduan lengkap seluruh divisi, jalur koordinasi, posisi kosong, dan aturan main holding.',
  pdfUrl: '/guides/pdf/handbook-jabatan-rinz-group-v2.pdf',
  markdown: "# Handbook Jabatan & Aturan Main Rinz Group\n**Versi Bahasa Santai (Panduan Desentralisasi)**\n\nDokumen ini dibuat supaya semua orang di **Rinz Group** tahu persis:\n1. **Kerjaan utamanya apa**,\n2. **Hal apa yang boleh diputuskan sendiri tanpa nunggu izin**, dan\n3. **Hal apa yang wajib tanya/izin dulu ke atasan atau bagian lain**.\n\nTujuannya simpel: biar kita tidak saling tunggu, tidak saling lempar kerjaan, dan tidak bingung harus ngapain setiap minggu.\n\n---\n\n## Gambaran Singkat Unit di Rinz Group\n* **KitaAtur:** Aplikasi / software untuk bantu atur kerja atau bisnis.\n* **DesainKita:** Jasa desain brand, visual, dan website.\n* **GameKita:** Unit yang mengurus proyek game.\n* **KitaKupas:** Media / blog berita yang membahas soal UMKM.\n* **RG3C:** Komunitas kreatif yang menghubungkan orang-orang di media, teknologi, dan desain.\n\n---\n\n## 1. Laksmana Ibrahim Rino — Direktur Umum / CEO\n*(Catatan: saat ini juga masih merangkap sebagai Developer)*\n\n* **Tugas Utama (Bahasa Simpel):**\n  Jadi \"nahkoda\" utama Rinz Group. Tugasnya menentukan arah besar grup mau dibawa ke mana, unit mana yang lagi diprioritaskan, cari kerja sama/partner besar dari luar, dan memastikan semua pimpinan unit punya alat & ruang untuk kerja.\n  *(Khusus saat lagi ngoding sebagai Developer: posisinya adalah pembuat aplikasi buat tim, bukan penentu fitur sendirian).*\n* **Boleh Putuskan Sendiri:**\n  * Buka atau tutup unit bisnis baru.\n  * Ganti atau tunjuk pimpinan unit/divisi.\n  * Negosiasi dan tanda tangan kerja sama besar yang bawa nama Rinz Group.\n* **Harus Koordinasi / Tahan Diri:**\n  * Soal keluar uang / kontrak besar: wajib cek itungan dulu ke **CFO**.\n  * Soal janji deadline proyek besar ke partner: wajib cek kesiapan tim dulu ke **COO**.\n  * **Pantangan:** Jangan langsung menyuruh staf/anak buah di bawah unit tanpa lewat pimpinan unitnya, dan jangan langsung menentukan fitur aplikasi sendirian tanpa *planning* bareng **Head of KitaAtur**.\n\n---\n\n## 2. Alif Kay Anson — Chief of Staff\n* **Tugas Utama (Bahasa Simpel):**\n  Jadi \"tangan kanan\" CEO untuk memastikan rencana yang sudah disepakati benar-benar jalan. Kalau CEO punya banyak agenda atau ada dua divisi yang kurang nyambung, Chief of Staff yang bantu merapikan komunikasinya dan ngecek target mingguan.\n* **Boleh Putuskan Sendiri:**\n  * Mengatur jadwal rapat pimpinan dan agenda CEO.\n  * Menagih laporan progres ke tiap divisi/unit kalau ada yang telat.\n  * Menengahi masalah koordinasi antar-divisi biar tidak macet.\n* **Harus Tanya / Izin Dulu:**\n  * Tidak boleh mengubah arah bisnis unit, meloloskan pengeluaran uang, atau memecat/merekrut orang tanpa persetujuan **CEO** atau pimpinan unit terkait.\n\n---\n\n## 3. Iqbal Khoirul Huda — Chief Operating Officer (COO)\n* **Tugas Utama (Bahasa Simpel):**\n  Jadi \"penggerak mesin operasional\" Rinz Group di level induk—**bukan bos harian di atas Head of Unit**, melainkan rekan kerja yang memastikan semua unit bisa jalan mulus tanpa tabrakan. Tugas spesifiknya ada 4:\n  1. Memimpin langsung operasional komunitas **RG3C** dan kerja sama komunitas/event kreatif.\n  2. Bikin aturan main & alur kerja (SOP) yang simpel biar kerja antar-unit rapi (misal alur serah-terima proyek atau standar kualitas visual grup).\n  3. Mengatur \"pinjam-pakai\" tenaga/aset antar-unit kalau ada satu unit yang lagi penuh banget kerjaannya.\n  4. Jadi \"pemadam kebakaran\" operasional—turun membantu kalau ada unit yang *delivery*-nya macet atau keteteran, serta memimpin rapat evaluasi mingguan.\n* **Boleh Putuskan Sendiri:**\n  * Menetapkan dan memperbarui SOP operasional standar lintas-unit.\n  * Mengatur penuh jalannya program, jadwal, dan kolaborasi komunitas **RG3C** (selama tidak pakai kontrak legal besar).\n  * Menggeser/membantu alokasi tenaga bersama saat ada proyek mendesak antar-unit.\n  * Meminta perbaikan kalau ada hasil kerja unit yang kualitas visual/layanan publiknya di bawah standar grup.\n* **Harus Tanya / Izin Dulu (Batas Keputusan):**\n  * **Tidak ikut campur** menentukan fitur aplikasi KitaAtur, topik berita KitaKupas, atau pembagian tugas harian DesainKita (itu hak penuh masing-masing Head of Unit).\n  * Kalau ada pengeluaran uang di luar anggaran rutin operasional & RG3C: wajib izin **CFO**.\n  * Kalau mau ubah brand utama atau kampanye besar: koordinasi ke **CMO**.\n  * Kalau ada kerja sama besar bawa nama Rinz Group: wajib naik ke **CEO**.\n\n---\n\n## 4. Valen Lintang W. — Chief Financial Officer (CFO)\n* **Tugas Utama (Bahasa Simpel):**\n  Jadi \"bendahara sekaligus penjaga kas\" Rinz Group. Bukan cuma mencatat uang keluar-masuk, tapi memastikan uang grup cukup, setiap unit tahu batas belanjanya, dan tidak ada proyek yang bikin rugi.\n* **Boleh Putuskan Sendiri:**\n  * Menetapkan batas anggaran belanja per bulan untuk tiap unit dan tim marketing.\n  * **Menolak atau menahan pengeluaran** (langganan aplikasi, iklan, beli aset, bayar vendor) kalau uang kas tidak aman atau tidak jelas untungnya.\n  * Mengatur standar harga jual dan pembagian hasil supaya tetap untung.\n* **Harus Tanya / Izin Dulu:**\n  * Tidak ikut menentukan fitur aplikasi, isi berita, atau desain konten (itu urusan unit & CMO).\n  * Kalau mau ambil pinjaman besar, investasi besar, atau bagi hasil perusahaan: wajib persetujuan **CEO**.\n\n---\n\n## 5. Ahmad Sulthan Fariz — Chief Marketing Officer (CMO)\n* **Tugas Utama (Bahasa Simpel):**\n  Jadi \"kepala promosi dan penjualan\". Tugasnya memikirkan gimana caranya orang tahu Rinz Group dan unit-unitnya (KitaAtur, DesainKita, KitaKupas), lalu bikin mereka tertarik pakai atau beli. CMO juga memimpin langsung tim marketing dan media sosial.\n* **Boleh Putuskan Sendiri:**\n  * Menentukan gaya bahasa, pesan promosi, dan jadwal kampanye bulanan.\n  * Mengatur pembagian tugas untuk **Head of Social Media** dan **Marketing Staff**.\n  * Mengatur pemakaian anggaran iklan/promosi (selama masih di dalam batas yang dikasih CFO).\n* **Harus Tanya / Izin Dulu:**\n  * Kalau butuh tambahan dana iklan di luar jatah bulanan: wajib izin **CFO**.\n  * Kalau mau ubah konsep produk atau harga jual unit: harus sepakat dulu dengan **Head of Unit** terkait dan **CFO**.\n\n---\n\n## 6. Rafael Baron Parsaroan Marpaung — Chief Strategist Operation (CSO)\n*(Catatan status: posisi ini sedang dievaluasi/dibekukan sementara karena tidak aktif 2 bulan. Panduan di bawah berlaku hanya jika diaktifkan kembali dengan target jelas).*\n\n* **Tugas Utama (Bahasa Simpel):**\n  Jadi \"perancang strategi\" untuk cari cara baru biar kerjaan grup makin cepat, hemat, atau bisa buka peluang usaha baru.\n* **Boleh Putuskan Sendiri:**\n  * Melakukan riset pasar, riset kompetitor, dan menyusun usulan rencana kerja baru untuk dibahas di rapat pimpinan.\n* **Harus Tanya / Izin Dulu:**\n  * Tidak boleh langsung memerintah tim di unit untuk menjalankan idenya sebelum disetujui **CEO** dan **COO**.\n  * Tidak boleh mengeluarkan uang atau bikin janji dengan pihak luar.\n\n---\n\n## 7. Dirgarin Nael — Head of KitaAtur\n* **Tugas Utama (Bahasa Simpel):**\n  Jadi \"bos kecil\" atau pemilik penuh unit aplikasi **KitaAtur**. Tugasnya memikirkan aplikasi ini mau dibikin kayak gimana ke depannya, fitur apa yang paling dibutuhkan pengguna, ikut memimpin rapat *planning* aplikasi bareng developer, dan memastikan penggunanya makin banyak.\n* **Boleh Putuskan Sendiri:**\n  * Menentukan urutan fitur apa yang harus dibuat duluan oleh developer dan kapan aplikasi rilis/update.\n  * Mengatur kerja tim internal di unit KitaAtur.\n  * Menggunakan anggaran operasional kecil milik unit KitaAtur (sesuai batas dari CFO).\n* **Harus Tanya / Izin Dulu:**\n  * Kalau mau ubah harga langganan/monetisasi aplikasi: koordinasi dengan **CFO**.\n  * Kalau mau ganti logo/nama besar KitaAtur: koordinasi dengan **CMO** & **COO**.\n  * Kalau ada kerja sama perusahaan besar atau kontrak hukum: wajib naik ke **CEO**.\n\n---\n\n## 8. M. Nazriel — Head of KitaKupas\n* **Tugas Utama (Bahasa Simpel):**\n  Jadi \"pemimpin redaksi sekaligus kepala unit\" media **KitaKupas** (blog/berita tentang UMKM). Tugasnya menentukan topik berita/artikel apa yang dibahas setiap minggu, menjaga kualitas tulisan supaya enak dibaca pelaku UMKM, mengatur jadwal tayang, dan memperbesar jumlah pembaca.\n* **Boleh Putuskan Sendiri:**\n  * Menentukan topik liputan, sudut pandang berita UMKM, dan jadwal terbit artikel.\n  * Mengatur penulis/kontributor, alur editing di KitaKupas, dan mengajukan kebutuhan update web ke **Developer**.\n  * Mengatur kolaborasi liputan atau wawancara dengan narasumber/pelaku UMKM.\n* **Harus Tanya / Izin Dulu:**\n  * Kalau mau terima sponsor berbayar atau kerja sama komersial besar: koordinasi dengan **CFO** (soal harga/bagi hasil) dan **CMO** (soal standar brand).\n  * Kalau butuh biaya operasional di luar jatah rutin: izin ke **CFO**.\n\n---\n\n## 9. Agil Daffa Aryasatya — Head Of Social Media\n* **Tugas Utama (Bahasa Simpel):**\n  Jadi \"penguasa akun media sosial\" (Instagram, TikTok, dll., terutama untuk KitaAtur dan grup). Tugasnya bikin kalender konten, menentukan tren apa yang lagi ramai, membalas komentar/DM, dan bikin akun sosmed terus tumbuh tanpa harus selalu pakai iklan berbayar.\n* **Boleh Putuskan Sendiri:**\n  * Menentukan format konten (Reels, TikTok, Carousel), *caption*, jam posting, dan gaya balas komentar sehari-hari.\n  * Uji coba konten baru mengikuti tren yang relevan.\n* **Harus Tanya / Izin Dulu:**\n  * Kalau mau pasang iklan berbayar (*ads*/boost post): wajib izin **CMO** dan **CFO**.\n  * Kalau ada komentar krisis, komplain serius, atau pengumuman resmi perusahaan: wajib tanya **CMO** atau **CEO** dulu sebelum membalas/posting.\n\n---\n\n## 10. M. Dafa Ali — Marketing Staff\n* **Tugas Utama (Bahasa Simpel):**\n  Jadi \"eksekutor kampanye\" di bawah arahan CMO. Tugasnya menjalankan rencana promosi yang sudah dibuat—mulai dari menyiapkan materi promosi, mendistribusikan konten/kampanye ke berbagai kanal, mencatat data hasil promosi, dan membantu kebutuhan eksekusi pemasaran.\n* **Boleh Putuskan Sendiri:**\n  * Menentukan cara eksekusi teknis materi promosi harian selama masih sesuai arahan/brief dari CMO.\n  * Menyusun laporan angka performa kampanye mingguan.\n* **Harus Tanya / Izin Dulu:**\n  * Tidak boleh mengubah pesan utama promosi, janji ke calon pembeli, atau mengeluarkan uang sendiri tanpa izin **CMO** / **CFO**.\n\n---\n\n## 11. Fabian Indra Mahreza — Marketing Staff & Pandu User KitaAtur\n* **Tugas Utama (Bahasa Simpel):**\n  Punya dua tugas yang saling nyambung: di tim **Marketing** (di bawah CMO) membantu produksi & sebar materi promosi serta *follow-up* calon pengguna; dan di unit **KitaAtur** (koordinasi ke Dirgarin) menjadi **Customer Support & Pandu User**—membantu pengguna baru cara pakai aplikasi dan menjawab kendala harian mereka.\n* **Boleh Putuskan Sendiri:**\n  * Mengatur cara *follow-up* pesan calon pengguna, jadwal distribusi materi promosi, dan cara memandu/menjawab pertanyaan teknis dasar pengguna KitaAtur sehari-hari.\n* **Harus Tanya / Izin Dulu:**\n  * Tidak boleh kasih diskon khusus, janji harga, atau kesepakatan sponsor tanpa persetujuan **CMO** dan **CFO**.\n  * Kalau ada bug aplikasi atau permintaan fitur baru dari user KitaAtur: teruskan ke **Head of KitaAtur (Dirgarin)**, bukan janji langsung ke user.\n\n---\n\n## 12. Kirani — Head of DesainKita Studio\n* **Tugas Utama (Bahasa Simpel):**\n  Jadi \"kepala studio\" atau pemimpin unit kreatif **DesainKita Studio** (desain grafis, foto/video, motion, dan website). Tugasnya memimpin tim produksi, menjaga kualitas hasil karya, mengatur alur proyek klien bareng **Keinara (Client Admin)**, dan memastikan semua proyek selesai tepat waktu.\n* **Boleh Putuskan Sendiri:**\n  * Mengatur pembagian tugas proyek klien ke tim produksi (**Adnan, M. Daffa, Devano, Aqil, Iqbal**), jadwal revisi, dan standar kualitas desain/video sebelum dikirim ke klien.\n  * Mengambil proyek klien reguler sesuai daftar harga yang sudah disepakati, serta mengajukan kebutuhan update web studio ke **Developer**.\n* **Harus Tanya / Izin Dulu:**\n  * Kalau mau kasih diskon besar, harga khusus, atau beli aset/alat studio mahal: wajib izin **CFO**.\n  * Kalau kapasitas tim penuh atau ada proyek besar lintas-unit: koordinasi ke **COO** (Iqbal).\n  * Kalau ada kerja sama besar bawa nama Rinz Group: wajib naik ke **CEO**.\n\n### Tim Operasional & Produksi DesainKita Studio (Di bawah Kirani)\n* **Keinara — Secretary, Client Administrator & Second Admin:**\n  * *Tugas:* Mengurus chat/administrasi klien, pencatatan brief proyek, jadwal pemotretan/syuting, penagihan invoice klien (koordinasi ke **CFO**), dan arsip dokumen studio.\n  * *Boleh putuskan sendiri:* Pengaturan jadwal rapat/meeting klien, follow-up pembayaran rutin, dan penerimaan brief awal. *Izin dulu:* Diskon harga (ke **Kirani/CFO**).\n* **Iqbal — Co-founder, Foto/Videografer & Video Editor:**\n  * *Tugas:* Selain menjabat sebagai **COO** di level Rinz Group, di DesainKita berperan sebagai Co-founder dan tim produksi Foto/Video & Editing untuk proyek klien.\n* **Adnan & M. Daffa (Dafa) — Fotografer:**\n  * *Tugas:* Eksekusi pemotretan proyek klien & kebutuhan visual studio sesuai brief dari **Kirani**.\n  * *Boleh putuskan sendiri:* Pengaturan teknis kamera, pencahayaan, dan sudut pengambilan foto di lokasi. *Izin dulu:* Perubahan konsep besar klien atau sewa alat berbayar (ke **Kirani/CFO**).\n* **Devano — Foto/Videografer & Video Editor:**\n  * *Tugas:* Pengambilan foto/video dan editing video proyek klien sesuai brief dan deadline dari **Kirani**.\n* **Aqil — Motion Designer, Graphic Designer & Video Editor:**\n  * *Tugas:* Pengerjaan animasi/motion graphics, desain grafis, dan editing video proyek klien di bawah arahan **Kirani**.\n* **Agil — Social Media Manager (Shared Unit):**\n  * *Tugas:* Mengelola akun media sosial unit termasuk **DesainKita Studio** (publikasi portofolio, konten harian, dan interaksi audiens) dengan koordinasi ke **Kirani** & **CMO**.\n\n---\n\n## Peta & Jalur Koordinasi Rinz Group\n\nBiar tidak bingung harus ngobrol, izin, atau lapor ke siapa, pakai jalur koordinasi ini:\n\n```mermaid\nflowchart TD\n    CEO[\"CEO / Direktur Umum<br/>Laksmana Ibrahim Rino<br/>(Arah Besar & Kerja Sama Holding)\"]\n    COS[\"Chief of Staff<br/>Alif Kay Anson<br/>(Sinkronisasi & Pengawal Jadwal CEO)\"]\n\n    CEO <--> COS\n\n    CEO --> CFO[\"CFO — Valen Lintang W.<br/>(Izin Uang, Harga & Kas)\"]\n    CEO --> COO[\"COO — Iqbal Khoirul H.<br/>(Operasional Induk, SOP & RG3C)\"]\n    CEO --> CMO[\"CMO — Ahmad Sulthan F.<br/>(Promosi, Brand & Akuisisi)\"]\n    CEO -.-> CSO[\"CSO — Rafael Baron<br/>(Status: Evaluasi / Beku Sementara)\"]\n\n    CEO --> KA[\"Head of KitaAtur<br/>Dirgarin Nael<br/>(Aplikasi / SaaS)\"]\n    CEO --> KK[\"Head of KitaKupas<br/>M. Nazriel<br/>(Media / Blog UMKM)\"]\n    CEO --> DK[\"Head of DesainKita Studio<br/>Kirani<br/>(Jasa Desain & Website)\"]\n\n    COO -.->|SOP, Kualitas & Bantu Macet| KA\n    COO -.->|SOP, Kualitas & Bantu Macet| KK\n    COO -.->|SOP, Kualitas & Bantu Macet| DK\n\n    CMO --> AGIL[\"Head of Social Media<br/>Agil Daffa Aryasatya\"]\n    CMO --> DAFA[\"Marketing Staff<br/>M. Dafa Ali\"]\n    CMO --> FABIAN[\"Marketing Staff & Pandu User<br/>Fabian Indra Mahreza\"]\n\n    KA -.->|Request Fitur / Estimasi Teknis| DEV[\"Developer (sementara CEO)\"]\n    KA -.->|Pandu User & Support| FABIAN\n    KK -.->|Request Update Web| DEV\n    DK -.->|Request Update Web| DEV\n    KA -.->|Izin Uang / Harga| CFO\n    KK -.->|Izin Uang / Sponsor| CFO\n    DK -.->|Izin Harga / Biaya Aset| CFO\n    KA -.->|Kampanye & Sosmed| CMO\n    KK -.->|Kampanye & Sosmed| CMO\n    DK -.->|Kampanye & Portofolio| CMO\n```\n\n**Keterangan Garis Diagram:**\n* **Garis Lurus Dua Arah (`<-->`):** Koordinasi langsung & sinkronisasi harian dua arah (CEO ↔ Chief of Staff).\n* **Garis Lurus Satu Arah (`-->`):** Jalur komando, pelaporan utama, dan wewenang langsung (atasan ke divisi/tim yang dipimpinnya).\n* **Garis Putus-Putus (`-.->`):** Jalur koordinasi lintas-bagian (minta eksekusi teknis ke Developer, izin uang/harga ke CFO, koordinasi promosi ke CMO) atau status jabatan yang sedang dibekukan sementara (CSO).\n\n### Ringkasan Jalur Cepat (Siapa Menghubungi Siapa)\n* **Urusan Uang, Harga, & Izin Belanja** → langsung ke **CFO (Valen)**.\n* **Urusan Kerjaan Harian Lintas-Unit, SOP, & Komunitas RG3C** → langsung ke **COO (Iqbal)**.\n* **Urusan Promosi, Konten, Iklan, & Target User Baru** → langsung ke **CMO (Ahmad Sulthan)**.\n* **Urusan Fitur Aplikasi / Update Web Unit (KitaAtur, KitaKupas, DesainKita)** → **Head of Unit** masing-masing tentukan kebutuhan & prioritasnya, lalu koordinasi teknis ke **Developer**.\n* **Urusan Topik Berita & Jadwal Tayang KitaKupas** → langsung di **Head of KitaKupas (M. Nazriel)**.\n* **Urusan Proyek Klien & Desain di DesainKita Studio** → langsung di **Head of DesainKita Studio (Kirani)** (koordinasi kapasitas tim ke **COO**).\n* **Urusan Kerja Sama Besar (Level Rinz Group)** → masuk ke **CEO (Rino)** → cek cepat ke **CFO & COO** → setelah *deal*, eksekusi diserahkan ke **COO / Head of Unit**.\n\n---\n\n## Peta Struktur per Divisi & Posisi Kosong\n\nBerikut pembagian kotak per divisi beserta posisi yang **masih kosong / perlu diisi**:\n\n```mermaid\nflowchart TB\n    subgraph HOLD[\"1. DIVISI HOLDING & PIMPINAN INTI\"]\n        H1[\"CEO: Laksmana Ibrahim Rino\"]\n        H2[\"Chief of Staff: Alif Kay Anson\"]\n        H3[\"COO: Iqbal Khoirul Huda\"]\n        H4[\"CFO: Valen Lintang W.\"]\n        H5[\"CMO: Ahmad Sulthan Fariz\"]\n        H6[\"CSO: Rafael Baron (Evaluasi/Beku)\"]\n    end\n\n    subgraph TECH[\"2. DIVISI TEKNOLOGI / DEV (SHARED)\"]\n        T1[\"Lead Dev: Masih dirangkap CEO ⚠️\"]\n        T2[\"[KOSONG] Fullstack / Web Developer (PRIORITAS 1)\"]\n        T3[\"[KOSONG] QA Tester / Tech Support\"]\n    end\n\n    subgraph MKT[\"3. DIVISI MARKETING & SOSMED\"]\n        M1[\"Lead: CMO (Ahmad Sulthan Fariz)\"]\n        M2[\"Head of Social Media: Agil Daffa\"]\n        M3[\"Marketing Staff: M. Dafa Ali & Fabian\"]\n        M4[\"[KOSONG] Video Creator / Ads Specialist (Opsional)\"]\n    end\n\n    subgraph KA[\"4. UNIT KITAATUR (APLIKASI / SAAS)\"]\n        KA1[\"Head of Unit: Dirgarin Nael\"]\n        KA2[\"Customer Support & Pandu User: Fabian Indra M. (Shared)\"]\n    end\n\n    subgraph KK[\"5. UNIT KITAKUPAS (MEDIA / BLOG UMKM)\"]\n        KK1[\"Head of Unit: M. Nazriel\"]\n        KK2[\"[KOSONG] Penulis / Kontributor UMKM (PRIORITAS 2)\"]\n        KK3[\"[KOSONG] Editor / SEO Konten\"]\n    end\n\n    subgraph DK[\"6. UNIT DESAINKITA STUDIO (TIM LENGKAP)\"]\n        DK1[\"Head & Graphic Designer: Kirani\"]\n        DK2[\"Secretary & Client Admin: Keinara\"]\n        DK3[\"Produksi: Iqbal (Co-founder), Adnan, M. Daffa, Devano, Aqil\"]\n        DK4[\"Sosmed: Agil (Shared) | Web: Divisi Tech (Shared)\"]\n    end\n\n    subgraph GK[\"7. GAMEKITA & KOMUNITAS RG3C\"]\n        GK1[\"RG3C Lead: COO (Iqbal Khoirul Huda)\"]\n        GK2[\"[KOSONG] Community Coordinator RG3C\"]\n        GK3[\"[KOSONG TOTAL] Head & Tim GameKita (Tunda/Bekukan Dulu)\"]\n    end\n\n    HOLD --> TECH\n    HOLD --> MKT\n    HOLD --> KA\n    HOLD --> KK\n    HOLD --> DK\n    HOLD -.-> GK\n```\n\n### Prioritas Pengisian Posisi Kosong\n1. **Prioritas 1 (Paling Mendesak):** **Fullstack / Web Developer** — supaya CEO bisa berhenti ngoding harian dan fokus ekspansi (mengawal KitaAtur, web KitaKupas, & web DesainKita).\n2. **Prioritas 2 (Biar Unit Produktif):** **Penulis/Kontributor KitaKupas** (bisa mulai dengan sistem *freelance/per-artikel* supaya kas aman).\n3. **Prioritas 3 (Saat Traffic/User Naik):** **Community Coordinator RG3C** & **QA Tester Divisi Tech**.\n4. **Sebaiknya Ditunda:** **GameKita** (belum ada pimpinan maupun tim; fokuskan tenaga ke KitaAtur, KitaKupas, dan DesainKita dulu).\n\n---\n\n## 3 Aturan Tambahan Biar Makin Jelas\n\n1. **Kalau CEO Punya Ide Dadakan:**\n   CEO taruh idenya di **Bank Ide** atau kirim sebagai usulan (*\"Menurut kamu ini cocok enggak?\"*), bukan perintah langsung hari itu juga. Pemilik jabatan yang berhak bilang cocok, ditunda, atau ditolak dengan alasan jelas.\n2. **Kalau Ada Kerja Sama Besar (Level Rinz Group):**\n   CEO yang negosiasi di depan, lalu cek cepat ke **CFO** (untung/ruginya aman?) dan **COO** (tim sanggup kerjain?). Setelah *deal*, eksekusi hariannya diserahkan ke **COO** atau **Head of Unit**.\n3. **Laporan Mingguan Cukup 30 Menit (4 Angka Saja):**\n   * **CFO:** Uang masuk, uang keluar, sisa kas minggu ini.\n   * **CMO:** Berapa banyak orang baru yang tertarik / daftar minggu ini.\n   * **COO:** Proyek apa yang selesai, proyek apa yang macet.\n   * **Head of KitaAtur, KitaKupas & DesainKita:** Fitur, artikel, atau proyek klien yang selesai/tayang minggu ini.\n",
} as const

export const ROLE_GUIDES: RoleGuide[] = [
  {
    "slug": "01-ceo-laksmana-ibrahim-rino",
    "title": "Direktur Umum / CEO (+ Developer Sementara)",
    "name": "Laksmana Ibrahim Rino",
    "unit": "Holding — Rinz Group",
    "division": "Holding",
    "reportsTo": "Pemegang Saham / Musyawarah Pimpinan",
    "tujuan": "Menjadi nahkoda utama Rinz Group: menentukan arah besar grup, menjaga agar setiap unit bisnis bisa jalan mandiri tanpa bergantung terus pada CEO, dan membuka kerja sama besar tingkat holding.",
    "tugasHarian": [
      "Menentukan prioritas besar grup (unit mana yang sedang didorong untuk ekspansi).",
      "Membuka pintu dan bernegosiasi untuk kerja sama besar tingkat holding (lintas-unit atau kontrak resmi).",
      "Mengawal pimpinan inti (COO, CFO, CMO, Chief of Staff) dan para Head of Unit agar target mingguan berjalan.",
      "Menahan diri dari eksekusi harian divisi lain; hanya menyumbang ide lewat Bank Ide / usulan diskusi.",
      "Saat memakai topi Developer sementara: mengerjakan fitur/update web sesuai hasil planning bersama Head of Unit (KitaAtur, KitaKupas, DesainKita)."
    ],
    "otonom": [
      "Membuka, membekukan, atau menutup unit bisnis baru.",
      "Menunjuk, mengevaluasi, atau mengganti C-Suite dan Head of Unit.",
      "Menandatangani kerja sama/MoU besar tingkat holding (setelah cek cepat ke CFO & COO).",
      "Memberikan masukan teknis (estimasi waktu/kesulitan) saat berperan sebagai Developer."
    ],
    "batas": [
      "Keluar uang atau komitmen biaya/bagi hasil baru: wajib cek hitungan kas & margin dulu ke CFO (Valen).",
      "Janji deadline proyek besar ke mitra luar: wajib cek kapasitas tim dulu ke COO (Iqbal).",
      "Pantangan: Jangan langsung memberi perintah kerja harian ke staf di bawah unit tanpa lewat Head of Unit/CMO/COO.",
      "Pantangan sebagai Developer: Jangan menentukan fitur aplikasi sendirian tanpa rapat planning bersama Head of KitaAtur (Dirgarin)."
    ],
    "koordinasi": [
      {
        "who": "Alif Kay Anson (Chief of Staff)",
        "what": "Sinkronisasi agenda harian & bereskan hambatan antar-divisi.",
        "direction": "both"
      },
      {
        "who": "Valen Lintang W. (CFO)",
        "what": "Cek kelayakan kas, margin, & persetujuan kontrak besar.",
        "direction": "both"
      },
      {
        "who": "Iqbal Khoirul Huda (COO)",
        "what": "Cek kapasitas tim saat deal besar & pantau operasional.",
        "direction": "both"
      },
      {
        "who": "Ahmad Sulthan Fariz (CMO)",
        "what": "Penyelarasan arah brand Rinz Group & target akuisisi.",
        "direction": "both"
      },
      {
        "who": "Dirgarin Nael (Head of KitaAtur)",
        "what": "Terima laporan mingguan unit & request fitur aplikasi.",
        "direction": "in"
      },
      {
        "who": "M. Nazriel (Head of KitaKupas)",
        "what": "Terima laporan mingguan unit & request update web.",
        "direction": "in"
      },
      {
        "who": "Kirani (Head of DesainKita)",
        "what": "Terima laporan mingguan unit & request update web.",
        "direction": "in"
      }
    ],
    "kpi": [
      "Semua C-Suite & Head of Unit jalan dengan target jelas tanpa harus dituntun harian oleh CEO.",
      "Minimal 1–2 peluang kemitraan strategis holding yang sehat secara kas (disetujui CFO) & kapasitas (disetujui COO).",
      "Proses serah terima peran coding harian ke Developer baru berjalan sesuai rencana."
    ],
    "pdfUrl": "/guides/pdf/01-ceo-laksmana-ibrahim-rino.pdf",
    "markdown": "# Handbook Jabatan: Direktur Umum / CEO (+ Developer Sementara)\n**Pemegang Jabatan:** Laksmana Ibrahim Rino  \n**Divisi / Unit:** Holding — Rinz Group  \n**Melapor / Koordinasi Utama ke:** Pemegang Saham / Musyawarah Pimpinan\n\n---\n\n## 1. Tujuan Jabatan (Kenapa Posisi Ini Ada)\nMenjadi nahkoda utama Rinz Group: menentukan arah besar grup, menjaga agar setiap unit bisnis bisa jalan mandiri tanpa bergantung terus pada CEO, dan membuka kerja sama besar tingkat holding.\n\n## 2. Tugas & Tanggung Jawab Utama\n- Menentukan prioritas besar grup (unit mana yang sedang didorong untuk ekspansi).\n- Membuka pintu dan bernegosiasi untuk kerja sama besar tingkat holding (lintas-unit atau kontrak resmi).\n- Mengawal pimpinan inti (COO, CFO, CMO, Chief of Staff) dan para Head of Unit agar target mingguan berjalan.\n- Menahan diri dari eksekusi harian divisi lain; hanya menyumbang ide lewat Bank Ide / usulan diskusi.\n- Saat memakai topi Developer sementara: mengerjakan fitur/update web sesuai hasil planning bersama Head of Unit (KitaAtur, KitaKupas, DesainKita).\n\n## 3. Boleh Putuskan Sendiri (Wewenang Otonom)\n- Membuka, membekukan, atau menutup unit bisnis baru.\n- Menunjuk, mengevaluasi, atau mengganti C-Suite dan Head of Unit.\n- Menandatangani kerja sama/MoU besar tingkat holding (setelah cek cepat ke CFO & COO).\n- Memberikan masukan teknis (estimasi waktu/kesulitan) saat berperan sebagai Developer.\n\n## 4. Batas Keputusan (Harus Tanya / Izin Dulu)\n- Keluar uang atau komitmen biaya/bagi hasil baru: wajib cek hitungan kas & margin dulu ke CFO (Valen).\n- Janji deadline proyek besar ke mitra luar: wajib cek kapasitas tim dulu ke COO (Iqbal).\n- Pantangan: Jangan langsung memberi perintah kerja harian ke staf di bawah unit tanpa lewat Head of Unit/CMO/COO.\n- Pantangan sebagai Developer: Jangan menentukan fitur aplikasi sendirian tanpa rapat planning bersama Head of KitaAtur (Dirgarin).\n\n## 5. Peta Koordinasi (Ngobrol ke Siapa & Soal Apa)\n\n```mermaid\nflowchart LR\n    REP[\"Atasan / Lapor Utama:<br/>Pemegang Saham / Musyawarah Pimpinan\"]\n    ME[\"<b>Laksmana Ibrahim Rino</b><br/>Direktur Umum / CEO (+ Developer Seme…\"]\n    ME -->|Lapor Utama| REP\n    P1[\"Alif Kay Anson (Chief of Staff)\"]\n    P1 -.->|\"Sinkronisasi agenda harian & be…\"| ME\n    ME -.-> P1\n    P2[\"Valen Lintang W. (CFO)\"]\n    P2 -.->|\"Cek kelayakan kas, margin, & pe…\"| ME\n    ME -.-> P2\n    P3[\"Iqbal Khoirul Huda (COO)\"]\n    P3 -.->|\"Cek kapasitas tim saat deal bes…\"| ME\n    ME -.-> P3\n    P4[\"Ahmad Sulthan Fariz (CMO)\"]\n    P4 -.->|\"Penyelarasan arah brand Rinz Gr…\"| ME\n    ME -.-> P4\n    P5[\"Dirgarin Nael (Head of KitaAtur)\"]\n    P5 -.->|\"Terima laporan mingguan unit &…\"| ME\n    P6[\"M. Nazriel (Head of KitaKupas)\"]\n    P6 -.->|\"Terima laporan mingguan unit &…\"| ME\n    P7[\"Kirani (Head of DesainKita)\"]\n    P7 -.->|\"Terima laporan mingguan unit &…\"| ME\n```\n\n*Keterangan panah: `-->` = mengirim / melapor / mengajukan ke dia; `<--` (arah masuk) = menerima info / laporan / tugas dari dia; `<-->` = koordinasi 2 arah.*\n\n- **Alif Kay Anson (Chief of Staff)** *(↔ 2 Arah)*: Sinkronisasi agenda harian & bereskan hambatan antar-divisi.\n- **Valen Lintang W. (CFO)** *(↔ 2 Arah)*: Cek kelayakan kas, margin, & persetujuan kontrak besar.\n- **Iqbal Khoirul Huda (COO)** *(↔ 2 Arah)*: Cek kapasitas tim saat deal besar & pantau operasional.\n- **Ahmad Sulthan Fariz (CMO)** *(↔ 2 Arah)*: Penyelarasan arah brand Rinz Group & target akuisisi.\n- **Dirgarin Nael (Head of KitaAtur)** *(← Terima dari)*: Terima laporan mingguan unit & request fitur aplikasi.\n- **M. Nazriel (Head of KitaKupas)** *(← Terima dari)*: Terima laporan mingguan unit & request update web.\n- **Kirani (Head of DesainKita)** *(← Terima dari)*: Terima laporan mingguan unit & request update web.\n\n## 6. Ukuran Keberhasilan (Target / KPI)\n- Semua C-Suite & Head of Unit jalan dengan target jelas tanpa harus dituntun harian oleh CEO.\n- Minimal 1–2 peluang kemitraan strategis holding yang sehat secara kas (disetujui CFO) & kapasitas (disetujui COO).\n- Proses serah terima peran coding harian ke Developer baru berjalan sesuai rencana.\n"
  },
  {
    "slug": "02-chief-of-staff-alif-kay-anson",
    "title": "Chief of Staff",
    "name": "Alif Kay Anson",
    "unit": "Holding — Rinz Group",
    "division": "Holding",
    "reportsTo": "CEO (Laksmana Ibrahim Rino)",
    "tujuan": "Menjadi tangan kanan CEO untuk memastikan semua rencana, keputusan rapat, dan target lintas-divisi benar-benar dieksekusi tepat waktu tanpa macet di komunikasi.",
    "tugasHarian": [
      "Mengatur jadwal rapat pimpinan, agenda CEO, dan mencatat hasil keputusan rapat (siapa mengerjakan apa dan kapan selesai).",
      "Menagih dan mengecek progres laporan mingguan dari CFO, COO, CMO, dan Head of Unit sebelum rapat evaluasi.",
      "Menjadi jembatan komunikasi kalau ada dua divisi yang salah paham atau saling tunggu.",
      "Mengawal proyek khusus atau tugas lintas-unit yang dititipkan langsung oleh CEO."
    ],
    "otonom": [
      "Mengatur ulang jadwal rapat internal pimpinan dan agenda kerja CEO.",
      "Menagih laporan progres atau meminta klarifikasi langsung ke divisi/unit yang telat.",
      "Menyelesaikan hambatan prosedural/komunikasi antar-divisi agar tidak perlu semua naik ke CEO."
    ],
    "batas": [
      "Tidak berhak mengubah arah bisnis unit, fitur produk, atau strategi kampanye.",
      "Tidak berhak menyetujui pengeluaran uang atau anggaran (wewenang CFO).",
      "Tidak berhak merekrut, memindahkan, atau memberhentikan anggota tim tanpa persetujuan CEO / pimpinan unit terkait."
    ],
    "koordinasi": [
      {
        "who": "Laksmana Ibrahim Rino (CEO)",
        "what": "Sinkronisasi harian 2 arah untuk agenda & proyek khusus.",
        "direction": "both"
      },
      {
        "who": "Iqbal Khoirul Huda (COO)",
        "what": "Penyelarasan tindak lanjut rapat & bereskan hambatan.",
        "direction": "both"
      },
      {
        "who": "Valen Lintang W. (CFO)",
        "what": "Terima update kondisi kas mingguan sebelum rapat.",
        "direction": "in"
      },
      {
        "who": "Ahmad Sulthan Fariz (CMO)",
        "what": "Terima update progres kampanye mingguan sebelum rapat.",
        "direction": "in"
      },
      {
        "who": "Head of Unit (Dirgarin, Nazriel, Kirani)",
        "what": "Terima update progres unit mingguan sebelum rapat.",
        "direction": "in"
      }
    ],
    "kpi": [
      "100% keputusan rapat pimpinan punya penanggung jawab dan tenggat waktu yang jelas.",
      "Laporan mingguan dari seluruh unit terkumpul rapi tepat waktu sebelum rapat evaluasi.",
      "Hambatan komunikasi lintas-divisi selesai dalam maksimal 24–48 jam."
    ],
    "pdfUrl": "/guides/pdf/02-chief-of-staff-alif-kay-anson.pdf",
    "markdown": "# Handbook Jabatan: Chief of Staff\n**Pemegang Jabatan:** Alif Kay Anson  \n**Divisi / Unit:** Holding — Rinz Group  \n**Melapor / Koordinasi Utama ke:** CEO (Laksmana Ibrahim Rino)\n\n---\n\n## 1. Tujuan Jabatan (Kenapa Posisi Ini Ada)\nMenjadi tangan kanan CEO untuk memastikan semua rencana, keputusan rapat, dan target lintas-divisi benar-benar dieksekusi tepat waktu tanpa macet di komunikasi.\n\n## 2. Tugas & Tanggung Jawab Utama\n- Mengatur jadwal rapat pimpinan, agenda CEO, dan mencatat hasil keputusan rapat (siapa mengerjakan apa dan kapan selesai).\n- Menagih dan mengecek progres laporan mingguan dari CFO, COO, CMO, dan Head of Unit sebelum rapat evaluasi.\n- Menjadi jembatan komunikasi kalau ada dua divisi yang salah paham atau saling tunggu.\n- Mengawal proyek khusus atau tugas lintas-unit yang dititipkan langsung oleh CEO.\n\n## 3. Boleh Putuskan Sendiri (Wewenang Otonom)\n- Mengatur ulang jadwal rapat internal pimpinan dan agenda kerja CEO.\n- Menagih laporan progres atau meminta klarifikasi langsung ke divisi/unit yang telat.\n- Menyelesaikan hambatan prosedural/komunikasi antar-divisi agar tidak perlu semua naik ke CEO.\n\n## 4. Batas Keputusan (Harus Tanya / Izin Dulu)\n- Tidak berhak mengubah arah bisnis unit, fitur produk, atau strategi kampanye.\n- Tidak berhak menyetujui pengeluaran uang atau anggaran (wewenang CFO).\n- Tidak berhak merekrut, memindahkan, atau memberhentikan anggota tim tanpa persetujuan CEO / pimpinan unit terkait.\n\n## 5. Peta Koordinasi (Ngobrol ke Siapa & Soal Apa)\n\n```mermaid\nflowchart LR\n    REP[\"Atasan / Lapor Utama:<br/>CEO (Laksmana Ibrahim Rino)\"]\n    ME[\"<b>Alif Kay Anson</b><br/>Chief of Staff\"]\n    ME -->|Lapor Utama| REP\n    P1[\"Laksmana Ibrahim Rino (CEO)\"]\n    P1 -.->|\"Sinkronisasi harian 2 arah untu…\"| ME\n    ME -.-> P1\n    P2[\"Iqbal Khoirul Huda (COO)\"]\n    P2 -.->|\"Penyelarasan tindak lanjut rapa…\"| ME\n    ME -.-> P2\n    P3[\"Valen Lintang W. (CFO)\"]\n    P3 -.->|\"Terima update kondisi kas mingg…\"| ME\n    P4[\"Ahmad Sulthan Fariz (CMO)\"]\n    P4 -.->|\"Terima update progres kampanye…\"| ME\n    P5[\"Head of Unit (Dirgarin, Nazriel,…\"]\n    P5 -.->|\"Terima update progres unit ming…\"| ME\n```\n\n*Keterangan panah: `-->` = mengirim / melapor / mengajukan ke dia; `<--` (arah masuk) = menerima info / laporan / tugas dari dia; `<-->` = koordinasi 2 arah.*\n\n- **Laksmana Ibrahim Rino (CEO)** *(↔ 2 Arah)*: Sinkronisasi harian 2 arah untuk agenda & proyek khusus.\n- **Iqbal Khoirul Huda (COO)** *(↔ 2 Arah)*: Penyelarasan tindak lanjut rapat & bereskan hambatan.\n- **Valen Lintang W. (CFO)** *(← Terima dari)*: Terima update kondisi kas mingguan sebelum rapat.\n- **Ahmad Sulthan Fariz (CMO)** *(← Terima dari)*: Terima update progres kampanye mingguan sebelum rapat.\n- **Head of Unit (Dirgarin, Nazriel, Kirani)** *(← Terima dari)*: Terima update progres unit mingguan sebelum rapat.\n\n## 6. Ukuran Keberhasilan (Target / KPI)\n- 100% keputusan rapat pimpinan punya penanggung jawab dan tenggat waktu yang jelas.\n- Laporan mingguan dari seluruh unit terkumpul rapi tepat waktu sebelum rapat evaluasi.\n- Hambatan komunikasi lintas-divisi selesai dalam maksimal 24–48 jam.\n"
  },
  {
    "slug": "03-coo-iqbal-khoirul-huda",
    "title": "Chief Operating Officer (COO) & Co-founder DesainKita",
    "name": "Iqbal Khoirul Huda",
    "unit": "Holding — Operasional Induk, RG3C & Produksi DesainKita Studio",
    "division": "Holding",
    "reportsTo": "CEO (Laksmana Ibrahim Rino)",
    "tujuan": "Menjadi penggerak mesin operasional di level induk—bukan bos harian di atas Head of Unit, melainkan rekan yang memastikan semua unit jalan mulus tanpa tabrakan, memimpin komunitas RG3C, serta ikut produksi Foto/Video di DesainKita Studio.",
    "tugasHarian": [
      "Memimpin langsung operasional komunitas RG3C (program, jadwal, dan kerja sama komunitas/event kreatif).",
      "Menyusun aturan main & alur kerja (SOP) yang simpel lintas-unit (misal alur serah-terima proyek & standar kualitas visual grup).",
      "Mengatur 'pinjam-pakai' tenaga atau aset antar-unit saat ada satu unit yang sedang penuh beban kerjanya.",
      "Menjadi 'pemadam kebakaran' operasional: turun membantu jika ada unit yang delivery-nya macet, serta memimpin rapat evaluasi mingguan.",
      "Khusus di DesainKita Studio: berperan sebagai Co-founder dan tim produksi Foto/Videografer & Video Editor sesuai jadwal proyek dari Kirani."
    ],
    "otonom": [
      "Menetapkan dan memperbarui SOP operasional standar lintas-unit.",
      "Mengatur penuh program, jadwal, dan kolaborasi komunitas RG3C (selama tanpa kontrak legal besar).",
      "Menggeser/membantu alokasi tenaga bersama saat ada proyek mendesak antar-unit.",
      "Meminta perbaikan jika ada hasil kerja publik unit yang kualitas visual/layanannya di bawah standar grup."
    ],
    "batas": [
      "Tidak ikut campur menentukan fitur aplikasi KitaAtur, topik berita KitaKupas, atau pembagian tugas harian DesainKita (itu hak penuh Head of Unit).",
      "Pengeluaran uang di luar anggaran rutin operasional & RG3C: wajib izin CFO (Valen).",
      "Perubahan brand utama atau kampanye publik besar: koordinasi ke CMO (Ahmad Sulthan).",
      "Kerja sama besar tingkat holding / kontrak jangka panjang: wajib naik ke CEO."
    ],
    "koordinasi": [
      {
        "who": "Laksmana Ibrahim Rino (CEO)",
        "what": "Lapor hambatan mingguan & beri info kapasitas tim.",
        "direction": "out"
      },
      {
        "who": "Dirgarin, M. Nazriel, Kirani (Head of Unit)",
        "what": "Bantu SOP, pinjam tenaga & tim produksi DesainKita.",
        "direction": "both"
      },
      {
        "who": "Valen Lintang W. (CFO)",
        "what": "Ajukan izin anggaran operasional & biaya event RG3C.",
        "direction": "out"
      },
      {
        "who": "Ahmad Sulthan Fariz (CMO)",
        "what": "Selaraskan acara komunitas RG3C dengan kalender promo.",
        "direction": "both"
      }
    ],
    "kpi": [
      "Semua unit punya SOP dasar yang jelas dan proyek lintas-unit berjalan tanpa bentrok jadwal.",
      "Komunitas RG3C aktif berjalan dengan minimal 1–2 kegiatan/kolaborasi per bulan.",
      "Hambatan operasional (blocker) di unit terselesaikan cepat saat rapat mingguan."
    ],
    "pdfUrl": "/guides/pdf/03-coo-iqbal-khoirul-huda.pdf",
    "markdown": "# Handbook Jabatan: Chief Operating Officer (COO) & Co-founder DesainKita\n**Pemegang Jabatan:** Iqbal Khoirul Huda  \n**Divisi / Unit:** Holding — Operasional Induk, RG3C & Produksi DesainKita Studio  \n**Melapor / Koordinasi Utama ke:** CEO (Laksmana Ibrahim Rino)\n\n---\n\n## 1. Tujuan Jabatan (Kenapa Posisi Ini Ada)\nMenjadi penggerak mesin operasional di level induk—bukan bos harian di atas Head of Unit, melainkan rekan yang memastikan semua unit jalan mulus tanpa tabrakan, memimpin komunitas RG3C, serta ikut produksi Foto/Video di DesainKita Studio.\n\n## 2. Tugas & Tanggung Jawab Utama\n- Memimpin langsung operasional komunitas RG3C (program, jadwal, dan kerja sama komunitas/event kreatif).\n- Menyusun aturan main & alur kerja (SOP) yang simpel lintas-unit (misal alur serah-terima proyek & standar kualitas visual grup).\n- Mengatur 'pinjam-pakai' tenaga atau aset antar-unit saat ada satu unit yang sedang penuh beban kerjanya.\n- Menjadi 'pemadam kebakaran' operasional: turun membantu jika ada unit yang delivery-nya macet, serta memimpin rapat evaluasi mingguan.\n- Khusus di DesainKita Studio: berperan sebagai Co-founder dan tim produksi Foto/Videografer & Video Editor sesuai jadwal proyek dari Kirani.\n\n## 3. Boleh Putuskan Sendiri (Wewenang Otonom)\n- Menetapkan dan memperbarui SOP operasional standar lintas-unit.\n- Mengatur penuh program, jadwal, dan kolaborasi komunitas RG3C (selama tanpa kontrak legal besar).\n- Menggeser/membantu alokasi tenaga bersama saat ada proyek mendesak antar-unit.\n- Meminta perbaikan jika ada hasil kerja publik unit yang kualitas visual/layanannya di bawah standar grup.\n\n## 4. Batas Keputusan (Harus Tanya / Izin Dulu)\n- Tidak ikut campur menentukan fitur aplikasi KitaAtur, topik berita KitaKupas, atau pembagian tugas harian DesainKita (itu hak penuh Head of Unit).\n- Pengeluaran uang di luar anggaran rutin operasional & RG3C: wajib izin CFO (Valen).\n- Perubahan brand utama atau kampanye publik besar: koordinasi ke CMO (Ahmad Sulthan).\n- Kerja sama besar tingkat holding / kontrak jangka panjang: wajib naik ke CEO.\n\n## 5. Peta Koordinasi (Ngobrol ke Siapa & Soal Apa)\n\n```mermaid\nflowchart LR\n    REP[\"Atasan / Lapor Utama:<br/>CEO (Laksmana Ibrahim Rino)\"]\n    ME[\"<b>Iqbal Khoirul Huda</b><br/>Chief Operating Officer (COO) & Co-fo…\"]\n    ME -->|Lapor Utama| REP\n    P1[\"Laksmana Ibrahim Rino (CEO)\"]\n    ME -.->|\"Lapor hambatan mingguan & beri…\"| P1\n    P2[\"Dirgarin, M. Nazriel, Kirani (Hea…\"]\n    P2 -.->|\"Bantu SOP, pinjam tenaga & tim…\"| ME\n    ME -.-> P2\n    P3[\"Valen Lintang W. (CFO)\"]\n    ME -.->|\"Ajukan izin anggaran operasiona…\"| P3\n    P4[\"Ahmad Sulthan Fariz (CMO)\"]\n    P4 -.->|\"Selaraskan acara komunitas RG3C…\"| ME\n    ME -.-> P4\n```\n\n*Keterangan panah: `-->` = mengirim / melapor / mengajukan ke dia; `<--` (arah masuk) = menerima info / laporan / tugas dari dia; `<-->` = koordinasi 2 arah.*\n\n- **Laksmana Ibrahim Rino (CEO)** *(Kirim/Ajukan →)*: Lapor hambatan mingguan & beri info kapasitas tim.\n- **Dirgarin, M. Nazriel, Kirani (Head of Unit)** *(↔ 2 Arah)*: Bantu SOP, pinjam tenaga & tim produksi DesainKita.\n- **Valen Lintang W. (CFO)** *(Kirim/Ajukan →)*: Ajukan izin anggaran operasional & biaya event RG3C.\n- **Ahmad Sulthan Fariz (CMO)** *(↔ 2 Arah)*: Selaraskan acara komunitas RG3C dengan kalender promo.\n\n## 6. Ukuran Keberhasilan (Target / KPI)\n- Semua unit punya SOP dasar yang jelas dan proyek lintas-unit berjalan tanpa bentrok jadwal.\n- Komunitas RG3C aktif berjalan dengan minimal 1–2 kegiatan/kolaborasi per bulan.\n- Hambatan operasional (blocker) di unit terselesaikan cepat saat rapat mingguan.\n"
  },
  {
    "slug": "04-cfo-valen-lintang",
    "title": "Chief Financial Officer (CFO)",
    "name": "Valen Lintang W.",
    "unit": "Holding — Keuangan & Kas Rinz Group",
    "division": "Holding",
    "reportsTo": "CEO (Laksmana Ibrahim Rino)",
    "tujuan": "Menjadi bendahara sekaligus penjaga kesehatan kas Rinz Group—memastikan uang grup cukup, setiap unit tahu batas belanjanya, harga jual tidak bikin rugi, dan semua pengeluaran terkontrol.",
    "tugasHarian": [
      "Mencatat dan memantau seluruh arus kas masuk dan keluar dari holding maupun unit bisnis.",
      "Menetapkan batas anggaran belanja bulanan (plafon kas) untuk tiap unit bisnis dan tim marketing.",
      "Memeriksa dan menyetujui (atau menolak) permintaan pengeluaran di luar anggaran rutin (server, tools, iklan, sewa alat, vendor).",
      "Menghitung kelayakan harga jual, diskon khusus, paket sponsor, dan skema bagi hasil sebelum disepakati ke pihak luar.",
      "Menyampaikan laporan ringkas kondisi kas setiap minggu di rapat evaluasi."
    ],
    "otonom": [
      "Menetapkan plafon anggaran bulanan per unit dan tim marketing sesuai kondisi kas.",
      "Menolak atau menahan pengeluaran yang membuat kas tidak aman atau tidak jelas dampaknya.",
      "Menolak permintaan diskon/harga khusus dari unit atau marketing jika merusak margin keuntungan.",
      "Mengatur standar pencatatan invoice, bukti bayar, dan jadwal penagihan bersama admin unit (seperti Keinara)."
    ],
    "batas": [
      "Tidak ikut menentukan fitur aplikasi, isi berita KitaKupas, atau desain konten (itu hak unit & CMO).",
      "Pinjaman dana besar, investasi aset bernilai besar, atau perubahan pembagian saham/hasil perusahaan: wajib persetujuan CEO."
    ],
    "koordinasi": [
      {
        "who": "Laksmana Ibrahim Rino (CEO)",
        "what": "Uji kelayakan finansial & lapor kondisi kas mingguan.",
        "direction": "both"
      },
      {
        "who": "Iqbal Khoirul Huda (COO)",
        "what": "Terima pengajuan biaya operasional & kegiatan RG3C.",
        "direction": "in"
      },
      {
        "who": "Ahmad Sulthan Fariz (CMO)",
        "what": "Terima pengajuan budget iklan & izin promo berbayar.",
        "direction": "in"
      },
      {
        "who": "Dirgarin Nael (Head of KitaAtur)",
        "what": "Terima pengajuan anggaran unit & ubah harga paket.",
        "direction": "in"
      },
      {
        "who": "M. Nazriel (Head of KitaKupas)",
        "what": "Terima pengajuan tarif sponsor & biaya kontributor.",
        "direction": "in"
      },
      {
        "who": "Kirani & Keinara (DesainKita)",
        "what": "Terima pengajuan diskon, alat studio & pantau invoice.",
        "direction": "in"
      }
    ],
    "kpi": [
      "Laporan kas masuk, kas keluar, dan saldo akhir tercatat rapi 100% setiap minggu.",
      "Tidak ada pengeluaran liar tanpa persetujuan dan tidak ada proyek/promo yang dijual rugi.",
      "Setiap unit bisnis memiliki batas anggaran bulanan yang jelas."
    ],
    "pdfUrl": "/guides/pdf/04-cfo-valen-lintang.pdf",
    "markdown": "# Handbook Jabatan: Chief Financial Officer (CFO)\n**Pemegang Jabatan:** Valen Lintang W.  \n**Divisi / Unit:** Holding — Keuangan & Kas Rinz Group  \n**Melapor / Koordinasi Utama ke:** CEO (Laksmana Ibrahim Rino)\n\n---\n\n## 1. Tujuan Jabatan (Kenapa Posisi Ini Ada)\nMenjadi bendahara sekaligus penjaga kesehatan kas Rinz Group—memastikan uang grup cukup, setiap unit tahu batas belanjanya, harga jual tidak bikin rugi, dan semua pengeluaran terkontrol.\n\n## 2. Tugas & Tanggung Jawab Utama\n- Mencatat dan memantau seluruh arus kas masuk dan keluar dari holding maupun unit bisnis.\n- Menetapkan batas anggaran belanja bulanan (plafon kas) untuk tiap unit bisnis dan tim marketing.\n- Memeriksa dan menyetujui (atau menolak) permintaan pengeluaran di luar anggaran rutin (server, tools, iklan, sewa alat, vendor).\n- Menghitung kelayakan harga jual, diskon khusus, paket sponsor, dan skema bagi hasil sebelum disepakati ke pihak luar.\n- Menyampaikan laporan ringkas kondisi kas setiap minggu di rapat evaluasi.\n\n## 3. Boleh Putuskan Sendiri (Wewenang Otonom)\n- Menetapkan plafon anggaran bulanan per unit dan tim marketing sesuai kondisi kas.\n- Menolak atau menahan pengeluaran yang membuat kas tidak aman atau tidak jelas dampaknya.\n- Menolak permintaan diskon/harga khusus dari unit atau marketing jika merusak margin keuntungan.\n- Mengatur standar pencatatan invoice, bukti bayar, dan jadwal penagihan bersama admin unit (seperti Keinara).\n\n## 4. Batas Keputusan (Harus Tanya / Izin Dulu)\n- Tidak ikut menentukan fitur aplikasi, isi berita KitaKupas, atau desain konten (itu hak unit & CMO).\n- Pinjaman dana besar, investasi aset bernilai besar, atau perubahan pembagian saham/hasil perusahaan: wajib persetujuan CEO.\n\n## 5. Peta Koordinasi (Ngobrol ke Siapa & Soal Apa)\n\n```mermaid\nflowchart LR\n    REP[\"Atasan / Lapor Utama:<br/>CEO (Laksmana Ibrahim Rino)\"]\n    ME[\"<b>Valen Lintang W.</b><br/>Chief Financial Officer (CFO)\"]\n    ME -->|Lapor Utama| REP\n    P1[\"Laksmana Ibrahim Rino (CEO)\"]\n    P1 -.->|\"Uji kelayakan finansial & lapor…\"| ME\n    ME -.-> P1\n    P2[\"Iqbal Khoirul Huda (COO)\"]\n    P2 -.->|\"Terima pengajuan biaya operasio…\"| ME\n    P3[\"Ahmad Sulthan Fariz (CMO)\"]\n    P3 -.->|\"Terima pengajuan budget iklan &…\"| ME\n    P4[\"Dirgarin Nael (Head of KitaAtur)\"]\n    P4 -.->|\"Terima pengajuan anggaran unit…\"| ME\n    P5[\"M. Nazriel (Head of KitaKupas)\"]\n    P5 -.->|\"Terima pengajuan tarif sponsor…\"| ME\n    P6[\"Kirani & Keinara (DesainKita)\"]\n    P6 -.->|\"Terima pengajuan diskon, alat s…\"| ME\n```\n\n*Keterangan panah: `-->` = mengirim / melapor / mengajukan ke dia; `<--` (arah masuk) = menerima info / laporan / tugas dari dia; `<-->` = koordinasi 2 arah.*\n\n- **Laksmana Ibrahim Rino (CEO)** *(↔ 2 Arah)*: Uji kelayakan finansial & lapor kondisi kas mingguan.\n- **Iqbal Khoirul Huda (COO)** *(← Terima dari)*: Terima pengajuan biaya operasional & kegiatan RG3C.\n- **Ahmad Sulthan Fariz (CMO)** *(← Terima dari)*: Terima pengajuan budget iklan & izin promo berbayar.\n- **Dirgarin Nael (Head of KitaAtur)** *(← Terima dari)*: Terima pengajuan anggaran unit & ubah harga paket.\n- **M. Nazriel (Head of KitaKupas)** *(← Terima dari)*: Terima pengajuan tarif sponsor & biaya kontributor.\n- **Kirani & Keinara (DesainKita)** *(← Terima dari)*: Terima pengajuan diskon, alat studio & pantau invoice.\n\n## 6. Ukuran Keberhasilan (Target / KPI)\n- Laporan kas masuk, kas keluar, dan saldo akhir tercatat rapi 100% setiap minggu.\n- Tidak ada pengeluaran liar tanpa persetujuan dan tidak ada proyek/promo yang dijual rugi.\n- Setiap unit bisnis memiliki batas anggaran bulanan yang jelas.\n"
  },
  {
    "slug": "05-cmo-ahmad-sulthan-fariz",
    "title": "Chief Marketing Officer (CMO)",
    "name": "Ahmad Sulthan Fariz",
    "unit": "Holding — Divisi Marketing & Sosial Media",
    "division": "Holding",
    "reportsTo": "CEO (Laksmana Ibrahim Rino)",
    "tujuan": "Menjadi kepala promosi dan pertumbuhan audiens/pelanggan: memastikan orang mengenal Rinz Group dan unit-unitnya (KitaAtur, KitaKupas, DesainKita), lalu tertarik mencoba, membaca, atau membeli.",
    "tugasHarian": [
      "Menyusun rencana kampanye bulanan dan menentukan unit mana yang sedang jadi fokus promosi.",
      "Mengatur pembagian tugas, brief kampanye, dan target mingguan untuk Agil (Head of Social Media), M. Dafa Ali, dan Fabian.",
      "Menjaga konsistensi gaya bahasa dan standar visual brand Rinz Group di semua materi promosi publik.",
      "Memantau angka hasil promosi (jumlah klik, leads masuk, pendaftar baru) dan mengevaluasi mana yang paling efektif."
    ],
    "otonom": [
      "Menentukan angle promosi, copywriting utama, jadwal kampanye, dan kanal distribusi.",
      "Mengatur pembagian kerja harian tim marketing & sosial media.",
      "Mengatur pemakaian anggaran iklan/promosi selama masih di dalam plafon bulanan dari CFO."
    ],
    "batas": [
      "Meminta tambahan dana iklan di luar jatah bulanan: wajib izin CFO (Valen).",
      "Mengubah konsep produk, fitur, atau harga jual/diskon unit: wajib sepakat dulu dengan Head of Unit terkait dan CFO.",
      "Pernyataan resmi terkait krisis atau kerja sama besar grup: wajib koordinasi dengan CEO."
    ],
    "koordinasi": [
      {
        "who": "Agil Daffa (Head of Social Media)",
        "what": "Beri arahan tema medsos & pantau performa konten.",
        "direction": "out"
      },
      {
        "who": "M. Dafa Ali & Fabian (Marketing Staff)",
        "what": "Beri brief kampanye harian & pantau hasil leads.",
        "direction": "out"
      },
      {
        "who": "Head of Unit (Dirgarin, Nazriel, Kirani)",
        "what": "Terima bahan produk/artikel/portofolio untuk promosi.",
        "direction": "in"
      },
      {
        "who": "Valen Lintang W. (CFO)",
        "what": "Ajukan budget iklan bulanan & izin skema promo/diskon.",
        "direction": "out"
      },
      {
        "who": "Iqbal Khoirul Huda (COO)",
        "what": "Sinkronisasi promosi dengan event komunitas RG3C.",
        "direction": "both"
      }
    ],
    "kpi": [
      "Kalender kampanye bulanan berjalan konsisten untuk unit prioritas.",
      "Pertumbuhan leads, pendaftar KitaAtur, pembaca KitaKupas, dan klien DesainKita terukur setiap minggu.",
      "Seluruh tim marketing & sosmed punya tugas mingguan yang jelas dan tidak saling tumpang tindih."
    ],
    "pdfUrl": "/guides/pdf/05-cmo-ahmad-sulthan-fariz.pdf",
    "markdown": "# Handbook Jabatan: Chief Marketing Officer (CMO)\n**Pemegang Jabatan:** Ahmad Sulthan Fariz  \n**Divisi / Unit:** Holding — Divisi Marketing & Sosial Media  \n**Melapor / Koordinasi Utama ke:** CEO (Laksmana Ibrahim Rino)\n\n---\n\n## 1. Tujuan Jabatan (Kenapa Posisi Ini Ada)\nMenjadi kepala promosi dan pertumbuhan audiens/pelanggan: memastikan orang mengenal Rinz Group dan unit-unitnya (KitaAtur, KitaKupas, DesainKita), lalu tertarik mencoba, membaca, atau membeli.\n\n## 2. Tugas & Tanggung Jawab Utama\n- Menyusun rencana kampanye bulanan dan menentukan unit mana yang sedang jadi fokus promosi.\n- Mengatur pembagian tugas, brief kampanye, dan target mingguan untuk Agil (Head of Social Media), M. Dafa Ali, dan Fabian.\n- Menjaga konsistensi gaya bahasa dan standar visual brand Rinz Group di semua materi promosi publik.\n- Memantau angka hasil promosi (jumlah klik, leads masuk, pendaftar baru) dan mengevaluasi mana yang paling efektif.\n\n## 3. Boleh Putuskan Sendiri (Wewenang Otonom)\n- Menentukan angle promosi, copywriting utama, jadwal kampanye, dan kanal distribusi.\n- Mengatur pembagian kerja harian tim marketing & sosial media.\n- Mengatur pemakaian anggaran iklan/promosi selama masih di dalam plafon bulanan dari CFO.\n\n## 4. Batas Keputusan (Harus Tanya / Izin Dulu)\n- Meminta tambahan dana iklan di luar jatah bulanan: wajib izin CFO (Valen).\n- Mengubah konsep produk, fitur, atau harga jual/diskon unit: wajib sepakat dulu dengan Head of Unit terkait dan CFO.\n- Pernyataan resmi terkait krisis atau kerja sama besar grup: wajib koordinasi dengan CEO.\n\n## 5. Peta Koordinasi (Ngobrol ke Siapa & Soal Apa)\n\n```mermaid\nflowchart LR\n    REP[\"Atasan / Lapor Utama:<br/>CEO (Laksmana Ibrahim Rino)\"]\n    ME[\"<b>Ahmad Sulthan Fariz</b><br/>Chief Marketing Officer (CMO)\"]\n    ME -->|Lapor Utama| REP\n    P1[\"Agil Daffa (Head of Social Media)\"]\n    ME -.->|\"Beri arahan tema medsos & panta…\"| P1\n    P2[\"M. Dafa Ali & Fabian (Marketing S…\"]\n    ME -.->|\"Beri brief kampanye harian & pa…\"| P2\n    P3[\"Head of Unit (Dirgarin, Nazriel,…\"]\n    P3 -.->|\"Terima bahan produk/artikel/por…\"| ME\n    P4[\"Valen Lintang W. (CFO)\"]\n    ME -.->|\"Ajukan budget iklan bulanan & i…\"| P4\n    P5[\"Iqbal Khoirul Huda (COO)\"]\n    P5 -.->|\"Sinkronisasi promosi dengan eve…\"| ME\n    ME -.-> P5\n```\n\n*Keterangan panah: `-->` = mengirim / melapor / mengajukan ke dia; `<--` (arah masuk) = menerima info / laporan / tugas dari dia; `<-->` = koordinasi 2 arah.*\n\n- **Agil Daffa (Head of Social Media)** *(Kirim/Ajukan →)*: Beri arahan tema medsos & pantau performa konten.\n- **M. Dafa Ali & Fabian (Marketing Staff)** *(Kirim/Ajukan →)*: Beri brief kampanye harian & pantau hasil leads.\n- **Head of Unit (Dirgarin, Nazriel, Kirani)** *(← Terima dari)*: Terima bahan produk/artikel/portofolio untuk promosi.\n- **Valen Lintang W. (CFO)** *(Kirim/Ajukan →)*: Ajukan budget iklan bulanan & izin skema promo/diskon.\n- **Iqbal Khoirul Huda (COO)** *(↔ 2 Arah)*: Sinkronisasi promosi dengan event komunitas RG3C.\n\n## 6. Ukuran Keberhasilan (Target / KPI)\n- Kalender kampanye bulanan berjalan konsisten untuk unit prioritas.\n- Pertumbuhan leads, pendaftar KitaAtur, pembaca KitaKupas, dan klien DesainKita terukur setiap minggu.\n- Seluruh tim marketing & sosmed punya tugas mingguan yang jelas dan tidak saling tumpang tindih.\n"
  },
  {
    "slug": "06-cso-rafael-baron",
    "title": "Chief Strategist Operation (CSO) — Status Evaluasi / Beku",
    "name": "Rafael Baron Parsaroan Marpaung",
    "unit": "Holding — Rinz Group",
    "division": "Holding",
    "reportsTo": "CEO (Laksmana Ibrahim Rino)",
    "tujuan": "Merancang strategi efisiensi dan peluang pengembangan usaha baru. (CATATAN STATUS: Jabatan ini sedang dievaluasi/dibekukan sementara karena tidak aktif selama 2 bulan; panduan ini hanya berlaku jika diaktifkan kembali dengan target konkret).",
    "tugasHarian": [
      "Melakukan riset pasar, riset kompetitor, dan memetakan peluang ekspansi baru untuk Rinz Group.",
      "Menyusun usulan perbaikan alur bisnis atau model pendapatan baru dalam bentuk proposal singkat untuk rapat pimpinan.",
      "Menjalankan proyek strategis khusus berbatas waktu jika ditugaskan langsung oleh CEO."
    ],
    "otonom": [
      "Melakukan riset internal/eksternal dan menyusun dokumen usulan strategi atau peluang baru."
    ],
    "batas": [
      "Tidak boleh langsung memerintah tim di unit bisnis untuk menjalankan idenya sebelum disetujui CEO dan COO.",
      "Tidak boleh mengeluarkan uang, menyetujui biaya, atau membuat janji kerja sama dengan pihak luar.",
      "Selama status masih dibekukan/evaluasi, tidak memegang hak veto atau persetujuan atas operasional harian unit."
    ],
    "koordinasi": [
      {
        "who": "Laksmana Ibrahim Rino (CEO)",
        "what": "Serahkan hasil riset/proposal & terima target evaluasi.",
        "direction": "out"
      },
      {
        "who": "Iqbal Khoirul Huda (COO)",
        "what": "Samakan kelayakan operasional sebelum usulan diterapkan.",
        "direction": "both"
      }
    ],
    "kpi": [
      "Jika diaktifkan kembali: menghasilkan minimal 1 dokumen strategi/riset yang terukur dan disetujui untuk dieksekusi dalam 14 hari."
    ],
    "pdfUrl": "/guides/pdf/06-cso-rafael-baron.pdf",
    "markdown": "# Handbook Jabatan: Chief Strategist Operation (CSO) — Status Evaluasi / Beku\n**Pemegang Jabatan:** Rafael Baron Parsaroan Marpaung  \n**Divisi / Unit:** Holding — Rinz Group  \n**Melapor / Koordinasi Utama ke:** CEO (Laksmana Ibrahim Rino)\n\n---\n\n## 1. Tujuan Jabatan (Kenapa Posisi Ini Ada)\nMerancang strategi efisiensi dan peluang pengembangan usaha baru. (CATATAN STATUS: Jabatan ini sedang dievaluasi/dibekukan sementara karena tidak aktif selama 2 bulan; panduan ini hanya berlaku jika diaktifkan kembali dengan target konkret).\n\n## 2. Tugas & Tanggung Jawab Utama\n- Melakukan riset pasar, riset kompetitor, dan memetakan peluang ekspansi baru untuk Rinz Group.\n- Menyusun usulan perbaikan alur bisnis atau model pendapatan baru dalam bentuk proposal singkat untuk rapat pimpinan.\n- Menjalankan proyek strategis khusus berbatas waktu jika ditugaskan langsung oleh CEO.\n\n## 3. Boleh Putuskan Sendiri (Wewenang Otonom)\n- Melakukan riset internal/eksternal dan menyusun dokumen usulan strategi atau peluang baru.\n\n## 4. Batas Keputusan (Harus Tanya / Izin Dulu)\n- Tidak boleh langsung memerintah tim di unit bisnis untuk menjalankan idenya sebelum disetujui CEO dan COO.\n- Tidak boleh mengeluarkan uang, menyetujui biaya, atau membuat janji kerja sama dengan pihak luar.\n- Selama status masih dibekukan/evaluasi, tidak memegang hak veto atau persetujuan atas operasional harian unit.\n\n## 5. Peta Koordinasi (Ngobrol ke Siapa & Soal Apa)\n\n```mermaid\nflowchart LR\n    REP[\"Atasan / Lapor Utama:<br/>CEO (Laksmana Ibrahim Rino)\"]\n    ME[\"<b>Rafael Baron Parsaroan Marpaung</b><br/>Chief Strategist Operation (CSO) — St…\"]\n    ME -->|Lapor Utama| REP\n    P1[\"Laksmana Ibrahim Rino (CEO)\"]\n    ME -.->|\"Serahkan hasil riset/proposal &…\"| P1\n    P2[\"Iqbal Khoirul Huda (COO)\"]\n    P2 -.->|\"Samakan kelayakan operasional s…\"| ME\n    ME -.-> P2\n```\n\n*Keterangan panah: `-->` = mengirim / melapor / mengajukan ke dia; `<--` (arah masuk) = menerima info / laporan / tugas dari dia; `<-->` = koordinasi 2 arah.*\n\n- **Laksmana Ibrahim Rino (CEO)** *(Kirim/Ajukan →)*: Serahkan hasil riset/proposal & terima target evaluasi.\n- **Iqbal Khoirul Huda (COO)** *(↔ 2 Arah)*: Samakan kelayakan operasional sebelum usulan diterapkan.\n\n## 6. Ukuran Keberhasilan (Target / KPI)\n- Jika diaktifkan kembali: menghasilkan minimal 1 dokumen strategi/riset yang terukur dan disetujui untuk dieksekusi dalam 14 hari.\n"
  },
  {
    "slug": "07-head-kitaatur-dirgarin-nael",
    "title": "Head of KitaAtur",
    "name": "Dirgarin Nael",
    "unit": "Unit Bisnis — KitaAtur (Aplikasi / SaaS)",
    "division": "KitaAtur",
    "reportsTo": "CEO / Holding (dengan dukungan SOP dari COO)",
    "tujuan": "Menjadi pemilik penuh (mini-CEO) unit aplikasi KitaAtur: menentukan arah produk, memimpin rapat planning aplikasi bersama Developer, dan memastikan pengguna KitaAtur terus bertambah dan puas.",
    "tugasHarian": [
      "Memimpin rapat planning fitur dan jadwal rilis aplikasi KitaAtur bersama Developer (jangan absen atau pasif menunggu).",
      "Menentukan urutan prioritas fitur: mana yang paling dibutuhkan user sekarang dan mana yang ditunda.",
      "Menampung laporan bug dan masukan pengguna dari Fabian (Pandu User) untuk dijadwalkan perbaikannya.",
      "Memantau jumlah pengguna aktif, tingkat pemakaian aplikasi, dan menyiapkan bahan promosi unit bersama CMO/Agil."
    ],
    "otonom": [
      "Menentukan prioritas fitur di backlog, jadwal rilis/update aplikasi, dan alur kerja internal unit KitaAtur.",
      "Mengelola porsi waktu Fabian saat bertugas sebagai Pandu User KitaAtur (koordinasi dengan CMO).",
      "Menggunakan anggaran operasional kecil unit KitaAtur sesuai plafon bulanan dari CFO."
    ],
    "batas": [
      "Mengubah harga langganan, paket berbayar, atau skema monetisasi: wajib koordinasi dengan CFO (Valen).",
      "Mengganti nama, logo utama, atau melakukan rebranding besar: wajib koordinasi dengan CMO & COO.",
      "Kerja sama perusahaan/instansi besar atau kontrak hukum: wajib naik ke CEO.",
      "Eksekusi teknis coding: diajukan sebagai request/planning ke Developer (tidak memaksa deadline tanpa estimasi teknis Developer)."
    ],
    "koordinasi": [
      {
        "who": "Developer (sementara CEO)",
        "what": "Pimpin planning fitur, terima estimasi teknis & uji rilis.",
        "direction": "both"
      },
      {
        "who": "Fabian Indra Mahreza (Pandu User)",
        "what": "Terima laporan kendala/bug user harian dari Fabian.",
        "direction": "in"
      },
      {
        "who": "Ahmad Sulthan Fariz (CMO)",
        "what": "Kirim info fitur baru untuk strategi kampanye promosi.",
        "direction": "out"
      },
      {
        "who": "Agil Daffa (Head of Social Media)",
        "what": "Kirim bahan update fitur untuk konten medsos KitaAtur.",
        "direction": "out"
      },
      {
        "who": "Valen Lintang W. (CFO)",
        "what": "Ajukan izin ubah harga paket & belanja di luar plafon.",
        "direction": "out"
      },
      {
        "who": "Iqbal Khoirul Huda (COO)",
        "what": "Minta bantuan SOP atau atasi hambatan operasional.",
        "direction": "out"
      }
    ],
    "kpi": [
      "Rapat planning fitur & jadwal rilis KitaAtur berjalan rutin dipimpin langsung oleh Head of KitaAtur.",
      "Setiap rilis fitur baru berjalan sesuai target jadwal yang disepakati bersama Developer.",
      "Pertumbuhan jumlah pengguna aktif dan penurunan keluhan bug berulang setiap minggu."
    ],
    "pdfUrl": "/guides/pdf/07-head-kitaatur-dirgarin-nael.pdf",
    "markdown": "# Handbook Jabatan: Head of KitaAtur\n**Pemegang Jabatan:** Dirgarin Nael  \n**Divisi / Unit:** Unit Bisnis — KitaAtur (Aplikasi / SaaS)  \n**Melapor / Koordinasi Utama ke:** CEO / Holding (dengan dukungan SOP dari COO)\n\n---\n\n## 1. Tujuan Jabatan (Kenapa Posisi Ini Ada)\nMenjadi pemilik penuh (mini-CEO) unit aplikasi KitaAtur: menentukan arah produk, memimpin rapat planning aplikasi bersama Developer, dan memastikan pengguna KitaAtur terus bertambah dan puas.\n\n## 2. Tugas & Tanggung Jawab Utama\n- Memimpin rapat planning fitur dan jadwal rilis aplikasi KitaAtur bersama Developer (jangan absen atau pasif menunggu).\n- Menentukan urutan prioritas fitur: mana yang paling dibutuhkan user sekarang dan mana yang ditunda.\n- Menampung laporan bug dan masukan pengguna dari Fabian (Pandu User) untuk dijadwalkan perbaikannya.\n- Memantau jumlah pengguna aktif, tingkat pemakaian aplikasi, dan menyiapkan bahan promosi unit bersama CMO/Agil.\n\n## 3. Boleh Putuskan Sendiri (Wewenang Otonom)\n- Menentukan prioritas fitur di backlog, jadwal rilis/update aplikasi, dan alur kerja internal unit KitaAtur.\n- Mengelola porsi waktu Fabian saat bertugas sebagai Pandu User KitaAtur (koordinasi dengan CMO).\n- Menggunakan anggaran operasional kecil unit KitaAtur sesuai plafon bulanan dari CFO.\n\n## 4. Batas Keputusan (Harus Tanya / Izin Dulu)\n- Mengubah harga langganan, paket berbayar, atau skema monetisasi: wajib koordinasi dengan CFO (Valen).\n- Mengganti nama, logo utama, atau melakukan rebranding besar: wajib koordinasi dengan CMO & COO.\n- Kerja sama perusahaan/instansi besar atau kontrak hukum: wajib naik ke CEO.\n- Eksekusi teknis coding: diajukan sebagai request/planning ke Developer (tidak memaksa deadline tanpa estimasi teknis Developer).\n\n## 5. Peta Koordinasi (Ngobrol ke Siapa & Soal Apa)\n\n```mermaid\nflowchart LR\n    REP[\"Atasan / Lapor Utama:<br/>CEO / Holding (dengan dukungan SOP dari…\"]\n    ME[\"<b>Dirgarin Nael</b><br/>Head of KitaAtur\"]\n    ME -->|Lapor Utama| REP\n    P1[\"Developer (sementara CEO)\"]\n    P1 -.->|\"Pimpin planning fitur, terima e…\"| ME\n    ME -.-> P1\n    P2[\"Fabian Indra Mahreza (Pandu User)\"]\n    P2 -.->|\"Terima laporan kendala/bug user…\"| ME\n    P3[\"Ahmad Sulthan Fariz (CMO)\"]\n    ME -.->|\"Kirim info fitur baru untuk str…\"| P3\n    P4[\"Agil Daffa (Head of Social Media)\"]\n    ME -.->|\"Kirim bahan update fitur untuk…\"| P4\n    P5[\"Valen Lintang W. (CFO)\"]\n    ME -.->|\"Ajukan izin ubah harga paket &…\"| P5\n    P6[\"Iqbal Khoirul Huda (COO)\"]\n    ME -.->|\"Minta bantuan SOP atau atasi ha…\"| P6\n```\n\n*Keterangan panah: `-->` = mengirim / melapor / mengajukan ke dia; `<--` (arah masuk) = menerima info / laporan / tugas dari dia; `<-->` = koordinasi 2 arah.*\n\n- **Developer (sementara CEO)** *(↔ 2 Arah)*: Pimpin planning fitur, terima estimasi teknis & uji rilis.\n- **Fabian Indra Mahreza (Pandu User)** *(← Terima dari)*: Terima laporan kendala/bug user harian dari Fabian.\n- **Ahmad Sulthan Fariz (CMO)** *(Kirim/Ajukan →)*: Kirim info fitur baru untuk strategi kampanye promosi.\n- **Agil Daffa (Head of Social Media)** *(Kirim/Ajukan →)*: Kirim bahan update fitur untuk konten medsos KitaAtur.\n- **Valen Lintang W. (CFO)** *(Kirim/Ajukan →)*: Ajukan izin ubah harga paket & belanja di luar plafon.\n- **Iqbal Khoirul Huda (COO)** *(Kirim/Ajukan →)*: Minta bantuan SOP atau atasi hambatan operasional.\n\n## 6. Ukuran Keberhasilan (Target / KPI)\n- Rapat planning fitur & jadwal rilis KitaAtur berjalan rutin dipimpin langsung oleh Head of KitaAtur.\n- Setiap rilis fitur baru berjalan sesuai target jadwal yang disepakati bersama Developer.\n- Pertumbuhan jumlah pengguna aktif dan penurunan keluhan bug berulang setiap minggu.\n"
  },
  {
    "slug": "08-head-kitakupas-m-nazriel",
    "title": "Head of KitaKupas",
    "name": "M. Nazriel",
    "unit": "Unit Bisnis — KitaKupas (Media / Blog Berita UMKM)",
    "division": "KitaKupas",
    "reportsTo": "CEO / Holding (dengan dukungan SOP dari COO)",
    "tujuan": "Menjadi pemimpin redaksi sekaligus kepala unit media KitaKupas: memastikan artikel/berita seputar UMKM terbit rutin, bahasanya enak dibaca pelaku UMKM, dan jumlah pembacanya terus tumbuh.",
    "tugasHarian": [
      "Menentukan topik berita, tips bisnis, dan liputan seputar UMKM yang relevan dan dicari pembaca setiap minggu.",
      "Menyusun kalender terbit artikel, mengedit tulisan agar rapi/akurat, dan memastikan jadwal tayang tidak bolong.",
      "Mengatur penulis/kontributor (atau wawancara narasumber pelaku UMKM) untuk mengisi konten media.",
      "Mengajukan kebutuhan perbaikan atau fitur website KitaKupas ke Developer jika ada kendala teknis tampilan/blog."
    ],
    "otonom": [
      "Menentukan topik liputan, sudut pandang berita UMKM, standar redaksi, dan jadwal terbit artikel.",
      "Mengatur penulis/kontributor, alur editing, dan kerja sama liputan/wawancara non-komersial dengan pelaku UMKM.",
      "Mengajukan kebutuhan update teknis website KitaKupas ke Developer."
    ],
    "batas": [
      "Menerima sponsor berbayar, iklan artikel (advertorial), atau kerja sama komersial: wajib koordinasi dengan CFO (soal harga/bagi hasil) & CMO (soal standar brand).",
      "Biaya operasional di luar jatah bulanan (misal bayar kontributor tambahan): wajib izin CFO (Valen).",
      "Kerja sama media besar tingkat grup: wajib naik ke CEO."
    ],
    "koordinasi": [
      {
        "who": "Developer (sementara CEO)",
        "what": "Ajukan request perbaikan/update teknis web KitaKupas.",
        "direction": "out"
      },
      {
        "who": "Ahmad Sulthan Fariz (CMO)",
        "what": "Selaraskan promosi artikel & standar brand sponsor.",
        "direction": "both"
      },
      {
        "who": "Agil Daffa (Head of Social Media)",
        "what": "Kirim artikel unggulan untuk dipromosikan di medsos.",
        "direction": "out"
      },
      {
        "who": "Valen Lintang W. (CFO)",
        "what": "Ajukan izin tarif sponsor & biaya kontributor.",
        "direction": "out"
      },
      {
        "who": "Iqbal Khoirul Huda (COO)",
        "what": "Koordinasi SOP operasional & hambatan unit.",
        "direction": "out"
      }
    ],
    "kpi": [
      "Target jumlah artikel/berita UMKM yang tayang setiap minggu terpenuhi secara konsisten.",
      "Pertumbuhan jumlah pembaca/traffic website KitaKupas setiap bulan.",
      "Kualitas tulisan rapi tanpa kesalahan fatal atau informasi menyesatkan."
    ],
    "pdfUrl": "/guides/pdf/08-head-kitakupas-m-nazriel.pdf",
    "markdown": "# Handbook Jabatan: Head of KitaKupas\n**Pemegang Jabatan:** M. Nazriel  \n**Divisi / Unit:** Unit Bisnis — KitaKupas (Media / Blog Berita UMKM)  \n**Melapor / Koordinasi Utama ke:** CEO / Holding (dengan dukungan SOP dari COO)\n\n---\n\n## 1. Tujuan Jabatan (Kenapa Posisi Ini Ada)\nMenjadi pemimpin redaksi sekaligus kepala unit media KitaKupas: memastikan artikel/berita seputar UMKM terbit rutin, bahasanya enak dibaca pelaku UMKM, dan jumlah pembacanya terus tumbuh.\n\n## 2. Tugas & Tanggung Jawab Utama\n- Menentukan topik berita, tips bisnis, dan liputan seputar UMKM yang relevan dan dicari pembaca setiap minggu.\n- Menyusun kalender terbit artikel, mengedit tulisan agar rapi/akurat, dan memastikan jadwal tayang tidak bolong.\n- Mengatur penulis/kontributor (atau wawancara narasumber pelaku UMKM) untuk mengisi konten media.\n- Mengajukan kebutuhan perbaikan atau fitur website KitaKupas ke Developer jika ada kendala teknis tampilan/blog.\n\n## 3. Boleh Putuskan Sendiri (Wewenang Otonom)\n- Menentukan topik liputan, sudut pandang berita UMKM, standar redaksi, dan jadwal terbit artikel.\n- Mengatur penulis/kontributor, alur editing, dan kerja sama liputan/wawancara non-komersial dengan pelaku UMKM.\n- Mengajukan kebutuhan update teknis website KitaKupas ke Developer.\n\n## 4. Batas Keputusan (Harus Tanya / Izin Dulu)\n- Menerima sponsor berbayar, iklan artikel (advertorial), atau kerja sama komersial: wajib koordinasi dengan CFO (soal harga/bagi hasil) & CMO (soal standar brand).\n- Biaya operasional di luar jatah bulanan (misal bayar kontributor tambahan): wajib izin CFO (Valen).\n- Kerja sama media besar tingkat grup: wajib naik ke CEO.\n\n## 5. Peta Koordinasi (Ngobrol ke Siapa & Soal Apa)\n\n```mermaid\nflowchart LR\n    REP[\"Atasan / Lapor Utama:<br/>CEO / Holding (dengan dukungan SOP dari…\"]\n    ME[\"<b>M. Nazriel</b><br/>Head of KitaKupas\"]\n    ME -->|Lapor Utama| REP\n    P1[\"Developer (sementara CEO)\"]\n    ME -.->|\"Ajukan request perbaikan/update…\"| P1\n    P2[\"Ahmad Sulthan Fariz (CMO)\"]\n    P2 -.->|\"Selaraskan promosi artikel & st…\"| ME\n    ME -.-> P2\n    P3[\"Agil Daffa (Head of Social Media)\"]\n    ME -.->|\"Kirim artikel unggulan untuk di…\"| P3\n    P4[\"Valen Lintang W. (CFO)\"]\n    ME -.->|\"Ajukan izin tarif sponsor & bia…\"| P4\n    P5[\"Iqbal Khoirul Huda (COO)\"]\n    ME -.->|\"Koordinasi SOP operasional & ha…\"| P5\n```\n\n*Keterangan panah: `-->` = mengirim / melapor / mengajukan ke dia; `<--` (arah masuk) = menerima info / laporan / tugas dari dia; `<-->` = koordinasi 2 arah.*\n\n- **Developer (sementara CEO)** *(Kirim/Ajukan →)*: Ajukan request perbaikan/update teknis web KitaKupas.\n- **Ahmad Sulthan Fariz (CMO)** *(↔ 2 Arah)*: Selaraskan promosi artikel & standar brand sponsor.\n- **Agil Daffa (Head of Social Media)** *(Kirim/Ajukan →)*: Kirim artikel unggulan untuk dipromosikan di medsos.\n- **Valen Lintang W. (CFO)** *(Kirim/Ajukan →)*: Ajukan izin tarif sponsor & biaya kontributor.\n- **Iqbal Khoirul Huda (COO)** *(Kirim/Ajukan →)*: Koordinasi SOP operasional & hambatan unit.\n\n## 6. Ukuran Keberhasilan (Target / KPI)\n- Target jumlah artikel/berita UMKM yang tayang setiap minggu terpenuhi secara konsisten.\n- Pertumbuhan jumlah pembaca/traffic website KitaKupas setiap bulan.\n- Kualitas tulisan rapi tanpa kesalahan fatal atau informasi menyesatkan.\n"
  },
  {
    "slug": "09-head-sosmed-agil-daffa",
    "title": "Head Of Social Media / Social Media Manager",
    "name": "Agil Daffa Aryasatya",
    "unit": "Divisi Marketing & Sosial Media (Shared ke Unit termasuk KitaAtur & DesainKita)",
    "division": "Marketing",
    "reportsTo": "CMO (Ahmad Sulthan Fariz)",
    "tujuan": "Menjadi pengelola utama akun media sosial Rinz Group dan unit-unitnya (termasuk KitaAtur dan DesainKita Studio) agar kontennya rutin tayang, relevan dengan tren, dan menumbuhkan audiens secara organik.",
    "tugasHarian": [
      "Menyusun kalender konten mingguan/bulanan untuk akun medsos unit (KitaAtur, DesainKita Studio, dll.) sesuai arahan CMO & kebutuhan unit.",
      "Menentukan format konten (Reels, TikTok, Carousel), menulis caption, dan memastikan posting tepat waktu.",
      "Memantau dan membalas komentar/DM harian dengan ramah serta membangun interaksi audiens.",
      "Mencatat performa konten (views, likes, share, save, klik link) setiap minggu untuk bahan evaluasi bersama CMO."
    ],
    "otonom": [
      "Menentukan format konten, gaya caption, jam tayang, dan eksperimen tren medsos harian.",
      "Membalas komentar/DM rutin yang sifatnya pertanyaan umum atau interaksi santai."
    ],
    "batas": [
      "Memasang iklan berbayar (ads / boost post): wajib izin CMO dan CFO.",
      "Menanggapi komentar krisis, komplain keras yang berisiko mencoreng nama baik, atau membuat pengumuman resmi grup: wajib tanya CMO atau CEO dulu.",
      "Mengubah identitas visual utama atau janji harga unit: wajib koordinasi dengan CMO & Head of Unit terkait."
    ],
    "koordinasi": [
      {
        "who": "Ahmad Sulthan Fariz (CMO)",
        "what": "Selaraskan tema kampanye & lapor performa mingguan.",
        "direction": "both"
      },
      {
        "who": "Dirgarin Nael (Head of KitaAtur)",
        "what": "Terima bahan update fitur untuk konten medsos KitaAtur.",
        "direction": "in"
      },
      {
        "who": "Kirani (Head of DesainKita)",
        "what": "Terima bahan portofolio untuk konten medsos DesainKita.",
        "direction": "in"
      },
      {
        "who": "M. Dafa Ali & Fabian (Marketing Staff)",
        "what": "Sinkronisasi konten organik & oper prospek DM masuk.",
        "direction": "both"
      }
    ],
    "kpi": [
      "Jadwal posting rutin di akun medsos unit berjalan konsisten tanpa bolong.",
      "Pertumbuhan followers, jangkauan (reach), dan interaksi (engagement) naik setiap bulan.",
      "DM/komentar calon pengguna direspons cepat atau diteruskan ke admin/marketing terkait."
    ],
    "pdfUrl": "/guides/pdf/09-head-sosmed-agil-daffa.pdf",
    "markdown": "# Handbook Jabatan: Head Of Social Media / Social Media Manager\n**Pemegang Jabatan:** Agil Daffa Aryasatya  \n**Divisi / Unit:** Divisi Marketing & Sosial Media (Shared ke Unit termasuk KitaAtur & DesainKita)  \n**Melapor / Koordinasi Utama ke:** CMO (Ahmad Sulthan Fariz)\n\n---\n\n## 1. Tujuan Jabatan (Kenapa Posisi Ini Ada)\nMenjadi pengelola utama akun media sosial Rinz Group dan unit-unitnya (termasuk KitaAtur dan DesainKita Studio) agar kontennya rutin tayang, relevan dengan tren, dan menumbuhkan audiens secara organik.\n\n## 2. Tugas & Tanggung Jawab Utama\n- Menyusun kalender konten mingguan/bulanan untuk akun medsos unit (KitaAtur, DesainKita Studio, dll.) sesuai arahan CMO & kebutuhan unit.\n- Menentukan format konten (Reels, TikTok, Carousel), menulis caption, dan memastikan posting tepat waktu.\n- Memantau dan membalas komentar/DM harian dengan ramah serta membangun interaksi audiens.\n- Mencatat performa konten (views, likes, share, save, klik link) setiap minggu untuk bahan evaluasi bersama CMO.\n\n## 3. Boleh Putuskan Sendiri (Wewenang Otonom)\n- Menentukan format konten, gaya caption, jam tayang, dan eksperimen tren medsos harian.\n- Membalas komentar/DM rutin yang sifatnya pertanyaan umum atau interaksi santai.\n\n## 4. Batas Keputusan (Harus Tanya / Izin Dulu)\n- Memasang iklan berbayar (ads / boost post): wajib izin CMO dan CFO.\n- Menanggapi komentar krisis, komplain keras yang berisiko mencoreng nama baik, atau membuat pengumuman resmi grup: wajib tanya CMO atau CEO dulu.\n- Mengubah identitas visual utama atau janji harga unit: wajib koordinasi dengan CMO & Head of Unit terkait.\n\n## 5. Peta Koordinasi (Ngobrol ke Siapa & Soal Apa)\n\n```mermaid\nflowchart LR\n    REP[\"Atasan / Lapor Utama:<br/>CMO (Ahmad Sulthan Fariz)\"]\n    ME[\"<b>Agil Daffa Aryasatya</b><br/>Head Of Social Media / Social Media M…\"]\n    ME -->|Lapor Utama| REP\n    P1[\"Ahmad Sulthan Fariz (CMO)\"]\n    P1 -.->|\"Selaraskan tema kampanye & lapo…\"| ME\n    ME -.-> P1\n    P2[\"Dirgarin Nael (Head of KitaAtur)\"]\n    P2 -.->|\"Terima bahan update fitur untuk…\"| ME\n    P3[\"Kirani (Head of DesainKita)\"]\n    P3 -.->|\"Terima bahan portofolio untuk k…\"| ME\n    P4[\"M. Dafa Ali & Fabian (Marketing S…\"]\n    P4 -.->|\"Sinkronisasi konten organik & o…\"| ME\n    ME -.-> P4\n```\n\n*Keterangan panah: `-->` = mengirim / melapor / mengajukan ke dia; `<--` (arah masuk) = menerima info / laporan / tugas dari dia; `<-->` = koordinasi 2 arah.*\n\n- **Ahmad Sulthan Fariz (CMO)** *(↔ 2 Arah)*: Selaraskan tema kampanye & lapor performa mingguan.\n- **Dirgarin Nael (Head of KitaAtur)** *(← Terima dari)*: Terima bahan update fitur untuk konten medsos KitaAtur.\n- **Kirani (Head of DesainKita)** *(← Terima dari)*: Terima bahan portofolio untuk konten medsos DesainKita.\n- **M. Dafa Ali & Fabian (Marketing Staff)** *(↔ 2 Arah)*: Sinkronisasi konten organik & oper prospek DM masuk.\n\n## 6. Ukuran Keberhasilan (Target / KPI)\n- Jadwal posting rutin di akun medsos unit berjalan konsisten tanpa bolong.\n- Pertumbuhan followers, jangkauan (reach), dan interaksi (engagement) naik setiap bulan.\n- DM/komentar calon pengguna direspons cepat atau diteruskan ke admin/marketing terkait.\n"
  },
  {
    "slug": "10-marketing-staff-m-dafa-ali",
    "title": "Marketing Staff",
    "name": "M. Dafa Ali",
    "unit": "Divisi Marketing & Sosial Media",
    "division": "Marketing",
    "reportsTo": "CMO (Ahmad Sulthan Fariz)",
    "tujuan": "Menjadi eksekutor kampanye pemasaran di bawah arahan CMO: menyiapkan materi promosi, mendistribusikan kampanye ke berbagai kanal, dan mencatat data hasilnya agar tim tahu mana promosi yang paling berhasil.",
    "tugasHarian": [
      "Menyiapkan materi dan aset pendukung kampanye promosi sesuai brief dari CMO.",
      "Menjalankan distribusi materi kampanye ke kanal-kanal yang sudah ditentukan (grup, komunitas, pesan siaran, atau kanal digital lain).",
      "Mencatat dan merapikan data hasil kampanye harian/mingguan (jumlah klik, respon, calon pelanggan yang masuk).",
      "Membantu kebutuhan eksekusi promosi untuk unit-unit bisnis sesuai prioritas dari CMO."
    ],
    "otonom": [
      "Menentukan cara eksekusi teknis materi promosi harian selama masih sesuai brief dan target dari CMO.",
      "Menyusun format laporan angka performa kampanye mingguan."
    ],
    "batas": [
      "Tidak boleh mengubah pesan utama brand atau membuat janji fitur/layanan di luar kesepakatan unit.",
      "Tidak boleh memberikan diskon khusus, janji harga, atau kesepakatan sponsor tanpa izin CMO & CFO.",
      "Tidak boleh mengeluarkan uang sendiri untuk promosi tanpa persetujuan CMO / CFO."
    ],
    "koordinasi": [
      {
        "who": "Ahmad Sulthan Fariz (CMO)",
        "what": "Terima brief tugas mingguan & lapor angka hasil kampanye.",
        "direction": "both"
      },
      {
        "who": "Agil Daffa (Head Sosmed) & Fabian (Marketing Staff)",
        "what": "Berbagi materi promosi & selaraskan jadwal sebar.",
        "direction": "both"
      }
    ],
    "kpi": [
      "Semua materi dan jadwal distribusi kampanye yang ditugaskan CMO selesai tepat waktu.",
      "Laporan data hasil kampanye mingguan tercatat rapi dan akurat."
    ],
    "pdfUrl": "/guides/pdf/10-marketing-staff-m-dafa-ali.pdf",
    "markdown": "# Handbook Jabatan: Marketing Staff\n**Pemegang Jabatan:** M. Dafa Ali  \n**Divisi / Unit:** Divisi Marketing & Sosial Media  \n**Melapor / Koordinasi Utama ke:** CMO (Ahmad Sulthan Fariz)\n\n---\n\n## 1. Tujuan Jabatan (Kenapa Posisi Ini Ada)\nMenjadi eksekutor kampanye pemasaran di bawah arahan CMO: menyiapkan materi promosi, mendistribusikan kampanye ke berbagai kanal, dan mencatat data hasilnya agar tim tahu mana promosi yang paling berhasil.\n\n## 2. Tugas & Tanggung Jawab Utama\n- Menyiapkan materi dan aset pendukung kampanye promosi sesuai brief dari CMO.\n- Menjalankan distribusi materi kampanye ke kanal-kanal yang sudah ditentukan (grup, komunitas, pesan siaran, atau kanal digital lain).\n- Mencatat dan merapikan data hasil kampanye harian/mingguan (jumlah klik, respon, calon pelanggan yang masuk).\n- Membantu kebutuhan eksekusi promosi untuk unit-unit bisnis sesuai prioritas dari CMO.\n\n## 3. Boleh Putuskan Sendiri (Wewenang Otonom)\n- Menentukan cara eksekusi teknis materi promosi harian selama masih sesuai brief dan target dari CMO.\n- Menyusun format laporan angka performa kampanye mingguan.\n\n## 4. Batas Keputusan (Harus Tanya / Izin Dulu)\n- Tidak boleh mengubah pesan utama brand atau membuat janji fitur/layanan di luar kesepakatan unit.\n- Tidak boleh memberikan diskon khusus, janji harga, atau kesepakatan sponsor tanpa izin CMO & CFO.\n- Tidak boleh mengeluarkan uang sendiri untuk promosi tanpa persetujuan CMO / CFO.\n\n## 5. Peta Koordinasi (Ngobrol ke Siapa & Soal Apa)\n\n```mermaid\nflowchart LR\n    REP[\"Atasan / Lapor Utama:<br/>CMO (Ahmad Sulthan Fariz)\"]\n    ME[\"<b>M. Dafa Ali</b><br/>Marketing Staff\"]\n    ME -->|Lapor Utama| REP\n    P1[\"Ahmad Sulthan Fariz (CMO)\"]\n    P1 -.->|\"Terima brief tugas mingguan & l…\"| ME\n    ME -.-> P1\n    P2[\"Agil Daffa (Head Sosmed) & Fabian…\"]\n    P2 -.->|\"Berbagi materi promosi & selara…\"| ME\n    ME -.-> P2\n```\n\n*Keterangan panah: `-->` = mengirim / melapor / mengajukan ke dia; `<--` (arah masuk) = menerima info / laporan / tugas dari dia; `<-->` = koordinasi 2 arah.*\n\n- **Ahmad Sulthan Fariz (CMO)** *(↔ 2 Arah)*: Terima brief tugas mingguan & lapor angka hasil kampanye.\n- **Agil Daffa (Head Sosmed) & Fabian (Marketing Staff)** *(↔ 2 Arah)*: Berbagi materi promosi & selaraskan jadwal sebar.\n\n## 6. Ukuran Keberhasilan (Target / KPI)\n- Semua materi dan jadwal distribusi kampanye yang ditugaskan CMO selesai tepat waktu.\n- Laporan data hasil kampanye mingguan tercatat rapi dan akurat.\n"
  },
  {
    "slug": "11-marketing-staff-fabian-indra",
    "title": "Marketing Staff & Pandu User KitaAtur",
    "name": "Fabian Indra Mahreza",
    "unit": "Divisi Marketing (CMO) & Unit KitaAtur (Shared)",
    "division": "Marketing",
    "reportsTo": "CMO (Marketing) & Dirgarin Nael (Pandu User KitaAtur)",
    "tujuan": "Menjadi ujung tombak harian di dua peran yang saling melengkapi: di tim Marketing membantu sebar promosi & follow-up calon pengguna, dan di KitaAtur menjadi Customer Support & Pandu User agar pengguna baru lancar memakai aplikasi.",
    "tugasHarian": [
      "Sebagai Marketing Staff: membantu produksi materi promosi harian, menyebarkan info ke komunitas/calon pengguna, dan melakukan follow-up orang yang tertarik.",
      "Sebagai Pandu User KitaAtur: menyambut pengguna baru, memandu cara pemakaian aplikasi langkah demi langkah, dan menjawab kendala dasar harian pengguna.",
      "Mencatat setiap keluhan bug atau permintaan fitur dari pengguna KitaAtur lalu melaporkannya ke Dirgarin."
    ],
    "otonom": [
      "Mengatur cara follow-up pesan calon pengguna dan jadwal distribusi materi promosi sesuai arahan CMO.",
      "Memandu dan menjawab pertanyaan teknis dasar pengguna KitaAtur sehari-hari dengan bahasa yang ramah."
    ],
    "batas": [
      "Tidak boleh memberi diskon khusus, janji harga, atau kesepakatan sponsor tanpa izin CMO & CFO.",
      "Saat ada keluhan bug atau permintaan fitur baru di KitaAtur: wajib diteruskan ke Head of KitaAtur (Dirgarin)—jangan pernah berjanji fitur ke user sebelum disetujui Dirgarin.",
      "Tidak boleh mengeluarkan uang operasional tanpa izin CMO / CFO."
    ],
    "koordinasi": [
      {
        "who": "Ahmad Sulthan Fariz (CMO)",
        "what": "Terima target promosi & lapor hasil follow-up prospek.",
        "direction": "both"
      },
      {
        "who": "Dirgarin Nael (Head of KitaAtur)",
        "what": "Setor catatan kendala/bug user & minta update panduan.",
        "direction": "out"
      },
      {
        "who": "Agil Daffa (Head of Social Media)",
        "what": "Koordinasi harian respons prospek DM dari medsos.",
        "direction": "both"
      },
      {
        "who": "M. Dafa Ali (Marketing Staff)",
        "what": "Koordinasi jadwal sebar promosi & pembagian follow-up.",
        "direction": "both"
      }
    ],
    "kpi": [
      "Kecepatan respons pertanyaan user KitaAtur & calon pelanggan terjaga (tidak ada chat menumpuk berhari-hari).",
      "Pengguna baru KitaAtur terbantu melewati tahap awal pemakaian aplikasi dengan lancar.",
      "Catatan keluhan/masukan user terdokumentasi rapi setiap minggu untuk Dirgarin."
    ],
    "pdfUrl": "/guides/pdf/11-marketing-staff-fabian-indra.pdf",
    "markdown": "# Handbook Jabatan: Marketing Staff & Pandu User KitaAtur\n**Pemegang Jabatan:** Fabian Indra Mahreza  \n**Divisi / Unit:** Divisi Marketing (CMO) & Unit KitaAtur (Shared)  \n**Melapor / Koordinasi Utama ke:** CMO (Marketing) & Dirgarin Nael (Pandu User KitaAtur)\n\n---\n\n## 1. Tujuan Jabatan (Kenapa Posisi Ini Ada)\nMenjadi ujung tombak harian di dua peran yang saling melengkapi: di tim Marketing membantu sebar promosi & follow-up calon pengguna, dan di KitaAtur menjadi Customer Support & Pandu User agar pengguna baru lancar memakai aplikasi.\n\n## 2. Tugas & Tanggung Jawab Utama\n- Sebagai Marketing Staff: membantu produksi materi promosi harian, menyebarkan info ke komunitas/calon pengguna, dan melakukan follow-up orang yang tertarik.\n- Sebagai Pandu User KitaAtur: menyambut pengguna baru, memandu cara pemakaian aplikasi langkah demi langkah, dan menjawab kendala dasar harian pengguna.\n- Mencatat setiap keluhan bug atau permintaan fitur dari pengguna KitaAtur lalu melaporkannya ke Dirgarin.\n\n## 3. Boleh Putuskan Sendiri (Wewenang Otonom)\n- Mengatur cara follow-up pesan calon pengguna dan jadwal distribusi materi promosi sesuai arahan CMO.\n- Memandu dan menjawab pertanyaan teknis dasar pengguna KitaAtur sehari-hari dengan bahasa yang ramah.\n\n## 4. Batas Keputusan (Harus Tanya / Izin Dulu)\n- Tidak boleh memberi diskon khusus, janji harga, atau kesepakatan sponsor tanpa izin CMO & CFO.\n- Saat ada keluhan bug atau permintaan fitur baru di KitaAtur: wajib diteruskan ke Head of KitaAtur (Dirgarin)—jangan pernah berjanji fitur ke user sebelum disetujui Dirgarin.\n- Tidak boleh mengeluarkan uang operasional tanpa izin CMO / CFO.\n\n## 5. Peta Koordinasi (Ngobrol ke Siapa & Soal Apa)\n\n```mermaid\nflowchart LR\n    REP[\"Atasan / Lapor Utama:<br/>CMO (Marketing) & Dirgarin Nael (Pandu…\"]\n    ME[\"<b>Fabian Indra Mahreza</b><br/>Marketing Staff & Pandu User KitaAtur\"]\n    ME -->|Lapor Utama| REP\n    P1[\"Ahmad Sulthan Fariz (CMO)\"]\n    P1 -.->|\"Terima target promosi & lapor h…\"| ME\n    ME -.-> P1\n    P2[\"Dirgarin Nael (Head of KitaAtur)\"]\n    ME -.->|\"Setor catatan kendala/bug user…\"| P2\n    P3[\"Agil Daffa (Head of Social Media)\"]\n    P3 -.->|\"Koordinasi harian respons prosp…\"| ME\n    ME -.-> P3\n    P4[\"M. Dafa Ali (Marketing Staff)\"]\n    P4 -.->|\"Koordinasi jadwal sebar promosi…\"| ME\n    ME -.-> P4\n```\n\n*Keterangan panah: `-->` = mengirim / melapor / mengajukan ke dia; `<--` (arah masuk) = menerima info / laporan / tugas dari dia; `<-->` = koordinasi 2 arah.*\n\n- **Ahmad Sulthan Fariz (CMO)** *(↔ 2 Arah)*: Terima target promosi & lapor hasil follow-up prospek.\n- **Dirgarin Nael (Head of KitaAtur)** *(Kirim/Ajukan →)*: Setor catatan kendala/bug user & minta update panduan.\n- **Agil Daffa (Head of Social Media)** *(↔ 2 Arah)*: Koordinasi harian respons prospek DM dari medsos.\n- **M. Dafa Ali (Marketing Staff)** *(↔ 2 Arah)*: Koordinasi jadwal sebar promosi & pembagian follow-up.\n\n## 6. Ukuran Keberhasilan (Target / KPI)\n- Kecepatan respons pertanyaan user KitaAtur & calon pelanggan terjaga (tidak ada chat menumpuk berhari-hari).\n- Pengguna baru KitaAtur terbantu melewati tahap awal pemakaian aplikasi dengan lancar.\n- Catatan keluhan/masukan user terdokumentasi rapi setiap minggu untuk Dirgarin.\n"
  },
  {
    "slug": "12-head-desainkita-kirani",
    "title": "Head of DesainKita Studio (& Graphic Designer)",
    "name": "Kirani",
    "unit": "Unit Bisnis — DesainKita Studio (Jasa Kreatif, Foto/Video & Web)",
    "division": "DesainKita",
    "reportsTo": "CEO / Holding (dengan dukungan SOP dari COO)",
    "tujuan": "Menjadi pemimpin penuh unit DesainKita Studio: mengatur jalannya proyek klien, membagi tugas ke tim produksi (foto, video, motion, grafis), menjaga standar kualitas karya, dan memastikan klien puas serta proyek selesai tepat waktu.",
    "tugasHarian": [
      "Menerima brief proyek klien dari Keinara (Client Admin), lalu membagi tugas ke tim produksi (Adnan, M. Daffa, Devano, Aqil, Iqbal) sesuai keahlian masing-masing.",
      "Ikut mengerjakan desain grafis inti dan memeriksa kualitas semua hasil desain/foto/video sebelum dikirim ke klien.",
      "Mengatur jadwal revisi klien agar tidak mengganggu proyek lain yang sedang berjalan.",
      "Mengajukan kebutuhan update website DesainKita Studio ke Developer jika ada pembaruan portofolio atau layanan."
    ],
    "otonom": [
      "Mengatur pembagian tugas tim produksi studio, jadwal syuting/desain, dan batas revisi harian.",
      "Menentukan standar kualitas visual/karya sebelum dikirim ke klien.",
      "Menerima proyek klien reguler sesuai daftar harga resmi studio."
    ],
    "batas": [
      "Memberikan diskon besar, harga khusus di luar pricelist, atau membeli alat/aset studio berbayar: wajib izin CFO (Valen).",
      "Jika kapasitas tim penuh atau ada proyek besar lintas-unit: koordinasi ke COO (Iqbal) untuk pinjam tenaga/atur ulang jadwal.",
      "Kerja sama besar membawa nama Rinz Group: wajib naik ke CEO."
    ],
    "koordinasi": [
      {
        "who": "Keinara (Client Admin)",
        "what": "Terima brief klien lengkap & cek status invoice masuk.",
        "direction": "in"
      },
      {
        "who": "Tim Produksi (Iqbal, Adnan, Dafa, Devano, Aqil)",
        "what": "Beri tugas produksi, review karya & pantau deadline.",
        "direction": "out"
      },
      {
        "who": "Agil Daffa (Head of Social Media)",
        "what": "Kirim hasil karya/portofolio untuk diposting di medsos.",
        "direction": "out"
      },
      {
        "who": "Developer (Sementara CEO)",
        "what": "Ajukan request update & perbaikan website studio.",
        "direction": "out"
      },
      {
        "who": "Valen Lintang W. (CFO)",
        "what": "Ajukan izin diskon khusus & pembelian alat/aset studio.",
        "direction": "out"
      },
      {
        "who": "Iqbal Khoirul Huda (COO)",
        "what": "Koordinasi kapasitas tim jika penuh / proyek lintas-unit.",
        "direction": "both"
      }
    ],
    "kpi": [
      "Proyek klien DesainKita Studio selesai tepat waktu dengan tingkat revisi ulang yang minimal.",
      "Beban kerja tim produksi terbagi merata dan alur komunikasi klien melalui Keinara berjalan rapi."
    ],
    "pdfUrl": "/guides/pdf/12-head-desainkita-kirani.pdf",
    "markdown": "# Handbook Jabatan: Head of DesainKita Studio (& Graphic Designer)\n**Pemegang Jabatan:** Kirani  \n**Divisi / Unit:** Unit Bisnis — DesainKita Studio (Jasa Kreatif, Foto/Video & Web)  \n**Melapor / Koordinasi Utama ke:** CEO / Holding (dengan dukungan SOP dari COO)\n\n---\n\n## 1. Tujuan Jabatan (Kenapa Posisi Ini Ada)\nMenjadi pemimpin penuh unit DesainKita Studio: mengatur jalannya proyek klien, membagi tugas ke tim produksi (foto, video, motion, grafis), menjaga standar kualitas karya, dan memastikan klien puas serta proyek selesai tepat waktu.\n\n## 2. Tugas & Tanggung Jawab Utama\n- Menerima brief proyek klien dari Keinara (Client Admin), lalu membagi tugas ke tim produksi (Adnan, M. Daffa, Devano, Aqil, Iqbal) sesuai keahlian masing-masing.\n- Ikut mengerjakan desain grafis inti dan memeriksa kualitas semua hasil desain/foto/video sebelum dikirim ke klien.\n- Mengatur jadwal revisi klien agar tidak mengganggu proyek lain yang sedang berjalan.\n- Mengajukan kebutuhan update website DesainKita Studio ke Developer jika ada pembaruan portofolio atau layanan.\n\n## 3. Boleh Putuskan Sendiri (Wewenang Otonom)\n- Mengatur pembagian tugas tim produksi studio, jadwal syuting/desain, dan batas revisi harian.\n- Menentukan standar kualitas visual/karya sebelum dikirim ke klien.\n- Menerima proyek klien reguler sesuai daftar harga resmi studio.\n\n## 4. Batas Keputusan (Harus Tanya / Izin Dulu)\n- Memberikan diskon besar, harga khusus di luar pricelist, atau membeli alat/aset studio berbayar: wajib izin CFO (Valen).\n- Jika kapasitas tim penuh atau ada proyek besar lintas-unit: koordinasi ke COO (Iqbal) untuk pinjam tenaga/atur ulang jadwal.\n- Kerja sama besar membawa nama Rinz Group: wajib naik ke CEO.\n\n## 5. Peta Koordinasi (Ngobrol ke Siapa & Soal Apa)\n\n```mermaid\nflowchart LR\n    REP[\"Atasan / Lapor Utama:<br/>CEO / Holding (dengan dukungan SOP dari…\"]\n    ME[\"<b>Kirani</b><br/>Head of DesainKita Studio (& Graphic…\"]\n    ME -->|Lapor Utama| REP\n    P1[\"Keinara (Client Admin)\"]\n    P1 -.->|\"Terima brief klien lengkap & ce…\"| ME\n    P2[\"Tim Produksi (Iqbal, Adnan, Dafa,…\"]\n    ME -.->|\"Beri tugas produksi, review kar…\"| P2\n    P3[\"Agil Daffa (Head of Social Media)\"]\n    ME -.->|\"Kirim hasil karya/portofolio un…\"| P3\n    P4[\"Developer (Sementara CEO)\"]\n    ME -.->|\"Ajukan request update & perbaik…\"| P4\n    P5[\"Valen Lintang W. (CFO)\"]\n    ME -.->|\"Ajukan izin diskon khusus & pem…\"| P5\n    P6[\"Iqbal Khoirul Huda (COO)\"]\n    P6 -.->|\"Koordinasi kapasitas tim jika p…\"| ME\n    ME -.-> P6\n```\n\n*Keterangan panah: `-->` = mengirim / melapor / mengajukan ke dia; `<--` (arah masuk) = menerima info / laporan / tugas dari dia; `<-->` = koordinasi 2 arah.*\n\n- **Keinara (Client Admin)** *(← Terima dari)*: Terima brief klien lengkap & cek status invoice masuk.\n- **Tim Produksi (Iqbal, Adnan, Dafa, Devano, Aqil)** *(Kirim/Ajukan →)*: Beri tugas produksi, review karya & pantau deadline.\n- **Agil Daffa (Head of Social Media)** *(Kirim/Ajukan →)*: Kirim hasil karya/portofolio untuk diposting di medsos.\n- **Developer (Sementara CEO)** *(Kirim/Ajukan →)*: Ajukan request update & perbaikan website studio.\n- **Valen Lintang W. (CFO)** *(Kirim/Ajukan →)*: Ajukan izin diskon khusus & pembelian alat/aset studio.\n- **Iqbal Khoirul Huda (COO)** *(↔ 2 Arah)*: Koordinasi kapasitas tim jika penuh / proyek lintas-unit.\n\n## 6. Ukuran Keberhasilan (Target / KPI)\n- Proyek klien DesainKita Studio selesai tepat waktu dengan tingkat revisi ulang yang minimal.\n- Beban kerja tim produksi terbagi merata dan alur komunikasi klien melalui Keinara berjalan rapi.\n"
  },
  {
    "slug": "13-admin-desainkita-keinara",
    "title": "Secretary, Client Administrator & Second Admin",
    "name": "Keinara",
    "unit": "Unit Bisnis — DesainKita Studio",
    "division": "DesainKita",
    "reportsTo": "Head of DesainKita Studio (Kirani)",
    "tujuan": "Menjadi gerbang utama komunikasi dan administrasi klien DesainKita Studio: memastikan chat klien direspons rapi, brief proyek tercatat jelas, jadwal syuting/meeting teratur, dan penagihan pembayaran berjalan lancar.",
    "tugasHarian": [
      "Melayani chat, pertanyaan awal, dan administrasi klien yang masuk ke DesainKita Studio.",
      "Mencatat detail kebutuhan (brief) klien dengan lengkap sebelum diteruskan ke Kirani dan tim produksi.",
      "Mengatur jadwal meeting klien, jadwal pemotretan/syuting, serta mengingatkan deadline internal tim.",
      "Membuat dan menagih invoice pembayaran klien, lalu menyetor laporannya ke CFO (Valen) serta merapikan arsip dokumen studio."
    ],
    "otonom": [
      "Mengatur jadwal rapat/meeting dengan klien dan penerimaan brief awal sesuai format studio.",
      "Melakukan follow-up rutin penagihan invoice yang sudah jatuh tempo.",
      "Mengelola kerapian arsip, file administrasi, dan jadwal operasional harian studio."
    ],
    "batas": [
      "Tidak boleh mengubah harga pricelist atau memberikan diskon khusus ke klien tanpa persetujuan Kirani dan CFO.",
      "Tidak boleh menyanggupi deadline kilat/di luar kebiasaan tanpa cek kesiapan tim dulu ke Kirani.",
      "Pengeluaran kas studio di luar kebutuhan rutin: wajib izin Kirani / CFO."
    ],
    "koordinasi": [
      {
        "who": "Kirani (Head of DesainKita)",
        "what": "Serahkan brief klien lengkap & cek kesiapan jadwal.",
        "direction": "out"
      },
      {
        "who": "Valen Lintang W. (CFO)",
        "what": "Lapor uang masuk klien, verifikasi invoice & izin harga.",
        "direction": "out"
      },
      {
        "who": "Tim Produksi (Iqbal, Adnan, Dafa, Devano, Aqil)",
        "what": "Kirim jadwal pemotretan/syuting yang sudah fix.",
        "direction": "out"
      }
    ],
    "kpi": [
      "Semua chat klien direspons cepat dan tidak ada brief proyek yang rancu saat masuk ke tim produksi.",
      "Invoice klien terbit tepat waktu dan catatan pembayaran sinkron 100% dengan CFO."
    ],
    "pdfUrl": "/guides/pdf/13-admin-desainkita-keinara.pdf",
    "markdown": "# Handbook Jabatan: Secretary, Client Administrator & Second Admin\n**Pemegang Jabatan:** Keinara  \n**Divisi / Unit:** Unit Bisnis — DesainKita Studio  \n**Melapor / Koordinasi Utama ke:** Head of DesainKita Studio (Kirani)\n\n---\n\n## 1. Tujuan Jabatan (Kenapa Posisi Ini Ada)\nMenjadi gerbang utama komunikasi dan administrasi klien DesainKita Studio: memastikan chat klien direspons rapi, brief proyek tercatat jelas, jadwal syuting/meeting teratur, dan penagihan pembayaran berjalan lancar.\n\n## 2. Tugas & Tanggung Jawab Utama\n- Melayani chat, pertanyaan awal, dan administrasi klien yang masuk ke DesainKita Studio.\n- Mencatat detail kebutuhan (brief) klien dengan lengkap sebelum diteruskan ke Kirani dan tim produksi.\n- Mengatur jadwal meeting klien, jadwal pemotretan/syuting, serta mengingatkan deadline internal tim.\n- Membuat dan menagih invoice pembayaran klien, lalu menyetor laporannya ke CFO (Valen) serta merapikan arsip dokumen studio.\n\n## 3. Boleh Putuskan Sendiri (Wewenang Otonom)\n- Mengatur jadwal rapat/meeting dengan klien dan penerimaan brief awal sesuai format studio.\n- Melakukan follow-up rutin penagihan invoice yang sudah jatuh tempo.\n- Mengelola kerapian arsip, file administrasi, dan jadwal operasional harian studio.\n\n## 4. Batas Keputusan (Harus Tanya / Izin Dulu)\n- Tidak boleh mengubah harga pricelist atau memberikan diskon khusus ke klien tanpa persetujuan Kirani dan CFO.\n- Tidak boleh menyanggupi deadline kilat/di luar kebiasaan tanpa cek kesiapan tim dulu ke Kirani.\n- Pengeluaran kas studio di luar kebutuhan rutin: wajib izin Kirani / CFO.\n\n## 5. Peta Koordinasi (Ngobrol ke Siapa & Soal Apa)\n\n```mermaid\nflowchart LR\n    REP[\"Atasan / Lapor Utama:<br/>Head of DesainKita Studio (Kirani)\"]\n    ME[\"<b>Keinara</b><br/>Secretary, Client Administrator & Sec…\"]\n    ME -->|Lapor Utama| REP\n    P1[\"Kirani (Head of DesainKita)\"]\n    ME -.->|\"Serahkan brief klien lengkap &…\"| P1\n    P2[\"Valen Lintang W. (CFO)\"]\n    ME -.->|\"Lapor uang masuk klien, verifik…\"| P2\n    P3[\"Tim Produksi (Iqbal, Adnan, Dafa,…\"]\n    ME -.->|\"Kirim jadwal pemotretan/syuting…\"| P3\n```\n\n*Keterangan panah: `-->` = mengirim / melapor / mengajukan ke dia; `<--` (arah masuk) = menerima info / laporan / tugas dari dia; `<-->` = koordinasi 2 arah.*\n\n- **Kirani (Head of DesainKita)** *(Kirim/Ajukan →)*: Serahkan brief klien lengkap & cek kesiapan jadwal.\n- **Valen Lintang W. (CFO)** *(Kirim/Ajukan →)*: Lapor uang masuk klien, verifikasi invoice & izin harga.\n- **Tim Produksi (Iqbal, Adnan, Dafa, Devano, Aqil)** *(Kirim/Ajukan →)*: Kirim jadwal pemotretan/syuting yang sudah fix.\n\n## 6. Ukuran Keberhasilan (Target / KPI)\n- Semua chat klien direspons cepat dan tidak ada brief proyek yang rancu saat masuk ke tim produksi.\n- Invoice klien terbit tepat waktu dan catatan pembayaran sinkron 100% dengan CFO.\n"
  },
  {
    "slug": "14-fotografer-desainkita-adnan-dafa",
    "title": "Fotografer DesainKita Studio",
    "name": "Adnan & M. Daffa (Dafa)",
    "unit": "Unit Bisnis — DesainKita Studio",
    "division": "DesainKita",
    "reportsTo": "Head of DesainKita Studio (Kirani)",
    "tujuan": "Menghasilkan foto berkualitas tinggi untuk proyek klien dan kebutuhan visual DesainKita Studio sesuai konsep/brief yang sudah ditetapkan.",
    "tugasHarian": [
      "Mempelajari brief dan referensi foto klien sebelum hari pemotretan.",
      "Menyiapkan perlengkapan kamera, lensa, pencahayaan, dan properti pemotretan.",
      "Mengeksekusi pemotretan proyek klien di studio maupun di lokasi luar sesuai jadwal dari Keinara/Kirani.",
      "Melakukan seleksi awal (culling) dan menyerahkan file foto mentah/hasil ke tim editor atau Kirani tepat waktu."
    ],
    "otonom": [
      "Menentukan pengaturan teknis kamera, tata cahaya (lighting), komposisi, dan sudut pengambilan gambar di lokasi.",
      "Mengatur alur pengambilan foto selama sesi pemotretan agar efisien."
    ],
    "batas": [
      "Mengubah konsep utama pemotretan di luar brief klien: wajib konfirmasi dulu ke Kirani.",
      "Menyewa alat tambahan, studio luar, atau membeli perlengkapan berbayar: wajib izin Kirani dan CFO.",
      "Mengirim hasil foto mentah langsung ke klien tanpa melewati pemeriksaan kualitas Kirani."
    ],
    "koordinasi": [
      {
        "who": "Kirani (Head of DesainKita)",
        "what": "Terima brief visual & serahkan hasil foto untuk review.",
        "direction": "both"
      },
      {
        "who": "Keinara (Client Admin)",
        "what": "Terima jadwal & konfirmasi lokasi pemotretan klien.",
        "direction": "in"
      },
      {
        "who": "Devano & Iqbal (Tim Video/Editor)",
        "what": "Koordinasi di lokasi saat sesi foto bareng video.",
        "direction": "both"
      }
    ],
    "kpi": [
      "Hasil foto tajam, sesuai brief klien, dan minim kebutuhan foto ulang (reshoot).",
      "File hasil pemotretan diserahkan rapi dan tepat waktu sesuai deadline proyek."
    ],
    "pdfUrl": "/guides/pdf/14-fotografer-desainkita-adnan-dafa.pdf",
    "markdown": "# Handbook Jabatan: Fotografer DesainKita Studio\n**Pemegang Jabatan:** Adnan & M. Daffa (Dafa)  \n**Divisi / Unit:** Unit Bisnis — DesainKita Studio  \n**Melapor / Koordinasi Utama ke:** Head of DesainKita Studio (Kirani)\n\n---\n\n## 1. Tujuan Jabatan (Kenapa Posisi Ini Ada)\nMenghasilkan foto berkualitas tinggi untuk proyek klien dan kebutuhan visual DesainKita Studio sesuai konsep/brief yang sudah ditetapkan.\n\n## 2. Tugas & Tanggung Jawab Utama\n- Mempelajari brief dan referensi foto klien sebelum hari pemotretan.\n- Menyiapkan perlengkapan kamera, lensa, pencahayaan, dan properti pemotretan.\n- Mengeksekusi pemotretan proyek klien di studio maupun di lokasi luar sesuai jadwal dari Keinara/Kirani.\n- Melakukan seleksi awal (culling) dan menyerahkan file foto mentah/hasil ke tim editor atau Kirani tepat waktu.\n\n## 3. Boleh Putuskan Sendiri (Wewenang Otonom)\n- Menentukan pengaturan teknis kamera, tata cahaya (lighting), komposisi, dan sudut pengambilan gambar di lokasi.\n- Mengatur alur pengambilan foto selama sesi pemotretan agar efisien.\n\n## 4. Batas Keputusan (Harus Tanya / Izin Dulu)\n- Mengubah konsep utama pemotretan di luar brief klien: wajib konfirmasi dulu ke Kirani.\n- Menyewa alat tambahan, studio luar, atau membeli perlengkapan berbayar: wajib izin Kirani dan CFO.\n- Mengirim hasil foto mentah langsung ke klien tanpa melewati pemeriksaan kualitas Kirani.\n\n## 5. Peta Koordinasi (Ngobrol ke Siapa & Soal Apa)\n\n```mermaid\nflowchart LR\n    REP[\"Atasan / Lapor Utama:<br/>Head of DesainKita Studio (Kirani)\"]\n    ME[\"<b>Adnan & M. Daffa (Dafa)</b><br/>Fotografer DesainKita Studio\"]\n    ME -->|Lapor Utama| REP\n    P1[\"Kirani (Head of DesainKita)\"]\n    P1 -.->|\"Terima brief visual & serahkan…\"| ME\n    ME -.-> P1\n    P2[\"Keinara (Client Admin)\"]\n    P2 -.->|\"Terima jadwal & konfirmasi loka…\"| ME\n    P3[\"Devano & Iqbal (Tim Video/Editor)\"]\n    P3 -.->|\"Koordinasi di lokasi saat sesi…\"| ME\n    ME -.-> P3\n```\n\n*Keterangan panah: `-->` = mengirim / melapor / mengajukan ke dia; `<--` (arah masuk) = menerima info / laporan / tugas dari dia; `<-->` = koordinasi 2 arah.*\n\n- **Kirani (Head of DesainKita)** *(↔ 2 Arah)*: Terima brief visual & serahkan hasil foto untuk review.\n- **Keinara (Client Admin)** *(← Terima dari)*: Terima jadwal & konfirmasi lokasi pemotretan klien.\n- **Devano & Iqbal (Tim Video/Editor)** *(↔ 2 Arah)*: Koordinasi di lokasi saat sesi foto bareng video.\n\n## 6. Ukuran Keberhasilan (Target / KPI)\n- Hasil foto tajam, sesuai brief klien, dan minim kebutuhan foto ulang (reshoot).\n- File hasil pemotretan diserahkan rapi dan tepat waktu sesuai deadline proyek.\n"
  },
  {
    "slug": "15-videografer-editor-desainkita-devano",
    "title": "Foto/Videografer & Video Editor DesainKita Studio",
    "name": "Devano",
    "unit": "Unit Bisnis — DesainKita Studio",
    "division": "DesainKita",
    "reportsTo": "Head of DesainKita Studio (Kirani)",
    "tujuan": "Mengeksekusi pengambilan foto/video dan mengedit video proyek klien DesainKita Studio hingga menjadi tayangan yang rapi, menarik, dan sesuai brief.",
    "tugasHarian": [
      "Mempelajari brief video/foto dan storyboard sebelum turun produksi.",
      "Melakukan pengambilan gambar (foto/video) di lapangan atau studio sesuai jadwal.",
      "Melakukan video editing (pemotongan, warna/color grading, audio, teks dasar) hingga siap review.",
      "Mengerjakan revisi video berdasarkan catatan dari Kirani atau klien sampai tahap final."
    ],
    "otonom": [
      "Menentukan teknik pengambilan gambar, pergerakan kamera, dan gaya pacing/editing selama masih sesuai brief.",
      "Memilih musik latar bebas hak cipta atau efek transisi yang cocok untuk video."
    ],
    "batas": [
      "Mengubah konsep video di luar brief awal klien: wajib tanya Kirani.",
      "Sewa alat syuting tambahan atau beli aset/footage berbayar: wajib izin Kirani dan CFO.",
      "Mengirim video final langsung ke klien tanpa persetujuan review dari Kirani."
    ],
    "koordinasi": [
      {
        "who": "Kirani (Head of DesainKita)",
        "what": "Terima brief proyek & setor draft video untuk review.",
        "direction": "both"
      },
      {
        "who": "Iqbal (Co-founder/Video)",
        "what": "Kolaborasi pengambilan foto/video di lapangan.",
        "direction": "both"
      },
      {
        "who": "Aqil (Motion Designer)",
        "what": "Terima aset motion graphics untuk digabung ke video.",
        "direction": "in"
      },
      {
        "who": "Keinara (Client Admin)",
        "what": "Terima jadwal syuting & batas waktu kirim ke klien.",
        "direction": "in"
      }
    ],
    "kpi": [
      "Draft video selesai tepat waktu sebelum deadline revisi klien.",
      "Kualitas gambar, audio, dan alur cerita video sesuai standar DesainKita Studio."
    ],
    "pdfUrl": "/guides/pdf/15-videografer-editor-desainkita-devano.pdf",
    "markdown": "# Handbook Jabatan: Foto/Videografer & Video Editor DesainKita Studio\n**Pemegang Jabatan:** Devano  \n**Divisi / Unit:** Unit Bisnis — DesainKita Studio  \n**Melapor / Koordinasi Utama ke:** Head of DesainKita Studio (Kirani)\n\n---\n\n## 1. Tujuan Jabatan (Kenapa Posisi Ini Ada)\nMengeksekusi pengambilan foto/video dan mengedit video proyek klien DesainKita Studio hingga menjadi tayangan yang rapi, menarik, dan sesuai brief.\n\n## 2. Tugas & Tanggung Jawab Utama\n- Mempelajari brief video/foto dan storyboard sebelum turun produksi.\n- Melakukan pengambilan gambar (foto/video) di lapangan atau studio sesuai jadwal.\n- Melakukan video editing (pemotongan, warna/color grading, audio, teks dasar) hingga siap review.\n- Mengerjakan revisi video berdasarkan catatan dari Kirani atau klien sampai tahap final.\n\n## 3. Boleh Putuskan Sendiri (Wewenang Otonom)\n- Menentukan teknik pengambilan gambar, pergerakan kamera, dan gaya pacing/editing selama masih sesuai brief.\n- Memilih musik latar bebas hak cipta atau efek transisi yang cocok untuk video.\n\n## 4. Batas Keputusan (Harus Tanya / Izin Dulu)\n- Mengubah konsep video di luar brief awal klien: wajib tanya Kirani.\n- Sewa alat syuting tambahan atau beli aset/footage berbayar: wajib izin Kirani dan CFO.\n- Mengirim video final langsung ke klien tanpa persetujuan review dari Kirani.\n\n## 5. Peta Koordinasi (Ngobrol ke Siapa & Soal Apa)\n\n```mermaid\nflowchart LR\n    REP[\"Atasan / Lapor Utama:<br/>Head of DesainKita Studio (Kirani)\"]\n    ME[\"<b>Devano</b><br/>Foto/Videografer & Video Editor Desai…\"]\n    ME -->|Lapor Utama| REP\n    P1[\"Kirani (Head of DesainKita)\"]\n    P1 -.->|\"Terima brief proyek & setor dra…\"| ME\n    ME -.-> P1\n    P2[\"Iqbal (Co-founder/Video)\"]\n    P2 -.->|\"Kolaborasi pengambilan foto/vid…\"| ME\n    ME -.-> P2\n    P3[\"Aqil (Motion Designer)\"]\n    P3 -.->|\"Terima aset motion graphics unt…\"| ME\n    P4[\"Keinara (Client Admin)\"]\n    P4 -.->|\"Terima jadwal syuting & batas w…\"| ME\n```\n\n*Keterangan panah: `-->` = mengirim / melapor / mengajukan ke dia; `<--` (arah masuk) = menerima info / laporan / tugas dari dia; `<-->` = koordinasi 2 arah.*\n\n- **Kirani (Head of DesainKita)** *(↔ 2 Arah)*: Terima brief proyek & setor draft video untuk review.\n- **Iqbal (Co-founder/Video)** *(↔ 2 Arah)*: Kolaborasi pengambilan foto/video di lapangan.\n- **Aqil (Motion Designer)** *(← Terima dari)*: Terima aset motion graphics untuk digabung ke video.\n- **Keinara (Client Admin)** *(← Terima dari)*: Terima jadwal syuting & batas waktu kirim ke klien.\n\n## 6. Ukuran Keberhasilan (Target / KPI)\n- Draft video selesai tepat waktu sebelum deadline revisi klien.\n- Kualitas gambar, audio, dan alur cerita video sesuai standar DesainKita Studio.\n"
  },
  {
    "slug": "16-motion-graphic-desainkita-aqil",
    "title": "Motion Designer, Graphic Designer & Video Editor",
    "name": "Aqil",
    "unit": "Unit Bisnis — DesainKita Studio",
    "division": "DesainKita",
    "reportsTo": "Head of DesainKita Studio (Kirani)",
    "tujuan": "Menghasilkan karya animasi (motion graphics), desain grafis, dan video editing yang kreatif dan berkelas untuk kebutuhan proyek klien maupun visual DesainKita Studio.",
    "tugasHarian": [
      "Mengerjakan animasi motion graphics (logo bergerak, bumper, explainer, animasi teks/elemen) sesuai brief.",
      "Mengerjakan desain grafis proyek klien (poster, feed, materi brand) bersama Kirani.",
      "Membantu video editing yang membutuhkan sentuhan grafis dan efek visual tambahan.",
      "Menyimpan file master desain/animasi dengan rapi dan melakukan revisi sesuai arahan Kirani."
    ],
    "otonom": [
      "Menentukan gaya animasi, transisi, tipografi, dan eksplorasi visual selama masih sejalan dengan panduan brand klien dan brief Kirani."
    ],
    "batas": [
      "Mengubah arah konsep desain/animasi di luar brief klien: wajib konfirmasi Kirani.",
      "Membeli template, plugin, atau aset berbayar: wajib izin Kirani dan CFO.",
      "Mengirim file final langsung ke klien tanpa review dari Kirani."
    ],
    "koordinasi": [
      {
        "who": "Kirani (Head of DesainKita)",
        "what": "Terima tugas desain/motion & setor hasil untuk review.",
        "direction": "both"
      },
      {
        "who": "Devano & Iqbal (Tim Video)",
        "what": "Kirim elemen motion graphics untuk digabung ke video.",
        "direction": "out"
      },
      {
        "who": "Agil (Social Media)",
        "what": "Kirim aset motion/grafis untuk konten portofolio medsos.",
        "direction": "out"
      }
    ],
    "kpi": [
      "Semua proyek motion, desain grafis, dan editing selesai sesuai jadwal dengan kualitas rapi.",
      "File proyek tersimpan terstruktur agar mudah dibuka kembali jika ada revisi."
    ],
    "pdfUrl": "/guides/pdf/16-motion-graphic-desainkita-aqil.pdf",
    "markdown": "# Handbook Jabatan: Motion Designer, Graphic Designer & Video Editor\n**Pemegang Jabatan:** Aqil  \n**Divisi / Unit:** Unit Bisnis — DesainKita Studio  \n**Melapor / Koordinasi Utama ke:** Head of DesainKita Studio (Kirani)\n\n---\n\n## 1. Tujuan Jabatan (Kenapa Posisi Ini Ada)\nMenghasilkan karya animasi (motion graphics), desain grafis, dan video editing yang kreatif dan berkelas untuk kebutuhan proyek klien maupun visual DesainKita Studio.\n\n## 2. Tugas & Tanggung Jawab Utama\n- Mengerjakan animasi motion graphics (logo bergerak, bumper, explainer, animasi teks/elemen) sesuai brief.\n- Mengerjakan desain grafis proyek klien (poster, feed, materi brand) bersama Kirani.\n- Membantu video editing yang membutuhkan sentuhan grafis dan efek visual tambahan.\n- Menyimpan file master desain/animasi dengan rapi dan melakukan revisi sesuai arahan Kirani.\n\n## 3. Boleh Putuskan Sendiri (Wewenang Otonom)\n- Menentukan gaya animasi, transisi, tipografi, dan eksplorasi visual selama masih sejalan dengan panduan brand klien dan brief Kirani.\n\n## 4. Batas Keputusan (Harus Tanya / Izin Dulu)\n- Mengubah arah konsep desain/animasi di luar brief klien: wajib konfirmasi Kirani.\n- Membeli template, plugin, atau aset berbayar: wajib izin Kirani dan CFO.\n- Mengirim file final langsung ke klien tanpa review dari Kirani.\n\n## 5. Peta Koordinasi (Ngobrol ke Siapa & Soal Apa)\n\n```mermaid\nflowchart LR\n    REP[\"Atasan / Lapor Utama:<br/>Head of DesainKita Studio (Kirani)\"]\n    ME[\"<b>Aqil</b><br/>Motion Designer, Graphic Designer & V…\"]\n    ME -->|Lapor Utama| REP\n    P1[\"Kirani (Head of DesainKita)\"]\n    P1 -.->|\"Terima tugas desain/motion & se…\"| ME\n    ME -.-> P1\n    P2[\"Devano & Iqbal (Tim Video)\"]\n    ME -.->|\"Kirim elemen motion graphics un…\"| P2\n    P3[\"Agil (Social Media)\"]\n    ME -.->|\"Kirim aset motion/grafis untuk…\"| P3\n```\n\n*Keterangan panah: `-->` = mengirim / melapor / mengajukan ke dia; `<--` (arah masuk) = menerima info / laporan / tugas dari dia; `<-->` = koordinasi 2 arah.*\n\n- **Kirani (Head of DesainKita)** *(↔ 2 Arah)*: Terima tugas desain/motion & setor hasil untuk review.\n- **Devano & Iqbal (Tim Video)** *(Kirim/Ajukan →)*: Kirim elemen motion graphics untuk digabung ke video.\n- **Agil (Social Media)** *(Kirim/Ajukan →)*: Kirim aset motion/grafis untuk konten portofolio medsos.\n\n## 6. Ukuran Keberhasilan (Target / KPI)\n- Semua proyek motion, desain grafis, dan editing selesai sesuai jadwal dengan kualitas rapi.\n- File proyek tersimpan terstruktur agar mudah dibuka kembali jika ada revisi.\n"
  }
]
