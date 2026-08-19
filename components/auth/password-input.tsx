'use client'

import { useState, type ComponentProps } from 'react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { AUTH_INPUT } from '@/components/auth/auth-styles'
import { IconEye, IconEyeOff } from '@/components/icons'

type Props = ComponentProps<typeof Input>

/** ช่องรหัสผ่านบน shadcn Input + ปุ่มสลับแสดง/ซ่อน */
export function PasswordInput({ className, ...rest }: Props) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="relative">
      <Input
        {...rest}
        type={visible ? 'text' : 'password'}
        className={cn(AUTH_INPUT, 'pr-10', className)}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
        tabIndex={-1}
        className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1 text-[var(--slate)] hover:text-[var(--teal-700)]"
      >
        {visible ? <IconEyeOff className="icon icon-sm" /> : <IconEye className="icon icon-sm" />}
      </button>
    </div>
  )
}

/** เกณฑ์ความแข็งแรงของรหัสผ่าน — ใช้ร่วมกันระหว่างหน้าสมัครและหน้าตั้งรหัสผ่านใหม่ */
export function passwordStrength(password: string) {
  const hasLength = password.length >= 8
  const hasNumber = /\d/.test(password)
  const hasLetter = /[a-zA-Z]/.test(password)
  const hasSymbol = /[^a-zA-Z0-9]/.test(password)
  const score = [hasLength, hasNumber, hasLetter, hasSymbol].filter(Boolean).length

  const labels = ['อ่อนมาก', 'อ่อน', 'พอใช้', 'ดี', 'แข็งแรงมาก'] as const

  return { score, label: labels[score], hasLength, hasNumber, hasLetter, hasSymbol }
}

export function StrengthMeter({ score }: { score: number }) {
  return (
    <div className="strength" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <i key={i} className={i < score ? (score <= 1 ? 'bad' : score === 2 ? 'warn' : 'on') : ''} />
      ))}
    </div>
  )
}
