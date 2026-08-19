---
description: สร้าง React component ใหม่ตาม convention ของ JAY POS (design tokens + ไม่ใส่ semicolon)
argument-hint: <ชื่อ component> [server|client] [คำอธิบายสั้น ๆ]
allowed-tools: Read, Write, Edit, Glob, Grep
---

สร้าง component ใหม่ตามคำขอ: **$ARGUMENTS**

## ขั้นตอน

1. อ่าน `components/icons.tsx` และ component ที่ใกล้เคียงที่สุดใน `components/` เพื่อจับ pattern ที่ใช้อยู่จริง
2. ตัดสินใจตำแหน่งไฟล์ตามโดเมน — `components/<domain>/<kebab-name>.tsx`
   (โดเมนที่มีอยู่: `layout/`, `products/`, `stock/`, `settings/`, `auth/`, `ui/` = shadcn อย่าแก้มือ)
3. เขียนไฟล์ตามกติกาโปรเจกต์:
   - **ห้ามใส่ semicolon** ในทุกไฟล์ TypeScript/JavaScript
   - เป็น Server Component โดยดีฟอลต์ — ใส่ `'use client'` เฉพาะเมื่อต้องใช้ state/effect/event handler
   - ใช้ class จาก design system ใน `app/globals.css` (`.card-ui`, `.btn`, `.input`, `.chip`, `.field`, `.t-h1` …)
     ก่อนจะเขียน Tailwind utility เอง และใช้ CSS variable (`var(--teal-600)`) แทน hex ดิบเสมอ
   - ไอคอนดึงจาก `@/components/icons` — ถ้าไม่มีที่ต้องการ ให้เพิ่ม export ใหม่ในไฟล์นั้นด้วย path แบบ Hugeicons Stroke Rounded
   - props type ประกาศเป็น `type Props = { … }` เหนือ component
   - ข้อความที่ผู้ใช้เห็นเป็นภาษาไทยทั้งหมด
4. ถ้า component ต้องเรียก Server Action ให้ใช้ pattern เดิม: เรียก action → เช็ค `result.ok` →
   `toast.success/error` → `router.refresh()`
5. รัน `npx tsc --noEmit` เพื่อยืนยันว่าไม่มี type error แล้วรายงานไฟล์ที่สร้างพร้อมวิธีนำไปใช้
