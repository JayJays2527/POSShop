import type { Metadata } from 'next'
import {
  getSalesSummary,
  getTodayClosing,
  listClosingHistory,
  startOfToday,
  startOfTomorrow,
} from '@/lib/queries'
import { requireSession } from '@/lib/session'
import { formatMoney, formatNumber, formatThaiDate, formatThaiDateTime, formatTime } from '@/lib/format'
import { ClosingForm } from '@/components/pos/closing-form'
import {
  IconCard,
  IconCash,
  IconCart,
  IconCheckCircle,
  IconDrawer,
  IconQr,
  IconReceipt,
} from '@/components/icons'

export const metadata: Metadata = { title: 'ปิดยอดประจำวัน' }

export default async function PosClosingPage() {
  const session = await requireSession()
  const cashierId = session.user.id

  const [summary, todayClosing, history] = await Promise.all([
    getSalesSummary({ from: startOfToday(), to: startOfTomorrow(), cashierId }),
    getTodayClosing(cashierId),
    listClosingHistory(cashierId, 30),
  ])

  const rows = [
    {
      label: 'ยอดขายรวม',
      value: `฿${formatMoney(summary.total)}`,
      icon: IconCart,
      bg: 'var(--teal-50)',
      fg: 'var(--teal-600)',
      strong: true,
    },
    {
      label: 'เงินสด',
      value: `฿${formatMoney(summary.byMethod.CASH)}`,
      icon: IconCash,
      bg: 'var(--green-100)',
      fg: 'var(--green-600)',
    },
    {
      label: 'โอนเงิน',
      value: `฿${formatMoney(summary.byMethod.TRANSFER)}`,
      icon: IconCard,
      bg: 'var(--blue-100)',
      fg: 'var(--blue-600)',
    },
    {
      label: 'QR พร้อมเพย์',
      value: `฿${formatMoney(summary.byMethod.QR)}`,
      icon: IconQr,
      bg: 'var(--violet-100)',
      fg: 'var(--violet-600)',
    },
    {
      label: 'จำนวนบิล / ยกเลิก',
      value: `${formatNumber(summary.billCount)} บิล / ${formatNumber(summary.voidedCount)} ยกเลิก`,
      icon: IconReceipt,
      bg: 'var(--line)',
      fg: 'var(--slate)',
    },
  ]

  return (
    <div className="content">
      <div className="page-head">
        <div>
          <h1 className="t-h1 mb-1">ปิดยอดประจำวัน</h1>
          <p className="t-body m-0">
            {session.user.name} · {formatThaiDate(new Date())} · ปิดยอดได้ 1 ครั้งต่อวัน
          </p>
        </div>
      </div>

      {todayClosing && (
        <div className="alert-banner info mb-4">
          <IconCheckCircle className="icon" />
          <div>
            ปิดยอดวันนี้เรียบร้อยแล้วเมื่อ <strong>{formatTime(todayClosing.closedAt)} น.</strong> —
            บิลของคุณในวันนี้ทั้งหมด <strong>ยกเลิก (void) ไม่ได้อีก</strong>
          </div>
        </div>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[1.2fr_1fr]">
        <div className="card-ui card-pad">
          <div className="t-h3 mb-1">สรุปยอดขายวันนี้ (คำนวณอัตโนมัติ)</div>
          <div className="t-caption mb-3.5">นับเฉพาะบิลสถานะ COMPLETED ของคุณเท่านั้น</div>

          {rows.map((row) => {
            const Icon = row.icon
            return (
              <div
                key={row.label}
                className="flex items-center justify-between border-b border-[var(--line)] py-2.5 last:border-b-0"
              >
                <div className="flex items-center gap-2.5 text-[13px] text-[var(--ink-soft)]">
                  <div
                    className="flex h-7 w-7 items-center justify-center rounded-[7px]"
                    style={{ background: row.bg, color: row.fg }}
                  >
                    <Icon className="icon icon-sm" />
                  </div>
                  {row.label}
                </div>
                <div className={`num${row.strong ? ' t-h3 m-0' : ''}`}>{row.value}</div>
              </div>
            )
          })}
        </div>

        {todayClosing ? (
          <div className="card-ui card-pad">
            <div className="t-h3 mb-1">ผลการปิดยอดวันนี้</div>
            <p className="t-small mb-4">บันทึกแล้ว แก้ไขหรือลบไม่ได้ (immutable)</p>

            <div className="flex flex-col gap-2 text-[13px]">
              <div className="flex justify-between">
                <span className="text-[var(--slate)]">ยอดขายเงินสดที่ระบบคำนวณ</span>
                <span className="num">฿{formatMoney(todayClosing.totalCash)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--slate)]">เงินสดที่นับได้จริง</span>
                <span className="num">฿{formatMoney(todayClosing.countedCash)}</span>
              </div>
            </div>

            <div
              className="mt-4 rounded-[var(--radius-md)] py-[18px] text-center"
              style={{
                background:
                  todayClosing.difference === 0
                    ? 'var(--green-100)'
                    : todayClosing.difference > 0
                      ? 'var(--amber-100)'
                      : 'var(--red-100)',
              }}
            >
              <div
                className="text-[11.5px] font-semibold"
                style={{
                  color:
                    todayClosing.difference === 0
                      ? 'var(--green-600)'
                      : todayClosing.difference > 0
                        ? 'var(--amber-600)'
                        : 'var(--red-600)',
                }}
              >
                ส่วนต่าง
              </div>
              <div
                className="num text-[26px] font-extrabold"
                style={{
                  color:
                    todayClosing.difference === 0
                      ? 'var(--green-600)'
                      : todayClosing.difference > 0
                        ? 'var(--amber-600)'
                        : 'var(--red-600)',
                }}
              >
                {todayClosing.difference === 0
                  ? '฿0.00 ตรง'
                  : `${todayClosing.difference > 0 ? '+' : '−'}฿${formatMoney(Math.abs(todayClosing.difference))}`}
              </div>
            </div>

            {todayClosing.note && (
              <div className="alert-banner info mt-4">
                <div>หมายเหตุ: {todayClosing.note}</div>
              </div>
            )}
          </div>
        ) : (
          <ClosingForm totalCash={summary.byMethod.CASH} />
        )}
      </div>

      <div className="mt-6">
        <div className="t-h3 mb-3">ประวัติการปิดยอดย้อนหลัง</div>

        {history.length === 0 ? (
          <div className="card-ui">
            <div className="empty-state">
              <IconDrawer className="icon icon-xl" />
              <h3>ยังไม่มีประวัติการปิดยอด</h3>
            </div>
          </div>
        ) : (
          <div className="datatable-wrap">
            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    <th>วันที่</th>
                    <th>แคชเชียร์</th>
                    <th className="text-right">ยอดขายรวม</th>
                    <th className="text-right">เงินสดตามระบบ</th>
                    <th className="text-right">เงินสดนับได้</th>
                    <th className="text-right">ส่วนต่าง</th>
                    <th className="text-right">บิล / ยกเลิก</th>
                    <th>ปิดยอดเมื่อ</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((row) => (
                    <tr key={row.id}>
                      <td className="mono">{formatThaiDate(row.closingDate)}</td>
                      <td>{row.cashierName}</td>
                      <td className="num text-right">{formatMoney(row.totalSales)}</td>
                      <td className="num text-right">{formatMoney(row.totalCash)}</td>
                      <td className="num text-right">{formatMoney(row.countedCash)}</td>
                      <td
                        className="num text-right font-bold"
                        style={{
                          color:
                            row.difference === 0
                              ? 'var(--green-600)'
                              : row.difference > 0
                                ? 'var(--amber-600)'
                                : 'var(--red-600)',
                        }}
                      >
                        {row.difference === 0
                          ? '0.00'
                          : `${row.difference > 0 ? '+' : '−'}${formatMoney(Math.abs(row.difference))}`}
                      </td>
                      <td className="num text-right">
                        {formatNumber(row.billCount)} / {formatNumber(row.voidedCount)}
                      </td>
                      <td className="mono">{formatThaiDateTime(row.closedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
