/*
  Warnings:

  - You are about to drop the column `invoiceId` on the `Payment` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[studentId,feeItemId,session,semester]` on the table `Invoice` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `semester` to the `FeeItem` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "Semester" AS ENUM ('FIRST', 'SECOND');

-- DropForeignKey
ALTER TABLE "Payment" DROP CONSTRAINT "Payment_invoiceId_fkey";

-- DropIndex
DROP INDEX "Invoice_studentId_feeItemId_session_key";

-- DropIndex
DROP INDEX "Payment_invoiceId_status_idx";

-- AlterTable
ALTER TABLE "FeeItem" ADD COLUMN     "semester" "Semester" NOT NULL;

-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "semester" "Semester" NOT NULL DEFAULT 'FIRST';

-- AlterTable
ALTER TABLE "Payment" DROP COLUMN "invoiceId";

-- CreateTable
CREATE TABLE "PaymentAllocation" (
    "id" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PaymentAllocation_invoiceId_idx" ON "PaymentAllocation"("invoiceId");

-- CreateIndex
CREATE INDEX "PaymentAllocation_paymentId_idx" ON "PaymentAllocation"("paymentId");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentAllocation_paymentId_invoiceId_key" ON "PaymentAllocation"("paymentId", "invoiceId");

-- CreateIndex
CREATE INDEX "Invoice_semester_status_idx" ON "Invoice"("semester", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_studentId_feeItemId_session_semester_key" ON "Invoice"("studentId", "feeItemId", "session", "semester");

-- AddForeignKey
ALTER TABLE "PaymentAllocation" ADD CONSTRAINT "PaymentAllocation_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentAllocation" ADD CONSTRAINT "PaymentAllocation_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
