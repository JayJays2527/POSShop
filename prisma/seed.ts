import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })
const prisma = new PrismaClient({ adapter })

type SeedProduct = {
  sku: string
  name: string
  category: string
  unit: string
  quantity: number
  reorderPoint: number
  price: string
}

const CATEGORIES = ['อาหารแห้ง', 'เครื่องดื่ม', 'เครื่องเขียน', 'ของใช้ในบ้าน']

const products: SeedProduct[] = [
  { sku: 'SKU-1001', name: 'มาม่าต้มยำกุ้ง', category: 'อาหารแห้ง', unit: 'ซอง', quantity: 184, reorderPoint: 40, price: '6.50' },
  { sku: 'SKU-1002', name: 'น้ำดื่มขวด 600ml', category: 'เครื่องดื่ม', unit: 'ขวด', quantity: 8, reorderPoint: 20, price: '7.00' },
  { sku: 'SKU-1003', name: 'กระดาษ A4 80 แกรม', category: 'เครื่องเขียน', unit: 'รีม', quantity: 4, reorderPoint: 10, price: '120.00' },
  { sku: 'SKU-1004', name: 'กาแฟกระป๋อง', category: 'เครื่องดื่ม', unit: 'กระป๋อง', quantity: 96, reorderPoint: 24, price: '15.00' },
  { sku: 'SKU-1005', name: 'ปากกาลูกลื่นสีน้ำเงิน', category: 'เครื่องเขียน', unit: 'ด้าม', quantity: 0, reorderPoint: 15, price: '8.00' },
  { sku: 'SKU-1006', name: 'ทิชชู่เปียก', category: 'ของใช้ในบ้าน', unit: 'ห่อ', quantity: 52, reorderPoint: 12, price: '25.00' },
  { sku: 'SKU-1007', name: 'ขนมปังกรอบ', category: 'อาหารแห้ง', unit: 'ถุง', quantity: 18, reorderPoint: 20, price: '32.00' },
]

const DAY = 24 * 60 * 60 * 1000

async function main() {
  console.log('🌱 เริ่ม seed ข้อมูลตัวอย่าง…')

  // ---------------------------------------------------------------- Category
  for (const name of CATEGORIES) {
    await prisma.category.upsert({ where: { name }, update: {}, create: { name } })
  }
  const categoryByName = new Map(
    (await prisma.category.findMany({ select: { id: true, name: true } })).map((c) => [c.name, c.id])
  )
  console.log(`  ✓ หมวดหมู่ ${CATEGORIES.length} รายการ`)

  // ----------------------------------------------------------------- Product
  for (const p of products) {
    const categoryId = categoryByName.get(p.category)
    if (!categoryId) throw new Error(`ไม่พบหมวดหมู่ ${p.category}`)

    await prisma.product.upsert({
      where: { sku: p.sku },
      update: {
        name: p.name,
        categoryId,
        unit: p.unit,
        reorderPoint: p.reorderPoint,
        price: p.price,
      },
      create: {
        sku: p.sku,
        name: p.name,
        categoryId,
        unit: p.unit,
        quantity: p.quantity,
        reorderPoint: p.reorderPoint,
        price: p.price,
      },
    })
    console.log(`  ✓ ${p.sku} — ${p.name}`)
  }

  // -------------------------------------------------------- StockTransaction
  const existingTx = await prisma.stockTransaction.count({ where: { saleId: null } })
  if (existingTx === 0) {
    const bySku = new Map(
      (await prisma.product.findMany({ select: { id: true, sku: true } })).map((p) => [p.sku, p.id])
    )
    const now = Date.now()

    await prisma.stockTransaction.createMany({
      data: [
        { productId: bySku.get('SKU-1002')!, type: 'IN', quantity: 120, note: 'รับจาก บ. น้ำใจ จำกัด — ใบส่งของ #DL-2288', createdAt: new Date(now - 2 * DAY) },
        { productId: bySku.get('SKU-1001')!, type: 'IN', quantity: 200, note: 'รับเข้ารอบเช้า', createdAt: new Date(now - 2 * DAY) },
        { productId: bySku.get('SKU-1003')!, type: 'IN', quantity: 30, note: 'ใบส่งของ #DL-2301', createdAt: new Date(now - 1 * DAY) },
        { productId: bySku.get('SKU-1003')!, type: 'OUT', quantity: 5, note: 'แผนกบัญชี — เบิกใช้ภายใน', createdAt: new Date(now - 6 * 60 * 60 * 1000) },
        { productId: bySku.get('SKU-1005')!, type: 'OUT', quantity: 15, note: 'ฝ่ายขาย — ใช้จัดกิจกรรม', createdAt: new Date(now - 5 * 60 * 60 * 1000) },
      ],
    })
    console.log('  ✓ ประวัติการเคลื่อนไหวตัวอย่าง 5 รายการ')
  }

  // -------------------------------------------------------------------- Sale
  await seedSales()

  const [productCount, categoryCount, saleCount] = await Promise.all([
    prisma.product.count(),
    prisma.category.count(),
    prisma.sale.count(),
  ])
  console.log(
    `✅ seed เสร็จสิ้น — สินค้า ${productCount} · หมวดหมู่ ${categoryCount} · บิลขาย ${saleCount}`
  )
}

/**
 * บิลขายตัวอย่างสำหรับ demo/report — คละวิธีชำระเงินและมีบิล voided 1 บิล
 * ไม่ตัดสต็อกจริง เพราะยอดคงเหลือถูกตั้งไว้แล้วในขั้น seed สินค้า และบิลเหล่านี้เป็นข้อมูลย้อนหลัง
 */
async function seedSales() {
  if ((await prisma.sale.count()) > 0) {
    console.log('  • มีบิลขายอยู่แล้ว — ข้ามการ seed บิล')
    return
  }

  const cashier = await prisma.user.findFirst({ orderBy: { createdAt: 'asc' }, select: { id: true } })
  if (!cashier) {
    console.log('  ⚠ ยังไม่มีผู้ใช้ในระบบ — ข้ามการ seed บิลขาย (สมัครสมาชิกแล้วรัน pnpm db:seed อีกครั้ง)')
    return
  }

  const catalog = await prisma.product.findMany({
    select: { id: true, sku: true, price: true },
  })
  const bySku = new Map(catalog.map((p) => [p.sku, p]))
  const now = Date.now()

  type SeedSale = {
    daysAgo: number
    hour: number
    method: 'CASH' | 'TRANSFER' | 'QR'
    discount: number
    voided?: boolean
    lines: { sku: string; qty: number }[]
  }

  const seedSales: SeedSale[] = [
    { daysAgo: 6, hour: 10, method: 'CASH', discount: 0, lines: [{ sku: 'SKU-1001', qty: 12 }, { sku: 'SKU-1004', qty: 4 }] },
    { daysAgo: 5, hour: 14, method: 'TRANSFER', discount: 20, lines: [{ sku: 'SKU-1003', qty: 3 }, { sku: 'SKU-1006', qty: 2 }] },
    { daysAgo: 4, hour: 11, method: 'QR', discount: 0, lines: [{ sku: 'SKU-1004', qty: 10 }] },
    { daysAgo: 3, hour: 16, method: 'CASH', discount: 15, lines: [{ sku: 'SKU-1001', qty: 20 }, { sku: 'SKU-1007', qty: 3 }] },
    { daysAgo: 2, hour: 9, method: 'CASH', discount: 0, lines: [{ sku: 'SKU-1006', qty: 5 }] },
    { daysAgo: 2, hour: 15, method: 'QR', discount: 0, voided: true, lines: [{ sku: 'SKU-1004', qty: 6 }] },
    { daysAgo: 1, hour: 12, method: 'TRANSFER', discount: 0, lines: [{ sku: 'SKU-1007', qty: 8 }, { sku: 'SKU-1001', qty: 10 }] },
    { daysAgo: 1, hour: 18, method: 'CASH', discount: 50, lines: [{ sku: 'SKU-1003', qty: 5 }] },
    { daysAgo: 0, hour: 10, method: 'CASH', discount: 0, lines: [{ sku: 'SKU-1001', qty: 6 }, { sku: 'SKU-1006', qty: 2 }] },
    { daysAgo: 0, hour: 13, method: 'QR', discount: 10, lines: [{ sku: 'SKU-1004', qty: 8 }] },
  ]

  let seq = 1
  for (const s of seedSales) {
    const base = new Date(now - s.daysAgo * DAY)
    const createdAt = new Date(base.getFullYear(), base.getMonth(), base.getDate(), s.hour, 30)

    const lines = s.lines.flatMap((l) => {
      const product = bySku.get(l.sku)
      if (!product) return []
      const unitPrice = Number(product.price)
      return [
        {
          productId: product.id,
          quantity: l.qty,
          unitPrice,
          subtotal: Number((unitPrice * l.qty).toFixed(2)),
        },
      ]
    })
    if (lines.length === 0) continue

    const subtotal = Number(lines.reduce((sum, l) => sum + l.subtotal, 0).toFixed(2))
    const total = Number((subtotal - s.discount).toFixed(2))
    const amountReceived = s.method === 'CASH' ? Math.ceil(total / 100) * 100 : total
    const changeDue = s.method === 'CASH' ? Number((amountReceived - total).toFixed(2)) : 0
    const saleNumber = `INV-${String(seq++).padStart(6, '0')}`

    const sale = await prisma.sale.create({
      data: {
        saleNumber,
        status: s.voided ? 'VOIDED' : 'COMPLETED',
        subtotal: subtotal.toFixed(2),
        discount: s.discount.toFixed(2),
        total: total.toFixed(2),
        paymentMethod: s.method,
        amountReceived: amountReceived.toFixed(2),
        changeDue: changeDue.toFixed(2),
        cashierId: cashier.id,
        createdAt,
        ...(s.voided && {
          voidedAt: new Date(createdAt.getTime() + 30 * 60 * 1000),
          voidedById: cashier.id,
          voidReason: 'ลูกค้าเปลี่ยนใจ',
        }),
        items: {
          create: lines.map((l) => ({
            productId: l.productId,
            quantity: l.quantity,
            unitPrice: l.unitPrice.toFixed(2),
            subtotal: l.subtotal.toFixed(2),
          })),
        },
      },
      select: { id: true },
    })

    // ledger ของบิล — OUT ตอนขาย และ IN ชดเชยถ้าบิลถูก void
    for (const l of lines) {
      await prisma.stockTransaction.create({
        data: {
          productId: l.productId,
          type: 'OUT',
          quantity: l.quantity,
          saleId: sale.id,
          note: `ขายหน้าร้าน ${saleNumber}`,
          createdAt,
        },
      })

      if (s.voided) {
        await prisma.stockTransaction.create({
          data: {
            productId: l.productId,
            type: 'IN',
            quantity: l.quantity,
            saleId: sale.id,
            note: `ยกเลิกบิล ${saleNumber}`,
            createdAt: new Date(createdAt.getTime() + 30 * 60 * 1000),
          },
        })
      }
    }
  }

  console.log(`  ✓ บิลขายตัวอย่าง ${seedSales.length} บิล (มี voided 1 บิล)`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
