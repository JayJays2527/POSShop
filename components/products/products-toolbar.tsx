'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { IconSearch } from '@/components/icons'

type Props = {
  categories: { id: string; name: string }[]
}

export function ProductsToolbar({ categories }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [, startTransition] = useTransition()

  const urlTerm = searchParams.get('q') ?? ''
  const categoryId = searchParams.get('categoryId') ?? ''

  const [term, setTerm] = useState(urlTerm)
  const [syncedTerm, setSyncedTerm] = useState(urlTerm)

  // sync ช่องค้นหาเมื่อ URL เปลี่ยนจากที่อื่น (เช่น กดค้นหาจาก topbar)
  // ปรับ state ตอน render ตาม pattern ที่ React แนะนำ แทนการ setState ใน effect
  if (syncedTerm !== urlTerm) {
    setSyncedTerm(urlTerm)
    setTerm(urlTerm)
  }

  function pushWith(mutate: (params: URLSearchParams) => void) {
    const params = new URLSearchParams(searchParams.toString())
    mutate(params)
    const query = params.toString()
    startTransition(() => {
      router.replace(query === '' ? pathname : `${pathname}?${query}`, { scroll: false })
    })
  }

  // debounce การค้นหาเพื่อไม่ยิง query ทุกตัวอักษร
  useEffect(() => {
    if (term === urlTerm) return

    const timer = setTimeout(() => {
      pushWith((params) => {
        if (term.trim() === '') params.delete('q')
        else params.set('q', term.trim())
      })
    }, 300)

    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term, urlTerm])

  return (
    <div className="row mb-4">
      <div className="input-icon-wrap max-w-[320px] flex-1">
        <IconSearch className="icon" />
        <input
          className="input"
          type="search"
          placeholder="ค้นหาชื่อสินค้าหรือ SKU"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          aria-label="ค้นหาสินค้า"
        />
      </div>

      <select
        className="select max-w-[200px]"
        value={categoryId}
        onChange={(event) =>
          pushWith((params) => {
            if (event.target.value === '') params.delete('categoryId')
            else params.set('categoryId', event.target.value)
          })
        }
        aria-label="กรองตามหมวดหมู่"
      >
        <option value="">ทุกหมวดหมู่</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>

      {(term !== '' || categoryId !== '') && (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            setTerm('')
            pushWith((params) => {
              params.delete('q')
              params.delete('categoryId')
            })
          }}
        >
          ล้างตัวกรอง
        </button>
      )}
    </div>
  )
}
