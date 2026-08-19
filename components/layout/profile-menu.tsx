'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { signOut } from '@/lib/auth-client'
import { initialOf } from '@/lib/format'
import { IconLogout, IconSettings, IconUser } from '@/components/icons'

type Props = {
  user: { name: string; email: string }
}

/**
 * เมนูโปรไฟล์มุมขวาบน — คลิกที่ avatar แล้วเปิด dropdown
 * Design/ ไม่มี mockup ของเมนูนี้ (มีแต่ avatar เปล่า ๆ กับไอคอน logout-01 ในชุดไอคอน)
 * จึงออกแบบเสริมโดยยึด design token เดิมทั้งหมด
 */
export function ProfileMenu({ user }: Props) {
  const router = useRouter()
  const [signingOut, setSigningOut] = useState(false)

  async function handleSignOut() {
    setSigningOut(true)

    await signOut({
      fetchOptions: {
        onSuccess: () => {
          toast.success('ออกจากระบบแล้ว')
          router.push('/login')
          router.refresh()
        },
        onError: () => {
          toast.error('ออกจากระบบไม่สำเร็จ กรุณาลองใหม่')
          setSigningOut(false)
        },
      },
    })
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="avatar cursor-pointer transition-shadow hover:ring-2 hover:ring-[var(--teal-200)]"
          aria-label={`เมนูบัญชีของ ${user.name}`}
          title={user.name}
        >
          {initialOf(user.name)}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-[248px] rounded-[var(--radius-md)] border-[var(--line)] bg-[var(--panel)] p-1.5 shadow-[var(--shadow-md)]"
      >
        <div className="flex items-center gap-2.5 px-2.5 py-2">
          <div className="avatar">{initialOf(user.name)}</div>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold text-[var(--ink)]">{user.name}</div>
            <div className="truncate text-[11.5px] text-[var(--slate)]">{user.email}</div>
          </div>
        </div>

        <DropdownMenuSeparator className="bg-[var(--line)]" />

        <DropdownMenuItem asChild>
          <Link
            href="/settings"
            className="flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-[13px] text-[var(--ink-soft)]"
          >
            <IconUser className="icon icon-sm" />
            โปรไฟล์ของฉัน
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem asChild>
          <Link
            href="/settings#security"
            className="flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-[13px] text-[var(--ink-soft)]"
          >
            <IconSettings className="icon icon-sm" />
            ตั้งค่าบัญชี
          </Link>
        </DropdownMenuItem>

        <DropdownMenuSeparator className="bg-[var(--line)]" />

        <DropdownMenuItem
          disabled={signingOut}
          onSelect={(event) => {
            // กัน dropdown ปิดก่อนที่ signOut จะทำงานเสร็จ
            event.preventDefault()
            void handleSignOut()
          }}
          className="flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-[13px] font-semibold text-[var(--red-600)] focus:bg-[var(--red-100)] focus:text-[var(--red-600)]"
        >
          <IconLogout className="icon icon-sm" />
          {signingOut ? 'กำลังออกจากระบบ…' : 'ออกจากระบบ'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
