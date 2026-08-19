---
description: generate ชุด CRUD ครบวง (Zod schema + Server Actions + query + หน้า list + dialog) สำหรับโมเดลใหม่
argument-hint: <ชื่อโมเดล Prisma> [ฟิลด์ที่ต้องการ]
allowed-tools: Read, Write, Edit, Glob, Grep, Bash
---

Generate ชุด CRUD สำหรับ: **$ARGUMENTS**

ใช้โมดูล Product ที่มีอยู่แล้วเป็นแม่แบบ — อ่านไฟล์เหล่านี้ก่อนเริ่มเสมอ เพื่อคัดลอก pattern ให้ตรงกัน:

- `lib/validations/product.ts` — Zod schema (แปลง string จาก FormData เป็น number, ข้อความ error ภาษาไทย)
- `lib/actions/products.ts` — Server Actions (`requireUser()` ต้นทาง → `safeParse` → เขียน DB → `revalidatePath` → คืน `ActionResult`)
- `lib/actions/types.ts` — รูปแบบ `ActionResult` + `zodToFieldErrors`
- `lib/queries.ts` — ฟังก์ชันอ่านข้อมูล (`import 'server-only'`, แปลง Decimal ด้วย `toNumber`)
- `app/(app)/products/page.tsx` — หน้า list + tabs + toolbar
- `components/products/product-dialog.tsx` — dialog เพิ่ม/แก้ไข
- `components/products/delete-product-button.tsx` — ปุ่มลบพร้อม AlertDialog ยืนยัน

## สิ่งที่ต้องส่งมอบ

1. เพิ่ม model ลง `prisma/schema.prisma` (ถ้ายังไม่มี) แล้วเสนอคำสั่ง migration ให้ผู้ใช้รันเอง — **อย่ารัน migrate เอง**
2. `lib/validations/<name>.ts`
3. `lib/actions/<name>.ts` — create / update / delete ครบ พร้อม `requireUser()` ต้นทุก action
4. ฟังก์ชัน list/count ใน `lib/queries.ts`
5. หน้า `app/(app)/<route>/page.tsx` + dialog และปุ่มลบใน `components/<domain>/`
6. เพิ่มเมนูใน `components/layout/app-sidebar.tsx` ถ้าเป็นหน้าใหม่

## กติกาที่ห้ามพลาด

- **ห้ามใส่ semicolon** ในไฟล์ TypeScript/JavaScript
- ทุกการเขียนที่แตะสต็อกต้องอยู่ใน `prisma.$transaction` เดียวกัน
- ข้อความทั้งหมดที่ผู้ใช้เห็นเป็นภาษาไทย
- ปิดท้ายด้วย `npx tsc --noEmit` และรายงานผล
