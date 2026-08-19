import { getSessionCookie } from 'better-auth/cookies'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/** หน้าที่เข้าได้โดยไม่ต้องล็อกอิน */
const PUBLIC_PATHS = ['/login', '/register', '/forgot-password', '/reset-password']

/**
 * ด่านแรกของทุกคำขอ — Next.js 16 เปลี่ยนชื่อจาก middleware เป็น proxy
 *
 * - ยังไม่ล็อกอิน + เข้าหน้าในระบบ → เด้งไป /login (จำปลายทางไว้ใน ?callbackUrl)
 * - ล็อกอินแล้ว + เข้าหน้า public → เด้งไป / (ซึ่ง redirect ต่อไป /dashboard)
 *
 * เป็นการตรวจแบบ **optimistic** เท่านั้น: ดูแค่ว่ามี session cookie ติดมาไหม ไม่ได้ยิง DB
 * ตามที่ Next.js แนะนำสำหรับ proxy — การยืนยัน session ของจริงทำที่ layout ของ (app)
 * ด้วย `requireSession()` และที่ต้นทุก Server Action ด้วย `requireUser()`
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl

  // getSessionCookie หาชื่อ cookie ให้เองตาม config ของ Better Auth
  // (รวม prefix `__Secure-` บน production) จึงไม่ต้อง hardcode ชื่อไว้ในนี้
  const sessionCookie = getSessionCookie(request)

  const isPublicPath = PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  )

  if (!sessionCookie && !isPublicPath) {
    const loginUrl = new URL('/login', request.url)
    if (pathname !== '/') loginUrl.searchParams.set('callbackUrl', `${pathname}${search}`)
    return NextResponse.redirect(loginUrl)
  }

  if (sessionCookie && isPublicPath) {
    return NextResponse.redirect(new URL('/', request.url))
  }

  return NextResponse.next()
}

export const config = {
  // ข้าม: api routes, ไฟล์ static ของ Next, favicon และไฟล์ใด ๆ ที่มีนามสกุล (.svg .png .txt …)
  matcher: ['/((?!api|_next/static|_next/image|favicon\\.ico|.*\\.[^/]*$).*)'],
}
