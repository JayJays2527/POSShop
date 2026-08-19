'use client'

import { useRouter } from 'next/navigation'
import { useState, type SyntheticEvent } from 'react'
import { toast } from 'sonner'
import { closeCashierDay } from '@/lib/actions/sales'
import { formatMoney } from '@/lib/format'
import { IconWarning } from '@/components/icons'

type Props = {
  /** ยอดขายเงินสดวันนี้ที่ระบบคำนวณได้ — ใช้เทียบกับเงินที่นับได้จริง */
  totalCash: number
}

export function ClosingForm({ totalCash }: Props) {
  const router = useRouter()
  const [countedText, setCountedText] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  const counted = Number(countedText.replace(/,/g, '')) || 0
  const touched = countedText.trim() !== ''
  const difference = Number((counted - totalCash).toFixed(2))
  const exact = difference === 0
  const over = difference > 0

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setPending(true)

    const formData = new FormData()
    formData.set('countedCash', countedText)
    formData.set('note', note)

    const result = await closeCashierDay(formData)
    setPending(false)

    if (!result.ok) {
      setError(result.error)
      return
    }

    toast.success(result.message)
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="card-ui card-pad">
      <div className="t-h3 mb-1">นับเงินสดปิดยอด</div>
      <p className="t-small mb-4">
        กรอกจำนวนเงินสดที่นับได้จริงในลิ้นชัก ระบบจะคำนวณส่วนต่างให้อัตโนมัติ
      </p>

      {error !== '' && (
        <div className="alert-banner danger mb-4" role="alert">
          <IconWarning className="icon" />
          <div>{error}</div>
        </div>
      )}

      <div className="field mb-3.5">
        <label htmlFor="countedCash">เงินสดที่นับได้จริง</label>
        <input
          id="countedCash"
          className="input num text-right text-[20px] font-bold"
          type="number"
          min="0"
          step="0.01"
          placeholder="0.00"
          required
          value={countedText}
          onChange={(event) => setCountedText(event.target.value)}
        />
      </div>

      <div
        className="rounded-[var(--radius-md)] p-4.5 py-[18px] text-center"
        style={
          !touched
            ? { background: 'var(--paper)', border: '1px solid var(--line)' }
            : exact
              ? { background: 'var(--green-100)' }
              : over
                ? { background: 'var(--amber-100)' }
                : { background: 'var(--red-100)' }
        }
      >
        <div
          className="text-[11.5px] font-semibold"
          style={{
            color: !touched
              ? 'var(--slate)'
              : exact
                ? 'var(--green-600)'
                : over
                  ? 'var(--amber-600)'
                  : 'var(--red-600)',
          }}
        >
          ส่วนต่าง (นับได้ − ยอดขายเงินสด)
        </div>
        <div
          className="num text-[26px] font-extrabold"
          style={{
            color: !touched
              ? 'var(--slate)'
              : exact
                ? 'var(--green-600)'
                : over
                  ? 'var(--amber-600)'
                  : 'var(--red-600)',
          }}
        >
          {!touched
            ? '—'
            : exact
              ? '฿0.00 ตรง'
              : `${over ? '+' : '−'}฿${formatMoney(Math.abs(difference))}`}
        </div>
        {touched && !exact && (
          <div className="t-caption mt-1">{over ? 'เงินเกิน' : 'เงินขาด'}</div>
        )}
      </div>

      <div className="field mt-4">
        <label htmlFor="note">หมายเหตุ (ถ้ามี)</label>
        <textarea
          id="note"
          className="input"
          rows={2}
          placeholder="เช่น เหตุผลกรณีเงินขาด/เกิน"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>

      <button
        type="submit"
        className="btn btn-primary btn-lg btn-block mt-4"
        disabled={pending || !touched}
      >
        {pending ? 'กำลังปิดยอด…' : 'ยืนยันปิดยอดวันนี้'}
      </button>

      <p className="t-caption mt-2.5 text-center">
        ปิดยอดได้ 1 ครั้งต่อวัน — หลังปิดแล้วบิลของคุณในวันนี้จะยกเลิกไม่ได้อีก
      </p>
    </form>
  )
}
