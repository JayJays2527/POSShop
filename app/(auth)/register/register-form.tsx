'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type SyntheticEvent } from 'react'
import { toast } from 'sonner'
import { signUp } from '@/lib/auth-client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AuthBrandMark } from '@/components/auth/auth-shell'
import { PasswordInput, StrengthMeter, passwordStrength } from '@/components/auth/password-input'
import { AUTH_INPUT, AUTH_CARD, AUTH_LABEL, AUTH_SUBMIT } from '@/components/auth/auth-styles'
import { IconInfo, IconWarning } from '@/components/icons'

export function RegisterForm() {
  const router = useRouter()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [accepted, setAccepted] = useState(false)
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
    if (!accepted) {
      setError('กรุณายอมรับข้อตกลงการใช้งานก่อนสร้างบัญชี')
      return
    }

    setPending(true)
    const { error: signUpError } = await signUp.email({
      name: name.trim(),
      email: email.trim(),
      password,
    })

    if (signUpError) {
      setError(
        signUpError.status === 422 || signUpError.code === 'USER_ALREADY_EXISTS'
          ? 'อีเมลนี้ถูกใช้สมัครไปแล้ว'
          : (signUpError.message ?? 'สมัครใช้งานไม่สำเร็จ กรุณาลองใหม่')
      )
      setPending(false)
      return
    }

    toast.success('สร้างบัญชีสำเร็จ — เข้าสู่ระบบเพื่อเริ่มใช้งานได้เลย')
    router.push('/login')
  }

  return (
    <div className="auth-card max-w-[400px]">
      <AuthBrandMark />

      <Card className={AUTH_CARD}>
        <CardHeader>
          <h1 className="t-h1">สมัครใช้งาน</h1>
          <p className="t-body m-0">สร้างบัญชีพนักงานเพื่อเริ่มใช้งานระบบ</p>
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
              <Label htmlFor="name" className={AUTH_LABEL}>
                ชื่อ-นามสกุล
              </Label>
              <Input
                id="name"
                type="text"
                className={AUTH_INPUT}
                placeholder="เช่น เจษฎา ใจดี"
                autoComplete="name"
                required
                disabled={pending}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </div>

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

            <div className="grid-2f">
              <div className="grid gap-1.5">
                <Label htmlFor="password" className={AUTH_LABEL}>
                  รหัสผ่าน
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
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="confirmPassword" className={AUTH_LABEL}>
                  ยืนยันรหัสผ่าน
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
            </div>

            {password !== '' && (
              <div>
                <StrengthMeter score={strength.score} />
                <div className="field-hint mt-1.5">
                  ความปลอดภัย: {strength.label}
                  {strength.score < 4 && ' — แนะนำให้ผสมตัวเลขและอักขระพิเศษ'}
                </div>
              </div>
            )}

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={accepted}
                disabled={pending}
                onChange={(event) => setAccepted(event.target.checked)}
              />
              <span>
                ฉันยอมรับ
                <span className="mx-[3px] font-semibold text-[var(--teal-700)]">
                  ข้อตกลงการใช้งาน
                </span>
                และ
                <span className="ml-[3px] font-semibold text-[var(--teal-700)]">
                  นโยบายความเป็นส่วนตัว
                </span>
              </span>
            </label>

            <Button type="submit" className={AUTH_SUBMIT} disabled={pending}>
              {pending ? 'กำลังสร้างบัญชี…' : 'สร้างบัญชี'}
            </Button>
          </form>

          <div className="info-banner">
            <IconInfo className="icon icon-sm shrink-0" />
            <div>
              บัญชีที่สมัครใหม่เข้าใช้งานได้ทุกหน้าทันทีหลังเข้าสู่ระบบ —
              เวอร์ชันนี้ยังไม่มีการแบ่งสิทธิ์ตามบทบาท
            </div>
          </div>

          <div className="divider-row">
            <div className="line" />
            <span>หรือ</span>
            <div className="line" />
          </div>

          <p className="t-small text-center">
            มีบัญชีอยู่แล้ว?{' '}
            <Link href="/login" className="font-bold text-[var(--teal-700)]">
              เข้าสู่ระบบ
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
