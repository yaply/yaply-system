-- AlterTable
ALTER TABLE "WebsiteAnalytics" ADD COLUMN     "active_users__percentage_change" TEXT,
ADD COLUMN     "comments_chart" JSONB,
ADD COLUMN     "flagged_content__percentange_change" TEXT,
ADD COLUMN     "total_comments__percentange_change" TEXT,
ADD COLUMN     "total_views__percentage_change" TEXT,
ADD COLUMN     "users_chart" JSONB;
