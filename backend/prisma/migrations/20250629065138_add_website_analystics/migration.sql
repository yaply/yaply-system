-- CreateTable
CREATE TABLE "WebsiteAnalystics" (
    "website_id" TEXT NOT NULL,
    "top_moderators" JSONB,
    "top_reports" JSONB,
    "total_flagged" TEXT,
    "pending_review" TEXT,
    "total_banned" TEXT,
    "total_auto_flagged" TEXT,
    "banned_this_month" TEXT,
    "active_timeouts" TEXT,
    "auto_flagged_month" TEXT,
    "top_mods_by_bans_month" TEXT,
    "top_mods_by_mutes_month" TEXT,
    "top_mods_by_actions_month" TEXT,
    "top_countries" JSONB,

    CONSTRAINT "WebsiteAnalystics_pkey" PRIMARY KEY ("website_id")
);

-- AddForeignKey
ALTER TABLE "WebsiteAnalystics" ADD CONSTRAINT "WebsiteAnalystics_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
