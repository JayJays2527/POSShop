import type { Metadata } from 'next'
import { listProducts, listRecentTransactions } from '@/lib/queries'
import { StockForm } from '@/components/stock/stock-form'
import { RecentTransactionsPanel } from '@/components/stock/recent-transactions-panel'
import { IconStockOut } from '@/components/icons'

export const metadata: Metadata = { title: 'เบิกจ่ายสินค้า' }

export default async function StockOutPage(props: PageProps<'/stock-out'>) {
  const searchParams = await props.searchParams
  const initialProductId =
    typeof searchParams.productId === 'string' ? searchParams.productId : undefined

  const [products, recent] = await Promise.all([
    listProducts(),
    listRecentTransactions(8, 'OUT'),
  ])

  return (
    <div className="content">
      <div className="page-head">
        <div>
          <div className="breadcrumb">
            <IconStockOut className="icon icon-sm" />
            <span>สต็อกสินค้า</span>
          </div>
          <h1 className="t-h1 m-0">เบิกจ่ายสินค้า (Stock Out)</h1>
        </div>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[1.3fr_1fr]">
        <StockForm mode="out" products={products} initialProductId={initialProductId} />
        <RecentTransactionsPanel
          title="ประวัติเบิกจ่ายล่าสุด"
          transactions={recent}
          emptyLabel="ยังไม่มีประวัติการเบิกจ่าย"
        />
      </div>
    </div>
  )
}
