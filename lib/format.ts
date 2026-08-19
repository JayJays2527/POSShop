// ตัวช่วยจัดรูปแบบตัวเลข/วันที่ ให้ทุกหน้าใช้รูปแบบเดียวกัน (locale ไทย)

type DecimalLike = { toNumber(): number } | number | string | null | undefined

/** แปลงค่า Prisma Decimal (หรือ string/number) เป็น number แบบปลอดภัย */
export function toNumber(value: DecimalLike): number {
  if (value === null || value === undefined) return 0
  if (typeof value === 'number') return value
  if (typeof value === 'string') return Number(value)
  return value.toNumber()
}

/** ฿1,234.50 */
export function formatCurrency(value: DecimalLike): string {
  return new Intl.NumberFormat('th-TH', {
    style: 'currency',
    currency: 'THB',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(toNumber(value))
}

/** ฿1.28M / ฿612,900 — ใช้กับการ์ดสรุปที่พื้นที่จำกัด */
export function formatCurrencyCompact(value: DecimalLike): string {
  const n = toNumber(value)
  if (Math.abs(n) >= 1_000_000) return `฿${(n / 1_000_000).toFixed(2)}M`
  return `฿${new Intl.NumberFormat('th-TH', { maximumFractionDigits: 0 }).format(n)}`
}

/** 1,234 */
export function formatNumber(value: DecimalLike): string {
  return new Intl.NumberFormat('th-TH', { maximumFractionDigits: 2 }).format(toNumber(value))
}

/** 1,234.50 — ไม่มีสัญลักษณ์สกุลเงิน ใช้ในคอลัมน์ราคา */
export function formatMoney(value: DecimalLike): string {
  return new Intl.NumberFormat('th-TH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(toNumber(value))
}

/** 18 ส.ค. 2569 */
export function formatThaiDate(date: Date): string {
  return new Intl.DateTimeFormat('th-TH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

/** 18/08/2569 14:32 */
export function formatThaiDateTime(date: Date): string {
  return new Intl.DateTimeFormat('th-TH', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

/** 14:32 */
export function formatTime(date: Date): string {
  return new Intl.DateTimeFormat('th-TH', { hour: '2-digit', minute: '2-digit' }).format(date)
}

/** "วันนี้ 14:32" / "เมื่อวาน 16:20" / "17 ส.ค. 09:20" */
export function formatRelativeDay(date: Date, now = new Date()): string {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const diffDays = Math.round((startOfToday.getTime() - startOfTarget.getTime()) / 86_400_000)

  if (diffDays === 0) return `วันนี้ ${formatTime(date)}`
  if (diffDays === 1) return `เมื่อวาน ${formatTime(date)}`
  return `${new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' }).format(date)} ${formatTime(date)}`
}

/** ตัวอักษรแรกของชื่อ สำหรับ avatar */
export function initialOf(name: string | null | undefined): string {
  const trimmed = (name ?? '').trim()
  return trimmed ? trimmed.charAt(0).toUpperCase() : '?'
}
