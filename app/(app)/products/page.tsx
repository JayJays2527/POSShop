import type { Metadata } from 'next'
import Link from 'next/link'
import { getProductCounts, listCategoryOptions, listProducts, stockStatusOf } from '@/lib/queries'
import { formatMoney, formatNumber } from '@/lib/format'
import { ProductDialog } from '@/components/products/product-dialog'
import { DeleteProductButton } from '@/components/products/delete-product-button'
import { ProductsToolbar } from '@/components/products/products-toolbar'
import { IconBoxSmall, IconEdit, IconPlus } from '@/components/icons'

export const metadata: Metadata = { title: 'สินค้า' }

const TABS = [
  { key: 'all', label: 'ทั้งหมด' },
  { key: 'low', label: 'ใกล้หมด' },
  { key: 'out', label: 'หมดสต็อก' },
] as const

export default async function ProductsPage(props: PageProps<'/products'>) {
  const searchParams = await props.searchParams
  const q = typeof searchParams.q === 'string' ? searchParams.q : ''
  const categoryId = typeof searchParams.categoryId === 'string' ? searchParams.categoryId : ''
  const rawStatus = typeof searchParams.status === 'string' ? searchParams.status : 'all'
  const status: 'all' | 'low' | 'out' =
    rawStatus === 'low' || rawStatus === 'out' ? rawStatus : 'all'

  const [products, categories, counts] = await Promise.all([
    listProducts({ q, categoryId, status }),
    listCategoryOptions(),
    getProductCounts(),
  ])

  const countFor = (key: (typeof TABS)[number]['key']) =>
    key === 'all' ? counts.all : key === 'low' ? counts.low : counts.out

  function tabHref(key: (typeof TABS)[number]['key']) {
    const params = new URLSearchParams()
    if (q !== '') params.set('q', q)
    if (categoryId !== '') params.set('categoryId', categoryId)
    if (key !== 'all') params.set('status', key)
    const query = params.toString()
    return query === '' ? '/products' : `/products?${query}`
  }

  const isFiltered = q !== '' || categoryId !== '' || status !== 'all'

  return (
    <div className="content">
      <div className="page-head">
        <div>
          <h1 className="t-h1 mb-1">สินค้า</h1>
          <p className="t-body m-0">จัดการรายการสินค้าทั้งหมด {formatNumber(counts.all)} รายการ</p>
        </div>
        <ProductDialog
          categories={categories}
          trigger={
            <button type="button" className="btn btn-primary">
              <IconPlus className="icon icon-sm" />
              เพิ่มสินค้า
            </button>
          }
        />
      </div>

      <div className="tabs mb-4">
        {TABS.map((tab) => (
          <Link
            key={tab.key}
            href={tabHref(tab.key)}
            className={`tab${status === tab.key ? ' active' : ''}`}
          >
            {tab.label} <span className="count num">{formatNumber(countFor(tab.key))}</span>
          </Link>
        ))}
      </div>

      <ProductsToolbar categories={categories} />

      {products.length === 0 ? (
        <div className="card-ui">
          <div className="empty-state">
            <IconBoxSmall className="icon icon-xl" />
            <h3>{isFiltered ? 'ไม่พบสินค้าที่ตรงกับเงื่อนไข' : 'ยังไม่มีสินค้าในระบบ'}</h3>
            <p className="t-small m-0">
              {isFiltered
                ? 'ลองเปลี่ยนคำค้นหาหรือล้างตัวกรอง'
                : 'เริ่มต้นด้วยการเพิ่มสินค้ารายการแรก'}
            </p>
            {!isFiltered && (
              <ProductDialog
                categories={categories}
                trigger={
                  <button type="button" className="btn btn-primary mt-2">
                    <IconPlus className="icon icon-sm" />
                    เพิ่มสินค้า
                  </button>
                }
              />
            )}
          </div>
        </div>
      ) : (
        <div className="datatable-wrap">
          <div className="overflow-x-auto">
            <table>
              <thead>
                <tr>
                  <th>สินค้า</th>
                  <th>หมวดหมู่</th>
                  <th>หน่วย</th>
                  <th className="text-right">คงเหลือ</th>
                  <th className="text-right">จุดสั่งซื้อ</th>
                  <th className="text-right">ราคา/หน่วย</th>
                  <th>สถานะ</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {products.map((product) => {
                  const productStatus = stockStatusOf(product)
                  return (
                    <tr key={product.id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-[34px] w-[34px] flex-none items-center justify-center rounded-lg bg-[var(--teal-50)] text-[var(--teal-400)]">
                            <IconBoxSmall className="icon icon-sm" />
                          </div>
                          <div>
                            <div className="text-[13px] font-semibold text-[var(--ink)]">
                              {product.name}
                            </div>
                            <div className="font-mono text-[11px] text-[var(--slate)]">
                              {product.sku}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>{product.categoryName}</td>
                      <td>{product.unit}</td>
                      <td className="num text-right font-semibold text-[var(--ink)]">
                        {formatNumber(product.quantity)}
                      </td>
                      <td className="num text-right">{formatNumber(product.reorderPoint)}</td>
                      <td className="num text-right">{formatMoney(product.price)}</td>
                      <td>
                        {productStatus === 'out' ? (
                          <span className="chip chip-neutral">
                            <span className="dot" />
                            หมดสต็อก
                          </span>
                        ) : productStatus === 'low' ? (
                          <span className="chip chip-warning">
                            <span className="dot" />
                            ใกล้หมด
                          </span>
                        ) : (
                          <span className="chip chip-success">
                            <span className="dot" />
                            ปกติ
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="row-actions">
                          <ProductDialog
                            product={product}
                            categories={categories}
                            trigger={
                              <button type="button" className="btn btn-ghost btn-sm">
                                <IconEdit className="icon icon-sm" />
                                แก้ไข
                              </button>
                            }
                          />
                          <DeleteProductButton product={product} />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {products.length > 0 && (
        <p className="t-caption mt-3">
          แสดง {formatNumber(products.length)} จาก {formatNumber(counts.all)} รายการ
        </p>
      )}
    </div>
  )
}
