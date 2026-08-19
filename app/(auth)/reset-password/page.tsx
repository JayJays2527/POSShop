import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthShell } from '@/components/auth/auth-shell'
import { ResetPasswordForm } from './reset-password-form'

export const metadata: Metadata = { title: 'ตั้งรหัสผ่านใหม่' }

export default function ResetPasswordPage() {
  return (
    <AuthShell
      headline={
        <>
          ตั้งรหัสผ่านใหม่ให้คาดเดายาก
          <br />
          เพื่อความปลอดภัยของร้านคุณ
        </>
      }
      tagline="ลิงก์นี้ใช้ได้ครั้งเดียวและมีอายุจำกัด หลังตั้งรหัสผ่านใหม่สำเร็จ ระบบจะพาไปหน้าเข้าสู่ระบบทันที"
    >
      <Suspense fallback={<div className="auth-card t-small">กำลังโหลด…</div>}>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  )
}
