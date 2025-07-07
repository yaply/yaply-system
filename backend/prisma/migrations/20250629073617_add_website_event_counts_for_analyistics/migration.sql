-- AlterTable
ALTER TABLE "WebsiteAnalytics" ADD COLUMN     "active_users" TEXT,
ADD COLUMN     "flagged_content" TEXT,
ADD COLUMN     "total_comments" TEXT,
ADD COLUMN     "total_views" TEXT;

-- CreateTable
CREATE TABLE "WebsiteViewEvent" (
    "id" TEXT NOT NULL,
    "website_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WebsiteViewEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WebsiteActivityEvent" (
    "id" TEXT NOT NULL,
    "website_id" TEXT NOT NULL,
    "user_id" TEXT,
    "action" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WebsiteActivityEvent_pkey" PRIMARY KEY ("id")
);
