/*
  Warnings:

  - The `top_moderators_by_bans` column on the `WebsiteAnalytics` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `top_moderators_by_mutes` column on the `WebsiteAnalytics` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `top_moderators_by_actions` column on the `WebsiteAnalytics` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "WebsiteAnalytics" DROP COLUMN "top_moderators_by_bans",
ADD COLUMN     "top_moderators_by_bans" JSONB,
DROP COLUMN "top_moderators_by_mutes",
ADD COLUMN     "top_moderators_by_mutes" JSONB,
DROP COLUMN "top_moderators_by_actions",
ADD COLUMN     "top_moderators_by_actions" JSONB;
