/** รูปแบบผลลัพธ์มาตรฐานของทุก Server Action ในโปรเจกต์นี้ */
export type ActionResult<T = undefined> =
  | { ok: true; message: string; data?: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> }

import type { ZodError } from 'zod'

/** แปลง issue ของ Zod เป็น fieldErrors ที่ฟอร์มนำไปแสดงใต้ช่องกรอกได้ */
export function zodToFieldErrors(error: ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = issue.path.join('.')
    if (key && !fieldErrors[key]) fieldErrors[key] = issue.message
  }
  return fieldErrors
}

/** ข้อความแรกที่เจอ — ใช้เป็นข้อความ toast รวม */
export function firstIssueMessage(error: ZodError): string {
  return error.issues[0]?.message ?? 'ข้อมูลไม่ถูกต้อง'
}
