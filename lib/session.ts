import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { auth } from '@/lib/auth'

/**
 * อ่าน session ของคำขอปัจจุบัน — cache ต่อ 1 request เพื่อไม่ให้ query ซ้ำ
 * ระหว่าง layout / page / server action ในคำขอเดียวกัน
 */
export const getSession = cache(async () => {
  return auth.api.getSession({ headers: await headers() })
})

/** ใช้ต้นทุกหน้าใน (app) — ไม่มี session → เด้งไป /login */
export async function requireSession() {
  const session = await getSession()
  if (!session) redirect('/login')
  return session
}

/**
 * ใช้ต้นทุก Server Action ที่แตะข้อมูล — โยน error ถ้าไม่ได้ล็อกอิน
 * v1 ตรวจแค่ "ล็อกอินแล้วหรือยัง" เท่านั้น การแบ่งสิทธิ์ตามบทบาทอยู่นอกขอบเขต (ดู Docs/spec.md §7)
 */
export async function requireUser() {
  const session = await getSession()
  if (!session) throw new Error('กรุณาเข้าสู่ระบบก่อนทำรายการ')
  return session.user
}
