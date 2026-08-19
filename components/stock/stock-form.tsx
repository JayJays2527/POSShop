'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { createStockIn, createStockOut } from '@/lib/actions/stock'
import { formatNumber } from '@/lib/format'
import type { ProductRow } from '@/lib/queries'
import { ProductPicker } from '@/components/stock/product-picker'
import { IconBoxSmall, IconStockIn, IconStockOut, IconWarning } from '@/components/icons'

type Props = {
  mode: 'in' | 'out'
  products: ProductRow[]
  /** พรีเซ็ตสินค้าจาก ?productId= (เช่น กดมาจากการ์ดสินค้าใกล้หมด) */
  initialProductId?: string
}

export function StockForm({ mode, products, initialProductId }: Props) {
  const router = useRouter()
  const isIn = mode === 'in'

  const [product, setProduct] = useState<ProductRow | null>(
    () => products.find((p) => p.id === initialProductId) ?? null
  )
  const [quantity, setQuantity] = useState('')
  const [requester, setRequester] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [pending, setPending] = useState(false)

  const qty = Number(quantity)
  const hasValidQty = quantity.trim() !== '' && Number.isInteger(qty) && qty > 0
  const exceedsStock = !isIn && product !== null && hasValidQty && qty > product.quantity
  const nextQuantity = product && hasValidQty ? (isIn ? product.quantity + qty : product.quantity - qty) : null

  function reset() {
    setProduct(null)
    setQuantity('')
    setRequester('')
    setNote('')
    setError('')
    setFieldErrors({})
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setFieldErrors({})

    if (!product) {
      setError('กรุณาเลือกสินค้าก่อนบันทึก')
      return
    }

    setPending(true)

    const formData = new FormData()
    formData.set('productId', product.id)
    formData.set('quantity', quantity)
    formData.set('note', note)
    if (!isIn) formData.set('requester', requester)

    const result = isIn ? await createStockIn(formData) : await createStockOut(formData)
    setPending(false)

    if (!result.ok) {
      setError(result.error)
      setFieldErrors(result.fieldErrors ?? {})
      return
    }

    toast.success(result.message)
    reset()
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="card-ui card-pad">
      {error !== '' && (
        <div className="alert-banner danger mb-4">
          <IconWarning className="icon" />
          <div>{error}</div>
        </div>
      )}

      {product && (
        <div
          className="mb-4 flex items-center gap-3 rounded-[var(--radius-md)] px-4 py-3.5"
          style={
            exceedsStock
              ? { background: 'var(--red-100)', border: '1px solid #F3C8C6' }
              : isIn
                ? { background: 'var(--teal-50)', border: '1px solid var(--teal-200)' }
                : { background: 'var(--amber-100)', border: '1px solid #F5DCB8' }
          }
        >
          <div
            className="flex h-10 w-10 flex-none items-center justify-center rounded-[9px] bg-[var(--panel)]"
            style={{
              color: exceedsStock ? 'var(--red-500)' : isIn ? 'var(--teal-500)' : 'var(--amber-600)',
            }}
          >
            <IconBoxSmall className="icon" />
          </div>
          <div className="min-w-0">
            <div className="t-h3 m-0 truncate">{product.name}</div>
            <div
              className="t-small"
              style={{ color: exceedsStock ? 'var(--red-600)' : undefined }}
            >
              {product.sku} · คงเหลือปัจจุบัน{exceedsStock ? 'เพียง' : ' '}
              {formatNumber(product.quantity)} {product.unit}
            </div>
          </div>
          <div className="ml-auto shrink-0 text-right">
            <div
              className="text-[11px]"
              style={{ color: exceedsStock ? 'var(--red-600)' : 'var(--slate)' }}
            >
              {exceedsStock ? 'ขอเบิก' : isIn ? 'คงเหลือหลังรับเข้า' : 'คงเหลือหลังเบิก'}
            </div>
            <div
              className="num text-[16px] font-bold"
              style={{
                color: exceedsStock
                  ? 'var(--red-600)'
                  : isIn
                    ? 'var(--teal-700)'
                    : 'var(--amber-600)',
              }}
            >
              {exceedsStock
                ? `${formatNumber(qty)} ${product.unit}`
                : nextQuantity === null
                  ? `${formatNumber(product.quantity)} ${product.unit}`
                  : `${formatNumber(product.quantity)} → ${formatNumber(nextQuantity)} ${product.unit}`}
            </div>
          </div>
        </div>
      )}

      <div className="mb-4">
        <ProductPicker
          products={products}
          value={product}
          onChange={setProduct}
          label="เลือกสินค้า"
          invalid={fieldErrors.productId !== undefined}
        />
        {fieldErrors.productId && <span className="field-hint error">{fieldErrors.productId}</span>}
      </div>

      <div className="field-grid mb-4">
        <div className="field">
          <label htmlFor="quantity">
            {isIn ? 'จำนวนที่รับเข้า' : 'จำนวนที่เบิก'} <span className="req">*</span>
          </label>
          <input
            id="quantity"
            className="input num"
            type="number"
            min="1"
            step="1"
            required
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            aria-invalid={exceedsStock || fieldErrors.quantity !== undefined}
            style={exceedsStock ? { borderColor: 'var(--red-500)' } : undefined}
          />
          {exceedsStock ? (
            <span className="field-hint error">
              <IconWarning className="icon" />
              เกินจำนวนคงเหลือ ({formatNumber(product.quantity)} {product.unit})
            </span>
          ) : fieldErrors.quantity ? (
            <span className="field-hint error">{fieldErrors.quantity}</span>
          ) : null}
        </div>

        {isIn ? (
          <div className="field">
            <label htmlFor="unit">หน่วย</label>
            <input id="unit" className="input" value={product?.unit ?? ''} placeholder="—" disabled />
          </div>
        ) : (
          <div className="field">
            <label htmlFor="requester">ผู้เบิก / แผนก</label>
            <input
              id="requester"
              className="input"
              placeholder="เช่น ฝ่ายขาย"
              value={requester}
              onChange={(event) => setRequester(event.target.value)}
            />
          </div>
        )}
      </div>

      <div className="field mb-[22px]">
        <label htmlFor="note">{isIn ? 'หมายเหตุ' : 'เหตุผล / เอกสารอ้างอิง'}</label>
        <textarea
          id="note"
          className="input"
          rows={3}
          placeholder={
            isIn ? 'เช่น เลขที่ใบส่งของ / ผู้จัดส่ง' : 'เช่น ใช้จัดกิจกรรมภายใน'
          }
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>

      <div className="row justify-end">
        <button type="button" className="btn btn-ghost" onClick={reset} disabled={pending}>
          ล้างฟอร์ม
        </button>
        <button
          type="submit"
          className="btn btn-primary"
          disabled={pending || product === null || !hasValidQty || exceedsStock}
        >
          {isIn ? <IconStockIn className="icon icon-sm" /> : <IconStockOut className="icon icon-sm" />}
          {pending ? 'กำลังบันทึก…' : isIn ? 'บันทึกรับเข้า' : 'บันทึกเบิกจ่าย'}
        </button>
      </div>
    </form>
  )
}
