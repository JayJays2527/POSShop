import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthShell } from '@/components/auth/auth-shell'
import { LoginForm } from './login-form'
import { IconCheckCircle, IconShield } from '@/components/icons'

export const metadata: Metadata = { title: 'เข้าสู่ระบบ' }

export default function LoginPage() {
  return (
    <AuthShell
      headline={
        <>
          ขายหน้าร้านไว ตัดสต็อกแม่นยำ
          <br />
          ปิดยอดแคชเชียร์ได้ในไม่กี่คลิก
        </>
      }
      tagline="ระบบขายหน้าร้านที่เชื่อมกับคลังสินค้าโดยตรง — ไม่มีทางขายเกินสต็อก"
      features={[
        {
          title: 'กันเบิก/ขายเกินสต็อกอัตโนมัติ',
          description: 'ทุกการเคลื่อนไหวตัดสต็อกแบบ atomic ทันที',
          icon: <IconCheckCircle className="icon icon-sm text-white" />,
        },
        {
          title: 'แบ่งสิทธิ์ตามบทบาท',
          description: 'กำหนด View/Add/Edit/Delete ต่อผู้ใช้ต่อหน้าได้',
          icon: <IconShield className="icon icon-sm text-white" />,
        },
      ]}
    >
      <Suspense fallback={<div className="auth-card t-small">กำลังโหลด…</div>}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  )
}
