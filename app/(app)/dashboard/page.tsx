import type { Metadata } from 'next'
import Link from 'next/link'
import {
  getDailySales,
  getSalesSummary,
  getStockSummary,
  listLowStockProducts,
  listRecentTransactions,
  listSales,
  startOfToday,
  startOfTomorrow,
  stockStatusOf,
} from '@/lib/queries'
import {
  formatCurrencyCompact,
  formatMoney,
  formatNumber,
  formatRelativeDay,
  formatThaiDate,
  formatTime,
} from '@/lib/format'
import {
  IconBox,
  IconBoxSmall,
  IconCart,
  IconGrid,
  IconReceipt,
  IconStockIn,
  IconStockOut,
  IconWarning,
} from '@/components/icons'

export const metadata: Metadata = { title: 'แดชบอร์ด' }

export default async function DashboardPage() {
  const [summary, todaySales, dailySales, lowStock, recentTx, recentSales] = await Promise.all([
    getStockSummary(),
    getSalesSummary({ from: startOfToday(), to: startOfTomorrow() }),
    getDailySales(7),
    listLowStockProducts(5),
    listRecentTransactions(5),
    listSales({}, 5),
  ])

  const maxDaily = Math.max(...dailySales.map((d) => d.total), 1)
  const weekTotal = dailySales.reduce((sum, d) => sum + d.total, 0)
  const yesterday = dailySales.at(-2)?.total ?? 0
  const deltaPct = yesterday === 0 ? null : ((todaySales.total - yesterday) / yesterday) * 100

  return (
    <div className="content">
      <div className="page-head">
        <div>
          <h1 className="t-h1 mb-1">แดชบอร์ด</h1>
          <p className="t-body m-0">
            ภาพรวมสต็อกและยอดขายวันนี้ — {formatThaiDate(new Date())}
          </p>
        </div>
        <Link href="/pos" className="btn btn-primary">
          <IconCart className="icon icon-sm" />
          เริ่มขาย
        </Link>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="stat-tile">
          <div className="stat-icon">
            <IconCart className="icon" />
          </div>
          <div className="stat-value num">{formatCurrencyCompact(todaySales.total)}</div>
          <div className="stat-label">ยอดขายวันนี้</div>
          {deltaPct === null ? (
            <span className="t-caption">ยังไม่มียอดของเมื่อวานให้เทียบ</span>
          ) : (
            <span className={`stat-delta ${deltaPct >= 0 ? 'up' : 'down'}`}>
              {deltaPct >= 0 ? '↑' : '↓'} {Math.abs(deltaPct).toFixed(1)}% จากเมื่อวาน
            </span>
          )}
        </div>

        <div className="stat-tile">
          <div className="stat-icon">
            <IconReceipt className="icon" />
          </div>
          <div className="stat-value num">{formatNumber(todaySales.billCount)}</div>
          <div className="stat-label">จำนวนบิลวันนี้</div>
          <span className="t-caption">
            {todaySales.voidedCount > 0
              ? `ยกเลิก ${formatNumber(todaySales.voidedCount)} บิล (ไม่นับในยอดขาย)`
              : 'ไม่มีบิลที่ถูกยกเลิก'}
          </span>
        </div>

        <div className="stat-tile">
          <div className="stat-icon">
            <IconGrid className="icon" />
          </div>
          <div className="stat-value num">{formatCurrencyCompact(summary.stockValue)}</div>
          <div className="stat-label">มูลค่าสต็อกรวม</div>
          <span className="t-caption">
            {formatNumber(summary.productCount)} รายการ · {formatNumber(summary.totalUnits)} หน่วย
          </span>
        </div>

        <div className="stat-tile">
          <div
            className="stat-icon"
            style={{ background: 'var(--amber-100)', color: 'var(--amber-600)' }}
          >
            <IconWarning className="icon" />
          </div>
          <div className="stat-value num">{formatNumber(summary.lowStockCount)}</div>
          <div className="stat-label">สินค้าใกล้หมด</div>
          {summary.lowStockCount > 0 ? (
            <span className="stat-delta down">
              ต้องสั่งซื้อเพิ่ม
              {summary.outOfStockCount > 0 && ` · หมดสต็อกแล้ว ${summary.outOfStockCount} รายการ`}
            </span>
          ) : (
            <span className="stat-delta up">ทุกรายการอยู่เหนือจุดสั่งซื้อ</span>
          )}
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className="card-ui">
          <div className="panel-head">
            <h3>ยอดขาย 7 วันล่าสุด</h3>
            <span className="t-small num">รวม ฿{formatMoney(weekTotal)}</span>
          </div>

          <div className="flex h-[140px] items-end gap-2.5 p-[18px]">
            {dailySales.map((day, index) => {
              const isToday = index === dailySales.length - 1
              const height = Math.round((day.total / maxDaily) * 96)
              return (
                <div key={day.date.toISOString()} className="flex flex-1 flex-col items-center gap-2">
                  <div
                    className="w-full rounded-t-md"
                    style={{
                      height: Math.max(height, day.total > 0 ? 4 : 2),
                      background: isToday ? 'var(--teal-600)' : 'var(--teal-200)',
                    }}
                    title={`${formatNumber(day.billCount)} บิล · ฿${formatMoney(day.total)}`}
                  />
                  <span
                    className="text-[10px]"
                    style={{
                      color: isToday ? 'var(--teal-700)' : 'var(--slate)',
                      fontWeight: isToday ? 700 : 400,
                    }}
                  >
                    {new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' }).format(
                      day.date
                    )}
                  </span>
                </div>
              )
            })}
          </div>

          <div className="panel-head border-t border-[var(--line)] border-b-0">
            <h3>รายการขายล่าสุด</h3>
            <Link href="/pos/history" className="t-small font-semibold text-[var(--teal-700)]">
              ดูทั้งหมด
            </Link>
          </div>

          {recentSales.length === 0 ? (
            <div className="empty-state">
              <IconReceipt className="icon icon-xl" />
              <h3>ยังไม่มีการขาย</h3>
              <p className="t-small m-0">เริ่มขายบิลแรกที่หน้าขายหน้าร้าน</p>
            </div>
          ) : (
            <div className="datatable-wrap rounded-none border-0">
              <table>
                <tbody>
                  {recentSales.map((sale) => (
                    <tr key={sale.id}>
                      <td className="mono w-[110px]">{formatTime(sale.createdAt)}</td>
                      <td>
                        <span className="font-semibold text-[var(--ink)]">ขายสินค้า</span>{' '}
                        <span className="t-small mono">{sale.saleNumber}</span>
                        {sale.status === 'VOIDED' && (
                          <span className="chip chip-danger ml-1.5">
                            <span className="dot" />
                            ยกเลิก
                          </span>
                        )}
                      </td>
                      <td className="t-caption w-[110px]">{formatRelativeDay(sale.createdAt)}</td>
                      <td
                        className="num text-right font-bold"
                        style={{
                          color: sale.status === 'VOIDED' ? 'var(--slate)' : 'var(--ink)',
                          textDecoration: sale.status === 'VOIDED' ? 'line-through' : undefined,
                        }}
                      >
                        ฿{formatMoney(sale.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="panel-head border-t border-[var(--line)] border-b-0">
            <h3>การเคลื่อนไหวสต็อกล่าสุด</h3>
            <Link href="/reports" className="t-small font-semibold text-[var(--teal-700)]">
              ดูรายงาน
            </Link>
          </div>

          {recentTx.length === 0 ? (
            <div className="empty-state">
              <IconBoxSmall className="icon icon-xl" />
              <h3>ยังไม่มีการเคลื่อนไหว</h3>
            </div>
          ) : (
            <div className="datatable-wrap rounded-none border-0">
              <table>
                <tbody>
                  {recentTx.map((tx) => (
                    <tr key={tx.id}>
                      <td className="mono w-[110px]">{formatTime(tx.createdAt)}</td>
                      <td>
                        <span className="font-semibold text-[var(--ink)]">
                          {tx.saleId
                            ? tx.type === 'OUT'
                              ? 'ขายหน้าร้าน'
                              : 'คืนจากบิลที่ยกเลิก'
                            : tx.type === 'IN'
                              ? 'รับเข้าสินค้า'
                              : 'เบิกจ่าย'}
                        </span>{' '}
                        <span className="t-small">{tx.product.name}</span>
                      </td>
                      <td
                        className="num text-right font-bold"
                        style={{ color: tx.type === 'IN' ? 'var(--green-600)' : 'var(--red-600)' }}
                      >
                        {tx.type === 'IN' ? '+' : '−'}
                        {formatNumber(tx.quantity)} {tx.product.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card-ui self-start">
          <div className="panel-head">
            <h3>สินค้าใกล้หมด</h3>
            {summary.lowStockCount > 0 ? (
              <span className="chip chip-warning">
                <span className="dot" />
                {summary.lowStockCount} รายการ
              </span>
            ) : (
              <span className="chip chip-success">
                <span className="dot" />
                ปกติ
              </span>
            )}
          </div>

          {lowStock.length === 0 ? (
            <div className="empty-state">
              <IconBoxSmall className="icon icon-xl" />
              <h3>สต็อกเพียงพอทุกรายการ</h3>
            </div>
          ) : (
            <>
              <div>
                {lowStock.map((product) => {
                  const status = stockStatusOf(product)
                  return (
                    <div
                      key={product.id}
                      className="flex items-center gap-3 border-b border-[var(--line)] px-[18px] py-3 last:border-b-0"
                    >
                      <div className="flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-[var(--amber-100)] text-[var(--amber-600)]">
                        <IconBoxSmall className="icon icon-sm" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-semibold text-[var(--ink)]">
                          {product.name}
                        </div>
                        <div className="text-[11px] text-[var(--slate)]">
                          {product.sku} · เหลือ {formatNumber(product.quantity)} / จุดสั่งซื้อ{' '}
                          {formatNumber(product.reorderPoint)}
                        </div>
                      </div>
                      <span className={`chip ${status === 'out' ? 'chip-neutral' : 'chip-warning'}`}>
                        <span className="dot" />
                        {status === 'out' ? 'หมดสต็อก' : 'ใกล้หมด'}
                      </span>
                    </div>
                  )
                })}
              </div>
              <div className="px-[18px] py-3.5">
                <Link
                  href="/products?status=low"
                  className="t-small font-semibold text-[var(--teal-700)]"
                >
                  ดูสินค้าใกล้หมดทั้งหมด →
                </Link>
              </div>
            </>
          )}

          <div className="border-t border-[var(--line)] p-[18px]">
            <div className="t-caption mb-2.5">ทางลัด</div>
            <div className="grid grid-cols-2 gap-2">
              <Link href="/stock-in" className="btn btn-subtle btn-sm">
                <IconStockIn className="icon icon-sm" />
                รับเข้า
              </Link>
              <Link href="/stock-out" className="btn btn-ghost btn-sm">
                <IconStockOut className="icon icon-sm" />
                เบิกจ่าย
              </Link>
              <Link href="/products" className="btn btn-ghost btn-sm">
                <IconBox className="icon icon-sm" />
                สินค้า
              </Link>
              <Link href="/pos/closing" className="btn btn-ghost btn-sm">
                <IconReceipt className="icon icon-sm" />
                ปิดยอด
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
