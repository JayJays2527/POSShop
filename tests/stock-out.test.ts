import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

// Server Action เรียก API ของ Next ที่ต้องอยู่ใน request scope — mock ทิ้งเพื่อทดสอบตรรกะธุรกิจล้วน ๆ
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/lib/session', () => ({
  requireUser: vi.fn(async () => ({ id: 'test-user', name: 'ผู้ทดสอบ', email: 'test@jaypos.com' })),
  requireSession: vi.fn(),
  getSession: vi.fn(),
}))

const { createStockIn, createStockOut } = await import('@/lib/actions/stock')
const { prisma } = await import('@/lib/prisma')
const { requireUser } = await import('@/lib/session')

const SKU = 'TEST-OUT-001'
let productId = ''
let categoryId = ''

function form(fields: Record<string, string>) {
  const fd = new FormData()
  for (const [k, v] of Object.entries(fields)) fd.set(k, v)
  return fd
}

/** ตั้งสต็อกให้แน่นอนก่อนแต่ละเคส แล้วล้าง ledger ของสินค้าทดสอบ */
async function resetStock(quantity: number) {
  await prisma.stockTransaction.deleteMany({ where: { productId } })
  await prisma.product.update({ where: { id: productId }, data: { quantity } })
}

const qtyNow = async () =>
  (await prisma.product.findUniqueOrThrow({ where: { id: productId } })).quantity
const ledger = () => prisma.stockTransaction.findMany({ where: { productId } })

beforeEach(async () => {
  vi.mocked(requireUser).mockResolvedValue({
    id: 'test-user',
    name: 'ผู้ทดสอบ',
    email: 'test@jaypos.com',
  } as never)

  const category = await prisma.category.upsert({
    where: { name: 'หมวดสำหรับเทส' },
    update: {},
    create: { name: 'หมวดสำหรับเทส' },
  })
  categoryId = category.id

  const product = await prisma.product.upsert({
    where: { sku: SKU },
    update: { quantity: 100 },
    create: {
      sku: SKU,
      name: 'สินค้าทดสอบ',
      categoryId,
      unit: 'ชิ้น',
      quantity: 100,
      reorderPoint: 10,
      price: '25.00',
    },
  })
  productId = product.id
  await prisma.stockTransaction.deleteMany({ where: { productId } })
})

afterAll(async () => {
  await prisma.stockTransaction.deleteMany({ where: { productId } })
  await prisma.product.deleteMany({ where: { sku: SKU } })
  await prisma.category.deleteMany({ where: { name: 'หมวดสำหรับเทส' } })
  await prisma.$disconnect()
})

// ---------------------------------------------------------------------------

describe('F3 — กันเบิกเกินจำนวนคงเหลือ', () => {
  it('เบิกเกินสต็อก → ปฏิเสธ ไม่ตัดสต็อก และไม่สร้าง ledger', async () => {
    await resetStock(8)

    const result = await createStockOut(form({ productId, quantity: '20' }))

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toContain('มากกว่าจำนวนคงเหลือ')
    expect(await qtyNow()).toBe(8)
    expect(await ledger()).toHaveLength(0)
  })

  it('เบิกเท่ากับสต็อกพอดี → สำเร็จ เหลือ 0 (ขอบเขต boundary)', async () => {
    await resetStock(8)

    const result = await createStockOut(form({ productId, quantity: '8' }))

    expect(result.ok).toBe(true)
    expect(await qtyNow()).toBe(0)
  })

  it('เบิกจากสต็อก 0 → ปฏิเสธเสมอ', async () => {
    await resetStock(0)

    const result = await createStockOut(form({ productId, quantity: '1' }))

    expect(result.ok).toBe(false)
    expect(await qtyNow()).toBe(0)
  })

  it('ยอดคงเหลือหลังเบิกต้องไม่ติดลบไม่ว่ากรณีใด', async () => {
    await resetStock(3)

    for (const q of ['5', '4', '10', '1000000']) {
      await createStockOut(form({ productId, quantity: q }))
      expect(await qtyNow()).toBeGreaterThanOrEqual(0)
    }
    expect(await qtyNow()).toBe(3)
  })
})

describe('F3 — เบิกสำเร็จ', () => {
  it('สร้าง StockTransaction(OUT) และลด quantity ตามจำนวน', async () => {
    await resetStock(50)

    const result = await createStockOut(form({ productId, quantity: '12' }))

    expect(result.ok).toBe(true)
    expect(await qtyNow()).toBe(38)

    const rows = await ledger()
    expect(rows).toHaveLength(1)
    expect(rows[0].type).toBe('OUT')
    expect(rows[0].quantity).toBe(12)
    expect(rows[0].saleId).toBeNull()
  })

  it('รวมผู้เบิกกับเหตุผลไว้ใน note เดียว', async () => {
    await resetStock(50)

    await createStockOut(
      form({ productId, quantity: '2', requester: 'ฝ่ายขาย', note: 'ใช้จัดกิจกรรม' })
    )

    const rows = await ledger()
    expect(rows[0].note).toBe('ฝ่ายขาย — ใช้จัดกิจกรรม')
  })

  it('ไม่กรอกผู้เบิกและเหตุผล → note เป็น null ไม่ใช่สตริงว่าง', async () => {
    await resetStock(50)

    await createStockOut(form({ productId, quantity: '1' }))

    const rows = await ledger()
    expect(rows[0].note).toBeNull()
  })

  it('ยอดคงเหลือที่รายงานกลับ ตรงกับยอดจริงใน DB', async () => {
    await resetStock(50)

    const result = await createStockOut(form({ productId, quantity: '7' }))

    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data?.after).toBe(await qtyNow())
  })
})

describe('F3 — validation', () => {
  it.each([
    ['จำนวน 0', '0'],
    ['จำนวนติดลบ', '-5'],
    ['จำนวนไม่ใช่จำนวนเต็ม', '2.5'],
    ['จำนวนไม่ใช่ตัวเลข', 'abc'],
    ['จำนวนว่าง', ''],
  ])('%s → ปฏิเสธ ไม่แตะสต็อก', async (_label, quantity) => {
    await resetStock(20)

    const result = await createStockOut(form({ productId, quantity }))

    expect(result.ok).toBe(false)
    expect(await qtyNow()).toBe(20)
    expect(await ledger()).toHaveLength(0)
  })

  it('ไม่ส่ง productId → ปฏิเสธ', async () => {
    const result = await createStockOut(form({ productId: '', quantity: '1' }))
    expect(result.ok).toBe(false)
  })

  it('productId ที่ไม่มีในระบบ → ปฏิเสธ ไม่สร้าง ledger', async () => {
    const before = await prisma.stockTransaction.count()

    const result = await createStockOut(form({ productId: 'ไม่มีอยู่จริง', quantity: '1' }))

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toContain('ไม่พบสินค้า')
    expect(await prisma.stockTransaction.count()).toBe(before)
  })

  it('ยังไม่ได้ล็อกอิน → ปฏิเสธก่อนแตะ DB', async () => {
    await resetStock(20)
    vi.mocked(requireUser).mockRejectedValueOnce(new Error('unauthenticated'))

    const result = await createStockOut(form({ productId, quantity: '5' }))

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toContain('เข้าสู่ระบบ')
    expect(await qtyNow()).toBe(20)
    expect(await ledger()).toHaveLength(0)
  })
})

describe('F3 — race condition (คำขอพร้อมกัน)', () => {
  it('ยิงพร้อมกัน 10 คำขอ ครั้งละ 2 จากสต็อก 8 → สำเร็จ 4 สต็อกเหลือ 0 ไม่ติดลบ', async () => {
    await resetStock(8)

    const results = await Promise.all(
      Array.from({ length: 10 }, () => createStockOut(form({ productId, quantity: '2' })))
    )

    const ok = results.filter((r) => r.ok).length
    expect(ok).toBe(4)
    expect(await qtyNow()).toBe(0)

    // ledger ต้องมีเท่าจำนวนที่สำเร็จเท่านั้น — ห้ามมีรายการค้างจากคำขอที่ล้ม
    const rows = await ledger()
    expect(rows).toHaveLength(4)
    expect(rows.reduce((sum, r) => sum + r.quantity, 0)).toBe(8)
  })

  it('ยิงพร้อมกัน 20 คำขอจำนวนคละกัน → ผลรวมที่ตัดออกต้องไม่เกินสต็อกตั้งต้น', async () => {
    await resetStock(30)

    const sizes = Array.from({ length: 20 }, (_, i) => String((i % 5) + 1))
    const results = await Promise.all(
      sizes.map((quantity) => createStockOut(form({ productId, quantity })))
    )

    const rows = await ledger()
    const totalOut = rows.reduce((sum, r) => sum + r.quantity, 0)
    const okCount = results.filter((r) => r.ok).length

    expect(totalOut).toBeLessThanOrEqual(30)
    expect(await qtyNow()).toBe(30 - totalOut)
    expect(await qtyNow()).toBeGreaterThanOrEqual(0)
    expect(rows).toHaveLength(okCount)
  })

  it('ยอดคงเหลือที่รายงานกลับ ต้องถูกต้องแม้มีคำขอพร้อมกัน', async () => {
    await resetStock(10)

    const [a, b] = await Promise.all([
      createStockOut(form({ productId, quantity: '2' })),
      createStockOut(form({ productId, quantity: '2' })),
    ])

    const actual = await qtyNow()
    expect(actual).toBe(6)

    // ทั้งสองคำขอสำเร็จ → ยอดที่รายงานต้องไม่ซ้ำกัน และตัวหลังต้องตรงกับ DB
    const reported = [a, b].filter((r) => r.ok).map((r) => (r.ok ? r.data?.after : null))
    expect(reported).toHaveLength(2)
    expect(Math.min(...(reported as number[]))).toBe(actual)
  })

  it('เบิกพร้อมรับเข้าสลับกัน → ยอดสุดท้ายตรงกับผลรวม ledger เสมอ', async () => {
    await resetStock(20)

    await Promise.all([
      ...Array.from({ length: 6 }, () => createStockOut(form({ productId, quantity: '3' }))),
      ...Array.from({ length: 6 }, () => createStockIn(form({ productId, quantity: '4' }))),
    ])

    const rows = await ledger()
    const net = rows.reduce((sum, r) => sum + (r.type === 'IN' ? r.quantity : -r.quantity), 0)

    expect(await qtyNow()).toBe(20 + net)
    expect(await qtyNow()).toBeGreaterThanOrEqual(0)
  })
})

describe('F2 — รับเข้าสินค้า (คู่เทียบ)', () => {
  it('สร้าง StockTransaction(IN) และเพิ่ม quantity', async () => {
    await resetStock(10)

    const result = await createStockIn(form({ productId, quantity: '15', note: 'ใบส่งของ #1' }))

    expect(result.ok).toBe(true)
    expect(await qtyNow()).toBe(25)

    const rows = await ledger()
    expect(rows[0].type).toBe('IN')
    expect(rows[0].note).toBe('ใบส่งของ #1')
  })

  it('ยอดคงเหลือที่รายงานกลับ ตรงกับยอดจริงใน DB', async () => {
    await resetStock(10)

    const result = await createStockIn(form({ productId, quantity: '5' }))

    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data?.after).toBe(await qtyNow())
  })
})
