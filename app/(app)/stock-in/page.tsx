import type { Metadata } from 'next'
import { listProducts, listRecentTransactions } from '@/lib/queries'
import { StockForm } from '@/components/stock/stock-form'
import { RecentTransactionsPanel } from '@/components/stock/recent-transactions-panel'
import { IconStockIn } from '@/components/icons'

export const metadata: Metadata = { title: 'รับเข้าสินค้า' }

export default async function StockInPage(props: PageProps<'/stock-in'>) {
  const searchParams = await props.searchParams
  const initialProductId =
    typeof searchParams.productId === 'string' ? searchParams.productId : undefined

  const [products, recent] = await Promise.all([
    listProducts(),
    listRecentTransactions(8, 'IN'),
  ])

  return (
    <div className="content">
      <div className="page-head">
        <div>
          <div className="breadcrumb">
            <IconStockIn className="icon icon-sm" />
            <span>สต็อกสินค้า</span>
          </div>
          <h1 className="t-h1 m-0">รับเข้าสินค้า (Stock In)</h1>
        </div>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[1.3fr_1fr]">
        <StockForm mode="in" products={products} initialProductId={initialProductId} />
        <RecentTransactionsPanel
          title="ประวัติรับเข้าล่าสุด"
          transactions={recent}
          emptyLabel="ยังไม่มีประวัติการรับเข้า"
        />
      </div>
    </div>
  )
}
