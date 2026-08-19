import type { Metadata } from 'next'
import Link from 'next/link'
import { listCategories } from '@/lib/queries'
import { formatNumber } from '@/lib/format'
import { CategoryDialog } from '@/components/categories/category-dialog'
import { DeleteCategoryButton } from '@/components/categories/delete-category-button'
import { IconEdit, IconFolder, IconPlus } from '@/components/icons'

export const metadata: Metadata = { title: 'หมวดหมู่สินค้า' }

export default async function CategoriesPage() {
  const categories = await listCategories()
  const linkedProducts = categories.reduce((sum, c) => sum + c.productCount, 0)

  return (
    <div className="content">
      <div className="page-head">
        <div>
          <h1 className="t-h1 mb-1">หมวดหมู่สินค้า</h1>
          <p className="t-body m-0">
            จัดกลุ่มสินค้าเพื่อค้นหาและกรองได้ง่ายขึ้น — ทั้งหมด {formatNumber(categories.length)} หมวดหมู่
            · ผูกกับสินค้า {formatNumber(linkedProducts)} รายการ
          </p>
        </div>
        <CategoryDialog
          trigger={
            <button type="button" className="btn btn-primary">
              <IconPlus className="icon icon-sm" />
              เพิ่มหมวดหมู่
            </button>
          }
        />
      </div>

      {categories.length === 0 ? (
        <div className="card-ui">
          <div className="empty-state">
            <IconFolder className="icon icon-xl" />
            <h3>ยังไม่มีหมวดหมู่ในระบบ</h3>
            <p className="t-small m-0">เพิ่มหมวดหมู่แรกเพื่อเริ่มจัดกลุ่มสินค้า</p>
            <CategoryDialog
              trigger={
                <button type="button" className="btn btn-primary mt-2">
                  <IconPlus className="icon icon-sm" />
                  เพิ่มหมวดหมู่
                </button>
              }
            />
          </div>
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
          {categories.map((category) => (
            <div
              key={category.id}
              className="flex items-center gap-3 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--panel)] p-4"
            >
              <div className="flex h-10 w-10 flex-none items-center justify-center rounded-[10px] bg-[var(--teal-50)] text-[var(--teal-600)]">
                <IconFolder className="icon" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13.5px] font-bold text-[var(--ink)]">
                  {category.name}
                </div>
                {category.productCount > 0 ? (
                  <Link
                    href={`/products?categoryId=${category.id}`}
                    className="text-[11.5px] text-[var(--slate)] hover:text-[var(--teal-700)]"
                  >
                    {formatNumber(category.productCount)} สินค้า →
                  </Link>
                ) : (
                  <div className="text-[11.5px] text-[var(--slate)]">ยังไม่มีสินค้า</div>
                )}
              </div>
              <div className="row-actions">
                <CategoryDialog
                  category={category}
                  trigger={
                    <button type="button" className="btn btn-ghost btn-sm" title="แก้ไขชื่อ">
                      <IconEdit className="icon icon-sm" />
                    </button>
                  }
                />
                <DeleteCategoryButton category={category} />
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="alert-banner info mt-5">
        <div>
          ลบหมวดหมู่ที่ยังมีสินค้าผูกอยู่ไม่ได้ — ต้องย้ายสินค้าไปหมวดหมู่อื่นก่อน
          ระบบตรวจซ้ำที่ฝั่ง server ด้วย foreign key แบบ <code className="t-code">RESTRICT</code>
        </div>
      </div>
    </div>
  )
}
