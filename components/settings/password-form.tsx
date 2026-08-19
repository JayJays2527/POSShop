'use client'

import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { changePassword } from '@/lib/auth-client'
import { PasswordInput, StrengthMeter, passwordStrength } from '@/components/auth/password-input'
import { IconWarning } from '@/components/icons'

export function PasswordForm() {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [revokeOthers, setRevokeOthers] = useState(true)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  const strength = passwordStrength(newPassword)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    if (!strength.hasLength) {
      setError('รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน')
      return
    }
    if (newPassword === currentPassword) {
      setError('รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม')
      return
    }

    setPending(true)
    const { error: changeError } = await changePassword({
      currentPassword,
      newPassword,
      revokeOtherSessions: revokeOthers,
    })
    setPending(false)

    if (changeError) {
      setError(
        changeError.status === 400
          ? 'รหัสผ่านปัจจุบันไม่ถูกต้อง'
          : (changeError.message ?? 'เปลี่ยนรหัสผ่านไม่สำเร็จ')
      )
      return
    }

    toast.success('อัปเดตรหัสผ่านเรียบร้อยแล้ว')
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
  }

  return (
    <form onSubmit={handleSubmit} className="card-ui card-pad">
      <div className="t-h3 mb-1">เปลี่ยนรหัสผ่าน</div>
      <p className="t-small mb-[18px]">แนะนำให้เปลี่ยนรหัสผ่านทุก 90 วันเพื่อความปลอดภัย</p>

      {error !== '' && (
        <div className="alert-banner danger mb-4">
          <IconWarning className="icon" />
          <div>{error}</div>
        </div>
      )}

      <div className="field-grid mb-4">
        <div className="field">
          <label htmlFor="currentPassword">รหัสผ่านปัจจุบัน</label>
          <PasswordInput
            id="currentPassword"
            placeholder="••••••••"
            autoComplete="current-password"
            required
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
          />
        </div>
        <div />
        <div className="field">
          <label htmlFor="newPassword">รหัสผ่านใหม่</label>
          <PasswordInput
            id="newPassword"
            placeholder="อย่างน้อย 8 ตัว"
            autoComplete="new-password"
            required
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />
          {newPassword !== '' && (
            <>
              <StrengthMeter score={strength.score} />
              <span className="field-hint">ความปลอดภัย: {strength.label}</span>
            </>
          )}
        </div>
        <div className="field">
          <label htmlFor="confirmNewPassword">ยืนยันรหัสผ่านใหม่</label>
          <PasswordInput
            id="confirmNewPassword"
            placeholder="พิมพ์อีกครั้ง"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
          />
        </div>
      </div>

      <label className="checkbox-row mb-4">
        <input
          type="checkbox"
          checked={revokeOthers}
          onChange={(event) => setRevokeOthers(event.target.checked)}
        />
        ออกจากระบบในอุปกรณ์อื่นทั้งหมดหลังเปลี่ยนรหัสผ่าน
      </label>

      <div className="flex justify-end">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? 'กำลังอัปเดต…' : 'อัปเดตรหัสผ่าน'}
        </button>
      </div>
    </form>
  )
}
