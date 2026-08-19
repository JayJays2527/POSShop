'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type ReactNode, type SyntheticEvent } from 'react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { createProduct, peekNextSku, updateProduct } from '@/lib/actions/products'
import type { ProductRow } from '@/lib/queries'

type Props = {
  /** ไม่ส่ง = โหมดเพิ่มสินค้าใหม่ */
  product?: ProductRow
  categories: { id: string; name: string }[]
  trigger: ReactNode
}

export function ProductDialog({ product, categories, trigger }: Props) {
  const router = useRouter()
  const isEdit = product !== undefined

  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [suggestedSku, setSuggestedSku] = useState('')
  const [categoryId, setCategoryId] = useState(product?.categoryId ?? '')

  // เปิดโหมดเพิ่ม → ดึง SKU ถัดไปมาโชว์ให้เห็นล่วงหน้า (แก้เองได้)
  useEffect(() => {
    if (!open || isEdit) return
    let cancelled = false
    peekNextSku().then((sku) => {
      if (!cancelled) setSuggestedSku(sku)
    })
    return () => {
      cancelled = true
    }
  }, [open, isEdit])

  // รีเซ็ตค่าในฟอร์มตอนเปิด dialog — ทำใน event handler ไม่ใช่ effect เพื่อเลี่ยง cascading render
  function handleOpenChange(next: boolean) {
    if (next) {
      setFieldErrors({})
      setCategoryId(product?.categoryId ?? '')
    }
    setOpen(next)
  }

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setFieldErrors({})

    const formData = new FormData(event.currentTarget as HTMLFormElement)
    const result = isEdit ? await updateProduct(formData) : await createProduct(formData)

    setPending(false)

    if (!result.ok) {
      setFieldErrors(result.fieldErrors ?? {})
      toast.error(result.error)
      return
    }

    toast.success(result.message)
    setOpen(false)
    router.refresh()
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle className="t-h3">
            {isEdit ? `แก้ไขสินค้า — ${product.name}` : 'เพิ่มสินค้าใหม่'}
          </DialogTitle>
          <DialogDescription className="t-small">
            {isEdit
              ? 'แก้ไขข้อมูลสินค้าได้ทุกช่อง ยกเว้นยอดคงเหลือ ซึ่งต้องปรับผ่านหน้ารับเข้า/เบิกจ่ายเท่านั้น'
              : 'สินค้าใหม่จะเริ่มต้นด้วยยอดคงเหลือ 0 — เพิ่มยอดผ่านหน้ารับเข้าสินค้า'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {isEdit && <input type="hidden" name="id" value={product.id} />}

          <div className="field-grid">
            <div className="field">
              <label htmlFor="sku">SKU</label>
              <input
                id="sku"
                name="sku"
                className="input"
                defaultValue={product?.sku ?? suggestedSku}
                key={product?.sku ?? suggestedSku}
                placeholder="เว้นว่างให้ระบบสร้างให้"
                aria-invalid={fieldErrors.sku !== undefined}
              />
              {fieldErrors.sku ? (
                <span className="field-hint error">{fieldErrors.sku}</span>
              ) : (
                <span className="field-hint">ไม่กรอก = ระบบสร้างให้อัตโนมัติแบบไม่ซ้ำ</span>
              )}
            </div>

            <div className="field">
              <label htmlFor="categoryId">
                หมวดหมู่ <span className="req">*</span>
              </label>
              <select
                id="categoryId"
                name="categoryId"
                className="select"
                value={categoryId}
                onChange={(event) => setCategoryId(event.target.value)}
                required
                aria-invalid={fieldErrors.categoryId !== undefined}
              >
                <option value="">เลือกหมวดหมู่…</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {fieldErrors.categoryId ? (
                <span className="field-hint error">{fieldErrors.categoryId}</span>
              ) : (
                <span className="field-hint">
                  เพิ่มหมวดหมู่ใหม่ได้ที่หน้า{' '}
                  <Link href="/categories" className="font-semibold text-[var(--teal-700)]">
                    หมวดหมู่สินค้า
                  </Link>
                </span>
              )}
            </div>
          </div>

          <div className="field">
            <label htmlFor="name">
              ชื่อสินค้า <span className="req">*</span>
            </label>
            <input
              id="name"
              name="name"
              className="input"
              defaultValue={product?.name ?? ''}
              placeholder="เช่น ยางลบดินสอ"
              required
              aria-invalid={fieldErrors.name !== undefined}
            />
            {fieldErrors.name && <span className="field-hint error">{fieldErrors.name}</span>}
          </div>

          <div className="field-grid">
            <div className="field">
              <label htmlFor="unit">
                หน่วยนับ <span className="req">*</span>
              </label>
              <input
                id="unit"
                name="unit"
                className="input"
                defaultValue={product?.unit ?? ''}
                placeholder="ชิ้น / กล่อง"
                required
                aria-invalid={fieldErrors.unit !== undefined}
              />
              {fieldErrors.unit && <span className="field-hint error">{fieldErrors.unit}</span>}
            </div>

            <div className="field">
              <label htmlFor="price">ราคาต่อหน่วย</label>
              <input
                id="price"
                name="price"
                className="input num"
                type="number"
                min="0"
                step="0.01"
                defaultValue={product?.price ?? 0}
                placeholder="0.00"
                required
                aria-invalid={fieldErrors.price !== undefined}
              />
              {fieldErrors.price && <span className="field-hint error">{fieldErrors.price}</span>}
            </div>

            <div className="field">
              <label htmlFor="reorderPoint">จุดสั่งซื้อ (Reorder point)</label>
              <input
                id="reorderPoint"
                name="reorderPoint"
                className="input num"
                type="number"
                min="0"
                step="1"
                defaultValue={product?.reorderPoint ?? 0}
                placeholder="0"
                required
                aria-invalid={fieldErrors.reorderPoint !== undefined}
              />
              {fieldErrors.reorderPoint ? (
                <span className="field-hint error">{fieldErrors.reorderPoint}</span>
              ) : (
                <span className="field-hint">คงเหลือ ≤ ค่านี้ = แจ้งเตือน &quot;ใกล้หมด&quot;</span>
              )}
            </div>
          </div>

          {isEdit && (
            <div className="alert-banner info">
              <div>
                ยอดคงเหลือปัจจุบัน <strong>{product.quantity}</strong> {product.unit} — แก้ไขที่นี่ไม่ได้
                ต้องบันทึกผ่านหน้ารับเข้า/เบิกจ่ายเพื่อให้ ledger ตรงกันเสมอ
              </div>
            </div>
          )}

          <DialogFooter>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              ยกเลิก
            </button>
            <button type="submit" className="btn btn-primary" disabled={pending}>
              {pending ? 'กำลังบันทึก…' : isEdit ? 'บันทึกการแก้ไข' : 'บันทึกสินค้า'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
