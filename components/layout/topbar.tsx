'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type SyntheticEvent } from 'react'
import { ProfileMenu } from '@/components/layout/profile-menu'
import { IconBell, IconSearch } from '@/components/icons'

type Props = {
  user: { name: string; email: string }
  lowStockCount: number
}

export function Topbar({ user, lowStockCount }: Props) {
  const router = useRouter()
  const [term, setTerm] = useState('')

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    const q = term.trim()
    router.push(q === '' ? '/products' : `/products?q=${encodeURIComponent(q)}`)
  }

  return (
    <header className="topbar">
      <form className="topbar-search" onSubmit={handleSubmit} role="search">
        <IconSearch className="icon" />
        <input
          type="search"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="ค้นหาสินค้า, SKU…"
          aria-label="ค้นหาสินค้า"
        />
      </form>

      <div className="topbar-actions">
        <Link
          href="/products?status=low"
          className="icon-btn"
          title={
            lowStockCount > 0 ? `มีสินค้าใกล้หมด ${lowStockCount} รายการ` : 'ไม่มีสินค้าใกล้หมด'
          }
        >
          <IconBell className="icon" />
          {lowStockCount > 0 && <span className="ping" />}
          <span className="sr-only">การแจ้งเตือนสินค้าใกล้หมด</span>
        </Link>

        <ProfileMenu user={user} />
      </div>
    </header>
  )
}
