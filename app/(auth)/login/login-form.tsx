'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState, type SyntheticEvent } from 'react'
import { toast } from 'sonner'
import { signIn } from '@/lib/auth-client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AuthBrandMark } from '@/components/auth/auth-shell'
import { PasswordInput } from '@/components/auth/password-input'
import { AUTH_INPUT, AUTH_CARD, AUTH_LABEL, AUTH_SUBMIT } from '@/components/auth/auth-styles'
import { IconWarning } from '@/components/icons'

export function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  // ดีฟอลต์ไป / ตามสเปค แต่ถ้า proxy ส่ง callbackUrl มาก็พากลับหน้าที่ผู้ใช้ตั้งใจเข้า
  const redirectTo = searchParams.get('callbackUrl') ?? '/'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(true)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setPending(true)

    const { error: signInError } = await signIn.email({
      email: email.trim(),
      password,
      rememberMe,
    })

    if (signInError) {
      setError(
        signInError.status === 401 || signInError.status === 403
          ? 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'
          : (signInError.message ?? 'เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่')
      )
      setPending(false)
      return
    }

    toast.success('เข้าสู่ระบบสำเร็จ')
    router.push(redirectTo)
    router.refresh()
  }

  return (
    <div className="auth-card">
      <AuthBrandMark />

      <Card className={AUTH_CARD}>
        <CardHeader>
          <h1 className="t-h1">เข้าสู่ระบบ</h1>
          <p className="t-body m-0">กรอกอีเมลและรหัสผ่านเพื่อเข้าใช้งานระบบขายหน้าร้าน</p>
        </CardHeader>

        <CardContent>
          {error !== '' && (
            <div className="alert-banner danger mb-4" role="alert">
              <IconWarning className="icon" />
              <div>{error}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-[18px]">
            <div className="grid gap-1.5">
              <Label htmlFor="email" className={AUTH_LABEL}>
                อีเมล
              </Label>
              <Input
                id="email"
                name="email"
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

            <div className="grid gap-1.5">
              <Label htmlFor="password" className={AUTH_LABEL}>
                รหัสผ่าน
              </Label>
              <PasswordInput
                id="password"
                name="password"
                placeholder="••••••••"
                autoComplete="current-password"
                required
                disabled={pending}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>

            <div className="flex items-center justify-between">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  disabled={pending}
                  onChange={(event) => setRememberMe(event.target.checked)}
                />
                จดจำฉันไว้
              </label>
              <Link href="/forgot-password" className="t-small font-semibold text-[var(--teal-700)]">
                ลืมรหัสผ่าน?
              </Link>
            </div>

            <Button type="submit" className={AUTH_SUBMIT} disabled={pending}>
              {pending ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}
            </Button>
          </form>

          <div className="divider-row">
            <div className="line" />
            <span>หรือ</span>
            <div className="line" />
          </div>

          <p className="t-small text-center">
            ยังไม่มีบัญชี?{' '}
            <Link href="/register" className="font-bold text-[var(--teal-700)]">
              สมัครใช้งาน
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
