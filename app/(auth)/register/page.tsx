import type { Metadata } from 'next'
import { AuthShell } from '@/components/auth/auth-shell'
import { RegisterForm } from './register-form'
import { IconLock, IconShield } from '@/components/icons'

export const metadata: Metadata = { title: 'สมัครใช้งาน' }

export default function RegisterPage() {
  return (
    <AuthShell
      headline={
        <>
          เริ่มใช้งานได้ในไม่กี่นาที
          <br />
          ไม่ต้องติดตั้งอะไรเพิ่ม
        </>
      }
      tagline="สมัครบัญชีพนักงาน แล้วเริ่มจัดการคลังสินค้าได้ทันที"
      features={[
        {
          title: 'ใช้งานได้ทันทีหลังสมัคร',
          description: 'เข้าถึงคลังสินค้า รับเข้า/เบิกจ่าย และรายงานได้เลย',
          icon: <IconShield className="icon icon-sm text-white" />,
        },
        {
          title: 'ข้อมูลปลอดภัย',
          description: 'เข้ารหัสรหัสผ่านและยืนยันตัวตนทุกครั้งก่อนเข้าระบบ',
          icon: <IconLock className="icon icon-sm text-white" />,
        },
      ]}
    >
      <RegisterForm />
    </AuthShell>
  )
}
