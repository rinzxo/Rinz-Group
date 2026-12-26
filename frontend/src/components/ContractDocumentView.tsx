import { useEffect, useRef, useState } from 'react'
import { CheckCircle, Eraser, PenNib, Printer, UploadSimple, X } from '@phosphor-icons/react'
import { formatIDR } from '../services/finance'
import { signClientContract } from '../services/psa'
import { useUI } from '../context/UIContext'
import type { Contract, ExternalBusinessAsset } from '../types/psa'

type Props = {
  contract: Contract
  clientName: string
  linkedAsset?: ExternalBusinessAsset
  canSign?: boolean
  onSigned?: (updated: Contract) => void
  onClose: () => void
}

function fmtLongDate(dateStr?: string | null): string {
  const d = dateStr ? new Date(dateStr) : new Date()
  if (Number.isNaN(d.getTime())) return String(dateStr || '')
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function ContractDocumentView({
  contract,
  clientName,
  linkedAsset,
  canSign = false,
  onSigned,
  onClose,
}: Props) {
  const { showAlert } = useUI()
  const printRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const [signMode, setSignMode] = useState<'draw' | 'upload'>('draw')
  const [signerName, setSignerName] = useState(contract.client_signer_name || '')
  const [hasDrawn, setHasDrawn] = useState(false)
  const [uploadedSig, setUploadedSig] = useState<string>('')
  const [isDrawing, setIsDrawing] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height,
    }
  }

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.setPointerCapture(e.pointerId)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const pt = getPoint(e)
    ctx.strokeStyle = '#0B0B0D'
    ctx.lineWidth = 2.6
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(pt.x, pt.y)
    setIsDrawing(true)
    setHasDrawn(true)
  }

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !canvasRef.current) return
    const ctx = canvasRef.current.getContext('2d')
    if (!ctx) return
    const pt = getPoint(e)
    ctx.lineTo(pt.x, pt.y)
    ctx.stroke()
  }

  const endDraw = () => {
    setIsDrawing(false)
  }

  const clearCanvas = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    ctx?.clearRect(0, 0, canvas.width, canvas.height)
    setHasDrawn(false)
  }

  const handleUploadSig = (file: File | null) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      void showAlert('Unggah file gambar tanda tangan (PNG / JPG / WebP).', 'Format Tidak Didukung')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const maxW = 520
        const scale = img.width > maxW ? maxW / img.width : 1
        const c = document.createElement('canvas')
        c.width = Math.round(img.width * scale)
        c.height = Math.round(img.height * scale)
        const ctx = c.getContext('2d')
        if (!ctx) return
        ctx.drawImage(img, 0, 0, c.width, c.height)
        setUploadedSig(c.toDataURL('image/png'))
      }
      img.src = String(reader.result || '')
    }
    reader.readAsDataURL(file)
  }

  const handleSignSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanName = signerName.trim()
    if (cleanName.length < 3) {
      await showAlert('Nama lengkap asli penandatangan wajib diisi (minimal 3 karakter).', 'Nama Wajib Diisi')
      return
    }

    let sigData = ''
    if (signMode === 'draw') {
      if (!hasDrawn || !canvasRef.current) {
        await showAlert('Silakan gambar tanda tangan Anda pada kotak kanvas terlebih dahulu.', 'Tanda Tangan Kosong')
        return
      }
      sigData = canvasRef.current.toDataURL('image/png')
    } else {
      if (!uploadedSig) {
        await showAlert('Silakan unggah gambar tanda tangan Anda terlebih dahulu.', 'Tanda Tangan Kosong')
        return
      }
      sigData = uploadedSig
    }

    setIsSubmitting(true)
    try {
      const updated = await signClientContract({
        contractId: contract.id,
        signerName: cleanName,
        signatureData: sigData,
      })
      onSigned?.({
        ...contract,
        ...updated,
        client_signer_name: updated.client_signer_name || cleanName,
        client_signature_url: updated.client_signature_url || sigData,
        client_signed_at: updated.client_signed_at || new Date().toISOString(),
      })
      await showAlert('Kontrak berhasil ditandatangani secara elektronik dan ditempel ke dokumen resmi.', 'Kontrak Sah')
    } catch (err: any) {
      await showAlert('Gagal menyimpan tanda tangan: ' + (err.message || 'Unknown error'), 'Error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handlePrint = () => {
    const content = printRef.current?.innerHTML
    if (!content) return
    const win = window.open('', '_blank', 'width=920,height=1100')
    if (!win) return
    const origin = window.location.origin
    win.document.open()
    win.document.write(`<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${contract.contract_number} - ${contract.title}</title>
  <base href="${origin}/" />
  <style>
    @page { size: A4; margin: 18mm 20mm; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 0; background: #fff; color: #000; font-family: Arial, 'Liberation Sans', 'Plus Jakarta Sans', sans-serif; font-size: 11pt; line-height: 1.55; }
    img { max-width: 100%; }
  </style>
</head>
<body>${content}</body>
</html>`)
    win.document.close()
    win.focus()
    setTimeout(() => win.print(), 300)
  }

  const isSigned = Boolean(contract.client_signed_at && contract.client_signature_url)
  const docDateLabel = fmtLongDate(contract.start_date)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Dokumen Kontrak Resmi Rinz Group"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#0B0B0D]/15 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#0B0B0D]/10 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-bold text-[#0B0B0D]">Dokumen Kontrak Resmi · {contract.contract_number}</h2>
            <p className="text-[11px] text-[#4B4B52]">
              {isSigned
                ? `Ditandatangani oleh ${contract.client_signer_name} pada ${fmtLongDate(contract.client_signed_at)}`
                : 'Format standar resmi Rinz Group Inovasi (A4 Print-Ready)'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0B0B0D] px-3.5 text-xs font-bold text-white hover:bg-[#27272A]"
            >
              <Printer size={15} weight="bold" aria-hidden="true" />
              Cetak / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup dokumen"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#0B0B0D]/15 text-[#0B0B0D] hover:bg-[#F6F6F5]"
            >
              <X size={16} weight="bold" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Body: A4 Paper + Optional Client Signature Panel */}
        <div className="flex-1 space-y-6 overflow-y-auto bg-[#F6F6F5] p-4 sm:p-6">
          {/* A4 PAPER MATCHING OFFICIAL RINZ GROUP PDF STYLE */}
          <div
            ref={printRef}
            style={{
              fontFamily: "Arial, 'Liberation Sans', 'Plus Jakarta Sans', sans-serif",
              color: '#000000',
              backgroundColor: '#FFFFFF',
              lineHeight: 1.55,
              fontSize: '14.5px',
            }}
            className="mx-auto max-w-[210mm] rounded-lg border border-[#0B0B0D]/12 bg-white px-7 py-8 shadow-xs sm:px-14 sm:py-12"
          >
            {/* KOP SURAT RESMI RINZ GROUP (Exact Sample Layout) */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '16px',
                borderBottom: '2.5px solid #000000',
                paddingBottom: '12px',
                marginBottom: '22px',
              }}
            >
              <img
                src="/assets/logo/RINZ.png"
                alt="RINZ GROUP"
                style={{ width: '58px', height: '58px', objectFit: 'contain', flexShrink: 0 }}
              />
              <div style={{ flex: 1, textAlign: 'center' }}>
                <div style={{ fontSize: '16px', fontWeight: 800, letterSpacing: '0.02em', lineHeight: 1.25 }}>
                  PERJANJIAN KERJA SAMA &amp; KONTRAK LAYANAN
                </div>
                <div style={{ fontSize: '15px', fontWeight: 800, letterSpacing: '0.02em', lineHeight: 1.25 }}>
                  RINZ GROUP INOVASI
                </div>
                <div style={{ fontSize: '10.5px', marginTop: '4px', lineHeight: 1.35 }}>
                  Jl. Baru Perjuangan No.70 01/07, Marga Mulya, Bekasi Utara, Kota Bks 17121.
                  <br />
                  E : contact.rinzgroup@gmail.com &nbsp; W : rinzgroup.web.id
                </div>
              </div>
              <div
                style={{
                  fontWeight: 900,
                  fontSize: '20px',
                  letterSpacing: '-0.04em',
                  flexShrink: 0,
                  lineHeight: 1,
                }}
              >
                RG3C+<sup style={{ fontSize: '9px' }}>TM</sup>
              </div>
            </div>

            {/* NOMOR & TANGGAL */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '8px',
                fontWeight: 700,
                fontSize: '13.5px',
                marginBottom: '22px',
              }}
            >
              <span>NOMOR: {contract.contract_number}</span>
              <span>Bekasi, {docDateLabel}</span>
            </div>

            {/* SIFAT & HAL */}
            <div style={{ marginBottom: '22px', fontSize: '13.5px' }}>
              <p style={{ fontWeight: 700, margin: '0 0 8px 0' }}>
                SIFAT: SANGAT PENTING / DOKUMEN PERJANJIAN MENGIKAT
              </p>
              <p style={{ fontWeight: 700, margin: 0 }}>
                HAL: {contract.title.toUpperCase()}
              </p>
            </div>

            {/* KEPADA YTH */}
            <div style={{ marginBottom: '20px', fontSize: '13.5px' }}>
              <p style={{ fontWeight: 700, margin: '0 0 4px 0' }}>Kepada Yth.</p>
              <p style={{ fontWeight: 700, margin: '0 0 4px 18px' }}>1. Pimpinan &amp; Perwakilan Resmi {clientName}</p>
              <p style={{ fontWeight: 700, margin: '0 0 4px 18px' }}>2. Seluruh Jajaran Direksi &amp; Komponen Internal Rinz Group</p>
              <p style={{ fontWeight: 700, margin: '6px 0 0 0' }}>di Tempat</p>
            </div>

            <p style={{ marginBottom: '16px' }}>Salam Sinergi, Salam Perubahan,</p>

            <p style={{ textAlign: 'justify', textIndent: '32px', marginBottom: '26px' }}>
              Dokumen Perjanjian Kerja Sama ini disusun secara resmi sebagai dasar hukum, acuan operasional, dan
              komitmen layanan profesional antara <strong>Rinz Group Inovasi</strong> (selanjutnya disebut{' '}
              <strong>PIHAK PERTAMA</strong>) dengan <strong>{clientName}</strong> (selanjutnya disebut{' '}
              <strong>PIHAK KEDUA</strong>). Seluruh ketentuan di bawah ini mengikat kedua belah pihak secara penuh
              selama masa berlaku kontrak.
            </p>

            {/* SECTION 1 */}
            <div style={{ textAlign: 'center', margin: '28px 0 12px 0' }}>
              <div style={{ fontSize: '28px', fontWeight: 800, lineHeight: 1.1 }}>1</div>
              <div style={{ fontSize: '14px', fontWeight: 800, marginTop: '8px', letterSpacing: '0.02em' }}>
                RUANG LINGKUP &amp; MASA BERLAKU KONTRAK
              </div>
            </div>
            <p style={{ textAlign: 'justify', marginBottom: '12px' }}>
              PIHAK PERTAMA menyediakan layanan teknologi, pemeliharaan sistem, dukungan teknis, serta pengelolaan
              layanan digital bagi PIHAK KEDUA dengan rincian periode berlaku mulai tanggal{' '}
              <strong>{fmtLongDate(contract.start_date)}</strong> sampai dengan{' '}
              <strong>{fmtLongDate(contract.end_date)}</strong>. Setiap permintaan layanan dan keluhan teknis wajib
              diajukan melalui Client Portal resmi Rinz Group agar tercatat dalam antrean SLA.
            </p>

            {/* SECTION 2 */}
            <div style={{ textAlign: 'center', margin: '28px 0 12px 0' }}>
              <div style={{ fontSize: '28px', fontWeight: 800, lineHeight: 1.1 }}>2</div>
              <div style={{ fontSize: '14px', fontWeight: 800, marginTop: '8px', letterSpacing: '0.02em' }}>
                KUOTA LAYANAN, ATURAN SLA &amp; SKEMA KOMERSIAL
              </div>
            </div>
            <ul style={{ paddingLeft: '22px', margin: '0 0 14px 0', listStyleType: 'disc' }}>
              <li style={{ marginBottom: '8px', textAlign: 'justify' }}>
                <strong>Kebijakan SLA:</strong> {contract.sla_policies?.name || 'SLA Standar Rinz Group'}
                {contract.sla_policies
                  ? ` (Target respon pertama ${contract.sla_policies.first_response_minutes} menit, target penyelesaian ${contract.sla_policies.resolution_minutes} menit).`
                  : '.'}
              </li>
              <li style={{ marginBottom: '8px', textAlign: 'justify' }}>
                <strong>Kuota Layanan Bulanan:</strong> Maksimal <strong>{contract.monthly_ticket_quota} tiket</strong>{' '}
                dan <strong>{Number(contract.monthly_hour_quota)} jam kerja teknis</strong> per bulan.
              </li>
              <li style={{ marginBottom: '8px', textAlign: 'justify' }}>
                <strong>Skema Retainer &amp; Bagi Hasil:</strong>{' '}
                {linkedAsset ? (
                  Number(contract.monthly_retainer_idr) > 0 ? (
                    <>
                      Retainer tetap sebesar <strong>{formatIDR(contract.monthly_retainer_idr)}/bulan</strong> ditambah
                      porsi bagi hasil Rinz Group sebesar{' '}
                      <strong>{Number(linkedAsset.ownership_pct)}%</strong> dari unit/aset{' '}
                      <strong>{linkedAsset.name}</strong>.
                    </>
                  ) : (
                    <>
                      Skema kemitraan bagi hasil murni dengan porsi Rinz Group sebesar{' '}
                      <strong>{Number(linkedAsset.ownership_pct)}%</strong> dari pendapatan/aset{' '}
                      <strong>{linkedAsset.name}</strong> (tanpa biaya retainer tetap bulanan).
                    </>
                  )
                ) : (
                  <>
                    Biaya retainer layanan sebesar <strong>{formatIDR(contract.monthly_retainer_idr)}/bulan</strong>.
                  </>
                )}
              </li>
              <li style={{ marginBottom: '8px', textAlign: 'justify' }}>
                <strong>Tarif Kelebihan Jam (Overage) / Out-of-Scope:</strong> Pekerjaan di luar kuota atau di luar
                cakupan retainer dikenakan tarif sebesar{' '}
                <strong>{formatIDR(contract.overage_hourly_rate_idr)}/jam</strong> dan ditagihkan melalui sistem ERP
                Billing Rinz Group.
              </li>
            </ul>

            {/* SECTION 3 */}
            <div style={{ textAlign: 'center', margin: '28px 0 12px 0' }}>
              <div style={{ fontSize: '28px', fontWeight: 800, lineHeight: 1.1 }}>3</div>
              <div style={{ fontSize: '14px', fontWeight: 800, marginTop: '8px', letterSpacing: '0.02em' }}>
                KERAHASIAAN, TRANSPARANSI &amp; KETENTUAN TAMBAHAN
              </div>
            </div>
            <p style={{ textAlign: 'justify', marginBottom: '12px' }}>
              Kedua belah pihak wajib menjaga kerahasiaan data bisnis, kredensial akses sistem, kode sumber, serta
              laporan keuangan yang dipertukarkan selama kerja sama berlangsung. Pembayaran tagihan dilakukan ke
              rekening resmi perusahaan yang tercantum pada invoice ERP Rinz Group.
            </p>
            {contract.custom_clauses && contract.custom_clauses.trim().length > 0 && (
              <div
                style={{
                  marginTop: '12px',
                  padding: '12px 14px',
                  borderLeft: '3px solid #000000',
                  backgroundColor: '#F9F9F9',
                  whiteSpace: 'pre-wrap',
                  textAlign: 'justify',
                }}
              >
                <strong>Ketentuan Khusus:</strong>
                <br />
                {contract.custom_clauses}
              </div>
            )}

            {/* PENUTUP */}
            <div style={{ textAlign: 'center', margin: '30px 0 12px 0', fontSize: '14px', fontWeight: 800 }}>
              PENUTUP
            </div>
            <p style={{ textAlign: 'justify', marginBottom: '34px' }}>
              Demikian Perjanjian Kerja Sama ini dibuat dan disahkan secara elektronik melalui platform resmi Rinz Group
              untuk dipatuhi oleh kedua belah pihak dengan penuh tanggung jawab dan itikad baik.
            </p>

            {/* BLOK TANDA TANGAN DUA PIHAK */}
            <div style={{ fontWeight: 700, fontSize: '13.5px', marginBottom: '14px' }}>
              Bekasi, {docDateLabel}
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '32px',
                alignItems: 'end',
              }}
            >
              {/* PIHAK PERTAMA */}
              <div>
                <div style={{ fontWeight: 700, fontSize: '13.5px', marginBottom: '10px' }}>
                  Rinz Group Executive Management,
                </div>
                <div
                  style={{
                    height: '86px',
                    display: 'flex',
                    alignItems: 'center',
                    fontStyle: 'italic',
                    fontSize: '11px',
                    color: '#4B4B52',
                  }}
                >
                  Disahkan secara elektronik oleh Rinz Group Inovasi
                </div>
                <div style={{ fontWeight: 800, fontSize: '13.5px', textTransform: 'uppercase' }}>
                  LAKSMANA IBRAHIM RINO
                </div>
                <div style={{ fontWeight: 700, fontSize: '12px', marginTop: '2px' }}>
                  CHAIRMAN RINZ GROUP INOVASI
                </div>
              </div>

              {/* PIHAK KEDUA (KLIEN — TTD OTOMATIS TERTEMPEL) */}
              <div>
                <div style={{ fontWeight: 700, fontSize: '13.5px', marginBottom: '10px' }}>
                  Pihak Kedua ({clientName}),
                </div>
                <div
                  style={{
                    height: '86px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-start',
                  }}
                >
                  {contract.client_signature_url ? (
                    <img
                      src={contract.client_signature_url}
                      alt={`Tanda tangan ${contract.client_signer_name}`}
                      style={{ maxHeight: '82px', maxWidth: '220px', objectFit: 'contain' }}
                    />
                  ) : (
                    <span
                      style={{
                        border: '1px dashed #9CA3AF',
                        padding: '10px 14px',
                        fontSize: '11px',
                        color: '#6B7280',
                      }}
                    >
                      Menunggu Tanda Tangan Klien
                    </span>
                  )}
                </div>
                <div style={{ fontWeight: 800, fontSize: '13.5px', textTransform: 'uppercase' }}>
                  {contract.client_signer_name || '( _______________________ )'}
                </div>
                <div style={{ fontWeight: 700, fontSize: '12px', marginTop: '2px' }}>
                  PERWAKILAN RESMI {clientName.toUpperCase()}
                </div>
                {contract.client_signed_at && (
                  <div style={{ fontSize: '10px', color: '#4B4B52', marginTop: '3px' }}>
                    TTD Elektronik: {new Date(contract.client_signed_at).toLocaleString('id-ID')}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* PANEL TANDA TANGAN DIGITAL KLIEN (Hanya muncul jika canSign && belum TTD) */}
          {canSign && !isSigned && (
            <form
              onSubmit={handleSignSubmit}
              className="mx-auto max-w-[210mm] space-y-4 rounded-xl border border-[#0B0B0D]/15 bg-white p-6 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#0B0B0D]/10 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-[#0B0B0D]">Tanda Tangan Digital Kontrak</h3>
                  <p className="text-xs text-[#4B4B52]">
                    Isi nama asli Anda lalu gambar atau unggah tanda tangan. Tanda tangan otomatis ditempel ke dokumen di atas.
                  </p>
                </div>
              </div>

              <div>
                <label htmlFor="sig-real-name" className="mb-1.5 block text-xs font-bold text-[#0B0B0D]">
                  Nama Lengkap Asli Penandatangan (Wajib)
                </label>
                <input
                  id="sig-real-name"
                  required
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 text-sm font-semibold text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                />
              </div>

              <div className="inline-flex rounded-lg border border-[#0B0B0D]/12 bg-[#F6F6F5] p-1">
                <button
                  type="button"
                  onClick={() => setSignMode('draw')}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold ${
                    signMode === 'draw' ? 'bg-[#0B0B0D] text-white' : 'text-[#4B4B52]'
                  }`}
                >
                  <PenNib size={14} weight="bold" /> Gambar Tanda Tangan
                </button>
                <button
                  type="button"
                  onClick={() => setSignMode('upload')}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold ${
                    signMode === 'upload' ? 'bg-[#0B0B0D] text-white' : 'text-[#4B4B52]'
                  }`}
                >
                  <UploadSimple size={14} weight="bold" /> Upload Gambar TTD
                </button>
              </div>

              {signMode === 'draw' ? (
                <div className="space-y-2">
                  <div className="relative overflow-hidden rounded-xl border border-dashed border-[#0B0B0D]/25 bg-[#F6F6F5]">
                    <canvas
                      ref={canvasRef}
                      width={640}
                      height={190}
                      onPointerDown={startDraw}
                      onPointerMove={moveDraw}
                      onPointerUp={endDraw}
                      onPointerCancel={endDraw}
                      className="h-[170px] w-full cursor-crosshair touch-none bg-white"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#4B4B52]">
                    <span>Goreskan tanda tangan Anda di kotak putih di atas (mendukung layar sentuh &amp; mouse).</span>
                    <button
                      type="button"
                      onClick={clearCanvas}
                      className="inline-flex items-center gap-1 rounded-md border border-[#0B0B0D]/15 bg-white px-2.5 py-1 font-semibold text-[#0B0B0D] hover:bg-[#F6F6F5]"
                    >
                      <Eraser size={13} /> Hapus
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => handleUploadSig(e.target.files?.[0] || null)}
                    className="block w-full rounded-lg border border-dashed border-[#0B0B0D]/25 bg-[#F6F6F5] p-3 text-xs text-[#0B0B0D] file:mr-3 file:rounded-md file:border-0 file:bg-[#0B0B0D] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
                  />
                  {uploadedSig && (
                    <div className="flex items-center justify-center rounded-xl border border-[#0B0B0D]/12 bg-white p-4">
                      <img src={uploadedSig} alt="Pratinjau tanda tangan" className="max-h-28 object-contain" />
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0B0B0D] px-5 text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
              >
                <CheckCircle size={16} weight="bold" aria-hidden="true" />
                <span>{isSubmitting ? 'Menyimpan Tanda Tangan...' : 'Sah & Tempel Tanda Tangan ke Dokumen'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
