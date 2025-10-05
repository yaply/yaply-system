/*
  Warnings:

  - You are about to drop the `WebsiteAnalystics` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "AnalyticsPeriod" AS ENUM ('7_DAYS', '30_DAYS', '90_DAYS', '365_DAYS');

-- DropForeignKey
ALTER TABLE "WebsiteAnalystics" DROP CONSTRAINT "WebsiteAnalystics_website_id_fkey";

-- DropTable
DROP TABLE "WebsiteAnalystics";

-- CreateTable
CREATE TABLE "WebsiteAnalytics" (
    "id" TEXT NOT NULL,
    "website_id" TEXT NOT NULL,
    "period" "AnalyticsPeriod" NOT NULL,
    "expires_at" INTEGER NOT NULL,
    "top_moderators" JSONB,
    "top_reports" JSONB,
    "total_flagged" TEXT,
    "pending_review" TEXT,
    "total_banned" TEXT,
    "total_auto_flagged" TEXT,
    "active_timeouts" TEXT,
    "top_moderators_by_bans" TEXT,
    "top_moderators_by_mutes" TEXT,
    "top_moderators_by_actions" TEXT,
    "top_countries" JSONB,

    CONSTRAINT "WebsiteAnalytics_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WebsiteAnalytics_website_id_period_key" ON "WebsiteAnalytics"("website_id", "period");

-- AddForeignKey
ALTER TABLE "WebsiteAnalytics" ADD CONSTRAINT "WebsiteAnalytics_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE CASCADE;
