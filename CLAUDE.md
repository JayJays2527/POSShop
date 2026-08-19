@AGENTS.md

# JAY POS (StockApp) — สมองของโปรเจกต์

ระบบคลังสินค้าเบิกจ่าย + ขายหน้าร้าน (Inventory + POS)
**สัญญาอ้างอิงหลักคือ `Docs/spec.md`** — ทุกฟีเจอร์ ทุกกติกาธุรกิจ และ checklist ของแต่ละ Phase อยู่ในไฟล์นั้น
ทำงานเสร็จข้อไหนให้ติ๊ก checkbox ใน spec ด้วย

## ⏸️ งานที่ถูกกั้นไว้ — ห้ามเริ่มเอง

- **ต่อ mail provider จริงใน `sendMail()` ที่ `lib/auth.ts`** — ผู้ใช้สั่งไว้ว่า **รอแจ้งก่อนว่าต่อ server และ
  ระบบอีเมลเรียบร้อยแล้ว** จึงเริ่มทำได้ (อยู่ใน `Docs/spec.md` §8 Phase 5) ระหว่างนี้ `sendMail()` ตั้งใจให้
  log ลง console ตอน dev และ throw บน production — **นี่คือพฤติกรรมที่ถูกต้อง ไม่ใช่บั๊ก อย่า "แก้" ให้**
- **Role-Based Permission** — นอกขอบเขต v1 ดูหัวข้อ "สถานะการพัฒนา" ท้ายไฟล์นี้

## กติกาที่ห้ามละเมิด

1. **ห้ามใส่ semicolon** ในไฟล์ TypeScript/JavaScript ทุกไฟล์ (ยกเว้นโค้ดที่ generate เอง เช่น `generated/prisma/**`,
   `next-env.d.ts`) — ตรวจด้วย `/check`
2. **ทุกการเปลี่ยนยอดสต็อกต้องผ่าน `StockTransaction`** และเขียนใน `prisma.$transaction` เดียวกันกับการอัปเดต
   `product.quantity` เสมอ ห้ามแก้ `quantity` ตรง ๆ จากที่อื่น (รวมถึงฟอร์มแก้ไขสินค้า)
3. **`StockTransaction` เป็น ledger แบบ append-only** — ไม่ลบ ไม่แก้ย้อนหลัง ถ้าต้องกลับรายการให้สร้างรายการชดเชยใหม่
4. **กันเบิก/ขายเกินสต็อกด้วย `updateMany` + `where: { quantity: { gte: n } }`** ไม่ใช่แค่ `if` ก่อนหน้า —
   เป็นด่านที่กัน race condition จริงตอนมีคำขอพร้อมกัน (ทดสอบแล้ว: ยิงพร้อมกัน 10 คำขอจากสต็อก 8 → ผ่าน 4 ยอดไม่ติดลบ)
5. **ทุก Server Action ที่แตะข้อมูลต้องเรียก `requireUser()` เป็นบรรทัดแรก** — ห้ามพึ่ง UI ที่ซ่อนปุ่มอย่างเดียว
   เพราะ Server Action ถูกเรียกตรงได้
6. **ข้อความที่ผู้ใช้เห็นเป็นภาษาไทยทั้งหมด** รวมถึงข้อความ validation และ error

## คำสั่งที่ใช้บ่อย

| คำสั่ง | ทำอะไร |
|---|---|
| `pnpm dev` | dev server (http://localhost:3000) |
| `pnpm build` | production build — ใช้ตรวจก่อน commit |
| `pnpm lint` | ESLint (flat config; Next.js 16 ไม่มี `next lint` แล้ว) |
| `npx tsc --noEmit` | typecheck (ถ้าฟ้อง `LayoutProps`/`PageProps` ไม่รู้จัก ให้รัน `npx next typegen` ก่อน) |
| `pnpm db:migrate` | `prisma migrate dev` |
| `pnpm db:seed` | seed ข้อมูลตัวอย่าง SKU-1001…SKU-1007 |
| `pnpm db:studio` | Prisma Studio ดู/แก้ข้อมูล |
| `pnpm db:generate` | generate Prisma Client (ต้อง **รีสตาร์ต dev server** หลังรันเสมอ) |

Slash commands ของโปรเจกต์ (อยู่ใน `.claude/commands/`):
`/create-crud` generate CRUD ครบวง · `/add-feature` วิเคราะห์ผลกระทบ+เสนอ plan ก่อนลงมือ ·
`/review-code` รีวิวตาม convention · `/component` สร้าง component · `/migration` แก้ schema + migration ·
`/check` ตรวจสุขภาพก่อน commit · `/crud` (รุ่นเก่าของ `/create-crud`)

Sub-agents (อยู่ใน `.claude/agents/`) — เรียกผ่าน Task/subagent ไม่ใช่ slash command:
`code-reviewer` (อ่านอย่างเดียว) · `test-writer` (เขียนเทสได้) · `security-auditor` (อ่านอย่างเดียว)

## การทดสอบ

| คำสั่ง | ทำอะไร |
|---|---|
| `pnpm test` | Vitest — integration test ยิงลง PostgreSQL จริง (`posdb_test` แยกจาก dev) |
| `pnpm test:watch` | โหมด watch |

Server Action ทดสอบได้โดย mock `next/cache` + `@/lib/session` แล้ว `await import()` action ตัวจริง —
ดูแม่แบบที่ `tests/stock-out.test.ts` (`'use server'` เป็นแค่ string literal เมื่อรันใน vitest)

## โครงสร้างโปรเจกต์

```
app/
  (auth)/            login · register · forgot-password · reset-password  — ใช้ .auth-shell
  (app)/             layout เช็ค session + sidebar/topbar ครอบทุกหน้าในระบบ
    dashboard/ products/ categories/ stock-in/ stock-out/ reports/ users/ settings/
    pos/ pos/history/ pos/closing/
  api/auth/[...all]/ Better Auth handler
  globals.css        ⬅ design system ทั้งหมด (tokens + component classes)
components/
  icons.tsx          ไอคอน Hugeicons Stroke Rounded ทั้งชุด — เพิ่มที่นี่ที่เดียว
  ui/                shadcn/ui — อย่าแก้มือ ใช้ `pnpm dlx shadcn@latest add <ชื่อ>`
  layout/ products/ categories/ pos/ stock/ settings/ auth/
lib/
  prisma.ts          PrismaClient singleton (Prisma 7 + driver adapter @prisma/adapter-pg)
  auth.ts            Better Auth server · auth-client.ts ฝั่ง client
  session.ts         getSession / requireSession (page guard) / requireUser (action guard)
  queries.ts         ฟังก์ชันอ่านข้อมูลทั้งหมด — `import 'server-only'`
  actions/           Server Actions · validations/ Zod schema · format.ts จัดรูปแบบ ฿/วันที่ไทย
prisma/              schema.prisma · migrations/ · seed.ts
proxy.ts             guard ชั้นแรก (Next.js 16 เปลี่ยนชื่อจาก middleware → proxy)
Design/              ต้นฉบับ HTML ดีไซน์ + tokens.css — อ้างอิงก่อนทำ UI ใหม่ทุกครั้ง
```

## Design system

`app/globals.css` พอร์ต `Design/tokens.css` มาแบบ 1:1 — **ใช้ class ที่มีอยู่ก่อนเขียน Tailwind utility เอง**

- โครงหน้า: `.app-shell` `.sidebar` `.topbar` `.content` `.page-head` `.breadcrumb` `.row`
- กล่อง: `.card-ui` (ชื่อนี้ ไม่ใช่ `.card` เพราะเลี่ยงชนกับ shadcn) `.card-pad` `.stat-tile` `.panel-head` `.datatable-wrap`
- ฟอร์ม: `.field` `.field-grid` `.input` `.select` `.field-hint.error` `.checkbox-row`
- ปุ่ม: `.btn` + `.btn-primary|ghost|subtle|gold|danger|danger-solid` + `.btn-sm|lg|icon|block`
- สถานะ: `.chip.chip-success|warning|danger|neutral|info|teal` (ต้องมี `<span className="dot" />` ข้างใน)
- ตัวอักษร: `.t-h1` `.t-h2` `.t-h3` `.t-body` `.t-small` `.t-caption` `.t-eyebrow` · ตัวเลขใส่ `.num` ให้เรียงหลักตรงกัน
- แจ้งเตือน: `.alert-banner.danger|info|warning`

สี **ใช้ CSS variable เสมอ** (`var(--teal-600)`, `var(--ink)`, `var(--line)`) ห้ามใส่ hex ดิบ
แบรนด์: teal `#01787B` · ฟอนต์ Inter + Anuphan (ไทย) + JetBrains Mono

## Pattern ที่ใช้ทั้งโปรเจกต์

**Server Action** — คืน `ActionResult` เสมอ ไม่ throw ให้ผู้ใช้เห็น:

```ts
export async function doThing(formData: FormData): Promise<ActionResult> {
  try {
    await requireUser()
  } catch {
    return { ok: false, error: 'กรุณาเข้าสู่ระบบก่อนทำรายการ' }
  }

  const parsed = schema.safeParse({ /* … */ })
  if (!parsed.success) {
    return { ok: false, error: firstIssueMessage(parsed.error), fieldErrors: zodToFieldErrors(parsed.error) }
  }

  // … เขียน DB …
  revalidatePath('/…')
  return { ok: true, message: 'บันทึกเรียบร้อยแล้ว' }
}
```

**ฝั่ง client** — `const result = await action(formData)` → เช็ค `result.ok` → `toast.success/error(...)` →
`router.refresh()` และเก็บ `result.fieldErrors` ลง state เพื่อแสดงใต้ช่องกรอก

**Decimal** — Prisma คืนค่าเป็น object แปลงด้วย `toNumber()` จาก `lib/format.ts` ก่อนส่งเข้า Client Component เสมอ
ตอนเขียนลง DB ส่งเป็น string ผ่าน `value.toFixed(2)`

## กับดักที่เคยเจอมาแล้ว

- **หลัง `prisma generate` ต้องรีสตาร์ต dev server** ไม่งั้น Turbopack ใช้ module graph เก่า แล้วการเขียน DB
  "สำเร็จ" (HTTP 200) โดยไม่มีแถวถูกบันทึกจริง
- **Better Auth 1.7 มีฟิลด์ `account.issuer`** (`String`, required, unique ร่วมกับ `accountId`) ที่ `@better-auth/cli generate`
  รุ่นเก่ายัง generate ไม่ครบ — ถ้าเพิ่ม plugin แล้ว schema เพี้ยน ให้เทียบกับ
  `node_modules/.pnpm/@better-auth+core@*/node_modules/@better-auth/core/dist/db/get-tables.mjs` เป็นแหล่งจริง
- **`prisma migrate dev` ล้มเมื่อ non-interactive** ถ้ามี warning (เช่น เพิ่ม unique constraint) — ใช้ทางเลี่ยงใน `/migration`
- **Client Component ที่ใช้ `useSearchParams()` ต้องมี `<Suspense>` ครอบ** ถ้าหน้านั้นถูก prerender แบบ static
  (หน้า auth ทั้งหมดเข้าข่าย) ไม่งั้น `pnpm build` จะพัง
- **Next.js 16** `params`/`searchParams`/`cookies()`/`headers()` เป็น Promise ต้อง `await` ทุกครั้ง

## สถานะการพัฒนา

**Phase 1 (Foundation) · Phase 2 (Core Features) · Phase 2.5 (POS Module) ปิดครบแล้ว**
ดูรายละเอียดและขั้นถัดไปที่ [`Docs/spec.md` §8 แผนการพัฒนา](Docs/spec.md) — F1–F9 ติ๊กครบทุกข้อ

ยังไม่ทำ (ตามลำดับใน spec): **Phase 3** sub-agents/MCP/hooks · **Phase 4** Docker + CI · **Phase 5** production

**ระบบสิทธิ์ตามบทบาท (Role-Based Permission) อยู่นอกขอบเขต v1 แล้ว** — เดิมคือ Phase 2.6 ปัจจุบันยกไปเป็น
"Phase ถัดไป (ยังไม่กำหนดวัน)" ท้าย §8 ของ spec ห้ามเริ่มทำจนกว่า Phase 1–5 จะปิดครบและมีการอนุมัติขอบเขตใหม่
(ดู [`Docs/spec.md` §7 Out of Scope](Docs/spec.md))

ผลจากสิ่งที่ยังไม่ทำซึ่งเห็นได้ในโค้ดตอนนี้:

- หน้า `/users` แสดงคอลัมน์บทบาทเป็น "ยังไม่กำหนดสิทธิ์" ทุกแถว เพราะยังไม่มีตาราง `Role` (และจะไม่มีใน v1)
- `requireUser()` เช็คแค่ว่าล็อกอินอยู่ — v1 ตั้งใจให้เป็นแบบนี้ ไม่ต้องต่อยอดเป็น `requirePermission()`
- ยังไม่มี automated test suite (Phase 3) — การตรวจ acceptance ทำด้วยสคริปต์ชั่วคราวที่ยิง Server Action จริง
  ผ่าน HTTP แล้วยืนยันผลจาก DB (ดูหัวข้อถัดไป)

## วิธีทดสอบ Server Action จริงโดยไม่ต้องเปิด browser

ใช้ตอนต้องยืนยันกติกาธุรกิจก่อนติ๊ก checkbox ใน spec — ยิง action ตัวจริงผ่าน HTTP ไม่ใช่จำลอง logic

1. `pnpm build` แล้ว `pnpm start`
2. หา action id จาก build: 
   ```bash
   grep -rhoE '\("(40[0-9a-f]{38,})",[a-z]\.callServer,void 0,[a-z]\.findSourceMapURL,"[A-Za-z]+"\)' \
     .next/server/chunks/ssr/*.js | sed -E 's/\("([0-9a-f]+)".*,"([A-Za-z]+)"\)/\2 = \1/' | sort -u
   ```
3. ล็อกอินผ่าน `/api/auth/sign-in/email` เก็บ cookie
4. เรียก action:
   - **รับ object/string** → `POST <หน้าที่ action นั้นถูกใช้>` + header `Next-Action: <id>` +
     body JSON `[arg1, arg2]` → **อ่านค่า `ActionResult` กลับมาได้ตรง ๆ** จาก flight stream
   - **รับ `FormData`** → ใช้ progressive-enhancement form: `POST` multipart ที่มี field
     `$ACTION_ID_<id>` (ค่าว่าง) + field ของฟอร์มตรง ๆ **ไม่ต้องใส่ header `Next-Action`**
     วิธีนี้คืน HTML ไม่ใช่ ActionResult → **ให้ยืนยันผลจาก DB แทน** (ซึ่งเข้มกว่าอ่านค่า return อยู่แล้ว)
     > ⚠️ อย่าเสียเวลาเดา wire format ของ React (`0=["$K1"]`, `1_id=…`) — ลองแล้วได้ FormData ว่างเปล่า
