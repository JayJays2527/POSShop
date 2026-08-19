import type { Metadata } from 'next'
import { requireSession } from '@/lib/session'
import { ProfileForm } from '@/components/settings/profile-form'
import { PasswordForm } from '@/components/settings/password-form'
import { IconLock, IconUser } from '@/components/icons'

export const metadata: Metadata = { title: 'ตั้งค่า' }

export default async function SettingsPage() {
  const session = await requireSession()

  return (
    <div className="content">
      <div className="page-head">
        <div>
          <h1 className="t-h1 mb-1">ตั้งค่า</h1>
          <p className="t-body m-0">จัดการโปรไฟล์และความปลอดภัยของบัญชีคุณ</p>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="flex flex-col gap-0.5" aria-label="หมวดการตั้งค่า">
          <a
            href="#profile"
            className="flex items-center gap-2.5 rounded-[var(--radius-sm)] bg-[var(--teal-50)] px-3 py-2.5 text-[13px] font-bold text-[var(--teal-700)]"
          >
            <IconUser className="icon icon-sm" />
            โปรไฟล์
          </a>
          <a
            href="#security"
            className="flex items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2.5 text-[13px] font-medium text-[var(--ink-soft)] hover:bg-[var(--teal-50)]"
          >
            <IconLock className="icon icon-sm" />
            ความปลอดภัย
          </a>
        </nav>

        <div>
          <section id="profile" className="scroll-mt-20">
            <ProfileForm user={session.user} />
          </section>
          <section id="security" className="scroll-mt-20">
            <PasswordForm />
          </section>
        </div>
      </div>
    </div>
  )
}
