'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireUser } from '@/lib/session'
import {
  createCategorySchema,
  deleteCategorySchema,
  updateCategorySchema,
} from '@/lib/validations/category'
import { firstIssueMessage, zodToFieldErrors, type ActionResult } from '@/lib/actions/types'

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002'
}

function revalidateCategoryViews() {
  revalidatePath('/categories')
  revalidatePath('/products')
  revalidatePath('/pos')
  revalidatePath('/reports')
}

export async function createCategory(formData: FormData): Promise<ActionResult> {
  try {
    await requireUser()
  } catch {
    return { ok: false, error: 'กรุณาเข้าสู่ระบบก่อนทำรายการ' }
  }

  const parsed = createCategorySchema.safeParse({ name: formData.get('name') ?? '' })
  if (!parsed.success) {
    return {
      ok: false,
      error: firstIssueMessage(parsed.error),
      fieldErrors: zodToFieldErrors(parsed.error),
    }
  }

  try {
    await prisma.category.create({ data: { name: parsed.data.name } })
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        ok: false,
        error: `มีหมวดหมู่ชื่อ "${parsed.data.name}" อยู่แล้ว`,
        fieldErrors: { name: 'ชื่อหมวดหมู่นี้ซ้ำกับที่มีอยู่' },
      }
    }
    throw error
  }

  revalidateCategoryViews()
  return { ok: true, message: `เพิ่มหมวดหมู่ "${parsed.data.name}" แล้ว` }
}

export async function updateCategory(formData: FormData): Promise<ActionResult> {
  try {
    await requireUser()
  } catch {
    return { ok: false, error: 'กรุณาเข้าสู่ระบบก่อนทำรายการ' }
  }

  const parsed = updateCategorySchema.safeParse({
    id: formData.get('id') ?? '',
    name: formData.get('name') ?? '',
  })
  if (!parsed.success) {
    return {
      ok: false,
      error: firstIssueMessage(parsed.error),
      fieldErrors: zodToFieldErrors(parsed.error),
    }
  }

  try {
    await prisma.category.update({
      where: { id: parsed.data.id },
      data: { name: parsed.data.name },
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        ok: false,
        error: `มีหมวดหมู่ชื่อ "${parsed.data.name}" อยู่แล้ว`,
        fieldErrors: { name: 'ชื่อหมวดหมู่นี้ซ้ำกับที่มีอยู่' },
      }
    }
    throw error
  }

  revalidateCategoryViews()
  return { ok: true, message: 'บันทึกชื่อหมวดหมู่แล้ว' }
}

/** F8 — ลบหมวดหมู่ที่ยังมีสินค้าผูกอยู่ไม่ได้ และต้องแจ้งจำนวนสินค้าที่ผูกอยู่ */
export async function deleteCategory(formData: FormData): Promise<ActionResult> {
  try {
    await requireUser()
  } catch {
    return { ok: false, error: 'กรุณาเข้าสู่ระบบก่อนทำรายการ' }
  }

  const parsed = deleteCategorySchema.safeParse({ id: formData.get('id') ?? '' })
  if (!parsed.success) return { ok: false, error: firstIssueMessage(parsed.error) }

  const category = await prisma.category.findUnique({
    where: { id: parsed.data.id },
    select: { name: true, _count: { select: { products: true } } },
  })
  if (!category) return { ok: false, error: 'ไม่พบหมวดหมู่ที่ต้องการลบ' }

  if (category._count.products > 0) {
    return {
      ok: false,
      error: `ลบไม่ได้ เนื่องจากยังมีสินค้าผูกอยู่กับหมวดหมู่นี้ ${category._count.products} รายการ — กรุณาย้ายสินค้าไปหมวดหมู่อื่นก่อน`,
    }
  }

  await prisma.category.delete({ where: { id: parsed.data.id } })

  revalidateCategoryViews()
  return { ok: true, message: `ลบหมวดหมู่ "${category.name}" แล้ว` }
}
