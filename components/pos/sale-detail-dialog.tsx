'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { getSaleForReceipt } from '@/lib/actions/receipt'
import { voidSale } from '@/lib/actions/sales'
import { formatMoney, formatThaiDateTime } from '@/lib/format'
import type { SaleDetail, SaleRow } from '@/lib/queries'
import { IconReceipt, IconWarning } from '@/components/icons'

const METHOD_LABEL: Record<string, string> = {
  CASH: 'เงินสด',
  TRANSFER: 'โอนเงิน',
  QR: 'QR พร้อมเพย์',
}

type Props = {
  sale: SaleRow
  /** ยกเลิกได้เฉพาะบิล COMPLETED ของวันนี้ (คำนวณฝั่ง server) */
  canVoid: boolean
}

export function SaleDetailDialog({ sale, canVoid }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [detail, setDetail] = useState<SaleDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [voiding, setVoiding] = useState(false)
  const [confirmVoid, setConfirmVoid] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')

  async function handleOpenChange(next: boolean) {
    setOpen(next)
    if (!next) {
      setConfirmVoid(false)
      setReason('')
      setError('')
      return
    }

    setLoading(true)
    const data = await getSaleForReceipt(sale.id)
    setDetail(data)
    setLoading(false)
  }

  async function handleVoid() {
    setError('')
    setVoiding(true)

    const formData = new FormData()
    formData.set('id', sale.id)
    formData.set('reason', reason)
    const result = await voidSale(formData)
    setVoiding(false)

    if (!result.ok) {
      setError(result.error)
      return
    }

    toast.success(result.message)
    setOpen(false)
    setConfirmVoid(false)
    router.refresh()
  }

  return (
    <>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleOpenChange(true)}>
        ดู
      </button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle className="t-h3 flex items-center gap-2">
              <IconReceipt className="icon icon-sm" />
              รายละเอียดบิล {sale.saleNumber}
              {sale.status === 'VOIDED' ? (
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
            </DialogTitle>
          </DialogHeader>

          {error !== '' && (
            <div className="alert-banner danger" role="alert">
              <IconWarning className="icon" />
              <div>{error}</div>
            </div>
          )}

          {loading ? (
            <p className="t-small py-6 text-center">กำลังโหลด…</p>
          ) : detail === null ? (
            <p className="t-small py-6 text-center">ไม่พบข้อมูลบิล</p>
          ) : confirmVoid ? (
            <>
              <div className="alert-banner warning">
                <IconWarning className="icon" />
                <div>
                  ระบบจะคืนสต็อกสินค้าทุกรายการในบิลนี้ทันที (
                  {detail.items.map((i) => `${i.productName} +${i.quantity}`).join(', ')}) และ
                  <strong> กู้คืนบิลที่ยกเลิกแล้วไม่ได้</strong>
                </div>
              </div>

              <div className="field">
                <label htmlFor="voidReason">เหตุผลการยกเลิก</label>
                <textarea
                  id="voidReason"
                  className="input"
                  rows={2}
                  placeholder="เช่น ลูกค้าเปลี่ยนใจ / คีย์ผิด"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </div>

              <DialogFooter>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setConfirmVoid(false)}
                  disabled={voiding}
                >
                  ย้อนกลับ
                </button>
                <button
                  type="button"
                  className="btn btn-danger-solid"
                  onClick={handleVoid}
                  disabled={voiding}
                >
                  {voiding ? 'กำลังยกเลิก…' : 'ยืนยันยกเลิกบิล'}
                </button>
              </DialogFooter>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-1.5 text-[12.5px]">
                <div className="flex justify-between">
                  <span className="text-[var(--slate)]">แคชเชียร์</span>
                  <span className="text-[var(--ink)]">{detail.cashierName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--slate)]">เวลา</span>
                  <span className="text-[var(--ink)]">{formatThaiDateTime(detail.createdAt)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--slate)]">วิธีชำระ</span>
                  <span className="text-[var(--ink)]">
                    {METHOD_LABEL[detail.paymentMethod]}
                    {detail.paymentMethod === 'CASH' &&
                      ` (รับ ${formatMoney(detail.amountReceived)} / ทอน ${formatMoney(detail.changeDue)})`}
                  </span>
                </div>
                {detail.status === 'VOIDED' && (
                  <>
                    <div className="flex justify-between">
                      <span className="text-[var(--slate)]">ยกเลิกโดย</span>
                      <span className="text-[var(--red-600)]">
                        {detail.voidedByName ?? '—'}
                        {detail.voidedAt && ` · ${formatThaiDateTime(detail.voidedAt)}`}
                      </span>
                    </div>
                    {detail.voidReason && (
                      <div className="flex justify-between">
                        <span className="text-[var(--slate)]">เหตุผล</span>
                        <span className="text-[var(--ink)]">{detail.voidReason}</span>
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="datatable-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>สินค้า</th>
                      <th className="text-right">จำนวน</th>
                      <th className="text-right">ราคา/หน่วย</th>
                      <th className="text-right">รวม</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.items.map((item) => (
                      <tr key={item.id}>
                        <td>{item.productName}</td>
                        <td className="num text-right">{item.quantity}</td>
                        <td className="num text-right">{formatMoney(item.unitPrice)}</td>
                        <td className="num text-right">{formatMoney(item.subtotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col gap-1 text-[12.5px]">
                <div className="flex justify-between">
                  <span className="text-[var(--slate)]">ยอดรวมย่อย</span>
                  <span className="num">{formatMoney(detail.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--slate)]">ส่วนลด</span>
                  <span className="num">{formatMoney(detail.discount)}</span>
                </div>
                <div className="flex justify-between text-[15px] font-bold text-[var(--ink)]">
                  <span>ยอดสุทธิ</span>
                  <span className="num">฿{formatMoney(detail.total)}</span>
                </div>
              </div>

              <DialogFooter>
                <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
                  ปิด
                </button>
                {canVoid && (
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => setConfirmVoid(true)}
                  >
                    ยกเลิกบิลนี้
                  </button>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
