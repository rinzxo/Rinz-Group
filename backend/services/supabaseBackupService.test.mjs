import assert from 'node:assert/strict'
import {
  computeNextRunWib,
  decryptSecret,
  encryptSecret,
  shouldRunScheduledBackup,
  topoSortTables,
  validateSupabaseUrl,
} from './supabaseBackupService.js'

// 1. Encryption roundtrip
const secret = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test-service-key'
const enc = encryptSecret(secret)
assert.notEqual(enc, secret)
assert.equal(decryptSecret(enc), secret)

// 2. URL validation (HTTPS only, blocks localhost/private IPs)
assert.equal(validateSupabaseUrl('https://abc.supabase.co/rest/v1/'), 'https://abc.supabase.co')
assert.throws(() => validateSupabaseUrl('http://abc.supabase.co'))
assert.throws(() => validateSupabaseUrl('https://127.0.0.1:54321'))
assert.throws(() => validateSupabaseUrl('https://192.168.1.5'))

// 3. Topological FK sort
const sorted = topoSortTables(['order_stock_items', 'orders', 'customers'], {
  customers: { fks: [] },
  orders: { fks: ['customers'] },
  order_stock_items: { fks: ['orders'] },
})
assert.deepEqual(sorted, ['customers', 'orders', 'order_stock_items'])

// 4. Scheduler: daily, weekly, interval, once (WIB = UTC+7)
const sat0305Wib = new Date('2027-01-01T20:05:00Z') // 2027-01-02 03:05 WIB (Saturday = 6)
assert.equal(
  shouldRunScheduledBackup({ enabled: true, frequency: 'daily', timeWib: '03:00', lastRunDateWib: '2027-01-01' }, sat0305Wib),
  true
)
assert.equal(
  shouldRunScheduledBackup({ enabled: true, frequency: 'daily', timeWib: '03:00', lastRunDateWib: '2027-01-02' }, sat0305Wib),
  false
)
assert.equal(
  shouldRunScheduledBackup({ enabled: true, frequency: 'weekly', dayOfWeek: 6, timeWib: '03:00', lastRunDateWib: null }, sat0305Wib),
  true
)
assert.equal(
  shouldRunScheduledBackup({ enabled: true, frequency: 'weekly', dayOfWeek: 0, timeWib: '03:00', lastRunDateWib: null }, sat0305Wib),
  false
)
assert.equal(
  shouldRunScheduledBackup({ enabled: true, frequency: 'once', scheduledAtWib: '2027-01-02T03:00', lastRunAt: null }, sat0305Wib),
  true
)
assert.equal(
  computeNextRunWib({ enabled: true, frequency: 'daily', timeWib: '03:00', lastRunDateWib: '2027-01-02' }, sat0305Wib),
  '2027-01-03 03:00 WIB'
)

console.log('✓ All supabaseBackupService self-checks passed!')
