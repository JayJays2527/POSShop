# StockApp — Software Specification (รวม POS)

> ระบบคลังสินค้าเบิกจ่าย + ขายหน้าร้าน (Inventory / Stock Management + Point of Sale)
> เอกสารนี้รวม spec หลักของ StockApp เข้ากับส่วนขยาย POS เป็นไฟล์เดียว และเป็นสัญญาอ้างอิงหลักของการพัฒนา

- **สถานะ:** Draft v1.0 (รวมฉบับ)
- **วันที่:** 2026-08-18
- **Package manager:** pnpm

---

## 1. ภาพรวมระบบ (System Overview)

StockApp เป็นเว็บแอปพลิเคชันสำหรับจัดการคลังสินค้าเบิกจ่ายภายในองค์กร ช่วยให้ผู้ใช้บันทึกการรับสินค้าเข้า
(Stock In) และเบิกจ่ายสินค้าออก (Stock Out) พร้อมติดตามยอดคงเหลือแบบเรียลไทม์ และแจ้งเตือนเมื่อสินค้าใกล้หมด
นอกจากการเบิกจ่ายภายในแล้ว ระบบยังรองรับ **การขายหน้าร้าน (POS)** โดยยึดหลักว่า **การขายคือการเบิกจ่ายสต็อก
รูปแบบหนึ่ง** ไม่ใช่ระบบแยกต่างหาก — เมื่อพนักงาน checkout บิลขาย ระบบจะสร้างเอกสารการขาย (`Sale` + `SaleItem`)
และตัดสต็อกผ่านกลไกเดิมทั้งหมด (`StockTransaction(type=OUT)` + `prisma.$transaction` + การกันเบิกเกิน) ทำให้
ledger การเคลื่อนไหวสต็อกยังคงเป็นแหล่งความจริงเดียว (single source of truth) ทั้งสำหรับ Stock Out ที่เบิก
ด้วยมือและที่เกิดจากการขาย POS — Dashboard/Reports จึงถูกต้องเสมอโดยไม่ต้องเขียน logic คำนวณยอดคงเหลือซ้ำ

### เป้าหมายหลัก
- จัดการข้อมูลสินค้า (Product) แบบครบวงจรพร้อมรหัส SKU ที่ไม่ซ้ำ
- บันทึกการเคลื่อนไหวสต็อก (Stock In / Stock Out) และคำนวณยอดคงเหลืออย่างถูกต้อง
- **ป้องกันการเบิกเกิน/ขายเกินจำนวนที่มีอยู่จริง** ด้วย transaction ที่ atomic
- ให้ภาพรวมสต็อกผ่าน Dashboard พร้อมแจ้งเตือนสินค้าใกล้หมด (reorder point)
- ขายสินค้าให้ลูกค้าหน้าร้านได้ผ่านหน้าจอ POS พร้อมออกใบเสร็จ และยกเลิกบิล (void) ได้ในวันเดียวกัน

### Tech Stack
| ชั้น | เทคโนโลยี |
|---|---|
| Framework | Next.js 16 (App Router) |
| ภาษา | TypeScript |
| ORM | Prisma |
| Database | PostgreSQL |
| UI | Tailwind CSS v4 + shadcn/ui |
| Package Manager | pnpm |

### ขอบเขต (Scope)
- **In scope:** CRUD สินค้า, Stock In/Out, ยอดคงเหลือ, Dashboard, แจ้งเตือนใกล้หมด, **ระบบ Auth**
  (login/register/forgot-password/reset-password + guard ทุกหน้า), **ระบบ POS** (ตะกร้า + checkout,
  วิธีชำระเงิน CASH/TRANSFER/QR, ส่วนลดท้ายบิล, ใบเสร็จแสดง+พิมพ์ผ่าน browser, void บิลในวันเดียวกัน,
  ประวัติการขาย, ส่วนขยาย Dashboard/Reports สำหรับยอดขาย)
- **Authentication ≠ Authorization:** v1 ทำเฉพาะ **การพิสูจน์ตัวตน** (ใครเข้าระบบได้) — **ยังไม่ทำการแบ่งสิทธิ์**
  (ใครทำอะไรได้) ผู้ใช้ทุกคนที่ล็อกอินสำเร็จเข้าถึงได้ทุกหน้าและทำได้ทุก action เท่ากัน
- **Out of scope (v1):** **ระบบสิทธิ์ผู้ใช้ (Role-Based Permission)** และรายการอื่น ๆ — ดูรายละเอียดครบใน
  [7. Out of Scope](#7-out-of-scope-v1) — ออกแบบ schema/โครงสร้างให้ต่อยอดฟีเจอร์เหล่านี้ได้ในอนาคต

---

## 2. Data Model

### Category
| ฟิลด์ | ชนิด | เงื่อนไข | คำอธิบาย |
|---|---|---|---|
| `id` | String | PK | รหัสภายในระบบ |
| `name` | String | **unique**, required | ชื่อหมวดหมู่สินค้า เช่น เครื่องเขียน, อุปกรณ์ไฟฟ้า |
| `createdAt` | DateTime | auto | เวลาสร้าง |
| `updatedAt` | DateTime | auto | เวลาแก้ไขล่าสุด |

### Product
| ฟิลด์ | ชนิด | เงื่อนไข | คำอธิบาย |
|---|---|---|---|
| `id` | String / Int | PK | รหัสภายในระบบ |
| `sku` | String | **unique**, required | รหัสสินค้า เช่น `SKU-1001` |
| `name` | String | required | ชื่อสินค้า |
| `categoryId` | String | required, FK → Category | หมวดหมู่สินค้า (เลือกจากรายการที่มีอยู่ ไม่พิมพ์อิสระ) |
| `unit` | String | required | หน่วยนับ เช่น ชิ้น / กล่อง |
| `quantity` | Int | default 0, ≥ 0 | ยอดคงเหลือปัจจุบัน |
| `reorderPoint` | Int | default 0, ≥ 0 | จุดสั่งซื้อ — ต่ำกว่าหรือเท่านี้ถือว่า "ใกล้หมด" |
| `price` | Decimal | ≥ 0 | ราคาต่อหน่วย |
| `createdAt` | DateTime | auto | เวลาสร้าง |
| `updatedAt` | DateTime | auto | เวลาแก้ไขล่าสุด |

### StockTransaction
| ฟิลด์ | ชนิด | เงื่อนไข | คำอธิบาย |
|---|---|---|---|
| `id` | String / Int | PK | รหัสรายการ |
| `productId` | String / Int | FK → Product | สินค้าที่เกี่ยวข้อง |
| `type` | `TransactionType` | enum {IN, OUT} | ประเภทการเคลื่อนไหว |
| `quantity` | Int | > 0 | จำนวนที่รับเข้า/เบิกออก |
| `note` | String? | optional | หมายเหตุ (ผู้เบิก/แผนก/เหตุผล/เอกสารอ้างอิง) |
| `saleId` | String? | optional, FK → Sale | ระบุถ้ารายการนี้เกิดจากการขาย POS (checkout สร้าง OUT, void สร้าง IN ชดเชย) — `null` หากเป็น Stock In/Out ที่คีย์ด้วยมือ |
| `createdAt` | DateTime | auto | เวลาบันทึกรายการ |

### Sale
| ฟิลด์ | ชนิด | เงื่อนไข | คำอธิบาย |
|---|---|---|---|
| `id` | String | PK | รหัสภายในระบบ |
| `saleNumber` | String | **unique**, auto-gen | เลขที่บิล เช่น `INV-000001` (หา max +1 แบบเดียวกับ SKU auto-gen) |
| `status` | `SaleStatus` | default `COMPLETED` | สถานะบิล |
| `subtotal` | Decimal | ≥ 0 | Σ (quantity × unitPrice) ก่อนหักส่วนลด |
| `discount` | Decimal | default 0, `0 ≤ discount ≤ subtotal` | ส่วนลดท้ายบิล (หน่วยบาท) |
| `total` | Decimal | = subtotal − discount | ยอดสุทธิที่ต้องชำระ |
| `paymentMethod` | `PaymentMethod` | required | วิธีชำระเงิน |
| `amountReceived` | Decimal | CASH: ≥ total / อื่นๆ: = total | เงินที่รับจริงจากลูกค้า |
| `changeDue` | Decimal | default 0, = amountReceived − total | เงินทอน |
| `note` | String? | optional | หมายเหตุ |
| `cashierId` | String | FK → User (Better Auth) | พนักงานที่ขาย (session user ตอน checkout) |
| `voidedAt` | DateTime? | optional | เวลาที่ยกเลิกบิล (ถ้ามี) |
| `voidedById` | String? | optional, FK → User | ผู้ยกเลิกบิล |
| `voidReason` | String? | optional | เหตุผลยกเลิก |
| `createdAt` | DateTime | auto | เวลาขาย |

### SaleItem
| ฟิลด์ | ชนิด | เงื่อนไข | คำอธิบาย |
|---|---|---|---|
| `id` | String | PK | รหัสรายการ |
| `saleId` | String | FK → Sale | บิลที่รายการนี้สังกัด |
| `productId` | String | FK → Product | สินค้าที่ขาย |
| `quantity` | Int | > 0 | จำนวนที่ขาย |
| `unitPrice` | Decimal | ≥ 0, snapshot | ราคาต่อหน่วย ณ เวลาขาย (**ไม่อิงราคาปัจจุบันของ Product ย้อนหลัง** — กันปัญหาแก้ราคาสินค้าทีหลังแล้วบิลเก่าเพี้ยน) |
| `subtotal` | Decimal | = quantity × unitPrice | ยอดรวมรายการ |

### CashierClosing
| ฟิลด์ | ชนิด | เงื่อนไข | คำอธิบาย |
|---|---|---|---|
| `id` | String | PK | รหัสภายในระบบ |
| `cashierId` | String | FK → User | แคชเชียร์ที่ปิดยอด |
| `closingDate` | DateTime | date-only, **unique ร่วมกับ cashierId** | วันที่ปิดยอด (1 ครั้ง/แคชเชียร์/วัน) |
| `totalSales` | Decimal | ≥ 0 | Σ `total` ของ `Sale` (COMPLETED) ของแคชเชียร์คนนี้ในวันนั้น |
| `totalCash` | Decimal | ≥ 0 | Σ `total` เฉพาะ `paymentMethod = CASH` |
| `totalTransfer` | Decimal | ≥ 0 | Σ `total` เฉพาะ `paymentMethod = TRANSFER` |
| `totalQR` | Decimal | ≥ 0 | Σ `total` เฉพาะ `paymentMethod = QR` |
| `billCount` | Int | ≥ 0 | จำนวนบิล COMPLETED ของวันนั้น |
| `voidedCount` | Int | ≥ 0 | จำนวนบิลที่ถูก void ในวันนั้น |
| `countedCash` | Decimal | ≥ 0 | เงินสดที่แคชเชียร์นับได้จริงตอนปิดยอด |
| `difference` | Decimal | = countedCash − totalCash | ส่วนต่างเงินสด (ขาด/เกิน) |
| `note` | String? | optional | หมายเหตุ (เช่น เหตุผลที่เงินขาด/เกิน) |
| `closedAt` | DateTime | auto | เวลาที่กดปิดยอด |

### Role
> ⛔ **นอกขอบเขต v1** — พิมพ์เขียวสำหรับเฟสถัดไป (ดู [§7 Out of Scope](#7-out-of-scope-v1))
> ครอบคลุมตั้งแต่ `Role` จนถึง `Better Auth — ส่วนขยาย User` ด้านล่างนี้ — ยังไม่สร้างตารางเหล่านี้ใน v1

| ฟิลด์ | ชนิด | เงื่อนไข | คำอธิบาย |
|---|---|---|---|
| `id` | String | PK | รหัสภายในระบบ |
| `name` | String | **unique**, required | ชื่อบทบาท เช่น ผู้ดูแลระบบ, ผู้จัดการร้าน, แคชเชียร์ |
| `description` | String? | optional | คำอธิบายบทบาท |
| `isSystem` | Boolean | default false | บทบาทของระบบ (เช่น "ผู้ดูแลระบบ") — แก้ชื่อ/ลบไม่ได้ |
| `createdAt` | DateTime | auto | เวลาสร้าง |
| `updatedAt` | DateTime | auto | เวลาแก้ไขล่าสุด |

### RolePermission
| ฟิลด์ | ชนิด | เงื่อนไข | คำอธิบาย |
|---|---|---|---|
| `id` | String | PK | รหัสภายในระบบ |
| `roleId` | String | FK → Role | บทบาทที่สิทธิ์นี้สังกัด |
| `resource` | `ResourceKey` | required | หน้า/โมดูลที่กำหนดสิทธิ์ (เช่น PRODUCTS, POS, USERS) |
| `actions` | `PermissionAction[]` | subset of {VIEW,ADD,EDIT,DELETE} | ชุดสิทธิ์ที่มีต่อ resource นี้ — `[VIEW,ADD,EDIT,DELETE]` = "Full", `[VIEW]` = "Readonly", `[]` = ไม่มีสิทธิ์ (ซ่อนเมนู) |
| **unique** | | `(roleId, resource)` | 1 resource มีได้แค่ 1 แถวต่อ role |

### Better Auth — ส่วนขยาย User
- เพิ่มฟิลด์ `roleId String?` ให้ตาราง `user` ของ Better Auth ผ่าน `additionalFields` (server config) แล้ว sync
  เข้า Prisma schema ด้วย `npx @better-auth/cli generate` — FK ไปยัง `Role`, nullable (ผู้ใช้ใหม่ยังไม่มี role)

### Enum
```prisma
enum TransactionType {
  IN
  OUT
}

enum PaymentMethod {
  CASH
  TRANSFER
  QR
}

enum SaleStatus {
  COMPLETED
  VOIDED
}

// ⛔ enum ต่อไปนี้อยู่นอกขอบเขต v1 — พิมพ์เขียวสำหรับเฟสถัดไป (ดู §7 Out of Scope)
enum PermissionAction {
  VIEW
  ADD
  EDIT
  DELETE
}

// ⛔ นอกขอบเขต v1
enum ResourceKey {
  DASHBOARD
  PRODUCTS
  CATEGORIES
  STOCK_IN
  STOCK_OUT
  POS
  POS_HISTORY
  POS_CLOSING
  REPORTS
  USERS
}
```

### ความสัมพันธ์ & กติกา
- `Category 1 — * Product` (หมวดหมู่หนึ่งมีสินค้าได้หลายรายการ) — **ลบหมวดหมู่ไม่ได้ถ้ายังมีสินค้าผูกอยู่**
- `Product 1 — * StockTransaction` (สินค้าหนึ่งมีได้หลายรายการเคลื่อนไหว)
- `Product 1 — * SaleItem`, `Sale 1 — * SaleItem`, `Sale 1 — * StockTransaction` (ผ่าน `saleId`)
- `User 1 — * CashierClosing` (แคชเชียร์หนึ่งคนปิดยอดได้วันละ 1 ครั้ง — unique `(cashierId, closingDate)`)
- ⛔ *(นอกขอบเขต v1)* `Role 1 — * RolePermission` (บทบาทหนึ่งมีสิทธิ์ได้หลาย resource แต่ resource ละไม่เกิน 1 แถว)
- ⛔ *(นอกขอบเขต v1)* `Role 1 — * User` (ผู้ใช้หนึ่งคนมีได้ 1 บทบาท ผ่าน `User.roleId`) — **ลบ Role ไม่ได้ถ้ายังมีผู้ใช้ผูกอยู่**
- ทุกครั้งที่บันทึก `StockTransaction`:
  - `type = IN`  → `product.quantity += quantity`
  - `type = OUT` → `product.quantity -= quantity` **โดยต้อง `quantity ≤ product.quantity`**
- การเขียน `StockTransaction` + อัปเดต `Product.quantity` ต้องอยู่ใน `prisma.$transaction` เดียวกัน (atomic)
  — กติกานี้ใช้ทั้งกับ Stock In/Out ที่คีย์ด้วยมือ และกับ POS checkout/void
- `StockTransaction` เป็น ledger ที่ไม่ลบ/แก้ย้อนหลัง — ใช้เป็นประวัติการเคลื่อนไหว การ void บิลขาย
  **ไม่ลบ/แก้ transaction OUT เดิม** แต่สร้าง transaction IN ใหม่มาชดเชยเสมอ

---

## 3. กติกาธุรกิจ POS โดยละเอียด (Business Rules)

### Checkout (สร้างบิลขาย)
ทำใน `prisma.$transaction` เดียวกันทั้งหมด (เหมือน pattern Stock Out เดิม):

1. ตรวจทุกบรรทัดในตะกร้าว่า `quantity ≤ product.quantity` (reuse ตรรกะกันเบิกเกินจาก F3) — ถ้าบรรทัดใดไม่ผ่าน
   **ปฏิเสธทั้งบิล ไม่ตัดสต็อกบางส่วน**
2. สร้าง `Sale` (คำนวณ `subtotal`, `total`, `changeDue`) + `SaleItem[]` (snapshot `unitPrice` ปัจจุบันของสินค้า)
3. สร้าง `StockTransaction(type=OUT, saleId=sale.id, quantity, note="ขายหน้าร้าน <saleNumber>")` ต่อบรรทัด
4. ลด `product.quantity` ของแต่ละสินค้าตามจำนวนที่ขาย

ถ้าขั้นตอนใดล้มเหลว ทั้ง transaction ต้อง rollback ทั้งหมด (atomic เหมือน F2/F3 เดิม)

### การคำนวณเงินทอน
- `paymentMethod = CASH`: บังคับกรอก `amountReceived ≥ total`, ระบบคำนวณ `changeDue = amountReceived - total`
  แบบ real-time บนหน้าจอ
- `paymentMethod = TRANSFER | QR`: `amountReceived = total` เสมอ, `changeDue = 0` (ไม่มีการรับเงินสดเกิน)

### Void บิล (ยกเลิกบิล — เฉพาะวันเดียวกัน)
- อนุญาตเฉพาะบิลที่ `createdAt` อยู่ในวันปฏิทินเดียวกับเวลาที่กด void (เทียบ server time)
- ทำใน `prisma.$transaction` เดียวกัน:
  1. ตรวจ `status = COMPLETED` และอยู่ในวันเดียวกัน มิฉะนั้นปฏิเสธพร้อมข้อความชัดเจน
  2. set `status = VOIDED`, `voidedAt = now()`, `voidedById = <session user>`, `voidReason`
  3. สร้าง `StockTransaction(type=IN, saleId=sale.id, quantity, note="ยกเลิกบิล <saleNumber>")` ต่อบรรทัดของ
     `SaleItem` เพื่อคืนสต็อก
  4. เพิ่ม `product.quantity` กลับตามจำนวนที่คืน
- **ห้ามลบหรือแก้ไข `StockTransaction(OUT)` เดิม** — คงหลัก ledger append-only
- บิล `VOIDED` **ไม่นับรวม** ในยอดขาย Dashboard/Reports แต่ยังคงแสดงในประวัติการขายพร้อม badge สถานะ

### ส่วนลด
- ระดับท้ายบิลเท่านั้น (v1 ไม่มีส่วนลดรายสินค้า) หน่วยเป็นบาท, ต้อง `0 ≤ discount ≤ subtotal`

### หมวดหมู่สินค้า (Category)
- หมวดหมู่เป็น master data แยกต่างหาก ไม่ใช่ข้อความอิสระในฟอร์มสินค้าอีกต่อไป — ผู้ใช้เลือกจาก dropdown เท่านั้น
- ชื่อหมวดหมู่ต้องไม่ซ้ำ (unique) มิฉะนั้น validation ปฏิเสธ
- ลบหมวดหมู่ที่ยังมีสินค้าผูกอยู่ไม่ได้ — ต้องย้ายสินค้าออกจากหมวดหมู่นั้นก่อน (reassign เป็นหมวดหมู่อื่น) ระบบแจ้ง
  จำนวนสินค้าที่ผูกอยู่เมื่อลบไม่สำเร็จ

### ปิดการขายประจำวัน (Cashier Daily Closing)
- ปิดยอดได้ **1 ครั้งต่อแคชเชียร์ต่อวัน** (unique `(cashierId, closingDate)`) — ปิดซ้ำวันเดิมไม่ได้
- ระบบคำนวณสรุปยอดขายอัตโนมัติจาก `Sale` ของแคชเชียร์คนนั้นในวันนั้น (นับเฉพาะ `status = COMPLETED`): ยอดขายรวม,
  แยกตามวิธีชำระเงิน (เงินสด/โอน/QR), จำนวนบิล, จำนวนบิลที่ถูก void
- แคชเชียร์กรอกจำนวนเงินสดที่นับได้จริง (`countedCash`) ระบบคำนวณส่วนต่าง `difference = countedCash - totalCash`
  อัตโนมัติ (ค่าบวก = เงินเกิน, ค่าลบ = เงินขาด) — **v1 ไม่รวมเงินสดตั้งต้น/เปิดกะ** คำนวณจากยอดขายเงินสดวันนั้นล้วนๆ
- เมื่อปิดยอดของวันนั้นแล้ว **ห้าม void บิลของแคชเชียร์คนนั้นในวันนั้นอีก** (แม้ยังอยู่ในวันเดียวกันตามกติกา F6) เพื่อ
  ป้องกันตัวเลขที่ปิดยอดไปแล้วคลาดเคลื่อน
- บันทึกการปิดยอด (`CashierClosing`) เป็นข้อมูล immutable — แก้ไข/ลบไม่ได้ผ่านหน้า UI ปกติ

---

## 4. ระบบสิทธิ์ผู้ใช้ (Better Auth + Role-Based Permission)

> ⛔ **ทั้งหัวข้อนี้อยู่นอกขอบเขต v1** — พิมพ์เขียวสำหรับเฟสถัดไป (ดู [§7 Out of Scope](#7-out-of-scope-v1))
> ใน v1 ผู้ใช้ทุกคนที่ล็อกอินสำเร็จเข้าถึงได้ทุกหน้าและทำได้ทุก action เท่ากัน

เมื่อยกมาทำจริง ทุกหน้า/ทุกฟีเจอร์ในเอกสารนี้ (F1–F9) จะถูกครอบด้วยชั้นสิทธิ์นี้เพิ่มเติม — ตรรกะธุรกิจของแต่ละ
ฟีเจอร์ไม่เปลี่ยน เพียงแต่ผู้ใช้ต้อง**มีสิทธิ์ที่เหมาะสมก่อนถึงจะเข้าหน้า/กดปุ่มนั้นได้**

### หลักการ
- ใช้ **Better Auth** เป็น authentication เหมือนเดิม (login/register/forgot-password/reset-password + session)
  แล้วต่อยอด **authorization** ด้วย `Role` + `RolePermission` ของระบบเอง โดยเพิ่ม `roleId` เข้าไปในตาราง
  `user` ของ Better Auth ผ่าน `additionalFields`
- แต่ละหน้า/โมดูล (`ResourceKey`) กำหนดสิทธิ์ได้ 4 ระดับย่อยที่**เลือกได้อิสระเป็นชุด** (`PermissionAction[]`):
  **View** (ดู/เข้าหน้าได้) · **Add** (สร้างใหม่) · **Edit** (แก้ไข/อัปเดต) · **Delete** (ลบ/ยกเลิก)
  — หน้าจัดการ Role มีปุ่มลัด **"Full"** (เลือกครบทั้ง 4) และ **"Readonly"** (เลือกเฉพาะ View) ให้กดรวดเดียว
  แทนการติ๊กทีละช่อง
- action ที่ไม่มีความหมายกับบาง resource ถูก **disable ในตาราง matrix** ไม่ให้เลือก (ดูตารางด้านล่าง) เพราะ
  ฝืนกติกาเดิมของระบบ (เช่น ledger ที่แก้/ลบย้อนหลังไม่ได้)

### Action ที่มีความหมายต่อแต่ละหน้า
| Resource | View | Add | Edit | Delete | หมายเหตุ |
|---|---|---|---|---|---|
| `DASHBOARD` | ✅ | – | – | – | ดูอย่างเดียวเสมอ |
| `PRODUCTS` | ✅ | ✅ | ✅ | ✅ | CRUD ครบตาม F1 |
| `CATEGORIES` | ✅ | ✅ | ✅ | ✅ | CRUD ครบตาม F8 |
| `STOCK_IN` | ✅ | ✅ | – | – | ledger ไม่ลบ/แก้ย้อนหลัง (F2) |
| `STOCK_OUT` | ✅ | ✅ | – | – | ledger ไม่ลบ/แก้ย้อนหลัง (F3) |
| `POS` | ✅ | ✅ | – | – | Add = ทำการขาย/checkout (F5) |
| `POS_HISTORY` | ✅ | – | – | ✅ | Delete = สิทธิ์กดปุ่ม **Void** บิล (F6) |
| `POS_CLOSING` | ✅ | ✅ | – | – | Add = สิทธิ์กดปิดยอด (F9) |
| `REPORTS` | ✅ | – | – | – | ดูอย่างเดียวเสมอ (F7) |
| `USERS` | ✅ | ✅ | ✅ | ✅ | Edit ครอบคลุมการเปลี่ยน Role ผู้ใช้อื่นด้วย — หน้า `/roles` ใช้สิทธิ์ `USERS:EDIT` เดียวกัน ไม่มี resource แยก |

### บทบาทเริ่มต้น (seed)
| บทบาท | สรุปสิทธิ์ |
|---|---|
| **ผู้ดูแลระบบ** (`isSystem=true`) | Full ทุก resource รวม `USERS` — แก้ชื่อ/ลบบทบาทนี้ไม่ได้ |
| **ผู้จัดการร้าน** | Full บน `DASHBOARD/PRODUCTS/CATEGORIES/STOCK_IN/STOCK_OUT/POS/POS_HISTORY/POS_CLOSING/REPORTS`, Readonly บน `USERS` |
| **แคชเชียร์** | Full บน `POS/POS_HISTORY/POS_CLOSING`, Readonly บน `DASHBOARD/PRODUCTS/CATEGORIES/REPORTS`, ไม่มีสิทธิ์ (`[]`) บน `STOCK_IN/STOCK_OUT/USERS` → เมนูเหล่านี้ไม่แสดง |

### กติกาบังคับใช้ (Enforcement)
- ตรวจสิทธิ์ **2 ชั้นเสมอ**: (1) **Page guard** ฝั่ง server เช็ค `VIEW` ก่อน render ทุกหน้า — ไม่ผ่าน → redirect ไป
  หน้า Access Denied และซ่อนเมนูนั้นออกจาก Sidebar ทันที (2) **Action guard** ทุก Server Action ที่มีผลต่อข้อมูล
  ต้องเช็ค `ADD`/`EDIT`/`DELETE` ของ resource นั้นก่อนทำงานเสมอ — ห้ามพึ่งพา UI ฝั่ง client (ปุ่มซ่อน/ปิด) อย่าง
  เดียว เพราะ Server Action ถูกเรียกตรงได้
- ปุ่ม "เพิ่ม/แก้ไข/ลบ" ในแต่ละหน้าแสดงเฉพาะเมื่อผู้ใช้มีสิทธิ์ action ที่ตรงกันของ resource นั้น
- ผู้ใช้ที่ `roleId = null` (ยังไม่ถูกกำหนดบทบาท) เข้าถึงได้เฉพาะ `/settings` (แก้โปรไฟล์ตัวเอง) — หน้าอื่นทั้งหมด
  ถือว่าไม่มีสิทธิ์ `VIEW` โดยปริยาย
- เปลี่ยน Role ของผู้ใช้แล้วมีผลทันทีในคำขอถัดไป (ตรวจสิทธิ์จาก DB สดทุกครั้ง ไม่ cache ข้ามคำขอนานเกินควร)
- **ห้ามลบหรือแก้บทบาท `isSystem=true`** และ **ห้ามลบ/เปลี่ยน Role ของผู้ใช้คนสุดท้ายที่เป็น "ผู้ดูแลระบบ"**
  เพื่อกันระบบเหลือผู้ใช้ 0 คนที่จัดการสิทธิ์ได้

---

## 5. ฟีเจอร์ทั้งหมด + Acceptance Criteria

### F1 — จัดการสินค้า (Product CRUD)
สร้าง / อ่าน / แก้ไข / ลบ สินค้า พร้อม SKU

**Acceptance Criteria**
- [x] สร้างสินค้าใหม่ได้ โดยระบุ name, category, unit, price, reorderPoint
- [x] SKU สร้างอัตโนมัติแบบไม่ซ้ำ (`SKU-1001`, `SKU-1002`, …) หรือผู้ใช้กรอกเองได้
- [x] บันทึก SKU ซ้ำ → ระบบปฏิเสธพร้อมข้อความแจ้งเตือน
- [x] แสดงรายการสินค้าทั้งหมด พร้อมค้นหา/กรองตามชื่อหรือหมวดหมู่
- [x] แก้ไขข้อมูลสินค้าได้ (ยกเว้นการแก้ quantity ตรง ๆ — ต้องผ่าน Stock In/Out หรือ POS)
- [x] ลบสินค้าได้ พร้อมยืนยันก่อนลบ
- [x] ฟิลด์ตัวเลข (price, reorderPoint) ต้องเป็นค่าไม่ติดลบ มิฉะนั้น validation ปฏิเสธ

### F2 — รับสินค้าเข้าคลัง (Stock In)
บันทึกการรับสินค้าและเพิ่มยอดคงเหลือ

**Acceptance Criteria**
- [x] เลือกสินค้า + ระบุจำนวน (> 0) + หมายเหตุ (optional) แล้วบันทึกได้
- [x] บันทึกสำเร็จ → สร้าง `StockTransaction(type=IN)` และ `product.quantity` เพิ่มขึ้นตามจำนวน
- [x] การสร้างรายการ + อัปเดตยอด อยู่ใน transaction เดียว (ล้มเหลวพร้อมกันทั้งคู่ถ้ามี error)
- [x] จำนวน ≤ 0 → validation ปฏิเสธ

### F3 — เบิกจ่ายสินค้า (Stock Out) + กันเบิกเกิน
บันทึกการเบิกและลดยอดคงเหลือ โดยห้ามเบิกเกินที่มี

**Acceptance Criteria**
- [x] เลือกสินค้า + ระบุจำนวน (> 0) + หมายเหตุ (ผู้เบิก/แผนก/เหตุผล) แล้วบันทึกได้
- [x] **ถ้า `quantity > product.quantity` → ระบบปฏิเสธ ไม่ตัดสต็อก และไม่สร้าง transaction** พร้อมข้อความชัดเจน
- [x] บันทึกสำเร็จ → สร้าง `StockTransaction(type=OUT)` และ `product.quantity` ลดลงตามจำนวน
- [x] การตรวจยอด + สร้างรายการ + หักสต็อก อยู่ใน `prisma.$transaction` เดียวกัน (กัน race condition)
- [x] ยอดคงเหลือหลังเบิกต้องไม่ติดลบเสมอ

### F4 — Dashboard + แจ้งเตือนสินค้าใกล้หมด
ภาพรวมสต็อกและรายการที่ต้องเติม

**Acceptance Criteria**
- [x] แสดงสรุป: จำนวนสินค้าทั้งหมด, มูลค่าสต็อกรวม (Σ quantity × price), จำนวนรายการใกล้หมด
- [x] แสดงรายการสินค้าที่ `quantity ≤ reorderPoint` เป็นการ์ด/ตารางแจ้งเตือน
- [x] มี Badge/ตัวเลขนับจำนวนสินค้าใกล้หมดใน navigation
- [x] แสดงรายการเคลื่อนไหวล่าสุด (recent transactions)
- [x] เมื่อ Stock In จนเกิน reorderPoint แล้ว รายการนั้นหลุดจากการแจ้งเตือนทันที

### F5 — ขายหน้าร้าน (POS Checkout)
- [x] เพิ่มสินค้าลงตะกร้าได้ (ค้นหาด้วยชื่อ/SKU), ปรับจำนวน/ลบรายการก่อน checkout จริง
- [x] ใส่ส่วนลดท้ายบิลได้ (บาท), ระบบตรวจ `0 ≤ discount ≤ subtotal`
- [x] เลือกวิธีชำระเงิน CASH/TRANSFER/QR ได้; กรณี CASH คำนวณเงินทอนถูกต้อง real-time
- [x] Checkout เป็น `prisma.$transaction` เดียว: สร้าง Sale+SaleItem + สร้าง StockTransaction(OUT) + ลด quantity พร้อมกัน
- [x] **ถ้าบรรทัดใดในตะกร้าขอจำนวนเกินสต็อกที่มี → ปฏิเสธทั้งบิล ไม่ตัดสต็อกบางส่วน** พร้อมข้อความชัดเจนว่าสินค้าใดไม่พอ
- [x] หลัง checkout สำเร็จ แสดงใบเสร็จบนหน้าจอและพิมพ์ผ่าน browser ได้
- [x] เลขที่บิล (`saleNumber`) ไม่ซ้ำกันเสมอ แม้ขายพร้อมกันหลาย session (auto-gen ปลอดภัยจาก race condition)

### F6 — Void บิล (Same-day Cancellation)
- [x] Void บิลได้เฉพาะบิลที่ `status = COMPLETED` และขายในวันเดียวกับที่กด void
- [x] Void บิลที่ข้ามวันแล้ว → ระบบปฏิเสธพร้อมข้อความชัดเจน
- [x] Void สำเร็จ → สร้าง `StockTransaction(IN)` ชดเชยครบทุกบรรทัด และ `product.quantity` คืนถูกต้อง
- [x] Void ไม่ลบ/แก้ไข `StockTransaction(OUT)` เดิมที่เกิดตอนขาย
- [x] บิล `VOIDED` ไม่ถูกนับในยอดขายรวมของ Dashboard/Reports แต่ยังปรากฏในประวัติการขายพร้อมสถานะ

### F7 — Dashboard/Reports สำหรับยอดขาย
- [x] Dashboard แสดง**ยอดขายวันนี้** (Σ `total` ของ `Sale` ที่ `status = COMPLETED` และ `createdAt` = วันนี้) และ
      **จำนวนบิลวันนี้** ถูกต้องตรงกับข้อมูล Sale จริง พร้อม**รายการขายล่าสุด**คู่กับ recent stock transactions เดิม
- [x] `/reports` แสดงกราฟยอดขายรายวันย้อนหลัง 30 วัน, สินค้าขายดี Top N (group by `productId` จาก `SaleItem`),
      สัดส่วนวิธีชำระเงิน (CASH/TRANSFER/QR) ถูกต้อง
- [x] เมื่อ void บิล ตัวเลขใน Dashboard/Reports อัปเดตให้ไม่นับบิลนั้นทันที

### F8 — จัดการหมวดหมู่สินค้า (Category CRUD)
- [x] สร้าง/แก้ไข/ลบหมวดหมู่สินค้าได้
- [x] ชื่อหมวดหมู่ซ้ำ → ระบบปฏิเสธพร้อมข้อความแจ้งเตือน
- [x] ลบหมวดหมู่ที่มีสินค้าผูกอยู่ไม่ได้ → แจ้งจำนวนสินค้าที่ผูกอยู่
- [x] ฟอร์มสินค้า (สร้าง/แก้ไข) เลือกหมวดหมู่จาก dropdown ที่ดึงจากตาราง Category เท่านั้น
- [x] หน้ารายการสินค้า/ตะกร้า POS กรองตามหมวดหมู่ได้ถูกต้อง (อิง `categoryId`)

### F9 — ปิดการขายประจำวันของแคชเชียร์ (Cashier Daily Closing)
- [x] แคชเชียร์เปิดหน้าปิดยอด เห็นสรุปยอดขายวันนี้ของตัวเอง (ยอดรวม, แยกตามวิธีชำระเงิน, จำนวนบิล, จำนวนบิล voided)
      คำนวณจากข้อมูลจริงอัตโนมัติ ไม่ต้องกรอกเอง
- [x] กรอกเงินสดที่นับได้จริงแล้วระบบคำนวณส่วนต่าง (ขาด/เกิน) ให้ทันที
- [x] ยืนยันปิดยอดสำเร็จ → สร้าง `CashierClosing` 1 record ต่อแคชเชียร์ต่อวัน (ปิดซ้ำวันเดิมไม่ได้)
- [x] หลังปิดยอดแล้ว บิลของแคชเชียร์คนนั้นในวันนั้นกด Void ไม่ได้อีก (ปุ่ม Void ถูกปิด/ระบบปฏิเสธ)
- [x] ดูประวัติการปิดยอดย้อนหลังได้ (รายวัน ต่อแคชเชียร์)

### F10 — ระบบสิทธิ์ผู้ใช้ (Role & Permission Management)
> ⛔ **นอกขอบเขต v1** — พิมพ์เขียวสำหรับเฟสถัดไป (ดู [§7 Out of Scope](#7-out-of-scope-v1))
> Acceptance Criteria ด้านล่างไม่นับรวมใน Definition of Done ของ v1

- [ ] ผู้ที่มีสิทธิ์ `USERS:EDIT` สร้าง/แก้ไข/ลบ Role ได้ (ยกเว้น Role ระบบ "ผู้ดูแลระบบ" แก้ชื่อ/ลบไม่ได้)
- [ ] กำหนดสิทธิ์ต่อ Role แบบตาราง matrix ต่อหน้า: เลือก View/Add/Edit/Delete แยกช่อง หรือกดปุ่มลัด "Full"/"Readonly"
- [ ] Action ที่ไม่มีความหมายกับ resource นั้น (เช่น Edit/Delete บน Stock In/Stock Out) ถูก disable ในตาราง ไม่ให้เลือก
- [ ] กำหนด Role ให้ผู้ใช้แต่ละคนได้จากหน้า `/users`
- [ ] ผู้ใช้ที่ยังไม่มี Role เข้าได้เฉพาะหน้า `/settings` หน้าอื่นทั้งหมดถูกปฏิเสธและไม่แสดงในเมนู
- [ ] ไม่มีสิทธิ์ View หน้าใด → เมนูนั้นหายไปจาก Sidebar และเข้า URL ตรง ๆ ถูก redirect ไปหน้า Access Denied
- [ ] ไม่มีสิทธิ์ Add/Edit/Delete → ปุ่มที่เกี่ยวข้องในหน้านั้นถูกซ่อน/ปิดใช้งาน และ Server Action ปฏิเสธคำขอแม้เรียกตรง
- [ ] ห้ามลบ/เปลี่ยน Role ของผู้ใช้คนสุดท้ายที่เป็น "ผู้ดูแลระบบ" (กันระบบไม่มีผู้ดูแลเหลือ)

---

## 6. Routes / UI (POS)

### `/pos` — หน้าขายหลัก (Cashier Screen)
- **ค้นหาสินค้า**: พิมพ์ชื่อหรือ SKU (ช่องค้นหารองรับ barcode scanner แบบ keyboard-wedge ได้ทันทีเพราะพิมพ์เป็น
  ข้อความเหมือนคีย์บอร์ด — กด Enter เพื่อเพิ่มลงตะกร้า)
- **ตะกร้า (cart)**: แสดงรายการที่เลือก, ปรับจำนวน/ลบรายการ, ใส่ส่วนลดท้ายบิล, สรุปยอดรวม
  - เตือนทันทีฝั่ง client ถ้าจำนวนในตะกร้า > สต็อกคงเหลือ (UX เท่านั้น — server ตรวจซ้ำเสมอเป็น source of truth)
- **ปุ่มชำระเงิน** → dialog เลือกวิธีชำระ (CASH/TRANSFER/QR), กรอกจำนวนเงินรับ (ถ้า CASH) → คำนวณเงินทอน
  real-time → ยืนยัน → เรียก server action checkout
- **หลังชำระสำเร็จ**: แสดงใบเสร็จบนหน้าจอ (เลขบิล, รายการ, ยอดรวม, ส่วนลด, วิธีชำระ, เงินทอน, พนักงานขาย, เวลา)
  พร้อมปุ่ม "พิมพ์ใบเสร็จ" (ใช้ print CSS + `window.print()` — พิมพ์จริงหรือ save เป็น PDF ผ่าน browser ได้เลย
  ไม่ต้องเชื่อมเครื่องพิมพ์เฉพาะทาง) และปุ่ม "เริ่มบิลใหม่"

### `/pos/history` — ประวัติการขาย
- ตารางบิลทั้งหมด พร้อมค้นหา/กรองตามช่วงวันที่และสถานะ (COMPLETED/VOIDED)
- ดูรายละเอียดบิล (รายการสินค้า, ยอด, วิธีชำระ, พนักงานขาย)
- ปุ่ม **Void** — แสดงเฉพาะบิลที่ขายวันนี้และยังไม่ถูก void (ปิดปุ่มอัตโนมัติเมื่อข้ามวัน)

### `/categories` — จัดการหมวดหมู่สินค้า
- ตาราง list หมวดหมู่ทั้งหมด พร้อมจำนวนสินค้าที่ผูกอยู่ในแต่ละหมวด
- ฟอร์มเพิ่ม/แก้ไขชื่อหมวดหมู่ (dialog), ปุ่มลบพร้อมยืนยัน (ปิดปุ่มลบถ้ามีสินค้าผูกอยู่)

### `/pos/closing` — ปิดการขายประจำวัน
- แสดงสรุปยอดขายวันนี้ของแคชเชียร์ปัจจุบัน (session user) แบบ real-time: ยอดรวม, แยกตามวิธีชำระเงิน, จำนวนบิล,
  จำนวนบิล voided
- ช่องกรอกเงินสดที่นับได้จริง → คำนวณส่วนต่างทันที → ปุ่ม "ยืนยันปิดยอด"
- ถ้าปิดยอดของวันนี้ไปแล้ว หน้าจะแสดงผลการปิดยอดเดิม (read-only) แทนฟอร์ม พร้อมลิงก์ไปประวัติการปิดยอด
- ประวัติการปิดยอดย้อนหลัง (ต่อแคชเชียร์)

### `/roles` — จัดการบทบาทและสิทธิ์ (ต้องมีสิทธิ์ `USERS:EDIT`)
> ⛔ **นอกขอบเขต v1** — พิมพ์เขียวสำหรับเฟสถัดไป (ดู [§7 Out of Scope](#7-out-of-scope-v1))

- ตาราง list บทบาททั้งหมด พร้อมจำนวนผู้ใช้ที่ผูกอยู่ในแต่ละบทบาท
- หน้าแก้ไขบทบาท: ตาราง matrix (แถว = resource/หน้า, คอลัมน์ = View/Add/Edit/Delete) พร้อมปุ่มลัด "Full"/"Readonly"
  ต่อแถว — ช่องที่ไม่มีความหมายกับ resource นั้นถูก disable (ดูตารางใน [4. ระบบสิทธิ์ผู้ใช้](#4-ระบบสิทธิ์ผู้ใช้-better-auth--role-based-permission))
- บทบาทระบบ ("ผู้ดูแลระบบ") แก้ชื่อ/ลบไม่ได้ — ปุ่มเหล่านี้ถูกปิดใช้งานในหน้า UI

### Sidebar / Navigation
- เพิ่มเมนู **"ขายหน้าร้าน (POS)"** → `/pos` (ตำแหน่งเด่น เพราะเป็นหน้าที่ใช้งานบ่อยที่สุดในแต่ละวัน)
- เพิ่มเมนู **"ประวัติการขาย"** → `/pos/history`
- เพิ่มเมนู **"ปิดยอดประจำวัน"** → `/pos/closing`
- เพิ่มเมนู **"หมวดหมู่สินค้า"** → `/categories` (จัดกลุ่มไว้ใกล้เมนูสินค้า)
- ⛔ *(นอกขอบเขต v1)* เพิ่มเมนู **"บทบาทและสิทธิ์"** → `/roles` (แสดงเฉพาะผู้ที่มีสิทธิ์ `USERS:EDIT`)
- ⛔ *(นอกขอบเขต v1)* **ทุกเมนูแสดง/ซ่อนตามสิทธิ์ `VIEW` ของผู้ใช้ที่ login อยู่เสมอ** — resource ที่ไม่มีสิทธิ์ View
  จะไม่ปรากฏใน Sidebar เลย (ดู [4. ระบบสิทธิ์ผู้ใช้](#4-ระบบสิทธิ์ผู้ใช้-better-auth--role-based-permission))
  — **v1 แสดงทุกเมนูให้ผู้ใช้ที่ล็อกอินแล้วเท่ากันทุกคน**

### Auth
- ทุก route ผ่าน guard เดิม (proxy) เหมือนหน้าอื่นทั้งหมด — **v1 ตรวจแค่ว่าล็อกอินแล้วหรือยัง**
  ผู้ใช้ที่ผ่านด่านนี้เข้าได้ทุกหน้าเท่ากันทุกคน
- `cashierId` ผูกกับ session user ปัจจุบันโดยอัตโนมัติตอน checkout (ไม่ให้เลือกเอง)
- ⛔ *(นอกขอบเขต v1)* **บวกการตรวจสิทธิ์ `VIEW` ต่อ resource** ตามที่กำหนดในระบบ Role-Based Permission
  (ดูหัวข้อ 4) — ผู้ใช้แต่ละคนเข้าได้เฉพาะหน้าที่บทบาทของตนอนุญาต
- ⛔ *(นอกขอบเขต v1)* ปุ่มชำระเงิน (checkout) ต้องมีสิทธิ์ `POS:ADD`, ปุ่ม Void ต้องมีสิทธิ์ `POS_HISTORY:DELETE`,
  ปุ่มปิดยอดต้องมีสิทธิ์ `POS_CLOSING:ADD`

---

## 7. Out of Scope (v1)

ระบุชัดเพื่อกันขอบเขตบวม — ออกแบบ schema/โครงสร้างให้ต่อยอดได้ในอนาคตแต่ไม่ทำใน v1 นี้:

**ฝั่งคลังสินค้า (เดิม)**
- หลายคลัง (multi-warehouse)
- การอนุมัติเบิก (approval workflow)

**ฝั่ง POS (ใหม่)**
- Refund บางส่วน / split payment ในบิลเดียว (v1 คือ void ทั้งบิลเท่านั้น จ่ายด้วยวิธีเดียวต่อบิล)
- ส่วนลดรายสินค้า / โปรโมชั่น / คูปอง (v1 มีแค่ส่วนลดท้ายบิล)
- เชื่อมเครื่องพิมพ์ใบเสร็จจริง (ESC/POS) และลิ้นชักเก็บเงิน (cash drawer) — v1 พิมพ์ผ่าน browser เท่านั้น
- ระบบหลายกะต่อวัน (multi-shift) และการเปิดกะ/นับเงินสดตั้งต้น (opening float) — v1 มีแค่ **ปิดยอดขายท้ายวัน
  1 ครั้ง/แคชเชียร์/วัน** (ดู F9) ไม่ใช่ระบบกะเต็มรูปแบบ
- ลูกค้า/สมาชิก (customer, loyalty program)
- บัตรเครดิต/เดบิต (CARD) — รอเชื่อม payment gateway จริงในเฟสถัดไป

**ฝั่งสิทธิ์ผู้ใช้ (Role-Based Permission)**
- **ระบบสิทธิ์ตามบทบาททั้งระบบอยู่นอกขอบเขต v1** — ไม่มีตาราง `Role` / `RolePermission`, ไม่มี `User.roleId`,
  ไม่มี page guard เช็ค `VIEW` และไม่มี action guard เช็ค `ADD`/`EDIT`/`DELETE`
  v1 มีด่านเดียวคือ **ล็อกอินแล้วหรือยัง** — ผ่านด่านนี้แล้วเข้าได้ทุกหน้า ทำได้ทุก action เท่ากันทุกคน
- แบบที่ออกแบบไว้แล้ว **ยังคงอยู่ในเอกสารนี้ในฐานะพิมพ์เขียวของเฟสถัดไป ไม่ใช่ข้อผูกพันของ v1** ได้แก่
  [§4 ระบบสิทธิ์ผู้ใช้](#4-ระบบสิทธิ์ผู้ใช้-better-auth--role-based-permission) ทั้งหัวข้อ · ส่วน `Role`,
  `RolePermission`, `User.roleId`, enum `PermissionAction`, enum `ResourceKey` ใน §2 Data Model ·
  F10 ใน §5 · route `/roles` และย่อหน้า Sidebar/Auth ใน §6 ·
  หัวข้อ "Phase ถัดไป (ยังไม่กำหนดวัน)" ท้าย §8 (เดิมคือ Phase 2.6)
- เมื่อยกมาทำจริงในเฟสถัดไป ขอบเขตต่อไปนี้ยังคงถูกกันออกอยู่ดี:
  - ผู้ใช้ 1 คนมีได้เพียง 1 บทบาท (ไม่รองรับหลายบทบาทซ้อนกันต่อผู้ใช้)
  - ไม่มีสิทธิ์ระดับ "แถว/รายการ" (row-level เช่น "เห็นเฉพาะบิลของตัวเอง") — คุมสิทธิ์ระดับหน้า/โมดูลเท่านั้น
  - ไม่มี audit log การเปลี่ยนแปลงสิทธิ์ (ใครแก้ role ให้ใคร เมื่อไหร่)

---

## 8. แผนการพัฒนา

### ✅ Phase 1 — Foundation (วันที่ 1)
ตั้งรากฐานโปรเจกต์ ฐานข้อมูล และสมองของโปรเจกต์

- [x] ตั้งโปรเจกต์ Next.js 16 (App Router) + TypeScript ด้วย pnpm
- [x] ติดตั้งและตั้งค่า Tailwind CSS v4 + shadcn/ui
- [x] ติดตั้ง Prisma + เขียน schema: `Product`, `StockTransaction`, `enum TransactionType {IN, OUT}`
- [x] เชื่อมต่อ PostgreSQL (ตั้ง `DATABASE_URL` ใน `.env`)
- [x] รัน migration ครั้งแรก (`prisma migrate dev --name init`)
- [x] เขียน seed script + Seed ข้อมูลตัวอย่าง **SKU-1001 ถึง SKU-1007**
- [x] วาง `CLAUDE.md` (สมองของโปรเจกต์: โครงสร้าง, คำสั่ง, convention)
- [x] ตรวจสอบ: `pnpm dev` เปิดได้ + `prisma studio` เห็นข้อมูล seed 7 รายการ

### ✅ Phase 2 — Core Features (วันที่ 2)
ฟีเจอร์หลักที่ใช้งานได้จริง

- [x] CRUD สินค้าครบวงจร (Create / Read / Update / Delete) ผ่าน Server Actions + Zod
- [x] หน้ารายการสินค้า + ค้นหา/กรอง
- [x] Stock In: ฟอร์ม → `prisma.$transaction` (สร้าง txn + เพิ่ม quantity)
- [x] Stock Out: ฟอร์ม → `prisma.$transaction` (ตรวจยอด + **กันเบิกเกิน** + สร้าง txn + ลด quantity)
- [x] Dashboard: สรุปยอด + มูลค่าสต็อก + รายการเคลื่อนไหวล่าสุด
- [x] แจ้งเตือนสินค้าใกล้หมด (`quantity ≤ reorderPoint`) + Badge นับจำนวน
- [x] Custom Slash Commands สำหรับงานที่ทำบ่อย (เช่น สร้าง component, generate CRUD, สร้าง migration)
- [x] ระบบ Auth (Better Auth): login / register / forgot-password / reset-password + guard ทุกหน้าด้วย proxy
      (Next.js 16)
- [x] หน้าเสริมตาม design + เชื่อมลิงก์ใน Sidebar/ProfileMenu: **รายงาน** (`/reports` — สรุป 30 วัน + กราฟ),
      **ผู้ใช้งาน** (`/users` — list จากตาราง user), **ตั้งค่า** (`/settings` — แก้โปรไฟล์/เปลี่ยนรหัสผ่านผ่าน Better Auth)

### ✅ Phase 2.5 — POS Module (แทรกต่อจาก Phase 2 ก่อนเริ่ม Phase 3)
เพิ่มระบบขายหน้าร้าน ต่อยอดจากกลไก Stock Out เดิม

- [x] เพิ่ม schema: `Sale`, `SaleItem`, enum `PaymentMethod`, enum `SaleStatus`, `StockTransaction.saleId` (FK optional)
- [x] รัน migration: `prisma migrate dev --name add_pos`
- [x] Server actions (Zod validation ตาม pattern เดียวกับ Stock In/Out เดิม):
  - `createSale` — checkout, atomic `$transaction`, กันขายเกินสต็อก
  - `voidSale` — atomic `$transaction`, ตรวจ same-day, สร้าง StockTransaction(IN) ชดเชย
  - `listSales`, `getSaleById` — สำหรับหน้าประวัติการขาย
- [x] Auto sale-number generator รูปแบบ `INV-000001` (หา max +1 แบบเดียวกับ SKU auto-gen)
- [x] หน้า `/pos` — product picker + cart + checkout dialog + receipt/print view
- [x] หน้า `/pos/history` — list + filter วันที่/สถานะ + void action
- [x] Sidebar: เพิ่มเมนู "ขายหน้าร้าน (POS)" และ "ประวัติการขาย"
- [x] Dashboard: การ์ดยอดขายวันนี้ / จำนวนบิลวันนี้ / รายการขายล่าสุด
- [x] `/reports`: กราฟยอดขาย 30 วัน, สินค้าขายดี Top N, สัดส่วนวิธีชำระเงิน
- [x] Seed script: เพิ่มตัวอย่างบิลขาย ~5-10 บิล (คละวิธีชำระเงิน + มีบิล voided อย่างน้อย 1 บิล) สำหรับ demo/report
- [x] เพิ่ม schema: `Category`, เปลี่ยน `Product.category` (String) เป็น `Product.categoryId` (FK → Category) +
      migrate ข้อมูลหมวดหมู่เดิมที่เป็น string ให้กลายเป็น Category record
- [x] เพิ่ม schema: `CashierClosing` + unique `(cashierId, closingDate)`
- [x] Server actions: `createCategory`, `updateCategory`, `deleteCategory` (block ถ้ามีสินค้าผูกอยู่)
- [x] Server actions: `closeCashierDay` (atomic — สรุปยอด + บันทึก CashierClosing), `getTodayClosingStatus`,
      `listClosingHistory`
- [x] แก้ `voidSale` ให้ตรวจก่อนว่ามี `CashierClosing` ของแคชเชียร์+วันนั้นแล้วหรือยัง ถ้ามี → ปฏิเสธการ void
- [x] หน้า `/categories` (list + create/edit/delete dialog)
- [x] หน้า `/pos/closing` (สรุปยอดวันนี้ + ฟอร์มนับเงินสด + ประวัติปิดยอด)
- [x] Sidebar: เพิ่มเมนู "หมวดหมู่สินค้า" และ "ปิดยอดประจำวัน"
- [x] ตรวจสอบ: ขายเกินสต็อกที่มี → ถูกปฏิเสธทั้งบิล ไม่ตัดสต็อกบางส่วน; checkout และ void เป็น atomic ทั้งคู่
      (ทดสอบ concurrent checkout ไม่ทำให้สต็อกติดลบ); ตัวเลข Dashboard/Reports ตรงกับข้อมูล Sale จริงเสมอ
      รวมถึงหลัง void; ลบหมวดหมู่ที่มีสินค้าผูกอยู่ไม่ได้; ปิดยอดซ้ำวันเดิมไม่ได้; void บิลหลังปิดยอดแล้วไม่ได้

> ℹ️ **Phase 2.6 (Role-Based Permission) ถูกยกออกจากไทม์ไลน์ v1 แล้ว** — checklist เดิมย้ายไปอยู่ท้ายหัวข้อนี้
> ใต้ Phase 5 ในชื่อ "Phase ถัดไป (ยังไม่กำหนดวัน)" · เหตุผลดูที่ [§7 Out of Scope](#7-out-of-scope-v1)

### 🚧 Phase 3 — Agentic Quality (วันที่ 3)
ยกระดับคุณภาพด้วย agent, MCP และ automation — sub-agent ครบแล้ว เหลือ MCP + hooks

- [x] Sub-agent: `code-reviewer` (รีวิวโค้ดตาม convention โปรเจกต์)
- [x] Sub-agent: `test-writer` (เขียน/เติม test ให้ฟีเจอร์)
- [x] Sub-agent: `security-auditor` (ตรวจช่องโหว่/แนวปฏิบัติด้านความปลอดภัย)
- [ ] MCP integration: **PostgreSQL MCP** (query/inspect DB) + **GitHub MCP** (issue/PR)
- [ ] Hooks: lint / format / test อัตโนมัติหลังแก้ไขโค้ด (post-edit hook)
- [ ] ตรวจสอบ: แก้โค้ดแล้ว hook รัน format + lint อัตโนมัติ, เรียก sub-agent ทำงานได้

### 👥 Phase 4 — Team & Containerization (วันที่ 4)
ทำงานเป็นทีมและแพ็กเป็น container

- [ ] แชร์ `.claude/` config ผ่าน Git ให้ทีมใช้ร่วมกัน (agents, commands, hooks, settings)
- [ ] Git workflow: commit message convention (Conventional Commits)
- [ ] PR template + แนวทาง code review
- [ ] `Dockerfile` แบบ multi-stage build (ใช้ Next.js `output: 'standalone'`)
- [ ] `docker-compose.yml` (บริการ app + postgres) + healthcheck
- [ ] CI ด้วย GitHub Actions: build + push image ไป `ghcr.io`
- [ ] ตรวจสอบ: `docker compose up` รันแอป + DB ได้ครบ, CI ผ่านและ push image สำเร็จ

### 🚀 Phase 5 — Production (วันที่ 5)
นำขึ้น production พร้อมความปลอดภัยและการดูแล

- [ ] Deploy บน VPS Ubuntu: SSH hardening (ปิด password login, key-only), สร้าง user ไม่ใช่ root
- [ ] UFW firewall (เปิดเฉพาะ 22/80/443)
- [ ] Nginx reverse proxy ไปยัง app container
- [ ] HTTPS ด้วย Let's Encrypt (certbot) + auto-renew
- [ ] CD อัตโนมัติ: pull image ใหม่ + zero-downtime restart
- [ ] Backup strategy: dump PostgreSQL ตามรอบ + เก็บนอกเครื่อง
- [ ] Rollback strategy: กลับไป image เวอร์ชันก่อนหน้าได้
- [ ] Monitoring: health check endpoint + alert เมื่อ service ล่ม
- [ ] ⏸️ **ต่อ mail provider จริง (SMTP/API) ใน `sendMail()` ที่ `lib/auth.ts`**
      — ⚠️ **รอผู้ใช้แจ้งว่าต่อ server และระบบอีเมลเรียบร้อยแล้วก่อน จึงเริ่มทำได้ ห้ามเริ่มเอง**
      ปัจจุบัน `sendMail()` พิมพ์ลิงก์ลง console เฉพาะตอน dev และ **throw ทิ้งบน production** เพื่อกันลิงก์
      รีเซ็ตรหัสผ่าน (เป็น credential ชั่วคราว) หลุดลง log — ถ้ายังไม่ต่อ ฟีเจอร์ลืมรหัสผ่านจะใช้ไม่ได้จริงบน
      production ทั้งที่ผู้ใช้ปลายทางยังเห็นข้อความ "ส่งลิงก์แล้ว" ตามปกติ (Better Auth เรียกเป็น background task
      แล้วดัก error ไว้เอง — error โผล่เฉพาะใน server log)
- [ ] ตรวจสอบ: เข้าผ่าน HTTPS ได้, deploy ใหม่ไม่มี downtime, กู้คืนจาก backup ได้,
      ขอลิงก์ลืมรหัสผ่านแล้วได้รับอีเมลจริงและตั้งรหัสผ่านใหม่สำเร็จ

### ⏭️ Phase ถัดไป (ยังไม่กำหนดวัน) — Role-Based Permission
> ⛔ **นอกขอบเขต v1** — พิมพ์เขียวสำหรับเฟสถัดไป (ดู [§7 Out of Scope](#7-out-of-scope-v1))
> เดิมคือ "Phase 2.6" ที่แทรกอยู่ระหว่าง Phase 2.5 กับ Phase 3 — ยกออกจากไทม์ไลน์ v1 แล้ว
> เริ่มทำเมื่อ Phase 1–5 ปิดครบและมีการอนุมัติขอบเขตใหม่ · ไม่นับรวมใน
> [§9 Definition of Done](#9-เกณฑ์ความสำเร็จโดยรวม-definition-of-done) ของ v1

เพิ่มระบบสิทธิ์ผู้ใช้ให้ Better Auth ครอบทุกหน้าที่มีอยู่ในระบบ (F1–F9)

- [ ] เพิ่ม schema: `Role`, `RolePermission`, enum `PermissionAction`, enum `ResourceKey`
- [ ] เพิ่ม `roleId` ให้ตาราง `user` ของ Better Auth ผ่าน `additionalFields` แล้ว sync ด้วย
      `npx @better-auth/cli generate`
- [ ] รัน migration: `prisma migrate dev --name add_rbac`
- [ ] Seed บทบาทเริ่มต้น 3 บทบาท: ผู้ดูแลระบบ (Full ทุก resource, `isSystem=true`), ผู้จัดการร้าน, แคชเชียร์
      ตามตารางสิทธิ์เริ่มต้นใน [4. ระบบสิทธิ์ผู้ใช้](#4-ระบบสิทธิ์ผู้ใช้-better-auth--role-based-permission)
- [ ] เขียน helper กลาง `requirePermission(resource, action)` เรียกใช้ต้นทุก Server Action ที่มีผลต่อข้อมูล
      (add/edit/delete) ของทุกโมดูล (Products, Categories, Stock In/Out, POS, POS History, POS Closing, Users)
- [ ] เพิ่ม page guard ฝั่ง server เช็คสิทธิ์ `VIEW` ก่อน render ทุกหน้า — ไม่ผ่าน → redirect ไปหน้า Access Denied
- [ ] Sidebar: กรองเมนูตามสิทธิ์ `VIEW` ของผู้ใช้ที่ login อยู่ (ซ่อนเมนูที่ไม่มีสิทธิ์)
- [ ] ปุ่ม เพิ่ม/แก้ไข/ลบ ในทุกหน้าที่มีอยู่แล้ว (Products, Categories, Stock In/Out, POS History) ผูกกับสิทธิ์
      ที่ตรงกันของ resource นั้น (ซ่อน/ปิดใช้งานเมื่อไม่มีสิทธิ์)
- [ ] Server actions: `createRole`, `updateRole`, `deleteRole` (block role ที่ `isSystem=true`), `assignUserRole`
- [ ] หน้า `/roles` — list บทบาท + ตาราง matrix แก้สิทธิ์ (View/Add/Edit/Delete + ปุ่มลัด Full/Readonly)
- [ ] หน้า `/users` — เพิ่มคอลัมน์ Role + dropdown เปลี่ยน role ต่อผู้ใช้
- [ ] Sidebar: เพิ่มเมนู "บทบาทและสิทธิ์" (แสดงเฉพาะผู้มีสิทธิ์ `USERS:EDIT`)
- [ ] ตรวจสอบ: ผู้ใช้ที่ `roleId=null` เข้าได้เฉพาะ `/settings`; ไม่มีสิทธิ์ View → เมนูหายและเข้า URL ตรงถูก
      block; ไม่มีสิทธิ์ Add/Edit/Delete → เรียก Server Action ตรงถูกปฏิเสธแม้ UI ไม่ได้ซ่อนปุ่ม; ลบ/เปลี่ยน role
      ผู้ดูแลระบบคนสุดท้ายไม่ได้; แก้ชื่อ/ลบบทบาทระบบไม่ได้

---

## 9. เกณฑ์ความสำเร็จโดยรวม (Definition of Done)
- ผู้ใช้สร้าง/แก้/ลบสินค้า และรับเข้า/เบิกจ่ายได้ครบ โดยยอดคงเหลือถูกต้องเสมอ
- ผู้ใช้ขายสินค้าได้ครบวงจร: เลือกสินค้า → ชำระเงิน (CASH/TRANSFER/QR) → ออกใบเสร็จ → สต็อกลดถูกต้องผ่านกลไก
  `StockTransaction` เดียวกับระบบเดิม
- **ไม่มีทางเบิกเกิน/ขายเกินยอดคงเหลือได้** ไม่ว่าจากเบิกจ่ายภายในหรือ POS (ผ่านการทดสอบ concurrent)
- Void บิลได้เฉพาะวันเดียวกับที่ขาย และคืนสต็อกถูกต้องโดยไม่ลบ/แก้ ledger เดิม
- Dashboard และ `/reports` แสดงภาพรวมสต็อก แจ้งเตือนใกล้หมด และยอดขายถูกต้องตรงกับข้อมูลจริงเสมอ
- หมวดหมู่สินค้าเป็น master data ที่จัดการ (เพิ่ม/แก้/ลบ) ได้ และผูกกับสินค้าแบบ referential integrity
  (ลบไม่ได้ถ้ายังมีสินค้าผูกอยู่)
- แคชเชียร์ปิดยอดขายประจำวันได้ถูกต้อง 1 ครั้ง/คน/วัน พร้อมส่วนต่างเงินสดที่คำนวณอัตโนมัติ และหลังปิดยอดแล้ว void
  บิลของวันนั้นไม่ได้อีก
- ผู้ใช้ต้องล็อกอินก่อนจึงเข้าถึงหน้าใด ๆ ได้ (login/register/forgot-password/reset-password ใช้งานได้ครบ และ
  proxy guard เด้งผู้ที่ยังไม่ล็อกอินไปหน้า login เสมอ) — **v1 ยังไม่แบ่งสิทธิ์รายหน้า/ราย action**
  ผู้ใช้ที่ล็อกอินแล้วเข้าถึงได้ทุกหน้าเท่ากัน
- ระบบขึ้น production ผ่าน HTTPS พร้อม CI/CD, backup และ monitoring
