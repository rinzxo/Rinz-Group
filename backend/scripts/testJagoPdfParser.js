import assert from 'node:assert/strict'
import { parseJagoStatementText, buildTxHash } from '../services/jagoPdfParser.js'

const sampleAssets = [
  { id: 'asset-rofers', ticker: 'ROFERS', name: 'ROFERS-STORE', jago_pocket_keyword: 'ROFERS' },
  { id: 'asset-nexora', ticker: 'NEXORA', name: 'NEXORA-STORE', jago_pocket_keyword: 'NEXORA' },
  { id: 'asset-xenn', ticker: 'XENN', name: 'XENN PROJECT', jago_pocket_keyword: 'XENN' },
  { id: 'asset-kitapay', ticker: 'KITAPAY', name: 'KitaPay', jago_pocket_keyword: 'KITAPAY' },
]

const samplePdfText = `
PT Bank Jago Tbk
Laporan Transaksi Bulanan
Nama Kantong: Kantong Utama Rinz Group
Periode: 01 Des 2026 - 31 Des 2026

Tanggal Rincian Transaksi Jumlah Saldo
02 Des 2026 09:15 WIB Uang Masuk dari ROFERS-STORE Bagi Hasil 20% +Rp 4.500.000 Rp 14.500.000
05 Des 2026 14:20 WIB Terima Uang Langganan XENN PROJECT 15% +Rp 2.250.000 Rp 16.750.000
10 Des 2026 11:00 WIB Bayar Server Cloud Hosting -Rp 750.000 Rp 16.000.000
14/12/2026 18:45 Transfer Masuk NEXORA-STORE Settlement +Rp 3.100.000,00 Rp 19.100.000,00
20 Des 2026 10:05 WIB Uang Masuk ke Kantong KitaPay Fee Merchant +Rp 1.850.000 Rp 20.950.000
PT Bank Jago Tbk terdaftar dan diawasi oleh OJK
`

const result = parseJagoStatementText(samplePdfText, sampleAssets)

assert.equal(result.pocket_name, 'Kantong Utama Rinz Group')
assert.equal(result.period, '01 Des 2026 - 31 Des 2026')
assert.equal(result.transactions.length, 5, 'Should parse all 5 transactions')

assert.equal(result.transactions[0].direction, 'IN')
assert.equal(result.transactions[0].amount_idr, 4500000)
assert.equal(result.transactions[0].balance_after_idr, 14500000)
assert.equal(result.transactions[0].business_asset_id, 'asset-rofers')

assert.equal(result.transactions[1].direction, 'IN')
assert.equal(result.transactions[1].amount_idr, 2250000)
assert.equal(result.transactions[1].business_asset_id, 'asset-xenn')

assert.equal(result.transactions[2].direction, 'OUT')
assert.equal(result.transactions[2].amount_idr, 750000)
assert.equal(result.transactions[2].business_asset_id, null)

assert.equal(result.transactions[3].direction, 'IN')
assert.equal(result.transactions[3].amount_idr, 3100000)
assert.equal(result.transactions[3].business_asset_id, 'asset-nexora')

assert.equal(result.transactions[4].direction, 'IN')
assert.equal(result.transactions[4].amount_idr, 1850000)
assert.equal(result.transactions[4].business_asset_id, 'asset-kitapay')

// Idempotent tx_hash check
const reParsed = parseJagoStatementText(samplePdfText, sampleAssets)
assert.equal(result.transactions[0].tx_hash, reParsed.transactions[0].tx_hash)
assert.equal(result.transactions[0].tx_hash, buildTxHash(result.transactions[0]))

console.log('PASS: jagoPdfParser unit tests (5/5 transactions, asset matching, tx_hash idempotency)')
