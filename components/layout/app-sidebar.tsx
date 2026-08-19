'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { initialOf } from '@/lib/format'
import {
  IconBox,
  IconCart,
  IconChart,
  IconChevronRight,
  IconDrawer,
  IconFolder,
  IconHome,
  IconReceipt,
  IconSettings,
  IconStockIn,
  IconStockOut,
  IconUsers,
} from '@/components/icons'

type NavItem = {
  href: string
  label: string
  icon: (props: { className?: string }) => React.ReactElement
  badge?: number
  /** ไฮไลต์เฉพาะเมื่อ path ตรงเป๊ะ — ใช้กับเมนูแม่ที่มีเมนูลูก เช่น /pos กับ /pos/history */
  exact?: boolean
}

type NavGroup = { label: string; items: NavItem[] }

type Props = {
  user: { name: string; email: string }
  lowStockCount: number
}

export function AppSidebar({ user, lowStockCount }: Props) {
  const pathname = usePathname()

  const groups: NavGroup[] = [
    {
      label: 'ขาย',
      items: [
        { href: '/pos', label: 'ขายหน้าร้าน', icon: IconCart, exact: true },
        { href: '/pos/history', label: 'ประวัติการขาย', icon: IconReceipt },
        { href: '/pos/closing', label: 'ปิดยอดประจำวัน', icon: IconDrawer },
      ],
    },
    {
      label: 'คลังสินค้า',
      items: [
        { href: '/dashboard', label: 'แดชบอร์ด', icon: IconHome },
        { href: '/products', label: 'สินค้า', icon: IconBox, badge: lowStockCount },
        { href: '/categories', label: 'หมวดหมู่สินค้า', icon: IconFolder },
        { href: '/stock-in', label: 'รับเข้าสินค้า', icon: IconStockIn },
        { href: '/stock-out', label: 'เบิกจ่ายสินค้า', icon: IconStockOut },
      ],
    },
    {
      label: 'ระบบ',
      items: [
        { href: '/reports', label: 'รายงาน', icon: IconChart },
        { href: '/users', label: 'ผู้ใช้งาน', icon: IconUsers },
        { href: '/settings', label: 'ตั้งค่า', icon: IconSettings },
      ],
    },
  ]



  return (
    <aside className="sidebar">
      <Link href="/dashboard" className="sidebar-brand">
        <div className="logo-mark">
          <IconHome className="icon icon-sm" />
        </div>
        <div>
          <div className="logo-word">JAY POS</div>
          <div className="logo-sub">RETAIL</div>
        </div>
      </Link>

      {groups.map((group) => (
        <div key={group.label}>
          <div className="nav-group-label">{group.label}</div>
          {group.items.map((item) => {
            const Icon = item.icon
            const isActive = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-item${isActive ? ' active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon className="icon" />
                {item.label}
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="nav-badge" title={`สินค้าใกล้หมด ${item.badge} รายการ`}>
                    {item.badge}
                  </span>
                )}
              </Link>
            )
          })}
        </div>
      ))}

      <div className="sidebar-foot">
        <Link href="/settings" className="sidebar-user" title="ตั้งค่าบัญชี">
          <div className="avatar">{initialOf(user.name)}</div>
          <div className="min-w-0">
            <div className="u-name truncate">{user.name}</div>
            <div className="u-role truncate">{user.email}</div>
          </div>
          <IconChevronRight className="icon icon-sm ml-auto shrink-0 text-[#7FA6A5]" />
        </Link>
      </div>
    </aside>
  )
}
