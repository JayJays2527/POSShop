'use client'

import Link from 'next/link'
import { useState, type SyntheticEvent } from 'react'
import { authClient } from '@/lib/auth-client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AUTH_INPUT, AUTH_CARD, AUTH_LABEL, AUTH_SUBMIT } from '@/components/auth/auth-styles'
import { IconCheckCircle, IconChevronLeft, IconLock, IconWarning } from '@/components/icons'

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function submit() {
    setError('')
    setPending(true)

    const { error: requestError } = await authClient.requestPasswordReset({
      email: email.trim(),
      redirectTo: '/reset-password',
    })

    setPending(false)

    if (requestError) {
      setError(requestError.message ?? 'ส่งลิงก์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง')
      return
    }

    setSent(true)
  }

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    await submit()
  }

  return (
    <div className="auth-card">
      <Link href="/login" className="back-link">
        <IconChevronLeft className="icon icon-sm" />
        กลับไปเข้าสู่ระบบ
      </Link>

      <Card className={AUTH_CARD}>
        <CardHeader>
          <div
            className="mb-2 flex h-12 w-12 items-center justify-center rounded-[13px]"
            style={
              sent
                ? { background: 'var(--green-100)', color: 'var(--green-600)' }
                : { background: 'var(--teal-50)', color: 'var(--teal-600)' }
            }
          >
            {sent ? (
              <IconCheckCircle className="icon icon-lg" />
            ) : (
              <IconLock className="icon icon-lg" />
            )}
          </div>

          <h1 className="t-h1">{sent ? 'ส่งลิงก์แล้ว' : 'ลืมรหัสผ่าน?'}</h1>
          <p className="t-body m-0">
            {sent ? (
              <>
                เราได้ส่งลิงก์รีเซ็ตรหัสผ่านไปที่{' '}
                <strong className="text-[var(--ink)]">{email.trim()}</strong> แล้ว
                ลิงก์จะหมดอายุใน 1 ชั่วโมง
              </>
            ) : (
              'กรอกอีเมลที่ใช้ลงทะเบียน ระบบจะส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ให้ทางอีเมล'
            )}
          </p>
        </CardHeader>

        <CardContent>
          {error !== '' && (
            <div className="alert-banner danger mb-4" role="alert">
              <IconWarning className="icon" />
              <div>{error}</div>
            </div>
          )}

          {sent ? (
            <Button
              type="button"
              variant="outline"
              className="h-12 w-full rounded-[var(--radius-md)] text-[14.5px] font-semibold"
              onClick={submit}
              disabled={pending}
            >
              {pending ? 'กำลังส่ง…' : 'ส่งลิงก์อีกครั้ง'}
            </Button>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-[18px]">
              <div className="grid gap-1.5">
                <Label htmlFor="email" className={AUTH_LABEL}>
                  อีเมล
                </Label>
                <Input
                  id="email"
                  type="email"
                  className={AUTH_INPUT}
                  placeholder="you@jaypos.com"
                  autoComplete="email"
                  required
                  disabled={pending}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </div>

              <Button type="submit" className={AUTH_SUBMIT} disabled={pending}>
                {pending ? 'กำลังส่งลิงก์…' : 'ส่งลิงก์รีเซ็ตรหัสผ่าน'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
