import { z } from 'zod'

const skuPattern = /^[A-Za-z0-9][A-Za-z0-9-]*$/

/** ตัวเลขที่มาจาก <input> — รับ string แล้วแปลงเป็น number */
const numberFromInput = (fieldLabel: string) =>
  z
    .union([z.string(), z.number()])
    .transform((v) => (typeof v === 'number' ? v : v.trim()))
    .refine((v) => v !== '' && !Number.isNaN(Number(v)), { message: `${fieldLabel}ต้องเป็นตัวเลข` })
    .transform((v) => Number(v))

export const productInputSchema = z.object({
  sku: z
    .string()
    .trim()
    .max(32, 'SKU ยาวเกิน 32 ตัวอักษร')
    .refine((v) => v === '' || skuPattern.test(v), 'SKU ใช้ได้เฉพาะตัวอักษร ตัวเลข และเครื่องหมาย -')
    .optional()
    .default(''),
  name: z.string().trim().min(1, 'กรุณากรอกชื่อสินค้า').max(120, 'ชื่อสินค้ายาวเกินไป'),
  categoryId: z.string().trim().min(1, 'กรุณาเลือกหมวดหมู่'),
  unit: z.string().trim().min(1, 'กรุณากรอกหน่วยนับ').max(24, 'หน่วยนับยาวเกินไป'),
  price: numberFromInput('ราคาต่อหน่วย')
    .refine((v) => v >= 0, 'ราคาต่อหน่วยต้องไม่ติดลบ')
    .refine((v) => v <= 9_999_999, 'ราคาต่อหน่วยสูงเกินไป'),
  reorderPoint: numberFromInput('จุดสั่งซื้อ')
    .refine((v) => Number.isInteger(v), 'จุดสั่งซื้อต้องเป็นจำนวนเต็ม')
    .refine((v) => v >= 0, 'จุดสั่งซื้อต้องไม่ติดลบ'),
})

export const createProductSchema = productInputSchema

export const updateProductSchema = productInputSchema.extend({
  id: z.string().min(1, 'ไม่พบรหัสสินค้า'),
})

export const deleteProductSchema = z.object({
  id: z.string().min(1, 'ไม่พบรหัสสินค้า'),
})

export type ProductInput = z.infer<typeof productInputSchema>
