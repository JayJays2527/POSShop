import type { Metadata } from 'next'
import { listSales, startOfToday, type PaymentMethod, type SaleStatus } from '@/lib/queries'
import { prisma } from '@/lib/prisma'
import { requireSession } from '@/lib/session'
import { formatMoney, formatNumber, formatRelativeDay, formatTime } from '@/lib/format'
import { SaleDetailDialog } from '@/components/pos/sale-detail-dialog'
import { SalesToolbar } from '@/components/pos/sales-toolbar'
import { IconReceipt } from '@/components/icons'

export const metadata: Metadata = { title: 'ประวัติการขาย' }

const METHOD_CHIP: Record<PaymentMethod, { label: string; chip: string }> = {
  CASH: { label: 'เงินสด', chip: 'chip-success' },
  TRANSFER: { label: 'โอนเงิน', chip: 'chip-info' },
  QR: { label: 'QR', chip: 'chip-violet' },
}

export default async function PosHistoryPage(props: PageProps<'/pos/history'>) {
  await requireSession()
  const searchParams = await props.searchParams

  const pick = (key: string) => (typeof searchParams[key] === 'string' ? searchParams[key] : '')
  const rawStatus = pick('status')
  const rawMethod = pick('method')

  const sales = await listSales({
    q: pick('q'),
    date: pick('date'),
    status: rawStatus === 'COMPLETED' || rawStatus === 'VOIDED' ? (rawStatus as SaleStatus) : 'all',
    paymentMethod:
      rawMethod === 'CASH' || rawMethod === 'TRANSFER' || rawMethod === 'QR'
        ? (rawMethod as PaymentMethod)
        : 'all',
  })

  const today = startOfToday()

  // แคชเชียร์คนไหนปิดยอดวันนี้ไปแล้วบ้าง — บิลของคนนั้นจะ void ไม่ได้อีก (F9)
  const closedToday = new Set(
    (
      await prisma.cashierClosing.findMany({
        where: { closingDate: today },
        select: { cashierId: true },
      })
    ).map((c) => c.cashierId)
  )

  const completedCount = sales.filter((s) => s.status === 'COMPLETED').length
  const totalAmount = sales
    .filter((s) => s.status === 'COMPLETED')
    .reduce((sum, s) => sum + s.total, 0)

  return (
    <div className="content">
      <div className="page-head">
        <div>
          <h1 className="t-h1 mb-1">ประวัติการขาย</h1>
          <p className="t-body m-0">
            พบ {formatNumber(sales.length)} บิล (COMPLETED {formatNumber(completedCount)} ·
            ยอดรวม ฿{formatMoney(totalAmount)}) — ยกเลิกได้เฉพาะบิลของวันนี้เท่านั้น
          </p>
        </div>
      </div>

      <SalesToolbar />

      {sales.length === 0 ? (
        <div className="card-ui">
          <div className="empty-state">
            <IconReceipt className="icon icon-xl" />
            <h3>ไม่พบบิลที่ตรงกับเงื่อนไข</h3>
            <p className="t-small m-0">ลองล้างตัวกรอง หรือเริ่มขายที่หน้าขายหน้าร้าน</p>
          </div>
        </div>
      ) : (
        <div className="datatable-wrap">
          <div className="overflow-x-auto">
            <table>
              <thead>
                <tr>
                  <th>เลขที่บิล</th>
                  <th>เวลา</th>
                  <th>แคชเชียร์</th>
                  <th>วิธีชำระ</th>
                  <th className="text-right">รายการ</th>
                  <th className="text-right">ยอดรวม</th>
                  <th>สถานะ</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sales.map((sale) => {
                  const sameDay = sale.createdAt >= today
                  const cashierClosed = closedToday.has(sale.cashierId)
                  const canVoid = sale.status === 'COMPLETED' && sameDay && !cashierClosed
                  const method = METHOD_CHIP[sale.paymentMethod]
                  const voided = sale.status === 'VOIDED'

                  return (
                    <tr key={sale.id} style={voided ? { opacity: 0.6 } : undefined}>
                      <td className="mono">{sale.saleNumber}</td>
                      <td className="mono">
                        {sameDay ? formatTime(sale.createdAt) : formatRelativeDay(sale.createdAt)}
                      </td>
                      <td>{sale.cashierName}</td>
                      <td>
                        <span className={`chip ${method.chip}`}>
                          <span className="dot" />
                          {method.label}
                        </span>
                      </td>
                      <td className="num text-right">{formatNumber(sale.itemCount)}</td>
                      <td
                        className="num text-right font-semibold text-[var(--ink)]"
                        style={voided ? { textDecoration: 'line-through' } : undefined}
                      >
                        {formatMoney(sale.total)}
                      </td>
                      <td>
                        {voided ? (
                          <span className="chip chip-danger">
                            <span className="dot" />
                            VOIDED
                          </span>
                        ) : (
                          <span className="chip chip-success">
                            <span className="dot" />
                            COMPLETED
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="row-actions">
                          <SaleDetailDialog sale={sale} canVoid={canVoid} />
                          {sale.status === 'COMPLETED' && !canVoid && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              disabled
                              title={
                                cashierClosed
                                  ? 'ปิดยอดของวันนี้ไปแล้ว — ยกเลิกบิลไม่ได้'
                                  : 'ยกเลิกได้เฉพาะบิลที่ขายในวันเดียวกัน'
                              }
                            >
                              ยกเลิก
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
