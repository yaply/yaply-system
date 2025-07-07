/*
  Warnings:

  - You are about to drop the column `total_flagged` on the `WebsiteAnalytics` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "WebsiteAnalytics" DROP COLUMN "total_flagged",
ADD COLUMN     "total_reported" TEXT;
