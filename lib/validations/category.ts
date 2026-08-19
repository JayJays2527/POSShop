import { z } from 'zod'

export const categoryNameSchema = z
  .string()
  .trim()
  .min(1, 'กรุณากรอกชื่อหมวดหมู่')
  .max(60, 'ชื่อหมวดหมู่ยาวเกิน 60 ตัวอักษร')

export const createCategorySchema = z.object({
  name: categoryNameSchema,
})

export const updateCategorySchema = z.object({
  id: z.string().min(1, 'ไม่พบรหัสหมวดหมู่'),
  name: categoryNameSchema,
})

export const deleteCategorySchema = z.object({
  id: z.string().min(1, 'ไม่พบรหัสหมวดหมู่'),
})
