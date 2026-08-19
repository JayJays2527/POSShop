---
description: ตรวจสุขภาพโปรเจกต์ก่อน commit — typecheck, lint, build, สถานะ migration และกฎห้าม semicolon
allowed-tools: Bash, Read, Grep, Edit
---

รันชุดตรวจสุขภาพโปรเจกต์แล้วรายงานผลเป็นตารางสรุป

## รันตามลำดับ

1. `npx tsc --noEmit` — type error
2. `pnpm lint` — ESLint
3. `npx prisma validate` และ `npx prisma migrate status` — schema กับ migration ตรงกันหรือไม่
4. `pnpm build` — production build ผ่านไหม
5. ตรวจกฎห้าม semicolon (ข้ามโค้ดที่ generate อัตโนมัติ):
   ```bash
   grep -rn ";$" --include="*.ts" --include="*.tsx" app lib components proxy.ts prisma/seed.ts prisma.config.ts | grep -v "&[a-z]*;$"
   ```
   ต้องไม่พบผลลัพธ์ — ถ้าพบให้แก้ให้หมดแล้วรายงานว่าแก้ไฟล์ไหนบ้าง

## รายงาน

สรุปเป็นตาราง ✅/❌ ต่อรายการ ถ้ามี ❌ ให้ระบุไฟล์:บรรทัด และเสนอวิธีแก้ที่เจาะจง
อย่าแก้ไขอะไรนอกจากกรณี semicolon ในข้อ 5 เว้นแต่ผู้ใช้สั่ง
