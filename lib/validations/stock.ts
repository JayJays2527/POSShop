import { z } from 'zod'

const quantityFromInput = z
  .union([z.string(), z.number()])
  .transform((v) => (typeof v === 'number' ? v : v.trim()))
  .refine((v) => v !== '' && !Number.isNaN(Number(v)), 'จำนวนต้องเป็นตัวเลข')
  .transform((v) => Number(v))
  .refine((v) => Number.isInteger(v), 'จำนวนต้องเป็นจำนวนเต็ม')
  .refine((v) => v > 0, 'จำนวนต้องมากกว่า 0')
  .refine((v) => v <= 1_000_000, 'จำนวนสูงเกินไป')

export const stockInSchema = z.object({
  productId: z.string().min(1, 'กรุณาเลือกสินค้า'),
  quantity: quantityFromInput,
  note: z.string().trim().max(500, 'หมายเหตุยาวเกินไป').optional().default(''),
})

export const stockOutSchema = z.object({
  productId: z.string().min(1, 'กรุณาเลือกสินค้า'),
  quantity: quantityFromInput,
  requester: z.string().trim().max(120, 'ชื่อผู้เบิก/แผนกยาวเกินไป').optional().default(''),
  note: z.string().trim().max(500, 'เหตุผล/เอกสารอ้างอิงยาวเกินไป').optional().default(''),
})

export type StockInInput = z.infer<typeof stockInSchema>
export type StockOutInput = z.infer<typeof stockOutSchema>
