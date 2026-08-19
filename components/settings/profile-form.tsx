'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { updateUser } from '@/lib/auth-client'
import { initialOf } from '@/lib/format'

type Props = {
  user: { name: string; email: string }
}

export function ProfileForm({ user }: Props) {
  const router = useRouter()
  const [name, setName] = useState(user.name)
  const [pending, setPending] = useState(false)

  const dirty = name.trim() !== user.name && name.trim() !== ''

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)

    const { error } = await updateUser({ name: name.trim() })
    setPending(false)

    if (error) {
      toast.error(error.message ?? 'บันทึกโปรไฟล์ไม่สำเร็จ')
      return
    }

    toast.success('บันทึกข้อมูลโปรไฟล์เรียบร้อยแล้ว')
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="card-ui card-pad mb-5">
      <div className="t-h3 mb-[18px]">ข้อมูลโปรไฟล์</div>

      <div className="mb-[22px] flex items-center gap-4">
        <div className="avatar h-16 w-16 text-[22px]">{initialOf(name)}</div>
        <div>
          <div className="text-[13px] font-semibold text-[var(--ink)]">{user.name}</div>
          <div className="t-caption mt-1">{user.email}</div>
        </div>
        <span className="role-badge none ml-auto">ยังไม่กำหนดสิทธิ์</span>
      </div>

      <div className="field-grid mb-4">
        <div className="field">
          <label htmlFor="profile-name">ชื่อ-นามสกุล</label>
          <input
            id="profile-name"
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={120}
          />
        </div>
        <div className="field">
          <label htmlFor="profile-email">อีเมล</label>
          <input id="profile-email" className="input" value={user.email} disabled />
          <span className="field-hint">อีเมลใช้เป็นชื่อผู้ใช้เข้าระบบ จึงแก้ไขไม่ได้</span>
        </div>
      </div>

      <div className="flex justify-end">
        <button type="submit" className="btn btn-primary" disabled={pending || !dirty}>
          {pending ? 'กำลังบันทึก…' : 'บันทึกการเปลี่ยนแปลง'}
        </button>
      </div>
    </form>
  )
}
