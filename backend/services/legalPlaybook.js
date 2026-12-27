// ============================================================================
// RINZ GROUP STARTUP LEGAL PLAYBOOK (INDONESIA — KUHPerdata & UU ITE)
// Disarikan dari pola terbaik: skala-legal-skills (startup two-way),
// lawve-ai (3-tier fallback clause), claude-for-legal (tabular review),
// dan open-legal-products (service agreement & mutual NDA checklist).
// ============================================================================

export const RINZ_LEGAL_PLAYBOOK_SUMMARY = `STANDAR LEGAL PLAYBOOK RINZ GROUP INOVASI (HUKUM REPUBLIK INDONESIA — KUHPerdata & UU ITE, DOMISILI BEKASI / BANI):
1. Ruang Lingkup & Change Request: Scope & Deliverables wajib jelas. RED-LINE: dilarang "unlimited revisions" atau pekerjaan out-of-scope gratis tanpa estimasi tertulis. Fallback: beri kuota revisi minor terukur dalam kuota jam/tiket bulanan.
2. Pembagian Tanggung Jawab Dua Arah: Rinz menjaga kualitas, keamanan, dan SLA; Klien wajib menyediakan akses/materi/feedback tepat waktu agar SLA tidak terhambat (SLA otomatis pause jika menunggu materi klien).
3. Komersial (Retainer / Bagi Hasil % / Hybrid): Untuk bagi hasil (%), wajib jelas basisnya (Gross Revenue vs Net Profit) dan jadwal rekonsiliasi bulanan transparan. Tidak ada tagihan mendadak (no surprise billing).
4. Keterlambatan Pembayaran: Wajib ada grace period (ideal 7 hari kalender) + konsekuensi wajar (denda 1%/minggu maks. 5% dan/atau penangguhan sementara layanan non-darurat). Fallback: grace period 10-14 hari dengan penjadwalan tertulis.
5. Mutual NDA: Kerahasiaan wajib TIMBAL BALIK (dua arah), minimal 2 tahun setelah kontrak berakhir. RED-LINE: NDA satu arah yang hanya mengikat Rinz tanpa mengikat klien.
6. Kepemilikan HKI / IP:
   - Retainer/Proyek Penuh: milik penuh klien SETELAH pembayaran lunas (background IP / library generik Rinz tetap milik Rinz).
   - Skema Bagi Hasil (%): posisi ideal Joint IP (kepemilikan bersama sesuai proporsi). RED-LINE: menyerahkan 100% IP pada skema bagi hasil murni tanpa kompensasi pengembangan.
7. Batasan Tanggung Jawab & Force Majeure: RED-LINE: unlimited liability. Batas wajar maksimal total nilai tagihan yang dibayarkan klien dalam 3-6 bulan terakhir, plus pengecualian Force Majeure.
8. Pengakhiran & Keabsahan Elektronik: Notice pengakhiran adil untuk kedua pihak (ideal 30 hari tertulis, fallback 14 hari) dengan penyelesaian kewajiban berjalan. Tanda tangan elektronik sah berdasarkan UU ITE & musyawarah mufakat sebelum domisili hukum Bekasi/BANI.`

export function buildTabularReviewPrompt({ contractText, clientName }) {
  return `Kamu adalah Senior Legal Counsel untuk startup & holding IT "Rinz Group Inovasi" di Indonesia.
Lakukan AUDIT RISIKO KONTRAK TERSTRUKTUR (Tabular Review) terhadap dokumen kontrak di bawah ini dengan mengacu pada PLAYBOOK LEGAL RINZ GROUP berikut:

${RINZ_LEGAL_PLAYBOOK_SUMMARY}

Klien / Pihak Kedua: ${clientName || 'Klien'}
Isi Kontrak yang Diaudit:
${String(contractText || '').slice(0, 24000)}

Kembalikan HANYA JSON MURNI dengan format:
{
  "overall_risk": "low" | "medium" | "high",
  "business_summary": "Ringkasan bisnis 2-3 kalimat padat untuk Direktur Umum (gaya startup, jelas, tanpa jargon bertele-tele)",
  "missing_clauses": ["Daftar klausul penting yang belum ada atau kurang tegas, mis. Batasan Tanggung Jawab (Liability Cap), Force Majeure"],
  "rows": [
    {
      "clause": "Nama Bab / Klausul (mis. Bab 4: Skema Bagi Hasil & Telat Bayar)",
      "status": "aman" | "negosiasi" | "risiko_tinggi",
      "finding": "Temuan singkat & tajam sesuai kondisi kontrak",
      "fallback_suggestion": "Saran klausul kompromi / perbaikan siap pakai (atau 'Sudah sesuai standar' jika aman)"
    }
  ]
}`
}

export function buildRevisionCounterPrompt({ contractText, clientName, sectionRef, clientMessage, proposedValue }) {
  return `Kamu adalah Senior Startup Legal Counsel untuk Rinz Group Inovasi.
Klien (${clientName || 'Klien'}) mengajukan catatan diskusi / usulan revisi pada kontrak sebelum penandatanganan.
Analisis usulan klien berdasarkan PLAYBOOK LEGAL RINZ GROUP berikut:

${RINZ_LEGAL_PLAYBOOK_SUMMARY}

Ringkasan Kontrak Saat Ini:
${String(contractText || '').slice(0, 12000)}

Usulan Revisi dari Klien:
- Bagian/Pasal: ${sectionRef || 'Umum'}
- Pesan Klien: ${clientMessage || '-'}
- Teks Usulan Klien: ${proposedValue || '(tidak menyertakan teks pengganti)'}

Kembalikan HANYA JSON MURNI:
{
  "risk_level": "aman" | "negosiasi" | "risiko_tinggi",
  "negotiation_note": "Analisis singkat 1-2 kalimat untuk internal Rinz apakah usulan klien aman diterima, perlu fallback, atau melanggar red-line",
  "suggested_reply": "Draf pesan balasan yang sopan, terbuka, bergaya kemitraan dua arah untuk dikirim ke klien di panel diskusi",
  "fallback_clause": "Teks klausul kompromi (fallback clause) yang adil bagi Rinz Group dan klien agar siap diterapkan ke dokumen"
}`
}
