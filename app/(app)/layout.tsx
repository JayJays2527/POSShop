import { AppSidebar } from '@/components/layout/app-sidebar'
import { Topbar } from '@/components/layout/topbar'
import { getLowStockCount } from '@/lib/queries'
import { requireSession } from '@/lib/session'

export default async function AppLayout({ children }: LayoutProps<'/'>) {
  const session = await requireSession()
  const lowStockCount = await getLowStockCount()

  return (
    <div className="app-shell">
      <AppSidebar user={session.user} lowStockCount={lowStockCount} />
      <main className="main">
        <Topbar user={session.user} lowStockCount={lowStockCount} />
        {children}
      </main>
    </div>
  )
}
