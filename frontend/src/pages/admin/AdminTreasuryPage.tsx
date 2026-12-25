import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts'
import { supabase } from '../../services/supabase'
import { useUI } from '../../context/UIContext'
import { useMember } from '../../context/MemberContext'
import { formatIDR, isFinanceRole, uploadJagoPdfForPreview } from '../../services/finance'
import type {
  AssetStatus,
  BankMutation,
  BusinessAsset,
  EquityHolding,
  JagoPdfPreviewResponse,
  MutationDirection,
  ParsedJagoTransaction,
} from '../../types/finance'

type ActiveTab = 'mutations' | 'assets' | 'equity'

const EQUITY_SHADES = ['#0B0B0D', '#52525B', '#A1A1AA', '#D4D4D8', '#27272A']

type PreviewRow = ParsedJagoTransaction & {
  isDuplicate: boolean
  selected: boolean
}

export function AdminTreasuryPage() {
  const { showAlert } = useUI()
  const { profile } = useMember()
  const [searchParams] = useSearchParams()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const initialTab = searchParams.get('tab')
  const [activeTab, setActiveTab] = useState<ActiveTab>(
    initialTab === 'assets' || initialTab === 'equity' ? initialTab : 'mutations'
  )
  const [assets, setAssets] = useState<BusinessAsset[]>([])
  const [mutations, setMutations] = useState<BankMutation[]>([])
  const [equityHoldings, setEquityHoldings] = useState<EquityHolding[]>([])
  const [isLoading, setIsLoading] = useState(true)

  // Bank Jago PDF Import State
  const [isParsingPdf, setIsParsingPdf] = useState(false)
  const [isImportingPdf, setIsImportingPdf] = useState(false)
  const [pdfMeta, setPdfMeta] = useState<Omit<JagoPdfPreviewResponse, 'transactions'> | null>(null)
  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([])

  // Manual Mutation Form State
  const [isSavingTx, setIsSavingTx] = useState(false)
  const [txDirection, setTxDirection] = useState<MutationDirection>('IN')
  const [txAmount, setTxAmount] = useState<string>('')
  const [txPocket, setTxPocket] = useState('')
  const [txDescription, setTxDescription] = useState('')
  const [txAssetId, setTxAssetId] = useState<string>('')
  const [txDate, setTxDate] = useState(() => new Date().toISOString().slice(0, 10))

  // Asset CRUD Form State
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null)
  const [isSavingAsset, setIsSavingAsset] = useState(false)
  const [assetTicker, setAssetTicker] = useState('')
  const [assetName, setAssetName] = useState('')
  const [assetPct, setAssetPct] = useState<string>('20')
  const [assetProfitSource, setAssetProfitSource] = useState('')
  const [assetKeyword, setAssetKeyword] = useState('')
  const [assetValuation, setAssetValuation] = useState<string>('0')
  const [assetStatus, setAssetStatus] = useState<AssetStatus>('active')

  // Equity Holdings CRUD State
  const [editingEquityId, setEditingEquityId] = useState<string | null>(null)
  const [isSavingEquity, setIsSavingEquity] = useState(false)
  const [holderName, setHolderName] = useState('')
  const [roleLabel, setRoleLabel] = useState('')
  const [sharePct, setSharePct] = useState<string>('10')
  const [shareUnits, setShareUnits] = useState<string>('0')
  const [equityNotes, setEquityNotes] = useState('')

  const canEdit = isFinanceRole(profile?.appRole, profile?.position?.title)

  const fetchAll = async () => {
    const [assetsRes, mutationsRes, equityRes] = await Promise.all([
      supabase.from('business_assets').select('*').order('ownership_pct', { ascending: false }),
      supabase
        .from('bank_mutations')
        .select('*, business_asset:business_assets(id, ticker, name, ownership_pct), creator:employee_profiles(name)')
        .order('occurred_at', { ascending: false }),
      supabase.from('equity_holdings').select('*').order('share_pct', { ascending: false }),
    ])

    if (assetsRes.data) setAssets(assetsRes.data as BusinessAsset[])
    if (!equityRes.error && equityRes.data) {
      setEquityHoldings(equityRes.data as EquityHolding[])
    }
    if (mutationsRes.data) {
      const formatted = mutationsRes.data.map((t: Record<string, unknown>) => ({
        ...t,
        business_asset: Array.isArray(t.business_asset) ? t.business_asset[0] : t.business_asset,
        creator: Array.isArray(t.creator) ? t.creator[0] : t.creator,
      })) as BankMutation[]
      setMutations(formatted)
    }
    setIsLoading(false)
  }

  useEffect(() => {
    void fetchAll()
  }, [])

  const existingHashes = useMemo(
    () => new Set(mutations.map((m) => m.tx_hash).filter(Boolean) as string[]),
    [mutations]
  )

  const totalBalance = useMemo(
    () =>
      mutations.reduce(
        (sum, m) => sum + (m.direction === 'IN' ? Number(m.amount_idr) : -Number(m.amount_idr)),
        0
      ),
    [mutations]
  )

  const handlePdfSelected = async (file: File | null) => {
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      await showAlert('Pilih file PDF e-Statement dari Bank Jago.', 'Format Tidak Valid')
      return
    }

    setIsParsingPdf(true)
    try {
      const res = await uploadJagoPdfForPreview(file, assets)
      setPdfMeta({
        pocket_name: res.pocket_name,
        period: res.period,
        parser_mode: res.parser_mode,
        filename: res.filename,
        summary: res.summary,
      })
      const rows: PreviewRow[] = res.transactions.map((tx) => {
        const isDuplicate = existingHashes.has(tx.tx_hash)
        return { ...tx, isDuplicate, selected: !isDuplicate }
      })
      setPreviewRows(rows)
      if (rows.length === 0) {
        await showAlert(
          'Tidak ada baris mutasi yang terdeteksi dari PDF ini. Pastikan PDF bukan hasil scan gambar.',
          'PDF Kosong'
        )
      }
    } catch (err) {
      await showAlert(
        err instanceof Error ? err.message : 'Gagal membaca file PDF Bank Jago.',
        'Error Parse PDF'
      )
    } finally {
      setIsParsingPdf(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleConfirmImportPdf = async () => {
    if (!profile) return
    const toInsert = previewRows.filter((r) => r.selected && !r.isDuplicate)
    if (toInsert.length === 0) {
      await showAlert('Tidak ada transaksi baru yang dipilih untuk disimpan.', 'Info')
      return
    }

    setIsImportingPdf(true)
    const payload = toInsert.map((r) => ({
      tx_hash: r.tx_hash,
      source: 'jago_pdf' as const,
      direction: r.direction,
      amount_idr: r.amount_idr,
      balance_after_idr: r.balance_after_idr,
      pocket_name: r.pocket_name || pdfMeta?.pocket_name || '',
      counterparty: r.counterparty || '',
      description: r.description,
      business_asset_id: r.business_asset_id || null,
      occurred_at: r.occurred_at,
      source_filename: pdfMeta?.filename || 'bank-jago.pdf',
      created_by: profile.id,
    }))

    const { error } = await supabase
      .from('bank_mutations')
      .upsert(payload, { onConflict: 'tx_hash', ignoreDuplicates: true })

    if (error) {
      await showAlert('Gagal menyimpan mutasi PDF: ' + error.message, 'Error')
    } else {
      await showAlert(
        `${toInsert.length} transaksi Bank Jago berhasil disimpan ke Laporan Keuangan Terpusat.`,
        'Import Berhasil'
      )
      setPdfMeta(null)
      setPreviewRows([])
      await fetchAll()
    }
    setIsImportingPdf(false)
  }

  const handleSaveManualTx = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile) return
    const amountNum = Number(txAmount)
    if (!amountNum || amountNum <= 0) {
      await showAlert('Masukkan nominal IDR yang valid.', 'Validasi')
      return
    }
    if (!txDescription.trim()) {
      await showAlert('Masukkan keterangan transaksi.', 'Validasi')
      return
    }

    setIsSavingTx(true)
    const { error } = await supabase.from('bank_mutations').insert({
      source: 'manual',
      direction: txDirection,
      amount_idr: Math.round(amountNum),
      pocket_name: txPocket.trim(),
      description: txDescription.trim(),
      business_asset_id: txAssetId || null,
      occurred_at: new Date(`${txDate}T12:00:00+07:00`).toISOString(),
      created_by: profile.id,
    })

    if (error) {
      await showAlert('Gagal mencatat transaksi: ' + error.message, 'Error')
    } else {
      setTxAmount('')
      setTxPocket('')
      setTxDescription('')
      setTxAssetId('')
      await fetchAll()
    }
    setIsSavingTx(false)
  }

  const handleReassignAsset = async (mutationId: string, newAssetId: string) => {
    const { error } = await supabase
      .from('bank_mutations')
      .update({ business_asset_id: newAssetId || null })
      .eq('id', mutationId)
    if (error) {
      await showAlert('Gagal memperbarui pemetaan aset: ' + error.message, 'Error')
      return
    }
    await fetchAll()
  }

  const handleDeleteMutation = async (mutationId: string) => {
    const { error } = await supabase.from('bank_mutations').delete().eq('id', mutationId)
    if (error) {
      await showAlert('Gagal menghapus transaksi: ' + error.message, 'Error')
      return
    }
    await fetchAll()
  }

  const resetAssetForm = () => {
    setEditingAssetId(null)
    setAssetTicker('')
    setAssetName('')
    setAssetPct('20')
    setAssetProfitSource('')
    setAssetKeyword('')
    setAssetValuation('0')
    setAssetStatus('active')
  }

  const startEditAsset = (asset: BusinessAsset) => {
    setEditingAssetId(asset.id)
    setAssetTicker(asset.ticker)
    setAssetName(asset.name)
    setAssetPct(String(asset.ownership_pct))
    setAssetProfitSource(asset.profit_source || '')
    setAssetKeyword(asset.jago_pocket_keyword || '')
    setAssetValuation(String(asset.valuation_idr || 0))
    setAssetStatus(asset.status)
  }

  const handleSaveAsset = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!assetTicker.trim() || !assetName.trim()) {
      await showAlert('Kode dan Nama Usaha wajib diisi.', 'Validasi')
      return
    }
    const pct = Number(assetPct)
    if (Number.isNaN(pct) || pct < 0 || pct > 100) {
      await showAlert('Persentase kepemilikan harus antara 0 sampai 100%.', 'Validasi')
      return
    }

    setIsSavingAsset(true)
    const payload = {
      ticker: assetTicker.trim().toUpperCase(),
      name: assetName.trim(),
      ownership_pct: pct,
      profit_source: assetProfitSource.trim(),
      jago_pocket_keyword: assetKeyword.trim(),
      valuation_idr: Math.max(0, Math.round(Number(assetValuation) || 0)),
      status: assetStatus,
      updated_at: new Date().toISOString(),
    }

    const { error } = editingAssetId
      ? await supabase.from('business_assets').update(payload).eq('id', editingAssetId)
      : await supabase.from('business_assets').insert(payload)

    if (error) {
      await showAlert('Gagal menyimpan aset usaha: ' + error.message, 'Error')
    } else {
      resetAssetForm()
      await fetchAll()
    }
    setIsSavingAsset(false)
  }

  const resetEquityForm = () => {
    setEditingEquityId(null)
    setHolderName('')
    setRoleLabel('')
    setSharePct('10')
    setShareUnits('0')
    setEquityNotes('')
  }

  const startEditEquity = (h: EquityHolding) => {
    setEditingEquityId(h.id)
    setHolderName(h.holder_name)
    setRoleLabel(h.role_label || '')
    setSharePct(String(h.share_pct))
    setShareUnits(String(h.share_units || 0))
    setEquityNotes(h.notes || '')
  }

  const handleSaveEquity = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!holderName.trim()) {
      await showAlert('Nama pemegang saham wajib diisi.', 'Validasi')
      return
    }
    const pct = Number(sharePct)
    if (Number.isNaN(pct) || pct <= 0 || pct > 100) {
      await showAlert('Persentase kepemilikan harus antara 0.01 sampai 100%.', 'Validasi')
      return
    }

    const otherTotal = equityHoldings
      .filter((h) => h.id !== editingEquityId)
      .reduce((sum, h) => sum + Number(h.share_pct || 0), 0)
    if (otherTotal + pct > 100.001) {
      await showAlert(
        `Total kepemilikan akan menjadi ${(otherTotal + pct).toFixed(2)}% (melebihi 100%). Sisa porsi tersedia: ${Math.max(0, 100 - otherTotal).toFixed(2)}%.`,
        'Melebihi 100%'
      )
      return
    }

    setIsSavingEquity(true)
    const payload = {
      holder_name: holderName.trim(),
      role_label: roleLabel.trim(),
      share_pct: pct,
      share_units: Math.max(0, Math.round(Number(shareUnits) || 0)),
      notes: equityNotes.trim(),
      updated_at: new Date().toISOString(),
    }

    const { error } = editingEquityId
      ? await supabase.from('equity_holdings').update(payload).eq('id', editingEquityId)
      : await supabase.from('equity_holdings').insert(payload)

    if (error) {
      await showAlert('Gagal menyimpan data saham: ' + error.message, 'Error')
    } else {
      resetEquityForm()
      await fetchAll()
    }
    setIsSavingEquity(false)
  }

  const handleDeleteEquity = async (id: string) => {
    const { error } = await supabase.from('equity_holdings').delete().eq('id', id)
    if (error) {
      await showAlert('Gagal menghapus pemegang saham: ' + error.message, 'Error')
      return
    }
    if (editingEquityId === id) resetEquityForm()
    await fetchAll()
  }

  const totalEquityPct = useMemo(
    () => Number(equityHoldings.reduce((sum, h) => sum + Number(h.share_pct || 0), 0).toFixed(2)),
    [equityHoldings]
  )

  const equityPreviewChart = useMemo(() => {
    const slices = equityHoldings.map((h) => ({
      id: h.id,
      name: h.holder_name,
      value: Number(h.share_pct || 0),
      isRemainder: false,
    }))
    const rem = Math.max(0, Number((100 - totalEquityPct).toFixed(2)))
    if (rem > 0) {
      slices.push({ id: 'rem', name: 'Belum Dialokasikan', value: rem, isRemainder: true })
    }
    return slices
  }, [equityHoldings, totalEquityPct])

  if (isLoading) {
    return (
      <div className="finance-workbench -m-4 flex min-h-screen items-center justify-center bg-[#F2F2F4] text-[#0B0B0D] sm:-m-6 lg:-m-10">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#0B0B0D]/15 border-t-[#0B0B0D]" />
      </div>
    )
  }

  if (!canEdit) {
    return (
      <div className="finance-workbench -m-4 flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F2F2F4] p-6 text-center text-[#0B0B0D] sm:-m-6 lg:-m-10">
        <h1 className="text-xl font-bold">Akses Ditolak</h1>
        <p className="text-sm text-[#52525B]">
          Hanya Chairman, CFO, dan Finance Auditor yang dapat mengelola Treasury.
        </p>
      </div>
    )
  }

  const selectedImportCount = previewRows.filter((r) => r.selected && !r.isDuplicate).length

  return (
    <div className="finance-workbench -m-4 min-h-screen bg-[#F2F2F4] px-4 py-6 text-[#0B0B0D] sm:-m-6 sm:px-8 sm:py-8 lg:-m-10 lg:px-10 lg:py-10">
      <div className="mx-auto max-w-[1320px] space-y-8">
        {/* HEADER */}
        <header className="flex flex-col gap-5 border-b border-[#0B0B0D]/10 pb-7 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-[#0B0B0D]">
              Treasury Admin (IDR)
            </h1>
            <p className="mt-1 text-sm text-[#52525B]">
              Import laporan PDF Bank Jago, kelola portofolio usaha, dan verifikasi mutasi kas.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <p className="text-xs font-medium text-[#52525B]">Saldo Kas Bank Jago</p>
              <p className="text-2xl font-extrabold tracking-tight text-[#0B0B0D]">
                {formatIDR(totalBalance)}
              </p>
            </div>
            <Link
              to="/finance"
              className="inline-flex min-h-[44px] items-center rounded-full border border-[#0B0B0D]/20 bg-white px-4 py-2 text-xs font-semibold text-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white"
            >
              Lihat Finance Workspace
            </Link>
          </div>
        </header>

        {/* TABS */}
        <div role="tablist" aria-label="Menu Treasury Admin" className="flex flex-wrap gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'mutations'}
            onClick={() => setActiveTab('mutations')}
            className={`min-h-[44px] rounded-full px-5 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'mutations'
                ? 'bg-[#0B0B0D] text-white'
                : 'border border-[#0B0B0D]/12 bg-white text-[#27272A] hover:border-[#0B0B0D]/40'
            }`}
          >
            Mutasi & Upload PDF ({mutations.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'assets'}
            onClick={() => setActiveTab('assets')}
            className={`min-h-[44px] rounded-full px-5 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'assets'
                ? 'bg-[#0B0B0D] text-white'
                : 'border border-[#0B0B0D]/12 bg-white text-[#27272A] hover:border-[#0B0B0D]/40'
            }`}
          >
            Portofolio Aset Usaha ({assets.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'equity'}
            onClick={() => setActiveTab('equity')}
            className={`min-h-[44px] rounded-full px-5 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'equity'
                ? 'bg-[#0B0B0D] text-white'
                : 'border border-[#0B0B0D]/12 bg-white text-[#27272A] hover:border-[#0B0B0D]/40'
            }`}
          >
            Kepemilikan & Saham ({equityHoldings.length})
          </button>
        </div>

        {/* TAB 1: MUTATIONS & PDF UPLOAD */}
        {activeTab === 'mutations' && (
          <div className="space-y-8">
            {/* UPLOAD PDF FOCAL PANEL (Inverted Monochrome) */}
            <div className="on-dark rounded-[24px] bg-[#0B0B0D] p-6 text-white">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-bold text-white">
                    Import e-Statement PDF Bank Jago
                  </h2>
                  <p className="mt-1 text-xs text-white/70">
                    Pilih file PDF mutasi dari aplikasi Bank Jago. Baris transaksi diekstrak otomatis dengan deteksi Kantong dan anti-duplikat.
                  </p>
                </div>
                <div className="shrink-0">
                  <input
                    ref={fileInputRef}
                    id="jago-pdf-input"
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={(e) => void handlePdfSelected(e.target.files?.[0] ?? null)}
                  />
                  <button
                    type="button"
                    disabled={isParsingPdf}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[44px] rounded-full bg-white px-5 py-2.5 text-xs font-bold text-[#0B0B0D] transition-colors hover:bg-white/90 disabled:opacity-50"
                  >
                    {isParsingPdf ? 'Membaca PDF...' : 'Pilih File PDF Bank Jago'}
                  </button>
                </div>
              </div>

              {pdfMeta && previewRows.length > 0 && (
                <div className="mt-6 space-y-4 border-t border-white/15 pt-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-white/80">
                      <span className="font-bold text-white">{pdfMeta.filename}</span>
                      {pdfMeta.pocket_name && <span> | Kantong: {pdfMeta.pocket_name}</span>}
                      {pdfMeta.period && <span> | {pdfMeta.period}</span>}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPdfMeta(null)
                          setPreviewRows([])
                        }}
                        className="min-h-[40px] rounded-full border border-white/25 px-4 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={isImportingPdf || selectedImportCount === 0}
                        onClick={() => void handleConfirmImportPdf()}
                        className="min-h-[40px] rounded-full bg-white px-4 py-1.5 text-xs font-bold text-[#0B0B0D] hover:bg-white/90 disabled:opacity-50"
                      >
                        {isImportingPdf
                          ? 'Menyimpan...'
                          : `Simpan ${selectedImportCount} Transaksi`}
                      </button>
                    </div>
                  </div>

                  <div className="max-h-96 overflow-auto rounded-2xl bg-white text-[#0B0B0D]">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 border-b border-[#0B0B0D]/10 bg-[#F2F2F4] text-[#52525B]">
                        <tr>
                          <th className="p-3">Pilih</th>
                          <th className="p-3">Tanggal</th>
                          <th className="p-3">Keterangan & Kantong</th>
                          <th className="p-3">Unit Usaha</th>
                          <th className="p-3 text-right">Nominal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#0B0B0D]/6">
                        {previewRows.map((row, idx) => (
                          <tr
                            key={row.tx_hash + idx}
                            className={row.isDuplicate ? 'opacity-45' : 'hover:bg-[#F2F2F4]/60'}
                          >
                            <td className="p-3">
                              {row.isDuplicate ? (
                                <span className="rounded-full bg-[#F2F2F4] px-2.5 py-0.5 text-[10px] font-bold text-[#52525B]">
                                  Duplikat
                                </span>
                              ) : (
                                <input
                                  type="checkbox"
                                  aria-label={`Pilih transaksi ${row.description}`}
                                  checked={row.selected}
                                  onChange={(e) =>
                                    setPreviewRows((prev) =>
                                      prev.map((r, i) =>
                                        i === idx ? { ...r, selected: e.target.checked } : r
                                      )
                                    )
                                  }
                                />
                              )}
                            </td>
                            <td className="p-3 whitespace-nowrap text-[#52525B]">
                              {new Date(row.occurred_at).toLocaleDateString('id-ID')}
                            </td>
                            <td className="p-3">
                              <p className="font-semibold text-[#0B0B0D]">{row.description}</p>
                              {row.pocket_name && (
                                <p className="text-[11px] text-[#71717A]">
                                  Kantong: {row.pocket_name}
                                </p>
                              )}
                            </td>
                            <td className="p-3">
                              <select
                                aria-label="Pilih unit usaha"
                                disabled={row.isDuplicate}
                                value={row.business_asset_id || ''}
                                onChange={(e) =>
                                  setPreviewRows((prev) =>
                                    prev.map((r, i) =>
                                      i === idx
                                        ? { ...r, business_asset_id: e.target.value || null }
                                        : r
                                    )
                                  )
                                }
                                className="rounded-lg border border-[#0B0B0D]/15 bg-white px-2.5 py-1.5 text-xs text-[#0B0B0D]"
                              >
                                <option value="">Umum / Operasional</option>
                                {assets.map((a) => (
                                  <option key={a.id} value={a.id}>
                                    {a.name} ({Number(a.ownership_pct)}%)
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="p-3 text-right font-bold whitespace-nowrap">
                              {row.direction === 'IN' ? '+' : '-'}
                              {formatIDR(row.amount_idr)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              {/* MANUAL INPUT FORM */}
              <div className="min-w-0 rounded-[24px] border border-[#0B0B0D]/8 bg-white p-6 lg:col-span-4">
                <h2 className="mb-5 text-base font-bold text-[#0B0B0D]">
                  Catat Transaksi Manual
                </h2>
                <form onSubmit={handleSaveManualTx} className="space-y-4">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      aria-pressed={txDirection === 'IN'}
                      onClick={() => setTxDirection('IN')}
                      className={`min-h-[44px] rounded-full text-xs font-bold transition-colors ${
                        txDirection === 'IN'
                          ? 'bg-[#0B0B0D] text-white'
                          : 'border border-[#0B0B0D]/15 bg-white text-[#52525B]'
                      }`}
                    >
                      Masuk (+)
                    </button>
                    <button
                      type="button"
                      aria-pressed={txDirection === 'OUT'}
                      onClick={() => setTxDirection('OUT')}
                      className={`min-h-[44px] rounded-full text-xs font-bold transition-colors ${
                        txDirection === 'OUT'
                          ? 'bg-[#0B0B0D] text-white'
                          : 'border border-[#0B0B0D]/15 bg-white text-[#52525B]'
                      }`}
                    >
                      Keluar (-)
                    </button>
                  </div>

                  <div>
                    <label htmlFor="tx-amount" className="mb-1.5 block text-xs font-semibold text-[#52525B]">
                      Nominal (IDR)
                    </label>
                    <input
                      id="tx-amount"
                      type="number"
                      min="1"
                      value={txAmount}
                      onChange={(e) => setTxAmount(e.target.value)}
                      placeholder="contoh: 2500000"
                      className="min-h-[44px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F2F2F4] px-3.5 py-2 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label htmlFor="tx-asset" className="mb-1.5 block text-xs font-semibold text-[#52525B]">
                      Unit Usaha Terkait
                    </label>
                    <select
                      id="tx-asset"
                      value={txAssetId}
                      onChange={(e) => setTxAssetId(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-[#0B0B0D]/15 bg-white px-3.5 py-2 text-sm text-[#0B0B0D]"
                    >
                      <option value="">Umum / Operasional</option>
                      {assets.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({Number(a.ownership_pct)}%)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="tx-pocket" className="mb-1.5 block text-xs font-semibold text-[#52525B]">
                      Nama Kantong Bank Jago
                    </label>
                    <input
                      id="tx-pocket"
                      type="text"
                      value={txPocket}
                      onChange={(e) => setTxPocket(e.target.value)}
                      placeholder="contoh: Kantong ROFERS"
                      className="min-h-[44px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F2F2F4] px-3.5 py-2 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label htmlFor="tx-date" className="mb-1.5 block text-xs font-semibold text-[#52525B]">
                      Tanggal Transaksi
                    </label>
                    <input
                      id="tx-date"
                      type="date"
                      value={txDate}
                      onChange={(e) => setTxDate(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F2F2F4] px-3.5 py-2 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label htmlFor="tx-desc" className="mb-1.5 block text-xs font-semibold text-[#52525B]">
                      Keterangan
                    </label>
                    <input
                      id="tx-desc"
                      type="text"
                      value={txDescription}
                      onChange={(e) => setTxDescription(e.target.value)}
                      placeholder="contoh: Bagi hasil bulan Desember"
                      className="min-h-[44px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F2F2F4] px-3.5 py-2 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSavingTx}
                    className="min-h-[44px] w-full rounded-full bg-[#0B0B0D] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-50"
                  >
                    {isSavingTx ? 'Menyimpan...' : 'Simpan Transaksi'}
                  </button>
                </form>
              </div>

              {/* MUTATIONS TABLE */}
              <div className="min-w-0 rounded-[24px] border border-[#0B0B0D]/8 bg-white p-6 lg:col-span-8">
                <h2 className="mb-5 text-base font-bold text-[#0B0B0D]">
                  Riwayat Mutasi Terpusat
                </h2>
                {mutations.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#0B0B0D]/15 bg-[#F2F2F4]/60 p-8 text-center text-sm text-[#52525B]">
                    Belum ada data mutasi. Upload PDF Bank Jago di atas atau tambah transaksi manual.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#0B0B0D]/10 text-[#52525B]">
                        <tr>
                          <th className="pb-3 pr-3">Tanggal</th>
                          <th className="pb-3 px-2">Keterangan</th>
                          <th className="pb-3 px-2">Unit Usaha</th>
                          <th className="pb-3 px-2 text-right">Nominal</th>
                          <th className="pb-3 pl-2 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#0B0B0D]/6">
                        {mutations.map((tx) => (
                          <tr key={tx.id} className="hover:bg-[#F2F2F4]/60">
                            <td className="py-3 pr-3 whitespace-nowrap text-[#52525B]">
                              <p className="font-semibold text-[#0B0B0D]">
                                {new Date(tx.occurred_at).toLocaleDateString('id-ID')}
                              </p>
                              <p>{tx.source === 'jago_pdf' ? 'PDF Jago' : 'Manual'}</p>
                            </td>
                            <td className="py-3 px-2">
                              <p className="font-semibold text-[#0B0B0D]">{tx.description}</p>
                              {tx.pocket_name && (
                                <p className="text-[11px] text-[#71717A]">
                                  Kantong: {tx.pocket_name}
                                </p>
                              )}
                            </td>
                            <td className="py-3 px-2">
                              <select
                                aria-label={`Ubah unit usaha untuk ${tx.description}`}
                                value={tx.business_asset_id || ''}
                                onChange={(e) => void handleReassignAsset(tx.id, e.target.value)}
                                className="rounded-lg border border-[#0B0B0D]/15 bg-white px-2.5 py-1.5 text-xs text-[#0B0B0D]"
                              >
                                <option value="">Umum / Ops</option>
                                {assets.map((a) => (
                                  <option key={a.id} value={a.id}>
                                    {a.name} ({Number(a.ownership_pct)}%)
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-3 px-2 text-right font-bold whitespace-nowrap">
                              <span className={tx.direction === 'IN' ? 'text-[#0B0B0D]' : 'text-[#71717A]'}>
                                {tx.direction === 'IN' ? '+' : '-'}
                                {formatIDR(tx.amount_idr)}
                              </span>
                            </td>
                            <td className="py-3 pl-2 text-right">
                              <button
                                type="button"
                                onClick={() => void handleDeleteMutation(tx.id)}
                                className="rounded-full px-3 py-1 text-xs font-semibold text-[#52525B] hover:bg-[#0B0B0D] hover:text-white"
                              >
                                Hapus
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: BUSINESS ASSETS CRUD */}
        {activeTab === 'assets' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-[24px] border border-[#0B0B0D]/8 bg-white p-6 lg:col-span-4">
              <h2 className="mb-5 text-base font-bold text-[#0B0B0D]">
                {editingAssetId ? 'Edit Aset Usaha' : 'Tambah Aset Usaha'}
              </h2>
              <form onSubmit={handleSaveAsset} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="asset-ticker" className="mb-1.5 block text-xs font-semibold text-[#52525B]">
                      Kode
                    </label>
                    <input
                      id="asset-ticker"
                      type="text"
                      value={assetTicker}
                      onChange={(e) => setAssetTicker(e.target.value)}
                      placeholder="ROFERS"
                      className="min-h-[44px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F2F2F4] px-3 py-2 text-sm uppercase text-[#0B0B0D]"
                    />
                  </div>
                  <div>
                    <label htmlFor="asset-pct" className="mb-1.5 block text-xs font-semibold text-[#52525B]">
                      Porsi (%)
                    </label>
                    <input
                      id="asset-pct"
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={assetPct}
                      onChange={(e) => setAssetPct(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F2F2F4] px-3 py-2 text-sm text-[#0B0B0D]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="asset-name" className="mb-1.5 block text-xs font-semibold text-[#52525B]">
                    Nama Usaha
                  </label>
                  <input
                    id="asset-name"
                    type="text"
                    value={assetName}
                    onChange={(e) => setAssetName(e.target.value)}
                    placeholder="ROFERS-STORE"
                    className="min-h-[44px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F2F2F4] px-3.5 py-2 text-sm text-[#0B0B0D]"
                  />
                </div>

                <div>
                  <label htmlFor="asset-source" className="mb-1.5 block text-xs font-semibold text-[#52525B]">
                    Asal Keuntungan
                  </label>
                  <input
                    id="asset-source"
                    type="text"
                    value={assetProfitSource}
                    onChange={(e) => setAssetProfitSource(e.target.value)}
                    placeholder="15% dari Langganan XENN PROJECT"
                    className="min-h-[44px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F2F2F4] px-3.5 py-2 text-sm text-[#0B0B0D]"
                  />
                </div>

                <div>
                  <label htmlFor="asset-keyword" className="mb-1.5 block text-xs font-semibold text-[#52525B]">
                    Keyword Kantong / PDF
                  </label>
                  <input
                    id="asset-keyword"
                    type="text"
                    value={assetKeyword}
                    onChange={(e) => setAssetKeyword(e.target.value)}
                    placeholder="ROFERS, ROFERS-STORE"
                    className="min-h-[44px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F2F2F4] px-3.5 py-2 text-sm text-[#0B0B0D]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="asset-val" className="mb-1.5 block text-xs font-semibold text-[#52525B]">
                      Valuasi (IDR)
                    </label>
                    <input
                      id="asset-val"
                      type="number"
                      min="0"
                      value={assetValuation}
                      onChange={(e) => setAssetValuation(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F2F2F4] px-3 py-2 text-sm text-[#0B0B0D]"
                    />
                  </div>
                  <div>
                    <label htmlFor="asset-status" className="mb-1.5 block text-xs font-semibold text-[#52525B]">
                      Status
                    </label>
                    <select
                      id="asset-status"
                      value={assetStatus}
                      onChange={(e) => setAssetStatus(e.target.value as AssetStatus)}
                      className="min-h-[44px] w-full rounded-xl border border-[#0B0B0D]/15 bg-white px-3 py-2 text-sm text-[#0B0B0D]"
                    >
                      <option value="active">Active</option>
                      <option value="paused">Paused</option>
                      <option value="exited">Exited</option>
                    </select>
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={isSavingAsset}
                    className="min-h-[44px] flex-1 rounded-full bg-[#0B0B0D] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-50"
                  >
                    {isSavingAsset
                      ? 'Menyimpan...'
                      : editingAssetId
                        ? 'Simpan Perubahan'
                        : 'Tambah Aset'}
                  </button>
                  {editingAssetId && (
                    <button
                      type="button"
                      onClick={resetAssetForm}
                      className="min-h-[44px] rounded-full border border-[#0B0B0D]/20 px-4 py-2.5 text-xs font-semibold text-[#0B0B0D]"
                    >
                      Batal
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="rounded-[24px] border border-[#0B0B0D]/8 bg-white p-6 lg:col-span-8">
              <h2 className="mb-5 text-base font-bold text-[#0B0B0D]">
                Daftar Aset Usaha Terhubung
              </h2>
              <div className="divide-y divide-[#0B0B0D]/8">
                {assets.map((asset) => (
                  <div
                    key={asset.id}
                    className="flex flex-col justify-between gap-4 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[#0B0B0D] px-2.5 py-0.5 text-[11px] font-bold text-white">
                          {asset.ticker}
                        </span>
                        <h3 className="text-sm font-bold text-[#0B0B0D]">{asset.name}</h3>
                        <span className="rounded-full bg-[#F2F2F4] px-2.5 py-0.5 text-[11px] font-medium text-[#52525B]">
                          {asset.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#52525B]">{asset.profit_source}</p>
                      <p className="mt-0.5 text-[11px] text-[#71717A]">
                        Keyword PDF/Kantong: {asset.jago_pocket_keyword || 'Belum diatur'}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="text-xl font-extrabold text-[#0B0B0D]">
                          {Number(asset.ownership_pct)}%
                        </p>
                        <p className="text-[11px] text-[#71717A]">Porsi</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => startEditAsset(asset)}
                        className="min-h-[40px] rounded-full border border-[#0B0B0D]/20 px-4 py-1.5 text-xs font-semibold text-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white"
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: KEPEMILIKAN & SAHAM RINZ GROUP */}
        {activeTab === 'equity' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-[24px] border border-[#0B0B0D]/8 bg-white p-6 lg:col-span-4">
              <h2 className="mb-1 text-base font-bold text-[#0B0B0D]">
                {editingEquityId ? 'Edit Pemegang Saham' : 'Tambah Pemegang Saham'}
              </h2>
              <p className="mb-5 text-xs text-[#71717A]">
                Sisa porsi belum teralokasi: <strong className="text-[#0B0B0D]">{Math.max(0, Number((100 - totalEquityPct).toFixed(2)))}%</strong>
              </p>

              <form onSubmit={handleSaveEquity} className="space-y-4">
                <div>
                  <label htmlFor="eq-holder" className="mb-1.5 block text-xs font-semibold text-[#52525B]">
                    Nama Pemegang Saham / Entitas
                  </label>
                  <input
                    id="eq-holder"
                    type="text"
                    required
                    value={holderName}
                    onChange={(e) => setHolderName(e.target.value)}
                    placeholder="contoh: Laksmana Ibrahim Rino"
                    className="min-h-[44px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F2F2F4] px-3.5 py-2 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                  />
                </div>

                <div>
                  <label htmlFor="eq-role" className="mb-1.5 block text-xs font-semibold text-[#52525B]">
                    Peran / Jenis Saham
                  </label>
                  <input
                    id="eq-role"
                    type="text"
                    value={roleLabel}
                    onChange={(e) => setRoleLabel(e.target.value)}
                    placeholder="contoh: Founder, Investor, Cadangan ESOP"
                    className="min-h-[44px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F2F2F4] px-3.5 py-2 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="eq-pct" className="mb-1.5 block text-xs font-semibold text-[#52525B]">
                      Porsi Saham (%)
                    </label>
                    <input
                      id="eq-pct"
                      type="number"
                      step="0.01"
                      min="0.01"
                      max="100"
                      required
                      value={sharePct}
                      onChange={(e) => setSharePct(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F2F2F4] px-3 py-2 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="eq-units" className="mb-1.5 block text-xs font-semibold text-[#52525B]">
                      Jumlah Lembar (Opsional)
                    </label>
                    <input
                      id="eq-units"
                      type="number"
                      min="0"
                      value={shareUnits}
                      onChange={(e) => setShareUnits(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F2F2F4] px-3 py-2 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="eq-notes" className="mb-1.5 block text-xs font-semibold text-[#52525B]">
                    Catatan (Opsional)
                  </label>
                  <input
                    id="eq-notes"
                    type="text"
                    value={equityNotes}
                    onChange={(e) => setEquityNotes(e.target.value)}
                    placeholder="contoh: Akta pendirian / Seri Seed"
                    className="min-h-[44px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F2F2F4] px-3.5 py-2 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={isSavingEquity}
                    className="min-h-[44px] flex-1 rounded-full bg-[#0B0B0D] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-50"
                  >
                    {isSavingEquity
                      ? 'Menyimpan...'
                      : editingEquityId
                        ? 'Simpan Perubahan'
                        : 'Tambah Saham'}
                  </button>
                  {editingEquityId && (
                    <button
                      type="button"
                      onClick={resetEquityForm}
                      className="min-h-[44px] rounded-full border border-[#0B0B0D]/20 px-4 py-2.5 text-xs font-semibold text-[#0B0B0D]"
                    >
                      Batal
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="space-y-6 rounded-[24px] border border-[#0B0B0D]/8 bg-white p-6 lg:col-span-8">
              {/* Live Semi-Circle Preview */}
              <div className="flex flex-col items-center border-b border-[#0B0B0D]/8 pb-6">
                <div className="h-44 w-full max-w-[280px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={equityPreviewChart}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="86%"
                        startAngle={180}
                        endAngle={0}
                        innerRadius={68}
                        outerRadius={104}
                        paddingAngle={2}
                        stroke="none"
                      >
                        {equityPreviewChart.map((entry, idx) => (
                          <Cell
                            key={entry.id}
                            fill={
                              entry.isRemainder
                                ? '#E4E4E7'
                                : EQUITY_SHADES[idx % EQUITY_SHADES.length]
                            }
                          />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <p className="-mt-10 text-2xl font-extrabold text-[#0B0B0D]">{totalEquityPct}%</p>
                <p className="text-xs text-[#71717A]">Total Kepemilikan Teralokasi</p>
              </div>

              {equityHoldings.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#0B0B0D]/15 bg-[#F2F2F4]/60 p-8 text-center text-sm text-[#52525B]">
                  Belum ada pemegang saham terdaftar. Tambahkan lewat form di sebelah kiri.
                </div>
              ) : (
                <div className="divide-y divide-[#0B0B0D]/8">
                  {equityHoldings.map((holder, idx) => (
                    <div
                      key={holder.id}
                      className="flex flex-col justify-between gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className="mt-1.5 h-3 w-3 shrink-0 rounded-full"
                          style={{
                            backgroundColor: EQUITY_SHADES[idx % EQUITY_SHADES.length],
                          }}
                          aria-hidden="true"
                        />
                        <div>
                          <h3 className="text-sm font-bold text-[#0B0B0D]">{holder.holder_name}</h3>
                          <p className="text-xs text-[#52525B]">
                            {holder.role_label || 'Pemegang Saham'}
                            {holder.share_units > 0
                              ? ` | ${Number(holder.share_units).toLocaleString('id-ID')} lembar`
                              : ''}
                          </p>
                          {holder.notes && (
                            <p className="mt-0.5 text-[11px] text-[#71717A]">{holder.notes}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-lg font-extrabold text-[#0B0B0D]">
                          {Number(holder.share_pct)}%
                        </span>
                        <button
                          type="button"
                          onClick={() => startEditEquity(holder)}
                          className="min-h-[38px] rounded-full border border-[#0B0B0D]/20 px-3.5 py-1 text-xs font-semibold text-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteEquity(holder.id)}
                          className="min-h-[38px] rounded-full px-3 py-1 text-xs font-semibold text-[#52525B] hover:bg-[#0B0B0D] hover:text-white"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
