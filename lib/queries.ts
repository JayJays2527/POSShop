import 'server-only'

import { prisma } from '@/lib/prisma'
import { toNumber } from '@/lib/format'

// ---------------------------------------------------------------------------
// Product
// ---------------------------------------------------------------------------

export type ProductRow = {
  id: string
  sku: string
  name: string
  categoryId: string
  categoryName: string
  unit: string
  quantity: number
  reorderPoint: number
  price: number
}

export type StockStatus = 'ok' | 'low' | 'out'

export function stockStatusOf(product: Pick<ProductRow, 'quantity' | 'reorderPoint'>): StockStatus {
  if (product.quantity === 0) return 'out'
  if (product.quantity <= product.reorderPoint) return 'low'
  return 'ok'
}

const productSelect = {
  id: true,
  sku: true,
  name: true,
  categoryId: true,
  unit: true,
  quantity: true,
  reorderPoint: true,
  price: true,
  category: { select: { name: true } },
} as const

type RawProduct = {
  id: string
  sku: string
  name: string
  categoryId: string
  unit: string
  quantity: number
  reorderPoint: number
  price: unknown
  category: { name: string }
}

function toProductRow(p: RawProduct): ProductRow {
  const { category, ...rest } = p
  return { ...rest, categoryName: category.name, price: toNumber(p.price as never) }
}

export type ProductFilters = {
  q?: string
  categoryId?: string
  status?: 'all' | 'low' | 'out'
}

export async function listProducts(filters: ProductFilters = {}): Promise<ProductRow[]> {
  const q = filters.q?.trim() ?? ''
  const categoryId = filters.categoryId?.trim() ?? ''

  const products = await prisma.product.findMany({
    where: {
      ...(q !== '' && {
        OR: [
          { name: { contains: q, mode: 'insensitive' as const } },
          { sku: { contains: q, mode: 'insensitive' as const } },
          { category: { name: { contains: q, mode: 'insensitive' as const } } },
        ],
      }),
      ...(categoryId !== '' && { categoryId }),
      ...(filters.status === 'out' && { quantity: 0 }),
    },
    select: productSelect,
    orderBy: [{ name: 'asc' }],
  })

  const rows = products.map(toProductRow)

  // "ใกล้หมด" เทียบสองคอลัมน์ (quantity ≤ reorderPoint) ซึ่ง Prisma where ยังเทียบตรง ๆ ไม่ได้
  if (filters.status === 'low') return rows.filter((p) => stockStatusOf(p) === 'low')
  return rows
}

export type ProductCounts = { all: number; low: number; out: number }

export async function getProductCounts(): Promise<ProductCounts> {
  const products = await prisma.product.findMany({
    select: { quantity: true, reorderPoint: true },
  })

  let low = 0
  let out = 0
  for (const p of products) {
    const status = stockStatusOf(p)
    if (status === 'low') low++
    if (status === 'out') out++
  }

  // การ์ด/แบดจ์ "สินค้าใกล้หมด" นับรวมของที่หมดสต็อกด้วย เพราะทั้งคู่ต้องสั่งซื้อเพิ่ม
  return { all: products.length, low: low + out, out }
}

/** ใช้ทั้งใน Sidebar badge และการ์ดบน Dashboard */
export async function getLowStockCount(): Promise<number> {
  return (await getProductCounts()).low
}

export async function listLowStockProducts(limit?: number): Promise<ProductRow[]> {
  const products = await prisma.product.findMany({ select: productSelect })
  const rows = products
    .map(toProductRow)
    .filter((p) => p.quantity <= p.reorderPoint)
    .sort((a, b) => a.quantity - b.quantity || a.name.localeCompare(b.name, 'th'))

  return limit ? rows.slice(0, limit) : rows
}

// ---------------------------------------------------------------------------
// Category (F8)
// ---------------------------------------------------------------------------

export type CategoryRow = {
  id: string
  name: string
  productCount: number
  createdAt: Date
}

export async function listCategories(): Promise<CategoryRow[]> {
  const rows = await prisma.category.findMany({
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      createdAt: true,
      _count: { select: { products: true } },
    },
  })

  return rows.map((c) => ({
    id: c.id,
    name: c.name,
    createdAt: c.createdAt,
    productCount: c._count.products,
  }))
}

/** เวอร์ชันเบาสำหรับ dropdown ในฟอร์มสินค้า */
export async function listCategoryOptions(): Promise<{ id: string; name: string }[]> {
  return prisma.category.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } })
}

// ---------------------------------------------------------------------------
// Stock summary / movements
// ---------------------------------------------------------------------------

export type StockSummary = {
  productCount: number
  stockValue: number
  lowStockCount: number
  outOfStockCount: number
  totalUnits: number
}

export async function getStockSummary(): Promise<StockSummary> {
  const products = await prisma.product.findMany({
    select: { quantity: true, reorderPoint: true, price: true },
  })

  let stockValue = 0
  let lowStockCount = 0
  let outOfStockCount = 0
  let totalUnits = 0

  for (const p of products) {
    stockValue += p.quantity * toNumber(p.price as never)
    totalUnits += p.quantity
    const status = stockStatusOf(p)
    if (status === 'low') lowStockCount++
    if (status === 'out') outOfStockCount++
  }

  return {
    productCount: products.length,
    stockValue,
    lowStockCount: lowStockCount + outOfStockCount,
    outOfStockCount,
    totalUnits,
  }
}

export type TransactionRow = {
  id: string
  type: 'IN' | 'OUT'
  quantity: number
  note: string | null
  saleId: string | null
  createdAt: Date
  product: { id: string; name: string; sku: string; unit: string }
}

export async function listRecentTransactions(
  limit = 8,
  type?: 'IN' | 'OUT'
): Promise<TransactionRow[]> {
  const rows = await prisma.stockTransaction.findMany({
    where: type ? { type } : undefined,
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      type: true,
      quantity: true,
      note: true,
      saleId: true,
      createdAt: true,
      product: { select: { id: true, name: true, sku: true, unit: true } },
    },
  })

  return rows as TransactionRow[]
}

export type DailyMovement = {
  date: Date
  inQty: number
  outQty: number
  inValue: number
  outValue: number
}

export async function getDailyMovements(days: number): Promise<DailyMovement[]> {
  const start = startOfDaysAgo(days - 1)

  const rows = await prisma.stockTransaction.findMany({
    where: { createdAt: { gte: start } },
    select: {
      type: true,
      quantity: true,
      createdAt: true,
      product: { select: { price: true } },
    },
  })

  const buckets = emptyDayBuckets(start, days, () => ({
    inQty: 0,
    outQty: 0,
    inValue: 0,
    outValue: 0,
  }))

  for (const row of rows) {
    const bucket = buckets.get(dayKey(row.createdAt))
    if (!bucket) continue

    const value = row.quantity * toNumber(row.product.price as never)
    if (row.type === 'IN') {
      bucket.inQty += row.quantity
      bucket.inValue += value
    } else {
      bucket.outQty += row.quantity
      bucket.outValue += value
    }
  }

  return [...buckets.entries()].map(([, v]) => v as DailyMovement)
}

export type TopProduct = { productId: string; name: string; sku: string; unit: string; qty: number }

export async function getTopMovedProducts(days: number, limit = 5): Promise<TopProduct[]> {
  const start = startOfDaysAgo(days - 1)

  const grouped = await prisma.stockTransaction.groupBy({
    by: ['productId'],
    where: { type: 'OUT', createdAt: { gte: start } },
    _sum: { quantity: true },
    orderBy: { _sum: { quantity: 'desc' } },
    take: limit,
  })

  return attachProducts(
    grouped.map((g) => ({ productId: g.productId, qty: g._sum.quantity ?? 0 }))
  )
}

/** สินค้าขายดีจาก SaleItem จริง (F7) — ต่างจาก getTopMovedProducts ที่นับ ledger ทุกชนิด */
export async function getBestSellingProducts(days: number, limit = 5): Promise<TopProduct[]> {
  const start = startOfDaysAgo(days - 1)

  const grouped = await prisma.saleItem.groupBy({
    by: ['productId'],
    where: { sale: { status: 'COMPLETED', createdAt: { gte: start } } },
    _sum: { quantity: true },
    orderBy: { _sum: { quantity: 'desc' } },
    take: limit,
  })

  return attachProducts(
    grouped.map((g) => ({ productId: g.productId, qty: g._sum.quantity ?? 0 }))
  )
}

async function attachProducts(rows: { productId: string; qty: number }[]): Promise<TopProduct[]> {
  if (rows.length === 0) return []

  const products = await prisma.product.findMany({
    where: { id: { in: rows.map((r) => r.productId) } },
    select: { id: true, name: true, sku: true, unit: true },
  })
  const byId = new Map(products.map((p) => [p.id, p]))

  return rows.flatMap((r) => {
    const product = byId.get(r.productId)
    if (!product) return []
    return [{ productId: r.productId, name: product.name, sku: product.sku, unit: product.unit, qty: r.qty }]
  })
}

export type CategoryShare = { category: string; value: number; units: number; productCount: number }

export async function getCategoryBreakdown(): Promise<CategoryShare[]> {
  const products = await prisma.product.findMany({
    select: { quantity: true, price: true, category: { select: { name: true } } },
  })

  const map = new Map<string, CategoryShare>()
  for (const p of products) {
    const key = p.category.name
    const entry = map.get(key) ?? { category: key, value: 0, units: 0, productCount: 0 }
    entry.value += p.quantity * toNumber(p.price as never)
    entry.units += p.quantity
    entry.productCount += 1
    map.set(key, entry)
  }

  return [...map.values()].sort((a, b) => b.value - a.value)
}

// ---------------------------------------------------------------------------
// Sales (F5 / F6 / F7)
// ---------------------------------------------------------------------------

export type PaymentMethod = 'CASH' | 'TRANSFER' | 'QR'
export type SaleStatus = 'COMPLETED' | 'VOIDED'

export type SaleRow = {
  id: string
  saleNumber: string
  status: SaleStatus
  subtotal: number
  discount: number
  total: number
  paymentMethod: PaymentMethod
  amountReceived: number
  changeDue: number
  note: string | null
  createdAt: Date
  voidedAt: Date | null
  voidReason: string | null
  cashierName: string
  cashierId: string
  voidedByName: string | null
  itemCount: number
}

export type SaleDetail = SaleRow & {
  items: { id: string; productName: string; unit: string; quantity: number; unitPrice: number; subtotal: number }[]
}

const saleSelect = {
  id: true,
  saleNumber: true,
  status: true,
  subtotal: true,
  discount: true,
  total: true,
  paymentMethod: true,
  amountReceived: true,
  changeDue: true,
  note: true,
  createdAt: true,
  voidedAt: true,
  voidReason: true,
  cashierId: true,
  cashier: { select: { name: true } },
  voidedBy: { select: { name: true } },
  _count: { select: { items: true } },
} as const

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toSaleRow(s: any): SaleRow {
  return {
    id: s.id,
    saleNumber: s.saleNumber,
    status: s.status,
    subtotal: toNumber(s.subtotal),
    discount: toNumber(s.discount),
    total: toNumber(s.total),
    paymentMethod: s.paymentMethod,
    amountReceived: toNumber(s.amountReceived),
    changeDue: toNumber(s.changeDue),
    note: s.note,
    createdAt: s.createdAt,
    voidedAt: s.voidedAt,
    voidReason: s.voidReason,
    cashierId: s.cashierId,
    cashierName: s.cashier?.name ?? '—',
    voidedByName: s.voidedBy?.name ?? null,
    itemCount: s._count?.items ?? 0,
  }
}

export type SaleFilters = {
  q?: string
  date?: string
  status?: 'all' | SaleStatus
  paymentMethod?: 'all' | PaymentMethod
}

export async function listSales(filters: SaleFilters = {}, limit = 100): Promise<SaleRow[]> {
  const q = filters.q?.trim() ?? ''
  let dateRange: { gte: Date; lt: Date } | undefined

  if (filters.date && filters.date !== '') {
    const day = new Date(`${filters.date}T00:00:00`)
    if (!Number.isNaN(day.getTime())) {
      dateRange = { gte: day, lt: new Date(day.getTime() + 86_400_000) }
    }
  }

  const sales = await prisma.sale.findMany({
    where: {
      ...(q !== '' && { saleNumber: { contains: q, mode: 'insensitive' as const } }),
      ...(dateRange && { createdAt: dateRange }),
      ...(filters.status && filters.status !== 'all' && { status: filters.status }),
      ...(filters.paymentMethod &&
        filters.paymentMethod !== 'all' && { paymentMethod: filters.paymentMethod }),
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: saleSelect,
  })

  return sales.map(toSaleRow)
}

export async function getSaleById(id: string): Promise<SaleDetail | null> {
  const sale = await prisma.sale.findUnique({
    where: { id },
    select: {
      ...saleSelect,
      items: {
        select: {
          id: true,
          quantity: true,
          unitPrice: true,
          subtotal: true,
          product: { select: { name: true, unit: true } },
        },
      },
    },
  })

  if (!sale) return null

  return {
    ...toSaleRow(sale),
    items: sale.items.map((i) => ({
      id: i.id,
      productName: i.product.name,
      unit: i.product.unit,
      quantity: i.quantity,
      unitPrice: toNumber(i.unitPrice as never),
      subtotal: toNumber(i.subtotal as never),
    })),
  }
}

export type SalesSummary = {
  total: number
  billCount: number
  voidedCount: number
  byMethod: Record<PaymentMethod, number>
  averagePerBill: number
}

/** สรุปยอดขายในช่วงเวลา — ใช้ทั้ง Dashboard, Reports และหน้าปิดยอด */
export async function getSalesSummary(range: {
  from: Date
  to: Date
  cashierId?: string
}): Promise<SalesSummary> {
  const where = {
    createdAt: { gte: range.from, lt: range.to },
    ...(range.cashierId && { cashierId: range.cashierId }),
  }

  const [completed, voidedCount] = await Promise.all([
    prisma.sale.findMany({
      where: { ...where, status: 'COMPLETED' },
      select: { total: true, paymentMethod: true },
    }),
    prisma.sale.count({ where: { ...where, status: 'VOIDED' } }),
  ])

  const byMethod: Record<PaymentMethod, number> = { CASH: 0, TRANSFER: 0, QR: 0 }
  let total = 0

  for (const sale of completed) {
    const amount = toNumber(sale.total as never)
    total += amount
    byMethod[sale.paymentMethod as PaymentMethod] += amount
  }

  return {
    total,
    billCount: completed.length,
    voidedCount,
    byMethod,
    averagePerBill: completed.length === 0 ? 0 : total / completed.length,
  }
}

export function startOfToday(): Date {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

export function startOfTomorrow(): Date {
  return new Date(startOfToday().getTime() + 86_400_000)
}

export type DailySales = { date: Date; total: number; billCount: number }

export async function getDailySales(days: number): Promise<DailySales[]> {
  const start = startOfDaysAgo(days - 1)

  const sales = await prisma.sale.findMany({
    where: { status: 'COMPLETED', createdAt: { gte: start } },
    select: { total: true, createdAt: true },
  })

  const buckets = emptyDayBuckets(start, days, () => ({ total: 0, billCount: 0 }))

  for (const sale of sales) {
    const bucket = buckets.get(dayKey(sale.createdAt))
    if (!bucket) continue
    bucket.total += toNumber(sale.total as never)
    bucket.billCount += 1
  }

  return [...buckets.values()] as DailySales[]
}

// ---------------------------------------------------------------------------
// Cashier closing (F9)
// ---------------------------------------------------------------------------

export type ClosingRow = {
  id: string
  cashierName: string
  closingDate: Date
  totalSales: number
  totalCash: number
  totalTransfer: number
  totalQR: number
  billCount: number
  voidedCount: number
  countedCash: number
  difference: number
  note: string | null
  closedAt: Date
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toClosingRow(c: any): ClosingRow {
  return {
    id: c.id,
    cashierName: c.cashier?.name ?? '—',
    closingDate: c.closingDate,
    totalSales: toNumber(c.totalSales),
    totalCash: toNumber(c.totalCash),
    totalTransfer: toNumber(c.totalTransfer),
    totalQR: toNumber(c.totalQR),
    billCount: c.billCount,
    voidedCount: c.voidedCount,
    countedCash: toNumber(c.countedCash),
    difference: toNumber(c.difference),
    note: c.note,
    closedAt: c.closedAt,
  }
}

const closingSelect = {
  id: true,
  closingDate: true,
  totalSales: true,
  totalCash: true,
  totalTransfer: true,
  totalQR: true,
  billCount: true,
  voidedCount: true,
  countedCash: true,
  difference: true,
  note: true,
  closedAt: true,
  cashier: { select: { name: true } },
} as const

/** ปิดยอดของวันนี้ไปแล้วหรือยัง (1 ครั้ง/แคชเชียร์/วัน) */
export async function getTodayClosing(cashierId: string): Promise<ClosingRow | null> {
  const closing = await prisma.cashierClosing.findUnique({
    where: { cashierId_closingDate: { cashierId, closingDate: startOfToday() } },
    select: closingSelect,
  })

  return closing ? toClosingRow(closing) : null
}

export async function listClosingHistory(cashierId?: string, limit = 30): Promise<ClosingRow[]> {
  const rows = await prisma.cashierClosing.findMany({
    where: cashierId ? { cashierId } : undefined,
    orderBy: [{ closingDate: 'desc' }, { closedAt: 'desc' }],
    take: limit,
    select: closingSelect,
  })

  return rows.map(toClosingRow)
}

// ---------------------------------------------------------------------------
// User
// ---------------------------------------------------------------------------

export type UserRow = {
  id: string
  name: string
  email: string
  image: string | null
  createdAt: Date
  lastSeenAt: Date | null
  isOnline: boolean
  saleCount: number
}

export async function listUsers(): Promise<UserRow[]> {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      createdAt: true,
      _count: { select: { sales: true } },
      sessions: {
        orderBy: { updatedAt: 'desc' },
        take: 1,
        select: { updatedAt: true, expiresAt: true },
      },
    },
  })

  const now = new Date()
  return users.map((u) => {
    const latest = u.sessions[0]
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      image: u.image,
      createdAt: u.createdAt,
      lastSeenAt: latest?.updatedAt ?? null,
      isOnline: latest ? latest.expiresAt > now : false,
      saleCount: u._count.sales,
    }
  })
}

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

function startOfDaysAgo(days: number): Date {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - days)
}

function dayKey(date: Date): string {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).toDateString()
}

function emptyDayBuckets<T extends object>(
  start: Date,
  days: number,
  make: () => T
): Map<string, T & { date: Date }> {
  const buckets = new Map<string, T & { date: Date }>()
  for (let i = 0; i < days; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    buckets.set(d.toDateString(), { date: d, ...make() })
  }
  return buckets
}
