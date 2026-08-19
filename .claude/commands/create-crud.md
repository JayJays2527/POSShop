---
description: generate ชุด CRUD ครบวง (Zod + Server Actions + query + หน้า list + dialog) จากชื่อ Prisma model
argument-hint: <ชื่อ Prisma model เช่น Supplier>
allowed-tools: Read, Write, Edit, Glob, Grep, Bash
---

สร้างชุด CRUD สำหรับ Prisma model: **$ARGUMENTS**

## ขั้นที่ 0 — อ่านก่อนเขียนโค้ดเสมอ (ห้ามข้าม)

1. `prisma/schema.prisma` — หา model `$ARGUMENTS` แล้วจดไว้ว่า:
   - ฟิลด์ทั้งหมด + ชนิด + ตัวไหน optional / unique / มี `@default`
   - relation ทั้งหมด และ `onDelete` ของแต่ละอัน
   - **มีฟิลด์ `deletedAt DateTime?` หรือไม่** → ตัวนี้ตัดสินว่าจะทำ soft delete หรือ hard delete
   - ค่า `@@map` (ชื่อตารางจริงใน DB)
2. `CLAUDE.md` — กติกาที่ห้ามละเมิด, design system, pattern ของ Server Action
3. **โมดูลตัวอย่างที่ทำเสร็จแล้ว ใช้เป็นแม่แบบ** — คัดลอก pattern จากไฟล์เหล่านี้ให้ตรงกัน:
   - `lib/validations/category.ts` · `lib/actions/categories.ts` — โมดูลเล็ก อ่านง่าย เริ่มจากอันนี้
   - `lib/validations/product.ts` · `lib/actions/products.ts` — เคสที่ซับซ้อนกว่า (auto-gen รหัส, unique, ตรวจก่อนลบ)
   - `lib/actions/types.ts` — `ActionResult`, `zodToFieldErrors`, `firstIssueMessage`
   - `lib/queries.ts` — ฟังก์ชันอ่านข้อมูล
   - `app/(app)/categories/page.tsx` — หน้า list
   - `components/categories/category-dialog.tsx` · `delete-category-button.tsx` — ฟอร์ม dialog + ปุ่มลบ

ถ้าไม่พบ model `$ARGUMENTS` ใน schema → **หยุด** แล้วบอกผู้ใช้ว่ามี model อะไรให้เลือกบ้าง อย่าเดาชื่อ

## ⚠️ ตำแหน่งไฟล์ — ใช้ของโปรเจกต์นี้ ไม่ใช่ค่าเริ่มต้นของ template อื่น

โครงสร้างที่พบบ่อยใน tutorial ต่างจากโปรเจกต์นี้ ให้ยึดคอลัมน์ขวาเสมอ:

| ที่มักเห็นใน template อื่น | **ของโปรเจกต์นี้ (ใช้อันนี้)** |
|---|---|
| `app/actions/<model>.ts` | **`lib/actions/<plural>.ts`** |
| `lib/types.ts` | **`lib/actions/types.ts`** |
| `lib/validations.ts` (ไฟล์เดียว) | **`lib/validations/<model>.ts`** (โฟลเดอร์ แยกไฟล์ต่อโมดูล) |
| `app/<model>/page.tsx` | **`app/(app)/<plural>/page.tsx`** (อยู่ใน route group `(app)`) |
| `<AppShell>` ครอบเอง | **ไม่ต้องครอบ** — `app/(app)/layout.tsx` ใส่ sidebar + topbar + `requireSession()` ให้แล้ว |
| `lib/queries.ts` | เหมือนกัน ✅ |

ตั้งชื่อไฟล์แบบ **kebab-case พหูพจน์** ตามที่โมดูลเดิมใช้ (`categories.ts`, `products.ts`)

## สิ่งที่ต้องส่งมอบ

### 1. `lib/validations/<model>.ts`
Zod schema แยก `create` / `update` / `delete` ข้อความ error เป็นภาษาไทย
ตัวเลขที่มาจาก `<input>` ต้องรับ `string` แล้ว transform เป็น number (ดู `numberFromInput` ใน `product.ts`)

### 2. `lib/actions/<plural>.ts`
```ts
'use server'
```
บรรทัดแรกของไฟล์ — แล้ว export `create<Model>` / `update<Model>` / `delete<Model>` ทุกตัวรับ `FormData`
คืน `Promise<ActionResult>` เสมอ ห้าม throw ให้ผู้ใช้เห็น

โครงของทุก action:
1. `await requireUser()` ใน try/catch → ไม่ผ่านคืน `{ ok: false, error: 'กรุณาเข้าสู่ระบบก่อนทำรายการ' }`
2. `schema.safeParse(...)` → ไม่ผ่านคืน `firstIssueMessage` + `zodToFieldErrors`
3. เขียน DB (ดักรหัส `P2002` = unique ซ้ำ แล้วคืนข้อความบอกว่าฟิลด์ไหนซ้ำ)
4. `revalidatePath(...)` **ทุกเส้นทางที่ข้อมูลนี้ไปโผล่** รวบไว้ในฟังก์ชันเดียว เช่น `revalidate<Model>Views()`
5. คืน `{ ok: true, message: '…' }`

**การลบ — เลือกตามที่เจอในขั้นที่ 0:**
- **model มี `deletedAt`** → soft delete: `update({ data: { deletedAt: new Date() } })` ห้ามใช้ `delete()`
- **model ไม่มี `deletedAt`** → hard delete แต่ต้อง **ตรวจ relation ที่ผูกอยู่ก่อน** แล้วคืน error
  ที่บอกจำนวนจริง (ดู `deleteCategory` ที่บอกว่ามีสินค้าผูกอยู่กี่รายการ) — อย่าปล่อยให้ FK error หลุดไปหาผู้ใช้

> ณ ตอนนี้ยังไม่มี model ไหนใน schema ที่มี `deletedAt` — ถ้า `$ARGUMENTS` ก็ไม่มี ให้ใช้ hard delete + ตรวจ relation

### 3. เพิ่ม read query ใน `lib/queries.ts`
- ไฟล์นี้ขึ้นต้นด้วย `import 'server-only'` อยู่แล้ว — เพิ่มฟังก์ชันต่อท้ายในหมวดที่เหมาะสม
- ประกาศ type ของแถวที่คืน (เช่น `<Model>Row`) และแปลง `Decimal` ด้วย `toNumber()` จาก `lib/format.ts`
  ก่อนส่งออกเสมอ ห้ามส่ง Decimal object เข้า Client Component
- **ถ้า model มี `deletedAt` ให้ใส่ `where: { deletedAt: null }` ในทุก query** รวมถึงตอนนับ (`_count`)
- ถ้าต้องนับ relation ใช้ `_count: { select: { … } }` แล้วแปลงเป็น field ธรรมดาก่อนคืน

### 4. หน้า list `app/(app)/<plural>/page.tsx`
- เป็น **RSC** (ไม่มี `'use client'`) `export default async function`
- `export const metadata: Metadata = { title: '…' }` ชื่อภาษาไทย
- `export const dynamic = 'force-dynamic'` — ใส่ได้ตามที่ผู้ใช้ขอ แต่รู้ไว้ว่าหน้าใน `(app)` เป็น dynamic
  อยู่แล้วเพราะ layout เรียก `requireSession()` ซึ่งอ่าน cookie
- โครงหน้าใช้ class จาก design system: `.content` → `.page-head` (h1 `.t-h1` + คำอธิบาย `.t-body`) →
  เนื้อหาใน `.datatable-wrap` หรือการ์ด `.card-ui`
- ต้องมี **empty state** (`.empty-state`) พร้อมปุ่มเพิ่มรายการแรก

### 5. ฟอร์ม dialog ใน `components/<plural>/`
- `<model>-dialog.tsx` — Client Component ใช้ shadcn `Dialog` ทำงานได้ทั้งโหมดเพิ่มและแก้ไข
  (ไม่ส่ง prop `<model>` = โหมดเพิ่ม) รีเซ็ต state ใน `onOpenChange` **ห้าม setState ใน `useEffect`**
  (ESLint กฎ `react-hooks/set-state-in-effect` จะ error)
- `delete-<model>-button.tsx` — ใช้ shadcn `AlertDialog` ยืนยันก่อนลบ ถ้าลบไม่ได้ให้ disable ปุ่มยืนยัน
  พร้อมอธิบายเหตุผล
- ทั้งคู่ผูก action แบบ: `const result = await action(formData)` → เช็ค `result.ok` →
  `toast.success/error(result.message ?? result.error)` → `router.refresh()` และเก็บ `result.fieldErrors` ลง state
- type ของ event ใช้ `SyntheticEvent<HTMLFormElement>` — **ไม่ใช่ `FormEvent`** (React 19 deprecate แล้ว)

### 6. เพิ่มเมนูใน Sidebar
`components/layout/app-sidebar.tsx` — เพิ่มรายการในกลุ่มที่เหมาะสม พร้อมไอคอนจาก `@/components/icons`
ถ้ายังไม่มีไอคอนที่ต้องการ ให้เพิ่ม export ใหม่ในไฟล์นั้น (path แบบ Hugeicons Stroke Rounded)

## กฎที่ห้ามละเมิด

1. **ห้ามมี semicolon** ในไฟล์ `.ts` / `.tsx` ทุกไฟล์ที่สร้าง
2. **`'use server'` ต้องเป็นบรรทัดแรกของไฟล์ action** และไฟล์นั้น **export ได้เฉพาะ async function** เท่านั้น
   (ประกาศ class/const ที่ไม่ export ได้ปกติ)
3. **`revalidatePath()` หลัง mutation ทุกครั้ง** ครบทุกหน้าที่ข้อมูลไปโผล่ ไม่ใช่แค่หน้าตัวเอง
4. **`requireUser()` เป็นด่านแรกของทุก action ที่แตะข้อมูล** — Server Action ถูกเรียกตรงได้ ห้ามพึ่งการซ่อนปุ่มใน UI
5. **สีใช้ CSS variable เท่านั้น** — `var(--teal-600)` `var(--ink)` `var(--line)` `var(--red-600)`
   **ห้าม hardcode hex** เช่น `#01787B` หรือ `text-teal-600` ของ Tailwind
   ใช้ class จาก design system (`.btn` `.chip` `.field` `.card-ui`) ก่อนเขียน utility เอง
6. **ข้อความที่ผู้ใช้เห็นเป็นภาษาไทยทั้งหมด** รวม validation error และ toast

## ปิดงาน

รันตามลำดับแล้วรายงานผล:

```bash
npx tsc --noEmit
pnpm lint
grep -rn ";$" --include="*.ts" --include="*.tsx" lib app components | grep -v "&[a-z]*;$"
```

ข้อสุดท้ายต้องไม่พบผลลัพธ์ จากนั้นสรุปให้ผู้ใช้ว่า:
- สร้าง/แก้ไฟล์อะไรบ้าง
- เลือก soft หรือ hard delete เพราะอะไร
- ยังต้องรัน migration เพิ่มไหม (**อย่ารัน `prisma migrate` เอง** — เสนอคำสั่งให้ผู้ใช้รัน หรือใช้ `/migration`)
