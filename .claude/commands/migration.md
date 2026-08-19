---
description: แก้ Prisma schema แล้วสร้าง migration ใหม่อย่างปลอดภัย (Prisma 7 + shadow database)
argument-hint: <ชื่อ migration> [สิ่งที่ต้องการเปลี่ยนใน schema]
allowed-tools: Read, Write, Edit, Bash
---

สร้าง migration: **$ARGUMENTS**

## ขั้นตอน

1. อ่าน `prisma/schema.prisma` และ `prisma.config.ts` ก่อนแก้ไขเสมอ
2. แก้ schema ตามที่ขอ โดยรักษา convention เดิม:
   - `@@map("snake_case")` ทุก model และ `@map` เมื่อชื่อคอลัมน์ต่างจากฟิลด์
   - `id String @id @default(cuid())` สำหรับตารางของเรา (ตาราง Better Auth ใช้ `String @id` เปล่า ๆ)
   - เงินใช้ `Decimal @db.Decimal(12, 2)` — อย่าใช้ Float
   - ใส่ `@@index` ให้คอลัมน์ที่ใช้กรอง/เรียงบ่อย
3. รัน `npx prisma format` แล้ว `npx prisma validate`
4. สร้าง migration:
   ```bash
   npx prisma migrate dev --name <ชื่อ>
   ```
   ถ้าคำสั่งล้มเพราะ environment เป็น non-interactive (มักเกิดตอนมี warning เรื่อง unique/data loss)
   ให้ใช้ทางเลี่ยงนี้แทน — สร้าง SQL ด้วย diff แล้ว deploy:
   ```bash
   npx prisma migrate diff --from-migrations prisma/migrations --to-schema prisma/schema.prisma --script -o <ไฟล์ชั่วคราว>
   mkdir -p prisma/migrations/<timestamp>_<ชื่อ>
   cp <ไฟล์ชั่วคราว> prisma/migrations/<timestamp>_<ชื่อ>/migration.sql
   npx prisma migrate deploy
   ```
   **อ่าน SQL ที่ได้ก่อน apply เสมอ** ถ้ามีคำสั่ง DROP ให้หยุดแล้วถามผู้ใช้ก่อน
5. `npx prisma generate` แล้ว **รีสตาร์ต dev server** (client ที่ generate ใหม่ไม่ถูก pick up โดยอัตโนมัติ
   และเคยทำให้ write หายเงียบ ๆ มาแล้ว)
6. อัปเดต `prisma/seed.ts` ถ้าจำเป็น แล้วรัน `pnpm db:seed`
7. รายงานสรุป: ไฟล์ migration ที่สร้าง, SQL ที่รัน, และผล `npx prisma migrate status`

## ห้าม

- ห้ามรัน `prisma migrate reset`, `prisma db push --force-reset` หรือคำสั่งที่ลบข้อมูล โดยไม่ได้รับอนุญาตชัดเจนจากผู้ใช้ก่อน
