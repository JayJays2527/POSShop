import type { Metadata } from 'next'
import { listCategoryOptions, listProducts } from '@/lib/queries'
import { PosTerminal } from '@/components/pos/pos-terminal'

export const metadata: Metadata = { title: 'ขายหน้าร้าน' }

export default async function PosPage() {
  const [products, categories] = await Promise.all([listProducts(), listCategoryOptions()])

  return (
    <div className="content">
      <PosTerminal products={products} categories={categories} />
    </div>
  )
}
