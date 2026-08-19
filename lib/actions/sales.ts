'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireUser } from '@/lib/session'
import { startOfToday, startOfTomorrow } from '@/lib/queries'
import {
  closeCashierDaySchema,
  createSaleSchema,
  voidSaleSchema,
  type CartItemInput,
} from '@/lib/validations/sale'
import { firstIssueMessage, zodToFieldErrors, type ActionResult } from '@/lib/actions/types'

/** error ที่ตั้งใจให้ผู้ใช้เห็นข้อความตรง ๆ (แยกจาก error ระบบ) */
class SaleError extends Error {}

const SALE_PREFIX = 'INV-'
const SALE_START = 1
const SALE_DIGITS = 6

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002'
}

function revalidateSaleViews() {
  revalidatePath('/pos')
  revalidatePath('/pos/history')
  revalidatePath('/pos/closing')
  revalidatePath('/dashboard')
  revalidatePath('/products')
  revalidatePath('/reports')
}

/**
 * เลขที่บิลถัดไป `INV-000001` — หา max ของเลขท้ายที่มีอยู่ +1 (pattern เดียวกับ SKU auto-gen)
 * ตัวกันซ้ำจริงคือ unique constraint ที่คอลัมน์ `saleNumber` แล้ว retry ที่ชั้น createSale
 * ทำให้ปลอดภัยแม้ขายพร้อมกันหลาย session (F5)
 */
async function nextSaleNumber(tx: { sale: { findFirst: typeof prisma.sale.findFirst } }): Promise<string> {
  const latest = await tx.sale.findFirst({
    where: { saleNumber: { startsWith: SALE_PREFIX } },
    orderBy: { saleNumber: 'desc' },
    select: { saleNumber: true },
  })

  const current = latest ? Number(latest.saleNumber.slice(SALE_PREFIX.length)) : SALE_START - 1
  const next = Number.isInteger(current) ? current + 1 : SALE_START

  return `${SALE_PREFIX}${String(next).padStart(SALE_DIGITS, '0')}`
}

type CheckoutInput = {
  items: CartItemInput[]
  discount: number
  paymentMethod: 'CASH' | 'TRANSFER' | 'QR'
  amountReceived: number
  note: string
}

/**
 * F5 — Checkout
 * ทำใน prisma.$transaction เดียวทั้งหมด: ตรวจสต็อกทุกบรรทัด → สร้าง Sale + SaleItem →
 * สร้าง StockTransaction(OUT) ต่อบรรทัด → ลด product.quantity
 * ถ้าบรรทัดใดไม่พอ ปฏิเสธทั้งบิล ไม่ตัดสต็อกบางส่วน
 */
export async function createSale(
  input: CheckoutInput
): Promise<ActionResult<{ saleId: string; saleNumber: string }>> {
  let user
  try {
    user = await requireUser()
  } catch {
    return { ok: false, error: 'กรุณาเข้าสู่ระบบก่อนทำรายการ' }
  }

  const parsed = createSaleSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      error: firstIssueMessage(parsed.error),
      fieldErrors: zodToFieldErrors(parsed.error),
    }
  }

  const { items, discount, paymentMethod, amountReceived, note } = parsed.data

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const result = await prisma.$transaction(async (tx) => {
        const products = await tx.product.findMany({
          where: { id: { in: items.map((i) => i.productId) } },
          select: { id: true, name: true, unit: true, quantity: true, price: true },
        })
        const byId = new Map(products.map((p) => [p.id, p]))

        // 1) ตรวจทุกบรรทัดก่อน — รวบข้อความให้ผู้ใช้เห็นครบว่าสินค้าใดไม่พอ
        const shortages: string[] = []
        for (const item of items) {
          const product = byId.get(item.productId)
          if (!product) throw new SaleError('มีสินค้าในตะกร้าที่ไม่พบในระบบแล้ว กรุณาเริ่มบิลใหม่')
          if (item.quantity > product.quantity) {
            shortages.push(`${product.name} (ขอ ${item.quantity} มี ${product.quantity} ${product.unit})`)
          }
        }
        if (shortages.length > 0) {
          throw new SaleError(`ขายไม่สำเร็จ — สต็อกไม่พอ: ${shortages.join(' · ')} ระบบไม่ตัดสต็อกรายการใดเลย`)
        }

        // 2) คำนวณยอดจากราคาปัจจุบัน (snapshot ลง SaleItem.unitPrice)
        const lines = items.map((item) => {
          const product = byId.get(item.productId)!
          const unitPrice = Number(product.price)
          return {
            productId: item.productId,
            name: product.name,
            quantity: item.quantity,
            unitPrice,
            subtotal: Number((unitPrice * item.quantity).toFixed(2)),
          }
        })

        const subtotal = Number(lines.reduce((sum, l) => sum + l.subtotal, 0).toFixed(2))
        if (discount > subtotal) {
          throw new SaleError(`ส่วนลด (${discount.toFixed(2)}) มากกว่ายอดรวมย่อย (${subtotal.toFixed(2)})`)
        }

        const total = Number((subtotal - discount).toFixed(2))
        const received = paymentMethod === 'CASH' ? amountReceived : total
        if (paymentMethod === 'CASH' && received < total) {
          throw new SaleError(`เงินที่รับ (${received.toFixed(2)}) น้อยกว่ายอดสุทธิ (${total.toFixed(2)})`)
        }
        const changeDue = paymentMethod === 'CASH' ? Number((received - total).toFixed(2)) : 0

        const saleNumber = await nextSaleNumber(tx)

        const sale = await tx.sale.create({
          data: {
            saleNumber,
            status: 'COMPLETED',
            subtotal: subtotal.toFixed(2),
            discount: discount.toFixed(2),
            total: total.toFixed(2),
            paymentMethod,
            amountReceived: received.toFixed(2),
            changeDue: changeDue.toFixed(2),
            note: note === '' ? null : note,
            cashierId: user.id,
            items: {
              create: lines.map((l) => ({
                productId: l.productId,
                quantity: l.quantity,
                unitPrice: l.unitPrice.toFixed(2),
                subtotal: l.subtotal.toFixed(2),
              })),
            },
          },
          select: { id: true, saleNumber: true },
        })

        // 3) ตัดสต็อก + เขียน ledger ต่อบรรทัด
        for (const line of lines) {
          const decremented = await tx.product.updateMany({
            where: { id: line.productId, quantity: { gte: line.quantity } },
            data: { quantity: { decrement: line.quantity } },
          })

          // ด่านกัน race condition — ถ้าสต็อกถูกตัดไปพร้อมกันจากที่อื่น rollback ทั้งบิล
          if (decremented.count === 0) {
            throw new SaleError(
              `ขายไม่สำเร็จ — สต็อกของ ${line.name} ถูกตัดไปพร้อมกันจากรายการอื่น กรุณาตรวจยอดแล้วขายใหม่`
            )
          }

          await tx.stockTransaction.create({
            data: {
              productId: line.productId,
              type: 'OUT',
              quantity: line.quantity,
              saleId: sale.id,
              note: `ขายหน้าร้าน ${sale.saleNumber}`,
            },
          })
        }

        return sale
      })

      revalidateSaleViews()
      return {
        ok: true,
        message: `ขายสำเร็จ — บิล ${result.saleNumber}`,
        data: { saleId: result.id, saleNumber: result.saleNumber },
      }
    } catch (error) {
      if (error instanceof SaleError) return { ok: false, error: error.message }
      // เลขบิลชนกับ session อื่น → วนสร้างใหม่
      if (isUniqueViolation(error)) continue
      throw error
    }
  }

  return { ok: false, error: 'สร้างเลขที่บิลไม่สำเร็จเพราะมีการขายพร้อมกันหลายรายการ กรุณาลองใหม่' }
}

/**
 * F6 — Void บิล (เฉพาะวันเดียวกัน)
 * ไม่ลบ/แก้ StockTransaction(OUT) เดิม แต่สร้าง IN ชดเชยต่อบรรทัด (ledger append-only)
 * F9 — ถ้าแคชเชียร์ปิดยอดของวันนั้นไปแล้ว void ไม่ได้อีก
 */
export async function voidSale(formData: FormData): Promise<ActionResult> {
  let user
  try {
    user = await requireUser()
  } catch {
    return { ok: false, error: 'กรุณาเข้าสู่ระบบก่อนทำรายการ' }
  }

  const parsed = voidSaleSchema.safeParse({
    id: formData.get('id') ?? '',
    reason: formData.get('reason') ?? '',
  })
  if (!parsed.success) {
    return {
      ok: false,
      error: firstIssueMessage(parsed.error),
      fieldErrors: zodToFieldErrors(parsed.error),
    }
  }

  try {
    const saleNumber = await prisma.$transaction(async (tx) => {
      const sale = await tx.sale.findUnique({
        where: { id: parsed.data.id },
        select: {
          id: true,
          saleNumber: true,
          status: true,
          createdAt: true,
          cashierId: true,
          items: { select: { productId: true, quantity: true } },
        },
      })
      if (!sale) throw new SaleError('ไม่พบบิลที่ต้องการยกเลิก')

      if (sale.status !== 'COMPLETED') {
        throw new SaleError(`บิล ${sale.saleNumber} ถูกยกเลิกไปแล้ว`)
      }

      const today = startOfToday()
      if (sale.createdAt < today) {
        throw new SaleError(
          `ยกเลิกไม่ได้ — บิล ${sale.saleNumber} ขายข้ามวันไปแล้ว ระบบอนุญาตให้ยกเลิกเฉพาะบิลที่ขายในวันเดียวกันเท่านั้น`
        )
      }

      // ปิดยอดของแคชเชียร์เจ้าของบิลในวันนั้นแล้วหรือยัง (F9)
      const closing = await tx.cashierClosing.findUnique({
        where: { cashierId_closingDate: { cashierId: sale.cashierId, closingDate: today } },
        select: { id: true },
      })
      if (closing) {
        throw new SaleError(
          `ยกเลิกไม่ได้ — แคชเชียร์เจ้าของบิลปิดยอดของวันนี้ไปแล้ว การยกเลิกจะทำให้ตัวเลขที่ปิดยอดคลาดเคลื่อน`
        )
      }

      await tx.sale.update({
        where: { id: sale.id },
        data: {
          status: 'VOIDED',
          voidedAt: new Date(),
          voidedById: user.id,
          voidReason: parsed.data.reason === '' ? null : parsed.data.reason,
        },
      })

      // คืนสต็อกด้วย transaction IN ชดเชย — ไม่แตะ OUT เดิม
      for (const item of sale.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { quantity: { increment: item.quantity } },
        })

        await tx.stockTransaction.create({
          data: {
            productId: item.productId,
            type: 'IN',
            quantity: item.quantity,
            saleId: sale.id,
            note: `ยกเลิกบิล ${sale.saleNumber}`,
          },
        })
      }

      return sale.saleNumber
    })

    revalidateSaleViews()
    return { ok: true, message: `ยกเลิกบิล ${saleNumber} แล้ว — คืนสต็อกครบทุกรายการ` }
  } catch (error) {
    if (error instanceof SaleError) return { ok: false, error: error.message }
    throw error
  }
}

/**
 * F9 — ปิดยอดประจำวันของแคชเชียร์ (1 ครั้ง/คน/วัน)
 * สรุปยอดจาก Sale จริงในทรานแซกชันเดียวกับการบันทึก เพื่อไม่ให้ตัวเลขเปลี่ยนระหว่างคำนวณ
 */
export async function closeCashierDay(formData: FormData): Promise<ActionResult> {
  let user
  try {
    user = await requireUser()
  } catch {
    return { ok: false, error: 'กรุณาเข้าสู่ระบบก่อนทำรายการ' }
  }

  const parsed = closeCashierDaySchema.safeParse({
    countedCash: formData.get('countedCash') ?? '',
    note: formData.get('note') ?? '',
  })
  if (!parsed.success) {
    return {
      ok: false,
      error: firstIssueMessage(parsed.error),
      fieldErrors: zodToFieldErrors(parsed.error),
    }
  }

  const today = startOfToday()
  const tomorrow = startOfTomorrow()

  try {
    const summary = await prisma.$transaction(async (tx) => {
      const existing = await tx.cashierClosing.findUnique({
        where: { cashierId_closingDate: { cashierId: user.id, closingDate: today } },
        select: { id: true },
      })
      if (existing) throw new SaleError('ปิดยอดของวันนี้ไปแล้ว — ปิดซ้ำวันเดิมไม่ได้')

      const where = { cashierId: user.id, createdAt: { gte: today, lt: tomorrow } }

      const [completed, voidedCount] = await Promise.all([
        tx.sale.findMany({
          where: { ...where, status: 'COMPLETED' as const },
          select: { total: true, paymentMethod: true },
        }),
        tx.sale.count({ where: { ...where, status: 'VOIDED' as const } }),
      ])

      let totalSales = 0
      let totalCash = 0
      let totalTransfer = 0
      let totalQR = 0

      for (const sale of completed) {
        const amount = Number(sale.total)
        totalSales += amount
        if (sale.paymentMethod === 'CASH') totalCash += amount
        else if (sale.paymentMethod === 'TRANSFER') totalTransfer += amount
        else totalQR += amount
      }

      const difference = Number((parsed.data.countedCash - totalCash).toFixed(2))

      await tx.cashierClosing.create({
        data: {
          cashierId: user.id,
          closingDate: today,
          totalSales: totalSales.toFixed(2),
          totalCash: totalCash.toFixed(2),
          totalTransfer: totalTransfer.toFixed(2),
          totalQR: totalQR.toFixed(2),
          billCount: completed.length,
          voidedCount,
          countedCash: parsed.data.countedCash.toFixed(2),
          difference: difference.toFixed(2),
          note: parsed.data.note === '' ? null : parsed.data.note,
        },
      })

      return { totalSales, difference, billCount: completed.length }
    })

    revalidateSaleViews()

    const diffText =
      summary.difference === 0
        ? 'เงินสดตรงพอดี'
        : summary.difference > 0
          ? `เงินเกิน ${summary.difference.toFixed(2)} บาท`
          : `เงินขาด ${Math.abs(summary.difference).toFixed(2)} บาท`

    return {
      ok: true,
      message: `ปิดยอดสำเร็จ — ${summary.billCount} บิล ยอดรวม ${summary.totalSales.toFixed(2)} บาท · ${diffText}`,
    }
  } catch (error) {
    if (error instanceof SaleError) return { ok: false, error: error.message }
    if (isUniqueViolation(error)) return { ok: false, error: 'ปิดยอดของวันนี้ไปแล้ว — ปิดซ้ำวันเดิมไม่ได้' }
    throw error
  }
}
