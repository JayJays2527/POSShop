---
description: รีวิวโค้ดตาม convention ของโปรเจกต์ — correctness, convention, error handling, performance, security
argument-hint: @path/to/file.ts [@อีกไฟล์…]
allowed-tools: Read, Glob, Grep, Bash
---

รีวิวไฟล์: **$ARGUMENTS**

> 📖 **คำสั่งนี้อ่านอย่างเดียว ห้ามแก้ไฟล์** — รายงานสิ่งที่เจอ พร้อมโค้ดที่แนะนำ แล้วให้ผู้ใช้ตัดสินใจ
> ถ้าผู้ใช้อยากให้แก้ ให้เขาสั่งในข้อความถัดไป

ถ้า `$ARGUMENTS` ว่าง → รีวิวไฟล์ที่เปลี่ยนล่าสุด (`git diff --name-only` และ `git status --short`)
ถ้าไม่ได้อยู่ใน git repo หรือไม่มีไฟล์เปลี่ยน → ถามผู้ใช้ว่าจะรีวิวไฟล์ไหน อย่าเดา

## ก่อนรีวิว

อ่าน `CLAUDE.md` (กติกา + กับดักที่เคยเจอ) และ `prisma/schema.prisma` (relation, `onDelete`, field ที่มีจริง)
ถ้าไฟล์ที่รีวิวอ้างถึงโมดูลอื่น ให้เปิดอ่านของจริงด้วย — **ห้ามสมมติว่าฟังก์ชันหรือฟิลด์นั้นมีอยู่**

---

## 5 หมวดที่ต้องตรวจ

### 1. Correctness
- ตรรกะทำในสิ่งที่ชื่อฟังก์ชันบอกไว้จริงไหม
- **off-by-one / ขอบเขต**: `>=` vs `>`, ช่วงวันที่ (`gte` ต้นวัน / `lt` วันถัดไป ไม่ใช่ `lte`)
- **ทศนิยมเงิน**: คำนวณแล้ว `toFixed(2)` ก่อนบันทึกไหม · ผลรวมสะสมเพี้ยนจาก float ไหม
- **Decimal ของ Prisma**: แปลงด้วย `toNumber()` จาก `lib/format.ts` ก่อนส่งเข้า Client Component แล้วหรือยัง
  (ส่ง Decimal object ตรง ๆ → serialize พัง)
- **`prisma.$transaction`**: การเขียนหลายตารางที่ต้องสำเร็จ/ล้มพร้อมกัน อยู่ในทรานแซกชันเดียวกันจริงไหม
- **Next.js 16**: `await` ครบไหมกับ `params` / `searchParams` / `cookies()` / `headers()`
- **React**: มี `setState` ใน `useEffect` ไหม (ESLint `react-hooks/set-state-in-effect` จะ error)
  · `useSearchParams()` ในหน้าที่ prerender แบบ static ต้องมี `<Suspense>` ครอบ

### 2. Convention
- **ห้าม semicolon** — ตรวจด้วย:
  ```bash
  grep -n ";$" <ไฟล์> | grep -v "&[a-z]*;$"
  ```
  (`grep -v` กัน false positive จาก HTML entity เช่น `&quot;` ใน JSX)
- **Server Action** ขึ้นต้นไฟล์ด้วย `'use server'` · export เฉพาะ async function ·
  คืน `Promise<ActionResult>` จาก `lib/actions/types.ts` · **ไม่ throw ให้ผู้ใช้เห็น**
- **`requireUser()` เป็นบรรทัดแรก** ของทุก action ที่แตะข้อมูล (อยู่ใน try/catch คืนข้อความไทย)
- **`revalidatePath()` หลัง mutation** — และครบทุกหน้าที่ข้อมูลไปโผล่ ไม่ใช่แค่หน้าตัวเอง
- **soft delete**: ถ้า model ที่ query มีฟิลด์ `deletedAt` ต้องมี `where: { deletedAt: null }`
  ในทุก query รวมถึง `_count`
  > ⓘ ตอนนี้ยังไม่มี model ไหนใน `schema.prisma` ที่มี `deletedAt` — ถ้าเจอโค้ดกรอง `deletedAt`
  > ให้ทักว่าอาจอ้างฟิลด์ที่ไม่มีจริง และถ้าเพิ่ม field นี้ทีหลังต้องกลับมาไล่แก้ทุก query
- **TypeScript strict**: มี `any` / `@ts-ignore` / `!` non-null assertion ที่เสี่ยงไหม
- **design token**: มี hex ดิบ (`#01787B`) หรือ Tailwind color (`text-teal-600`, `bg-red-500`) ไหม
  ต้องใช้ `var(--teal-600)` หรือ class จาก design system เท่านั้น — ตรวจด้วย:
  ```bash
  grep -nE "#[0-9a-fA-F]{6}|(text|bg|border)-(teal|red|green|blue|amber|violet)-[0-9]{3}" <ไฟล์>
  ```
- **ข้อความที่ผู้ใช้เห็นเป็นภาษาไทย** รวม validation error และ toast

### 3. Error Handling
- error ที่ตั้งใจให้ผู้ใช้เห็น **แยกจาก error ระบบ** ไหม (โปรเจกต์นี้ใช้ custom Error class เช่น `StockError`,
  `SaleError` แล้ว `catch` เช็ค `instanceof` — error อื่น `throw` ต่อให้ Next.js จัดการ)
- **`catch {}` เปล่า ๆ ที่กลืน error** — เป็นปัญหาเสมอ ยกเว้นตั้งใจและมีคอมเมนต์กำกับ
- Prisma error code จับครบไหม: `P2002` (unique ซ้ำ), `P2003` (FK), `P2025` (ไม่พบแถว)
  → ต้องคืนข้อความไทยที่บอกสาเหตุจริง ไม่ปล่อยข้อความดิบของ Prisma ให้ผู้ใช้เห็น
- ฝั่ง client: เช็ค `result.ok` ก่อนใช้ `result.data` ไหม · reset สถานะ `pending` ในทุกทางออกไหม
- **ข้อความ error บอกทางแก้** ไม่ใช่แค่บอกว่าพัง (เช่น "ลบไม่ได้ มีสินค้าผูกอยู่ 12 รายการ — ย้ายออกก่อน")

### 4. Performance
- **N+1 query** — `await` ใน loop ที่ query ทีละแถว ทั้งที่รวบเป็น `findMany({ where: { id: { in: [...] } } })` ได้
- query ที่ดึงมาทั้งตารางแล้วมา `filter()` ใน JS ทั้งที่กรองใน DB ได้
  (ข้อยกเว้นที่ยอมรับได้และมีในโปรเจกต์นี้: เทียบสองคอลัมน์ `quantity <= reorderPoint` ซึ่ง Prisma where ยังทำตรง ๆ ไม่ได้)
- ไม่มี `select` / `take` ทำให้ดึงคอลัมน์หรือแถวเกินจำเป็น
- งานที่ยิงขนานได้แต่เขียนเป็นลำดับ → ควรใช้ `Promise.all`
- ฝั่ง client: คำนวณหนักทุก render โดยไม่ `useMemo` · ยิง query ทุกตัวอักษรโดยไม่ debounce

### 5. Security
- **`requireUser()` / `requireSession()` ครบทุกจุดที่ต้องมี** — Server Action ถูกเรียกตรงได้
  การซ่อนปุ่มใน UI ไม่ใช่การป้องกัน
- **ข้อมูลจาก client ถูก validate ด้วย Zod ก่อนแตะ DB เสมอ** — ห้ามเชื่อค่าที่ส่งมา
  โดยเฉพาะ **ราคา/ยอดเงิน ต้องอ่านจาก DB ไม่ใช่รับจาก client**
- **IDOR** — action รับ `id` มาแล้วเช็คไหมว่าผู้ใช้มีสิทธิ์แตะแถวนั้น
- ข้อมูลอ่อนไหวรั่วไหม: `password` / token / ลิงก์ reset หลุดลง log หรือ response
- `$queryRaw` ที่ต่อ string เอง (ต้องใช้ tagged template ให้ parameterize)
- ข้อมูลที่ส่งเข้า Client Component มีฟิลด์ที่ไม่ควรหลุดถึง browser ไหม

---

## รูปแบบผลลัพธ์

สรุปหัวตารางก่อน แล้วค่อยลงรายละเอียด:

```markdown
## รีวิว: <ชื่อไฟล์>

| หมวด | ผล |
|---|---|
| Correctness | ✅ / ⚠️ n ข้อ / ❌ n ข้อ |
| Convention | … |
| Error Handling | … |
| Performance | … |
| Security | … |
```

จากนั้นแต่ละประเด็นเขียนแบบนี้ **เรียง ❌ ก่อน แล้ว ⚠️ แล้ว ✅**:

> ### ❌ ต้องแก้ด่วน — `<ไฟล์>:<บรรทัด>`
> **ปัญหา:** อธิบายสั้น ๆ ว่าผิดอย่างไร
> **ผลที่เกิด:** สถานการณ์จริงที่จะพัง (input แบบไหน → ผลลัพธ์ผิดยังไง)
> **แก้เป็น:** โค้ดที่แนะนำ (ไม่มี semicolon)

เกณฑ์การให้ระดับ — อย่าเฟ้อ:

| ระดับ | ใช้เมื่อ |
|---|---|
| ❌ **ต้องแก้ด่วน** | ข้อมูลเสียหาย · ช่องโหว่ความปลอดภัย · ผลลัพธ์ผิด · ละเมิดกติกาใน `CLAUDE.md` |
| ⚠️ **ควรปรับ** | ทำงานถูกแต่เปราะ/ช้า/อ่านยาก · ผิด convention ที่ไม่ทำให้พัง |
| ✅ **ดีแล้ว** | ระบุเฉพาะจุดที่ทำได้ดีจริงและน่าเอาไปใช้ที่อื่น ไม่ต้องชมทุกบรรทัด |

**ถ้าไม่พบปัญหาในหมวดไหน ให้บอกว่า ✅ ผ่าน** — อย่าปั้นข้อสังเกตขึ้นมาให้ครบทุกหมวด
ทุกข้อที่รายงาน **ต้องอ้างไฟล์:บรรทัดจริง** ที่เปิดอ่านมาแล้ว ห้ามเดา

ปิดท้ายด้วยคำสั่งตรวจที่รันจริง (`npx tsc --noEmit`, `pnpm lint`) พร้อมผลลัพธ์ ถ้ารันได้
