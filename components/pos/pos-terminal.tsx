'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useRef, useState, type SyntheticEvent } from 'react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { createSale } from '@/lib/actions/sales'
import { getSaleForReceipt } from '@/lib/actions/receipt'
import { formatMoney, formatNumber } from '@/lib/format'
import type { ProductRow, SaleDetail } from '@/lib/queries'
import { Receipt } from '@/components/pos/receipt'
import {
  IconBoxSmall,
  IconCard,
  IconCash,
  IconMinus,
  IconPlus,
  IconQr,
  IconSearch,
  IconWarning,
} from '@/components/icons'

type CartLine = { productId: string; name: string; unit: string; price: number; qty: number; stock: number }
type PaymentMethod = 'CASH' | 'TRANSFER' | 'QR'

type Props = {
  products: ProductRow[]
  categories: { id: string; name: string }[]
}

const METHODS: { key: PaymentMethod; label: string; icon: typeof IconCash }[] = [
  { key: 'CASH', label: 'เงินสด', icon: IconCash },
  { key: 'TRANSFER', label: 'โอนเงิน', icon: IconCard },
  { key: 'QR', label: 'QR', icon: IconQr },
]

export function PosTerminal({ products, categories }: Props) {
  const router = useRouter()
  const searchRef = useRef<HTMLInputElement>(null)

  const [term, setTerm] = useState('')
  const [activeCategory, setActiveCategory] = useState('')
  const [cart, setCart] = useState<CartLine[]>([])
  const [discountText, setDiscountText] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('CASH')

  const [payOpen, setPayOpen] = useState(false)
  const [receivedText, setReceivedText] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [receipt, setReceipt] = useState<SaleDetail | null>(null)

  const visible = useMemo(() => {
    const needle = term.trim().toLowerCase()
    return products.filter((p) => {
      if (activeCategory !== '' && p.categoryId !== activeCategory) return false
      if (needle === '') return true
      return (
        p.name.toLowerCase().includes(needle) ||
        p.sku.toLowerCase().includes(needle) ||
        p.categoryName.toLowerCase().includes(needle)
      )
    })
  }, [products, term, activeCategory])

  const subtotal = useMemo(
    () => Number(cart.reduce((sum, l) => sum + l.price * l.qty, 0).toFixed(2)),
    [cart]
  )
  const discount = Number(discountText.replace(/,/g, '')) || 0
  const discountInvalid = discount < 0 || discount > subtotal
  const total = Number(Math.max(subtotal - discount, 0).toFixed(2))
  const received = method === 'CASH' ? Number(receivedText.replace(/,/g, '')) || 0 : total
  const changeDue = Number((received - total).toFixed(2))
  const notEnoughCash = method === 'CASH' && received < total

  function addToCart(product: ProductRow) {
    if (product.quantity === 0) return

    setCart((prev) => {
      const existing = prev.find((l) => l.productId === product.id)
      if (existing) {
        if (existing.qty >= product.quantity) {
          toast.warning(`${product.name} มีสต็อกเหลือ ${product.quantity} ${product.unit} เท่านั้น`)
          return prev
        }
        return prev.map((l) => (l.productId === product.id ? { ...l, qty: l.qty + 1 } : l))
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          unit: product.unit,
          price: product.price,
          qty: 1,
          stock: product.quantity,
        },
      ]
    })
  }

  function changeQty(productId: string, delta: number) {
    setCart((prev) =>
      prev.flatMap((l) => {
        if (l.productId !== productId) return [l]
        const next = l.qty + delta
        if (next <= 0) return []
        if (next > l.stock) {
          toast.warning(`${l.name} มีสต็อกเหลือ ${l.stock} ${l.unit} เท่านั้น`)
          return [l]
        }
        return [{ ...l, qty: next }]
      })
    )
  }

  function resetSale() {
    setCart([])
    setDiscountText('')
    setReceivedText('')
    setMethod('CASH')
    setError('')
    setReceipt(null)
    setPayOpen(false)
    searchRef.current?.focus()
  }

  /** ช่องค้นหารองรับ barcode scanner แบบ keyboard-wedge — กด Enter เพื่อหยิบรายการเดียวที่ตรง */
  function handleSearchSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    if (visible.length === 0) return
    const exact = visible.find((p) => p.sku.toLowerCase() === term.trim().toLowerCase())
    const target = exact ?? (visible.length === 1 ? visible[0] : null)
    if (!target) return
    addToCart(target)
    setTerm('')
  }

  async function handleCheckout() {
    setError('')
    setPending(true)

    const result = await createSale({
      items: cart.map((l) => ({ productId: l.productId, quantity: l.qty })),
      discount,
      paymentMethod: method,
      amountReceived: received,
      note: '',
    })

    if (!result.ok) {
      setError(result.error)
      setPending(false)
      return
    }

    const detail = await getSaleForReceipt(result.data!.saleId)
    setPending(false)

    if (!detail) {
      toast.success(result.message)
      resetSale()
      router.refresh()
      return
    }

    toast.success(result.message)
    setPayOpen(false)
    setReceipt(detail)
    router.refresh()
  }

  return (
    <div className="flex items-start gap-5">
      {/* ---------------------------------------------------------- ฝั่งสินค้า */}
      <div className="min-w-0 flex-1">
        <form onSubmit={handleSearchSubmit} className="input-icon-wrap mb-4 max-w-[420px]">
          <IconSearch className="icon" />
          <input
            ref={searchRef}
            className="input"
            type="search"
            placeholder="สแกนบาร์โค้ด หรือพิมพ์ชื่อ/SKU แล้วกด Enter"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            autoFocus
            aria-label="ค้นหาสินค้าเพื่อเพิ่มลงตะกร้า"
          />
        </form>

        <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setActiveCategory('')}
            className={`pill${activeCategory === '' ? ' active' : ''}`}
          >
            ทั้งหมด
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setActiveCategory(c.id)}
              className={`pill${activeCategory === c.id ? ' active' : ''}`}
            >
              {c.name}
            </button>
          ))}
        </div>

        {visible.length === 0 ? (
          <div className="card-ui">
            <div className="empty-state">
              <IconBoxSmall className="icon icon-xl" />
              <h3>ไม่พบสินค้าที่ตรงกับเงื่อนไข</h3>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {visible.map((product) => {
              const soldOut = product.quantity === 0
              const low = !soldOut && product.quantity <= product.reorderPoint
              const inCart = cart.find((l) => l.productId === product.id)?.qty ?? 0

              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => addToCart(product)}
                  disabled={soldOut}
                  className="product-tile text-left"
                  style={soldOut ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
                >
                  <div className="thumb relative">
                    <IconBoxSmall className="icon icon-lg" />
                    {inCart > 0 && (
                      <span className="absolute top-1.5 right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--teal-600)] px-1 text-[10.5px] font-bold text-white">
                        {inCart}
                      </span>
                    )}
                  </div>
                  <div className="p-name line-clamp-2">{product.name}</div>
                  <div className="p-price num">฿{formatMoney(product.price)}</div>
                  <div
                    className="p-stock"
                    style={{
                      color: soldOut
                        ? 'var(--red-600)'
                        : low
                          ? 'var(--amber-600)'
                          : 'var(--slate)',
                    }}
                  >
                    {soldOut
                      ? 'หมดสต็อก'
                      : `คงเหลือ ${formatNumber(product.quantity)}${low ? ' (ใกล้หมด)' : ''}`}
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* ----------------------------------------------------------- ฝั่งตะกร้า */}
      <aside className="pos-cart">
        <div className="cart-head">
          <div className="t-h3 m-0">ตะกร้า ({formatNumber(cart.length)} รายการ)</div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={resetSale}
            disabled={cart.length === 0}
          >
            ล้าง
          </button>
        </div>

        <div className="cart-body">
          {cart.length === 0 ? (
            <div className="py-[30px] text-center text-[12.5px] text-[var(--slate)]">
              ยังไม่มีสินค้าในตะกร้า
              <br />
              คลิกสินค้าทางซ้าย หรือสแกนบาร์โค้ดเพื่อเพิ่ม
            </div>
          ) : (
            cart.map((line) => (
              <div key={line.productId} className="cart-line">
                <div className="min-w-0 flex-1">
                  <div className="c-name truncate">{line.name}</div>
                  <div className="c-unit num">
                    ฿{formatMoney(line.price)} / {line.unit}
                  </div>
                </div>
                <div className="qty-stepper">
                  <button type="button" onClick={() => changeQty(line.productId, -1)}>
                    <IconMinus className="icon icon-sm" />
                  </button>
                  <span className="qty-val num">{line.qty}</span>
                  <button
                    type="button"
                    onClick={() => changeQty(line.productId, 1)}
                    disabled={line.qty >= line.stock}
                  >
                    <IconPlus className="icon icon-sm" />
                  </button>
                </div>
                <div className="num w-[62px] text-right font-semibold text-[var(--ink)]">
                  {formatMoney(line.price * line.qty)}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="cart-summary">
          <div className="sum-row">
            <span>ยอดรวมย่อย</span>
            <span className="num">฿{formatMoney(subtotal)}</span>
          </div>

          <div className="sum-row items-center">
            <span>ส่วนลดท้ายบิล</span>
            <input
              className="input num w-[110px] text-right"
              type="number"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={discountText}
              onChange={(event) => setDiscountText(event.target.value)}
              disabled={cart.length === 0}
              aria-invalid={discountInvalid}
              aria-label="ส่วนลดท้ายบิล"
            />
          </div>
          {discountInvalid && (
            <div className="field-hint error mb-2">ส่วนลดต้องอยู่ระหว่าง 0 ถึง {formatMoney(subtotal)}</div>
          )}

          <div className="sum-row total">
            <span>ยอดสุทธิ</span>
            <span className="num">฿{formatMoney(total)}</span>
          </div>

          <div className="my-3.5 grid grid-cols-3 gap-2">
            {METHODS.map((m) => {
              const Icon = m.icon
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setMethod(m.key)}
                  className={`pay-method${method === m.key ? ' active' : ''}`}
                >
                  <Icon className="icon" />
                  {m.label}
                </button>
              )
            })}
          </div>

          <button
            type="button"
            className="btn btn-gold btn-lg btn-block"
            disabled={cart.length === 0 || discountInvalid}
            onClick={() => {
              setError('')
              setReceivedText(method === 'CASH' ? '' : String(total))
              setPayOpen(true)
            }}
          >
            ชำระเงิน ฿{formatMoney(total)}
          </button>
        </div>
      </aside>

      {/* ------------------------------------------------------- dialog ชำระเงิน */}
      <Dialog open={payOpen} onOpenChange={(o) => !pending && setPayOpen(o)}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle className="t-h3">
              {method === 'CASH' ? 'รับชำระเงินสด' : method === 'TRANSFER' ? 'รับชำระโอนเงิน' : 'รับชำระ QR'}
            </DialogTitle>
          </DialogHeader>

          {error !== '' && (
            <div className="alert-banner danger" role="alert">
              <IconWarning className="icon" />
              <div>{error}</div>
            </div>
          )}

          <div className="sum-row total mt-0 border-t-0 pt-0">
            <span>ยอดสุทธิ</span>
            <span className="num">฿{formatMoney(total)}</span>
          </div>

          {method === 'CASH' ? (
            <>
              <div className="field">
                <label htmlFor="received">รับเงินมา</label>
                <input
                  id="received"
                  className="input num text-right text-[20px] font-bold"
                  type="number"
                  min="0"
                  step="0.01"
                  value={receivedText}
                  onChange={(event) => setReceivedText(event.target.value)}
                  autoFocus
                  aria-invalid={notEnoughCash}
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[100, 500, 1000].map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    className="rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--panel)] p-3 font-mono text-[14px] font-bold hover:bg-[var(--teal-50)]"
                    onClick={() => setReceivedText(String((Number(receivedText) || 0) + amount))}
                  >
                    +{formatNumber(amount)}
                  </button>
                ))}
                <button
                  type="button"
                  className="rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--panel)] p-3 font-mono text-[14px] font-bold hover:bg-[var(--teal-50)]"
                  onClick={() => setReceivedText(String(total))}
                >
                  ถูกต้อง
                </button>
                <button
                  type="button"
                  className="rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--panel)] p-3 font-mono text-[14px] font-bold hover:bg-[var(--teal-50)]"
                  onClick={() => setReceivedText(String((Number(receivedText) || 0) + 50))}
                >
                  +50
                </button>
                <button
                  type="button"
                  className="rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--panel)] p-3 font-mono text-[14px] font-bold hover:bg-[var(--teal-50)]"
                  onClick={() => setReceivedText('')}
                >
                  ล้าง
                </button>
              </div>

              <div
                className="mt-3.5 rounded-[var(--radius-sm)] p-3.5 text-center"
                style={
                  notEnoughCash
                    ? { background: 'var(--red-100)', border: '1px solid #F3C8C6' }
                    : { background: 'var(--teal-50)', border: '1px solid var(--teal-200)' }
                }
              >
                <div
                  className="text-[11px]"
                  style={{ color: notEnoughCash ? 'var(--red-600)' : 'var(--teal-700)' }}
                >
                  {notEnoughCash ? 'เงินที่รับยังไม่พอ' : 'เงินทอน'}
                </div>
                <div
                  className="num text-[26px] font-extrabold"
                  style={{ color: notEnoughCash ? 'var(--red-600)' : 'var(--teal-700)' }}
                >
                  ฿{formatMoney(Math.abs(changeDue))}
                </div>
              </div>
            </>
          ) : (
            <div className="alert-banner info">
              <div>
                {method === 'TRANSFER'
                  ? 'ยืนยันเมื่อได้รับหลักฐานการโอนเรียบร้อยแล้ว'
                  : 'ให้ลูกค้าสแกน QR แล้วยืนยันเมื่อได้รับเงินเรียบร้อยแล้ว'}{' '}
                ระบบจะบันทึกยอดรับเท่ากับยอดสุทธิพอดี ไม่มีเงินทอน
              </div>
            </div>
          )}

          <DialogFooter>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setPayOpen(false)}
              disabled={pending}
            >
              ยกเลิก
            </button>
            <button
              type="button"
              className="btn btn-gold"
              onClick={handleCheckout}
              disabled={pending || notEnoughCash}
            >
              {pending ? 'กำลังบันทึก…' : 'ยืนยันรับชำระ'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ---------------------------------------------------------- dialog ใบเสร็จ */}
      <Dialog open={receipt !== null} onOpenChange={(o) => !o && resetSale()}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="t-h3">ชำระเงินสำเร็จ</DialogTitle>
          </DialogHeader>

          <div className="flex justify-center bg-[var(--paper)] py-4">
            {receipt && <Receipt sale={receipt} />}
          </div>

          <DialogFooter>
            <button type="button" className="btn btn-ghost" onClick={() => window.print()}>
              พิมพ์ใบเสร็จ
            </button>
            <button type="button" className="btn btn-primary" onClick={resetSale}>
              เริ่มบิลใหม่
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
