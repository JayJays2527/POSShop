'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireUser } from '@/lib/session'
import {
  createProductSchema,
  deleteProductSchema,
  updateProductSchema,
} from '@/lib/validations/product'
import { firstIssueMessage, zodToFieldErrors, type ActionResult } from '@/lib/actions/types'

const SKU_PREFIX = 'SKU-'
const SKU_START = 1001

/**
 * สร้าง SKU ถัดไปแบบไม่ซ้ำ (SKU-1001, SKU-1002, …)
 * หา max ของเลขท้ายที่มีอยู่แล้ว +1 — ถ้าชนกันจริงตอนเขียน จะถูกจับด้วย unique constraint
 * แล้ว retry ที่ชั้น createProduct
 */
async function nextSku(): Promise<string> {
  const rows = await prisma.product.findMany({
    where: { sku: { startsWith: SKU_PREFIX } },
    select: { sku: true },
  })

  let max = SKU_START - 1
  for (const { sku } of rows) {
    const n = Number(sku.slice(SKU_PREFIX.length))
    if (Number.isInteger(n) && n > max) max = n
  }

  return `${SKU_PREFIX}${max + 1}`
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002'
}

function revalidateProductViews() {
  revalidatePath('/products')
  revalidatePath('/dashboard')
  revalidatePath('/stock-in')
  revalidatePath('/stock-out')
  revalidatePath('/reports')
  revalidatePath('/pos')
  revalidatePath('/categories')
}

export async function createProduct(formData: FormData): Promise<ActionResult<{ sku: string }>> {
  try {
    await requireUser()
  } catch {
    return { ok: false, error: 'กรุณาเข้าสู่ระบบก่อนทำรายการ' }
  }

  const parsed = createProductSchema.safeParse({
    sku: formData.get('sku') ?? '',
    name: formData.get('name') ?? '',
    categoryId: formData.get('categoryId') ?? '',
    unit: formData.get('unit') ?? '',
    price: formData.get('price') ?? '',
    reorderPoint: formData.get('reorderPoint') ?? '',
  })

  if (!parsed.success) {
    return {
      ok: false,
      error: firstIssueMessage(parsed.error),
      fieldErrors: zodToFieldErrors(parsed.error),
    }
  }

  const input = parsed.data
  const userProvidedSku = input.sku !== ''

  // ผู้ใช้กรอก SKU เอง → เขียนครั้งเดียว; ให้ระบบสร้างให้ → retry ได้ถ้าชนกับ session อื่น
  const attempts = userProvidedSku ? 1 : 5

  for (let attempt = 0; attempt < attempts; attempt++) {
    const sku = userProvidedSku ? input.sku : await nextSku()

    try {
      await prisma.product.create({
        data: {
          sku,
          name: input.name,
          categoryId: input.categoryId,
          unit: input.unit,
          price: input.price.toFixed(2),
          reorderPoint: input.reorderPoint,
          quantity: 0,
        },
      })

      revalidateProductViews()
      return { ok: true, message: `บันทึกสินค้า ${sku} เรียบร้อยแล้ว`, data: { sku } }
    } catch (error) {
      if (!isUniqueViolation(error)) throw error

      if (userProvidedSku) {
        return {
          ok: false,
          error: `SKU "${sku}" ถูกใช้ไปแล้ว กรุณาใช้รหัสอื่น`,
          fieldErrors: { sku: 'SKU นี้ซ้ำกับสินค้าที่มีอยู่' },
        }
      }
    }
  }

  return { ok: false, error: 'สร้าง SKU อัตโนมัติไม่สำเร็จ กรุณาลองใหม่อีกครั้ง' }
}

export async function updateProduct(formData: FormData): Promise<ActionResult> {
  try {
    await requireUser()
  } catch {
    return { ok: false, error: 'กรุณาเข้าสู่ระบบก่อนทำรายการ' }
  }

  const parsed = updateProductSchema.safeParse({
    id: formData.get('id') ?? '',
    sku: formData.get('sku') ?? '',
    name: formData.get('name') ?? '',
    categoryId: formData.get('categoryId') ?? '',
    unit: formData.get('unit') ?? '',
    price: formData.get('price') ?? '',
    reorderPoint: formData.get('reorderPoint') ?? '',
  })

  if (!parsed.success) {
    return {
      ok: false,
      error: firstIssueMessage(parsed.error),
      fieldErrors: zodToFieldErrors(parsed.error),
    }
  }

  const { id, sku, ...rest } = parsed.data

  const existing = await prisma.product.findUnique({ where: { id }, select: { sku: true } })
  if (!existing) return { ok: false, error: 'ไม่พบสินค้าที่ต้องการแก้ไข' }

  try {
    // quantity แก้ตรง ๆ ไม่ได้ — ต้องผ่าน Stock In/Out เท่านั้น (F1)
    await prisma.product.update({
      where: { id },
      data: {
        sku: sku === '' ? existing.sku : sku,
        name: rest.name,
        categoryId: rest.categoryId,
        unit: rest.unit,
        price: rest.price.toFixed(2),
        reorderPoint: rest.reorderPoint,
      },
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        ok: false,
        error: `SKU "${sku}" ถูกใช้ไปแล้ว กรุณาใช้รหัสอื่น`,
        fieldErrors: { sku: 'SKU นี้ซ้ำกับสินค้าที่มีอยู่' },
      }
    }
    throw error
  }

  revalidateProductViews()
  return { ok: true, message: 'บันทึกการแก้ไขเรียบร้อยแล้ว' }
}

export async function deleteProduct(formData: FormData): Promise<ActionResult> {
  try {
    await requireUser()
  } catch {
    return { ok: false, error: 'กรุณาเข้าสู่ระบบก่อนทำรายการ' }
  }

  const parsed = deleteProductSchema.safeParse({ id: formData.get('id') ?? '' })
  if (!parsed.success) return { ok: false, error: firstIssueMessage(parsed.error) }

  const product = await prisma.product.findUnique({
    where: { id: parsed.data.id },
    select: { sku: true, name: true, _count: { select: { saleItems: true } } },
  })
  if (!product) return { ok: false, error: 'ไม่พบสินค้าที่ต้องการลบ' }

  // สินค้าที่เคยถูกขายไปแล้วลบไม่ได้ ไม่งั้นบิลเก่าจะอ้างอิงสินค้าที่หายไป
  if (product._count.saleItems > 0) {
    return {
      ok: false,
      error: `ลบไม่ได้ — สินค้านี้เคยถูกขายไปแล้ว ${product._count.saleItems} รายการ การลบจะทำให้บิลเก่าเสียหาย`,
    }
  }

  // StockTransaction ถูกลบตาม (onDelete: Cascade) เพราะสินค้าถูกลบออกจากระบบทั้งรายการ
  await prisma.product.delete({ where: { id: parsed.data.id } })

  revalidateProductViews()
  return { ok: true, message: `ลบสินค้า ${product.name} (${product.sku}) แล้ว` }
}

/**
 * ให้ฟอร์ม "เพิ่มสินค้า" แสดง SKU ที่ระบบจะออกให้ล่วงหน้า
 * แม้จะแค่อ่านข้อมูล แต่เป็น Server Action ที่ถูกเรียกตรงจากภายนอกได้
 * จึงต้องมี requireUser() เหมือน action อื่น ไม่ให้คนนอกระบบรู้จำนวนสินค้าในร้าน
 */
export async function peekNextSku(): Promise<string> {
  try {
    await requireUser()
  } catch {
    return ''
  }

  return nextSku()
}
