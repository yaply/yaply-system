/*
  Warnings:

  - You are about to drop the column `top_moderators_by_actions` on the `WebsiteAnalytics` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "WebsiteAnalytics" DROP COLUMN "top_moderators_by_actions",
ADD COLUMN     "top_moderators_by_warns" JSONB;
