import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { nextCookies } from 'better-auth/next-js'
import { prisma } from '@/lib/prisma'

const baseURL = process.env.BETTER_AUTH_URL ?? 'http://localhost:3000'

/**
 * ส่งอีเมล — v1 ยังไม่ผูก SMTP จริง จึงพิมพ์ลิงก์ลง server console **เฉพาะตอน dev**
 *
 * บน production จะ throw ทิ้งทันทีโดยไม่พิมพ์อะไรลง log เลย ด้วย 2 เหตุผล:
 *   1. ลิงก์รีเซ็ตรหัสผ่านคือ credential ชั่วคราว — หลุดลง log เมื่อไหร่ ใครอ่าน log ได้ก็ยึดบัญชีได้ทันที
 *   2. ถ้าปล่อยผ่านเงียบ ๆ ผู้ใช้จะเห็นข้อความ "ส่งลิงก์แล้ว" ทั้งที่ไม่มีอีเมลออกไปจริง —
 *      พังแบบดังไว้ก่อน deploy ดีกว่าพังเงียบหลัง deploy
 *
 * เปลี่ยนไปใช้ provider จริงได้โดยแก้เฉพาะฟังก์ชันนี้ที่เดียว
 */
async function sendMail(to: string, subject: string, body: string) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'ยังไม่ได้ตั้งค่า mail provider สำหรับ production — ต่อ SMTP/API จริงใน sendMail() ที่ lib/auth.ts ก่อน deploy'
    )
  }

  console.info(`\n📧 [MAIL] ถึง: ${to}\n   หัวข้อ: ${subject}\n   ${body}\n`)
}

export const auth = betterAuth({
  baseURL,
  secret: process.env.BETTER_AUTH_SECRET,
  // transaction: true → สมัครสมาชิกเขียน user + account เป็นก้อนเดียว ไม่ทิ้ง user กำพร้าถ้าล้มกลางทาง
  database: prismaAdapter(prisma, { provider: 'postgresql', transaction: true }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    autoSignIn: false,
    sendResetPassword: async ({ user, url }) => {
      await sendMail(
        user.email,
        'ตั้งรหัสผ่านใหม่ — JAY POS',
        `คลิกลิงก์นี้เพื่อตั้งรหัสผ่านใหม่ (หมดอายุใน 1 ชั่วโมง): ${url}`
      )
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    cookieCache: { enabled: true, maxAge: 60 },
  },
  plugins: [nextCookies()],
})

export type Session = typeof auth.$Infer.Session
