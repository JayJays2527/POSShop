import type { Metadata } from 'next'
import {
  getBestSellingProducts,
  getCategoryBreakdown,
  getDailySales,
  getSalesSummary,
  getStockSummary,
} from '@/lib/queries'
import { formatCurrencyCompact, formatMoney, formatNumber } from '@/lib/format'
import { IconCard, IconCart, IconCash, IconChart, IconGrid, IconQr, IconXCircle } from '@/components/icons'

export const metadata: Metadata = { title: 'รายงาน' }

const CATEGORY_COLORS = [
  'var(--teal-500)',
  'var(--gold-400)',
  'var(--blue-500)',
  'var(--violet-500)',
  'var(--green-500)',
  'var(--amber-500)',
]

const METHODS = [
  { key: 'CASH' as const, label: 'เงินสด', icon: IconCash, color: 'var(--green-500)', fg: 'var(--green-600)' },
  { key: 'TRANSFER' as const, label: 'โอนเงิน', icon: IconCard, color: 'var(--blue-500)', fg: 'var(--blue-600)' },
  { key: 'QR' as const, label: 'QR', icon: IconQr, color: 'var(--violet-500)', fg: 'var(--violet-600)' },
]

const DAYS = 30

export default async function ReportsPage() {
  const from = new Date()
  from.setHours(0, 0, 0, 0)
  from.setDate(from.getDate() - (DAYS - 1))
  const to = new Date()
  to.setHours(0, 0, 0, 0)
  to.setDate(to.getDate() + 1)

  const [summary, stock, dailySales, bestSellers, categories] = await Promise.all([
    getSalesSummary({ from, to }),
    getStockSummary(),
    getDailySales(DAYS),
    getBestSellingProducts(DAYS, 5),
    getCategoryBreakdown(),
  ])

  const maxDaily = Math.max(...dailySales.map((d) => d.total), 1)
  const peak = dailySales.reduce((best, d) => (d.total > best.total ? d : best))
  const topQtyMax = Math.max(...bestSellers.map((p) => p.qty), 1)
  const categoryTotal = categories.reduce((sum, c) => sum + c.value, 0)
  const methodTotal = METHODS.reduce((sum, m) => sum + summary.byMethod[m.key], 0)

  return (
    <div className="content">
      <div className="page-head">
        <div>
          <h1 className="t-h1 mb-1">รายงาน</h1>
          <p className="t-body m-0">สรุปยอดขายและสต็อกย้อนหลัง {DAYS} วัน</p>
        </div>
        <span className="chip chip-teal">
          <span className="dot" />
          {DAYS} วันล่าสุด
        </span>
      </div>

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="stat-tile">
          <div className="stat-icon">
            <IconCart className="icon" />
          </div>
          <div className="stat-value num">{formatCurrencyCompact(summary.total)}</div>
          <div className="stat-label">ยอดขายรวม {DAYS} วัน</div>
          <span className="t-caption">นับเฉพาะบิล COMPLETED</span>
        </div>

        <div className="stat-tile">
          <div className="stat-icon">
            <IconChart className="icon" />
          </div>
          <div className="stat-value num">{formatNumber(summary.billCount)}</div>
          <div className="stat-label">บิลทั้งหมด</div>
        </div>

        <div className="stat-tile">
          <div className="stat-icon">
            <IconGrid className="icon" />
          </div>
          <div className="stat-value num">{formatCurrencyCompact(summary.averagePerBill)}</div>
          <div className="stat-label">ยอดขายเฉลี่ย/บิล</div>
        </div>

        <div className="stat-tile">
          <div
            className="stat-icon"
            style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}
          >
            <IconXCircle className="icon" />
          </div>
          <div className="stat-value num">{formatNumber(summary.voidedCount)}</div>
          <div className="stat-label">บิลที่ถูกยกเลิก</div>
          <span className="t-caption">ไม่ถูกนับในยอดขายรวม</span>
        </div>
      </div>

      <div className="card-ui mb-5">
        <div className="panel-head">
          <h3>ยอดขายรายวัน — {DAYS} วันล่าสุด</h3>
          <span className="t-small">
            พีคสุด{' '}
            {new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' }).format(peak.date)} ·
            ฿{formatMoney(peak.total)}
          </span>
        </div>
        <div className="flex h-[160px] items-end gap-[3px] overflow-x-auto p-[18px]">
          {dailySales.map((day) => {
            const isPeak = day.date.getTime() === peak.date.getTime() && day.total > 0
            return (
              <div
                key={day.date.toISOString()}
                className="min-w-[8px] flex-1 rounded-t-[3px]"
                style={{
                  height: `${Math.max((day.total / maxDaily) * 100, day.total > 0 ? 3 : 1.5)}%`,
                  background: isPeak ? 'var(--teal-600)' : 'var(--teal-200)',
                }}
                title={`${new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' }).format(day.date)} — ${formatNumber(day.billCount)} บิล · ฿${formatMoney(day.total)}`}
              />
            )
          })}
        </div>
      </div>

      <div className="mb-5 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className="card-ui">
          <div className="panel-head">
            <h3>สินค้าขายดี Top 5</h3>
            <span className="t-small">คิดจาก SaleItem ของบิล COMPLETED</span>
          </div>
          {bestSellers.length === 0 ? (
            <div className="empty-state">
              <IconCart className="icon icon-xl" />
              <h3>ยังไม่มีการขายในช่วง {DAYS} วัน</h3>
            </div>
          ) : (
            <div>
              {bestSellers.map((product, index) => (
                <div
                  key={product.productId}
                  className="flex items-center gap-3 border-b border-[var(--line)] px-[18px] py-2.5 last:border-b-0"
                >
                  <span className="w-5 flex-none font-mono text-[12px] text-[var(--slate)]">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold text-[var(--ink)]">
                      {product.name}
                    </div>
                    <div
                      className="mt-1 h-[5px] rounded-[3px] bg-[var(--teal-500)]"
                      style={{ width: `${Math.max((product.qty / topQtyMax) * 100, 4)}%` }}
                    />
                  </div>
                  <span className="num text-[11.5px] whitespace-nowrap text-[var(--slate)]">
                    {formatNumber(product.qty)} {product.unit}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card-ui">
          <div className="panel-head">
            <h3>สัดส่วนวิธีชำระเงิน</h3>
          </div>
          {methodTotal === 0 ? (
            <div className="empty-state">
              <IconCash className="icon icon-xl" />
              <h3>ยังไม่มียอดขาย</h3>
            </div>
          ) : (
            <div className="py-2">
              {METHODS.map((m) => {
                const amount = summary.byMethod[m.key]
                const pct = (amount / methodTotal) * 100
                const Icon = m.icon
                return (
                  <div key={m.key} className="flex items-center gap-2.5 px-[18px] py-2.5">
                    <div
                      className="flex w-[90px] shrink-0 items-center gap-1.5 text-[12.5px] text-[var(--ink-soft)]"
                      style={{ color: m.fg }}
                    >
                      <Icon className="icon icon-sm" />
                      {m.label}
                    </div>
                    <div className="h-2 flex-1 overflow-hidden rounded-[4px] bg-[var(--line)]">
                      <div
                        className="h-full rounded-[4px]"
                        style={{ width: `${pct}%`, background: m.color }}
                      />
                    </div>
                    <div className="num w-11 text-right text-[12px] font-bold text-[var(--ink)]">
                      {pct.toFixed(0)}%
                    </div>
                  </div>
                )
              })}
              <div className="mt-1 border-t border-[var(--line)] px-[18px] pt-3">
                <div className="t-caption">ยอดขายรวมทุกวิธี</div>
                <div className="num text-[16px] font-bold text-[var(--ink)]">
                  ฿{formatMoney(methodTotal)}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="card-ui">
        <div className="panel-head">
          <h3>สัดส่วนมูลค่าสต็อกตามหมวดหมู่</h3>
          <span className="t-small num">
            มูลค่าคงเหลือรวม ฿{formatMoney(stock.stockValue)}
          </span>
        </div>
        {categories.length === 0 ? (
          <div className="empty-state">
            <IconGrid className="icon icon-xl" />
            <h3>ยังไม่มีข้อมูลสินค้า</h3>
          </div>
        ) : (
          <div className="py-2">
            {categories.map((category, index) => {
              const pct = categoryTotal === 0 ? 0 : (category.value / categoryTotal) * 100
              return (
                <div key={category.category} className="flex items-center gap-2.5 px-[18px] py-2.5">
                  <div className="w-[110px] shrink-0 truncate text-[12.5px] text-[var(--ink-soft)]">
                    {category.category}
                  </div>
                  <div className="h-2 flex-1 overflow-hidden rounded-[4px] bg-[var(--line)]">
                    <div
                      className="h-full rounded-[4px]"
                      style={{
                        width: `${pct}%`,
                        background: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
                      }}
                    />
                  </div>
                  <div className="num w-24 text-right text-[12px] text-[var(--slate)]">
                    ฿{formatMoney(category.value)}
                  </div>
                  <div className="num w-11 text-right text-[12px] font-bold text-[var(--ink)]">
                    {pct.toFixed(0)}%
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
