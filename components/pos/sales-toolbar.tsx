'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { IconDrawer, IconSearch } from '@/components/icons'

export function SalesToolbar() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [, startTransition] = useTransition()

  const urlTerm = searchParams.get('q') ?? ''
  const date = searchParams.get('date') ?? ''
  const status = searchParams.get('status') ?? 'all'
  const method = searchParams.get('method') ?? 'all'

  const [term, setTerm] = useState(urlTerm)
  const [syncedTerm, setSyncedTerm] = useState(urlTerm)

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

  function setParam(key: string, value: string, clearWhen: string) {
    pushWith((params) => {
      if (value === clearWhen) params.delete(key)
      else params.set(key, value)
    })
  }

  const hasFilter = term !== '' || date !== '' || status !== 'all' || method !== 'all'

  return (
    <div className="row mb-4">
      <div className="input-icon-wrap max-w-[280px] flex-1">
        <IconSearch className="icon" />
        <input
          className="input"
          type="search"
          placeholder="ค้นหาเลขที่บิล"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          aria-label="ค้นหาเลขที่บิล"
        />
      </div>

      <div className="input-icon-wrap max-w-[190px]">
        <IconDrawer className="icon" />
        <input
          className="input"
          type="date"
          value={date}
          onChange={(event) => setParam('date', event.target.value, '')}
          aria-label="กรองตามวันที่"
        />
      </div>

      <select
        className="select max-w-[170px]"
        value={status}
        onChange={(event) => setParam('status', event.target.value, 'all')}
        aria-label="กรองตามสถานะ"
      >
        <option value="all">ทุกสถานะ</option>
        <option value="COMPLETED">COMPLETED</option>
        <option value="VOIDED">VOIDED</option>
      </select>

      <select
        className="select max-w-[180px]"
        value={method}
        onChange={(event) => setParam('method', event.target.value, 'all')}
        aria-label="กรองตามวิธีชำระเงิน"
      >
        <option value="all">ทุกวิธีชำระเงิน</option>
        <option value="CASH">เงินสด</option>
        <option value="TRANSFER">โอนเงิน</option>
        <option value="QR">QR</option>
      </select>

      {hasFilter && (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            setTerm('')
            pushWith((params) => {
              params.delete('q')
              params.delete('date')
              params.delete('status')
              params.delete('method')
            })
          }}
        >
          ล้างตัวกรอง
        </button>
      )}
    </div>
  )
}
