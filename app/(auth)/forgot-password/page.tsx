import type { Metadata } from 'next'
import { AuthShell } from '@/components/auth/auth-shell'
import { ForgotPasswordForm } from './forgot-password-form'

export const metadata: Metadata = { title: 'ลืมรหัสผ่าน' }

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      headline={
        <>
          ลืมรหัสผ่านไม่ใช่เรื่องใหญ่
          <br />
          กู้คืนได้ในไม่กี่ขั้นตอน
        </>
      }
      tagline="ระบบจะส่งลิงก์รีเซ็ตรหัสผ่านไปยังอีเมลที่ลงทะเบียนไว้ ลิงก์มีอายุใช้งานจำกัดเพื่อความปลอดภัย"
    >
      <ForgotPasswordForm />
    </AuthShell>
  )
}
