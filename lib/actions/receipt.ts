'use server'

import { getSaleById, type SaleDetail } from '@/lib/queries'
import { requireUser } from '@/lib/session'

/** ดึงรายละเอียดบิลมาแสดงเป็นใบเสร็จหลัง checkout สำเร็จ */
export async function getSaleForReceipt(id: string): Promise<SaleDetail | null> {
  try {
    await requireUser()
  } catch {
    return null
  }

  return getSaleById(id)
}
