/*
  Warnings:

  - The `resolved_at` column on the `Statuses` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "Statuses" DROP COLUMN "resolved_at",
ADD COLUMN     "resolved_at" TIMESTAMP(3);
