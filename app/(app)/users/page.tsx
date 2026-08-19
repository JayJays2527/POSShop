import type { Metadata } from 'next'
import { listUsers } from '@/lib/queries'
import { getSession } from '@/lib/session'
import { formatThaiDateTime, initialOf } from '@/lib/format'
import { IconInfo, IconUsers } from '@/components/icons'

export const metadata: Metadata = { title: 'ผู้ใช้งาน' }

const AVATAR_COLORS = [
  'var(--teal-500)',
  'var(--gold-500)',
  'var(--blue-500)',
  'var(--violet-500)',
  'var(--green-500)',
]

export default async function UsersPage() {
  const [users, session] = await Promise.all([listUsers(), getSession()])

  return (
    <div className="content">
      <div className="page-head">
        <div>
          <h1 className="t-h1 mb-1">ผู้ใช้งาน</h1>
          <p className="t-body m-0">
            รายชื่อพนักงานที่มีบัญชีเข้าใช้งานระบบ ทั้งหมด {users.length} คน
          </p>
        </div>
      </div>

      {users.length === 0 ? (
        <div className="card-ui">
          <div className="empty-state">
            <IconUsers className="icon icon-xl" />
            <h3>ยังไม่มีผู้ใช้งานในระบบ</h3>
          </div>
        </div>
      ) : (
        <div className="datatable-wrap">
          <div className="overflow-x-auto">
            <table>
              <thead>
                <tr>
                  <th>ผู้ใช้</th>
                  <th>บทบาท (Role)</th>
                  <th>สมัครเมื่อ</th>
                  <th>เข้าระบบล่าสุด</th>
                  <th>สถานะ</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user, index) => (
                  <tr key={user.id}>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <div
                          className="avatar"
                          style={{ background: AVATAR_COLORS[index % AVATAR_COLORS.length] }}
                        >
                          {initialOf(user.name)}
                        </div>
                        <div>
                          <div className="text-[13px] font-semibold text-[var(--ink)]">
                            {user.name}
                            {user.id === session?.user.id && (
                              <span className="t-caption ml-1.5">(คุณ)</span>
                            )}
                          </div>
                          <div className="text-[11.5px] text-[var(--slate)]">{user.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="role-badge none">ยังไม่กำหนดสิทธิ์</span>
                    </td>
                    <td className="mono">{formatThaiDateTime(user.createdAt)}</td>
                    <td className="mono">
                      {user.lastSeenAt ? formatThaiDateTime(user.lastSeenAt) : '—'}
                    </td>
                    <td>
                      {user.isOnline ? (
                        <span className="chip chip-success">
                          <span className="dot" />
                          ออนไลน์
                        </span>
                      ) : (
                        <span className="chip chip-neutral">
                          <span className="dot" />
                          ออฟไลน์
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="alert-banner info mt-4">
        <IconInfo className="icon" />
        <div>
          ระบบบทบาทและสิทธิ์ (Role-Based Permission) <strong>อยู่นอกขอบเขตเวอร์ชันนี้</strong> —
          ผู้ใช้ทุกคนที่ล็อกอินได้เข้าถึงทุกหน้าและทำได้ทุก action เท่ากัน คอลัมน์บทบาทจึงยังเป็นค่าว่าง
        </div>
      </div>
    </div>
  )
}
