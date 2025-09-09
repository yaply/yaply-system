-- CreateTable
CREATE TABLE "YaplyAdminReports" (
    "report_id" SERIAL NOT NULL,
    "comment_id" INTEGER NOT NULL,
    "comment_section_id" TEXT NOT NULL,
    "website_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "reported_by_id" TEXT NOT NULL,
    "report_reason" TEXT NOT NULL,
    "details" TEXT,
    "created_at" BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()),
    "resolved_at" BIGINT,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "delete_at" BIGINT,
    "resolved_action_taken" TEXT,

    CONSTRAINT "YaplyAdminReports_pkey" PRIMARY KEY ("report_id")
);

-- AddForeignKey
ALTER TABLE "YaplyAdminReports" ADD CONSTRAINT "YaplyAdminReports_comment_id_fkey" FOREIGN KEY ("comment_id") REFERENCES "Comment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "YaplyAdminReports" ADD CONSTRAINT "YaplyAdminReports_comment_section_id_fkey" FOREIGN KEY ("comment_section_id") REFERENCES "CommentSection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "YaplyAdminReports" ADD CONSTRAINT "YaplyAdminReports_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "YaplyAdminReports" ADD CONSTRAINT "YaplyAdminReports_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "Users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "YaplyAdminReports" ADD CONSTRAINT "YaplyAdminReports_reported_by_id_fkey" FOREIGN KEY ("reported_by_id") REFERENCES "Users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;
