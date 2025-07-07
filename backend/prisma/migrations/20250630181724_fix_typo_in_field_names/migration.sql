/*
  Warnings:

  - You are about to drop the column `flagged_content__percentange_change` on the `WebsiteAnalytics` table. All the data in the column will be lost.
  - You are about to drop the column `total_comments__percentange_change` on the `WebsiteAnalytics` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "WebsiteAnalytics" DROP COLUMN "flagged_content__percentange_change",
DROP COLUMN "total_comments__percentange_change",
ADD COLUMN     "flagged_content__percentage_change" TEXT,
ADD COLUMN     "total_comments__percentage_change" TEXT;
