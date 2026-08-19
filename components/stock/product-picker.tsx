'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { formatNumber } from '@/lib/format'
import type { ProductRow } from '@/lib/queries'
import { IconBoxSmall, IconSearch } from '@/components/icons'

type Props = {
  products: ProductRow[]
  value: ProductRow | null
  onChange: (product: ProductRow | null) => void
  label: string
  invalid?: boolean
}

export function ProductPicker({ products, value, onChange, label, invalid }: Props) {
  const [term, setTerm] = useState('')
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)

  const matches = useMemo(() => {
    const needle = term.trim().toLowerCase()
    if (needle === '') return products.slice(0, 30)
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(needle) ||
          p.sku.toLowerCase().includes(needle) ||
          p.categoryName.toLowerCase().includes(needle)
      )
      .slice(0, 30)
  }, [products, term])

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  function select(product: ProductRow) {
    onChange(product)
    setTerm('')
    setOpen(false)
  }

  const displayValue = open ? term : value ? `${value.name} — ${value.sku}` : term

  return (
    <div className="field" ref={containerRef}>
      <label htmlFor="product-picker">
        {label} <span className="req">*</span>
      </label>
      <div className="input-icon-wrap relative">
        <IconSearch className="icon" />
        <input
          id="product-picker"
          className="input"
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls="product-picker-list"
          aria-autocomplete="list"
          autoComplete="off"
          placeholder="พิมพ์ชื่อสินค้าหรือ SKU"
          value={displayValue}
          aria-invalid={invalid}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setTerm(event.target.value)
            setHighlight(0)
            setOpen(true)
            if (value) onChange(null)
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              setOpen(true)
              setHighlight((h) => Math.min(h + 1, matches.length - 1))
            } else if (event.key === 'ArrowUp') {
              event.preventDefault()
              setHighlight((h) => Math.max(h - 1, 0))
            } else if (event.key === 'Enter' && open && matches[highlight]) {
              event.preventDefault()
              select(matches[highlight])
            } else if (event.key === 'Escape') {
              setOpen(false)
            }
          }}
        />

        {open && (
          <ul
            id="product-picker-list"
            role="listbox"
            className="absolute top-full right-0 left-0 z-50 mt-1 max-h-[260px] overflow-y-auto rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--panel)] py-1 shadow-[var(--shadow-md)]"
          >
            {matches.length === 0 ? (
              <li className="t-small px-3 py-2.5">ไม่พบสินค้าที่ตรงกับคำค้นหา</li>
            ) : (
              matches.map((product, index) => (
                <li key={product.id} role="option" aria-selected={index === highlight}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left"
                    style={{ background: index === highlight ? 'var(--teal-50)' : 'transparent' }}
                    onMouseEnter={() => setHighlight(index)}
                    onClick={() => select(product)}
                  >
                    <div className="flex h-8 w-8 flex-none items-center justify-center rounded-md bg-[var(--teal-50)] text-[var(--teal-400)]">
                      <IconBoxSmall className="icon icon-sm" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-semibold text-[var(--ink)]">
                        {product.name}
                      </div>
                      <div className="text-[11px] text-[var(--slate)]">
                        <span className="font-mono">{product.sku}</span> · {product.categoryName}
                      </div>
                    </div>
                    <div className="num text-right text-[12px] text-[var(--slate)]">
                      {formatNumber(product.quantity)} {product.unit}
                    </div>
                  </button>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
    </div>
  )
}
