'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState, type SyntheticEvent } from 'react'
import { toast } from 'sonner'
import { authClient } from '@/lib/auth-client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { PasswordInput, StrengthMeter, passwordStrength } from '@/components/auth/password-input'
import { AUTH_CARD, AUTH_LABEL, AUTH_SUBMIT } from '@/components/auth/auth-styles'
import { IconCheckCircle, IconCircle, IconLock, IconWarning } from '@/components/icons'

export function ResetPasswordForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const linkError = searchParams.get('error')

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  const strength = passwordStrength(password)

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    if (!strength.hasLength) {
      setError('รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร')
      return
    }
    if (password !== confirmPassword) {
      setError('รหัสผ่านทั้งสองช่องไม่ตรงกัน')
      return
    }

    setPending(true)
    const { error: resetError } = await authClient.resetPassword({
      newPassword: password,
      token,
    })
    setPending(false)

    if (resetError) {
      setError(resetError.message ?? 'ตั้งรหัสผ่านใหม่ไม่สำเร็จ ลิงก์อาจหมดอายุแล้ว')
      return
    }

    toast.success('ตั้งรหัสผ่านใหม่เรียบร้อยแล้ว')
    router.push('/login')
  }

  if (token === '' || linkError !== null) {
    return (
      <div className="auth-card">
        <Card className={AUTH_CARD}>
          <CardHeader>
            <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-[13px] bg-[var(--red-100)] text-[var(--red-500)]">
              <IconWarning className="icon icon-lg" />
            </div>
            <h1 className="t-h1">ลิงก์ไม่ถูกต้องหรือหมดอายุ</h1>
            <p className="t-body m-0">ลิงก์รีเซ็ตรหัสผ่านนี้ใช้ไม่ได้แล้ว กรุณาขอลิงก์ใหม่อีกครั้ง</p>
          </CardHeader>
          <CardContent>
            <Link href="/forgot-password" className={`btn ${AUTH_SUBMIT}`}>
              ขอลิงก์รีเซ็ตรหัสผ่านใหม่
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="auth-card">
      <Card className={AUTH_CARD}>
        <CardHeader>
          <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-[13px] bg-[var(--teal-50)] text-[var(--teal-600)]">
            <IconLock className="icon icon-lg" />
          </div>
          <h1 className="t-h1">ตั้งรหัสผ่านใหม่</h1>
          <p className="t-body m-0">กรอกรหัสผ่านใหม่สำหรับบัญชีของคุณ</p>
        </CardHeader>

        <CardContent>
          {error !== '' && (
            <div className="alert-banner danger mb-4" role="alert">
              <IconWarning className="icon" />
              <div>{error}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="password" className={AUTH_LABEL}>
                รหัสผ่านใหม่
              </Label>
              <PasswordInput
                id="password"
                placeholder="อย่างน้อย 8 ตัว"
                autoComplete="new-password"
                required
                disabled={pending}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <StrengthMeter score={strength.score} />
              <ul className="rule-list">
                <li className={strength.hasLength ? 'ok' : ''}>
                  {strength.hasLength ? (
                    <IconCheckCircle className="icon" />
                  ) : (
                    <IconCircle className="icon" />
                  )}
                  อย่างน้อย 8 ตัวอักษร
                </li>
                <li className={strength.hasNumber ? 'ok' : ''}>
                  {strength.hasNumber ? (
                    <IconCheckCircle className="icon" />
                  ) : (
                    <IconCircle className="icon" />
                  )}
                  มีตัวเลขอย่างน้อย 1 ตัว
                </li>
              </ul>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="confirmPassword" className={AUTH_LABEL}>
                ยืนยันรหัสผ่านใหม่
              </Label>
              <PasswordInput
                id="confirmPassword"
                placeholder="พิมพ์อีกครั้ง"
                autoComplete="new-password"
                required
                disabled={pending}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </div>

            <Button type="submit" className={AUTH_SUBMIT} disabled={pending}>
              {pending ? 'กำลังบันทึก…' : 'บันทึกรหัสผ่านใหม่'}
            </Button>
          </form>

          <p className="t-small mt-[22px] text-center">
            นึกรหัสผ่านเดิมได้แล้ว?{' '}
            <Link href="/login" className="font-bold text-[var(--teal-700)]">
              กลับไปเข้าสู่ระบบ
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
