import { z } from 'zod'

const moneyFromInput = (label: string) =>
  z
    .union([z.string(), z.number()])
    .transform((v) => (typeof v === 'number' ? v : v.trim().replace(/,/g, '')))
    .refine((v) => v !== '' && !Number.isNaN(Number(v)), `${label}ต้องเป็นตัวเลข`)
    .transform((v) => Number(v))
    .refine((v) => v >= 0, `${label}ต้องไม่ติดลบ`)
    .refine((v) => v <= 99_999_999, `${label}สูงเกินไป`)

export const cartItemSchema = z.object({
  productId: z.string().min(1, 'ไม่พบรหัสสินค้าในตะกร้า'),
  quantity: z
    .number()
    .int('จำนวนต้องเป็นจำนวนเต็ม')
    .positive('จำนวนต้องมากกว่า 0')
    .max(100_000, 'จำนวนสูงเกินไป'),
})

export const createSaleSchema = z
  .object({
    items: z.array(cartItemSchema).min(1, 'ตะกร้าว่าง — กรุณาเลือกสินค้าอย่างน้อย 1 รายการ'),
    discount: moneyFromInput('ส่วนลด'),
    paymentMethod: z.enum(['CASH', 'TRANSFER', 'QR'], { message: 'กรุณาเลือกวิธีชำระเงิน' }),
    amountReceived: moneyFromInput('จำนวนเงินที่รับ'),
    note: z.string().trim().max(500, 'หมายเหตุยาวเกินไป').optional().default(''),
  })
  .refine(
    (v) => {
      // สินค้าซ้ำในตะกร้าจะทำให้ตรวจสต็อกเพี้ยน — บังคับให้รวมเป็นบรรทัดเดียวมาจาก client
      const ids = v.items.map((i) => i.productId)
      return new Set(ids).size === ids.length
    },
    { message: 'มีสินค้าซ้ำกันในตะกร้า', path: ['items'] }
  )

export const voidSaleSchema = z.object({
  id: z.string().min(1, 'ไม่พบรหัสบิล'),
  reason: z.string().trim().max(300, 'เหตุผลยาวเกินไป').optional().default(''),
})

export const closeCashierDaySchema = z.object({
  countedCash: moneyFromInput('เงินสดที่นับได้'),
  note: z.string().trim().max(500, 'หมายเหตุยาวเกินไป').optional().default(''),
})

export type CartItemInput = z.infer<typeof cartItemSchema>
