-- Phase 2.5 — POS Module + Category master data
--
-- หมายเหตุ: ส่วนของ Category เขียนมือแทน SQL ที่ prisma migrate diff สร้างให้
-- เพราะของเดิมเป็น `DROP COLUMN "category"` + `ADD COLUMN "categoryId" TEXT NOT NULL`
-- ซึ่งจะทิ้งข้อมูลหมวดหมู่เดิมทั้งหมด และล้มทันทีบนตารางที่มีข้อมูลอยู่แล้ว
-- ที่นี่จึงย้ายข้อมูลก่อน แล้วค่อยบังคับ NOT NULL

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'TRANSFER', 'QR');

-- CreateEnum
CREATE TYPE "SaleStatus" AS ENUM ('COMPLETED', 'VOIDED');

-- CreateTable
CREATE TABLE "category" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "category_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "category_name_key" ON "category"("name");

-- ─────────────────────────────────────────────────────────────────────────────
-- Data migration: product.category (text) → category table + product.categoryId
-- ─────────────────────────────────────────────────────────────────────────────

-- 1) สร้าง Category record จากค่าหมวดหมู่เดิมที่ไม่ซ้ำกัน (id เลียนแบบรูปแบบ cuid)
INSERT INTO "category" ("id", "name", "createdAt", "updatedAt")
SELECT
    'c' || substr(md5(random()::text || p."category"), 1, 24),
    p."category",
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM (SELECT DISTINCT "category" FROM "product" WHERE "category" IS NOT NULL AND "category" <> '') p;

-- 2) เพิ่มคอลัมน์แบบ nullable ไว้ก่อน
ALTER TABLE "product" ADD COLUMN "categoryId" TEXT;

-- 3) เติมค่าจากชื่อหมวดหมู่เดิม
UPDATE "product" p
SET "categoryId" = c."id"
FROM "category" c
WHERE c."name" = p."category";

-- 4) เผื่อกรณีมีสินค้าที่หมวดหมู่ว่าง — โยนเข้าหมวด "ไม่ระบุหมวดหมู่"
INSERT INTO "category" ("id", "name", "createdAt", "updatedAt")
SELECT 'c' || substr(md5(random()::text || 'uncategorized'), 1, 24), 'ไม่ระบุหมวดหมู่', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE EXISTS (SELECT 1 FROM "product" WHERE "categoryId" IS NULL)
  AND NOT EXISTS (SELECT 1 FROM "category" WHERE "name" = 'ไม่ระบุหมวดหมู่');

UPDATE "product"
SET "categoryId" = (SELECT "id" FROM "category" WHERE "name" = 'ไม่ระบุหมวดหมู่')
WHERE "categoryId" IS NULL;

-- 5) ย้ายข้อมูลครบแล้ว จึงบังคับ NOT NULL และทิ้งคอลัมน์เดิมได้อย่างปลอดภัย
ALTER TABLE "product" ALTER COLUMN "categoryId" SET NOT NULL;

-- DropIndex
DROP INDEX "product_category_idx";

-- AlterTable
ALTER TABLE "product" DROP COLUMN "category";

-- AlterTable
ALTER TABLE "stock_transaction" ADD COLUMN     "saleId" TEXT;

-- CreateTable
CREATE TABLE "sale" (
    "id" TEXT NOT NULL,
    "saleNumber" TEXT NOT NULL,
    "status" "SaleStatus" NOT NULL DEFAULT 'COMPLETED',
    "subtotal" DECIMAL(12,2) NOT NULL,
    "discount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(12,2) NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL,
    "amountReceived" DECIMAL(12,2) NOT NULL,
    "changeDue" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "note" TEXT,
    "cashierId" TEXT NOT NULL,
    "voidedAt" TIMESTAMP(3),
    "voidedById" TEXT,
    "voidReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_item" (
    "id" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "subtotal" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "sale_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cashier_closing" (
    "id" TEXT NOT NULL,
    "cashierId" TEXT NOT NULL,
    "closingDate" DATE NOT NULL,
    "totalSales" DECIMAL(12,2) NOT NULL,
    "totalCash" DECIMAL(12,2) NOT NULL,
    "totalTransfer" DECIMAL(12,2) NOT NULL,
    "totalQR" DECIMAL(12,2) NOT NULL,
    "billCount" INTEGER NOT NULL,
    "voidedCount" INTEGER NOT NULL,
    "countedCash" DECIMAL(12,2) NOT NULL,
    "difference" DECIMAL(12,2) NOT NULL,
    "note" TEXT,
    "closedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cashier_closing_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sale_saleNumber_key" ON "sale"("saleNumber");

-- CreateIndex
CREATE INDEX "sale_createdAt_idx" ON "sale"("createdAt");

-- CreateIndex
CREATE INDEX "sale_cashierId_idx" ON "sale"("cashierId");

-- CreateIndex
CREATE INDEX "sale_status_idx" ON "sale"("status");

-- CreateIndex
CREATE INDEX "sale_item_saleId_idx" ON "sale_item"("saleId");

-- CreateIndex
CREATE INDEX "sale_item_productId_idx" ON "sale_item"("productId");

-- CreateIndex
CREATE INDEX "cashier_closing_closingDate_idx" ON "cashier_closing"("closingDate");

-- CreateIndex
CREATE UNIQUE INDEX "cashier_closing_cashierId_closingDate_key" ON "cashier_closing"("cashierId", "closingDate");

-- CreateIndex
CREATE INDEX "product_categoryId_idx" ON "product"("categoryId");

-- CreateIndex
CREATE INDEX "stock_transaction_saleId_idx" ON "stock_transaction"("saleId");

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transaction" ADD CONSTRAINT "stock_transaction_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sale"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale" ADD CONSTRAINT "sale_cashierId_fkey" FOREIGN KEY ("cashierId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale" ADD CONSTRAINT "sale_voidedById_fkey" FOREIGN KEY ("voidedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_item" ADD CONSTRAINT "sale_item_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sale"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_item" ADD CONSTRAINT "sale_item_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cashier_closing" ADD CONSTRAINT "cashier_closing_cashierId_fkey" FOREIGN KEY ("cashierId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
