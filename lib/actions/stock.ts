'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireUser } from '@/lib/session'
import { stockInSchema, stockOutSchema } from '@/lib/validations/stock'
import { firstIssueMessage, zodToFieldErrors, type ActionResult } from '@/lib/actions/types'

function revalidateStockViews() {
  revalidatePath('/dashboard')
  revalidatePath('/products')
  revalidatePath('/stock-in')
  revalidatePath('/stock-out')
  revalidatePath('/reports')
  // /pos แสดงยอดคงเหลือบนการ์ดสินค้าด้วย — ถ้าไม่ revalidate แคชเชียร์จะเห็นสต็อกเก่า
  revalidatePath('/pos')
}

/**
 * F2 — รับสินค้าเข้าคลัง
 * สร้าง StockTransaction(IN) + เพิ่ม product.quantity ใน $transaction เดียว (atomic)
 */
export async function createStockIn(formData: FormData): Promise<ActionResult<{ after: number }>> {
  try {
    await requireUser()
  } catch {
    return { ok: false, error: 'กรุณาเข้าสู่ระบบก่อนทำรายการ' }
  }

  const parsed = stockInSchema.safeParse({
    productId: formData.get('productId') ?? '',
    quantity: formData.get('quantity') ?? '',
    note: formData.get('note') ?? '',
  })

  if (!parsed.success) {
    return {
      ok: false,
      error: firstIssueMessage(parsed.error),
      fieldErrors: zodToFieldErrors(parsed.error),
    }
  }

  const { productId, quantity, note } = parsed.data

  try {
    const result = await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id: productId },
        select: { id: true, name: true, unit: true },
      })
      if (!product) throw new StockError('ไม่พบสินค้าที่เลือก')

      await tx.stockTransaction.create({
        data: { productId, type: 'IN', quantity, note: note === '' ? null : note },
      })

      const updated = await tx.product.update({
        where: { id: productId },
        data: { quantity: { increment: quantity } },
        select: { quantity: true },
      })

      return { after: updated.quantity, name: product.name, unit: product.unit }
    })

    revalidateStockViews()
    return {
      ok: true,
      message: `รับเข้า ${result.name} จำนวน ${quantity} ${result.unit} — คงเหลือ ${result.after} ${result.unit}`,
      data: { after: result.after },
    }
  } catch (error) {
    if (error instanceof StockError) return { ok: false, error: error.message }
    throw error
  }
}

/**
 * F3 — เบิกจ่ายสินค้า + กันเบิกเกิน
 * ตรวจยอด → สร้าง StockTransaction(OUT) → ลด quantity ทั้งหมดใน $transaction เดียว
 * ใช้ updateMany + เงื่อนไข quantity >= n เป็นด่านสุดท้ายกัน race condition:
 * ถ้ามีคำขอพร้อมกันแล้วยอดไม่พอ updateMany จะได้ count = 0 → rollback ทั้งรายการ
 */
export async function createStockOut(formData: FormData): Promise<ActionResult<{ after: number }>> {
  try {
    await requireUser()
  } catch {
    return { ok: false, error: 'กรุณาเข้าสู่ระบบก่อนทำรายการ' }
  }

  const parsed = stockOutSchema.safeParse({
    productId: formData.get('productId') ?? '',
    quantity: formData.get('quantity') ?? '',
    requester: formData.get('requester') ?? '',
    note: formData.get('note') ?? '',
  })

  if (!parsed.success) {
    return {
      ok: false,
      error: firstIssueMessage(parsed.error),
      fieldErrors: zodToFieldErrors(parsed.error),
    }
  }

  const { productId, quantity, requester, note } = parsed.data
  const fullNote = [requester, note].filter((s) => s !== '').join(' — ')

  try {
    const result = await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id: productId },
        select: { id: true, name: true, unit: true, quantity: true },
      })
      if (!product) throw new StockError('ไม่พบสินค้าที่เลือก')

      if (quantity > product.quantity) {
        throw new StockError(
          `เบิกไม่สำเร็จ: จำนวนที่ขอเบิก (${quantity}) มากกว่าจำนวนคงเหลือ (${product.quantity} ${product.unit}) ระบบไม่ตัดสต็อกและไม่บันทึกรายการนี้`
        )
      }

      // ด่านกัน race condition — หักเฉพาะเมื่อยอดยังพอ ณ วินาทีที่เขียนจริง
      const decremented = await tx.product.updateMany({
        where: { id: productId, quantity: { gte: quantity } },
        data: { quantity: { decrement: quantity } },
      })

      if (decremented.count === 0) {
        throw new StockError(
          `เบิกไม่สำเร็จ: สต็อกของ ${product.name} ถูกตัดไปพร้อมกันจากรายการอื่น กรุณาตรวจยอดคงเหลือแล้วลองใหม่`
        )
      }

      await tx.stockTransaction.create({
        data: {
          productId,
          type: 'OUT',
          quantity,
          note: fullNote === '' ? null : fullNote,
        },
      })

      // อ่านยอดจริงหลังหัก แทนการคำนวณจาก product.quantity ที่อ่านไว้ตอนต้น transaction
      // ไม่งั้นเมื่อมีคำขอพร้อมกัน ยอดที่รายงานกลับจะเป็นค่าเก่า (เช่น จริง 6 แต่รายงาน 8)
      const updated = await tx.product.findUniqueOrThrow({
        where: { id: productId },
        select: { quantity: true },
      })

      return { after: updated.quantity, name: product.name, unit: product.unit }
    })

    revalidateStockViews()
    return {
      ok: true,
      message: `เบิกจ่าย ${result.name} จำนวน ${quantity} ${result.unit} — คงเหลือ ${result.after} ${result.unit}`,
      data: { after: result.after },
    }
  } catch (error) {
    if (error instanceof StockError) return { ok: false, error: error.message }
    throw error
  }
}

/** error ที่ตั้งใจให้ผู้ใช้เห็นข้อความตรง ๆ (แยกจาก error ระบบ) */
class StockError extends Error {}
