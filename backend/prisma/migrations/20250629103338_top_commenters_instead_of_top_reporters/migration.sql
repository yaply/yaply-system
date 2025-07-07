/*
  Warnings:

  - You are about to drop the column `top_reports` on the `WebsiteAnalytics` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "WebsiteAnalytics" DROP COLUMN "top_reports",
ADD COLUMN     "top_commenters" JSONB;
