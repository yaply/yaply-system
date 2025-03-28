-- CreateEnum
CREATE TYPE "Provider" AS ENUM ('google', 'facebook', 'discord');

-- CreateTable
CREATE TABLE "Website" (
    "id" TEXT NOT NULL,
    "comment_sections" INTEGER NOT NULL DEFAULT 0,
    "reports" INTEGER NOT NULL DEFAULT 0,
    "pending_comments" INTEGER NOT NULL DEFAULT 0,
    "owner" TEXT NOT NULL,

    CONSTRAINT "Website_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommentSection" (
    "id" TEXT NOT NULL,
    "website_id" TEXT NOT NULL,
    "comments_count" INTEGER NOT NULL DEFAULT 0,
    "expires" BIGINT,

    CONSTRAINT "CommentSection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Comment" (
    "id" SERIAL NOT NULL,
    "comment_section_id" TEXT NOT NULL,
    "parent_comment_id" INTEGER,
    "nested_level" INTEGER NOT NULL DEFAULT 0,
    "upvotes" INTEGER NOT NULL DEFAULT 0,
    "downvotes" INTEGER NOT NULL DEFAULT 0,
    "commented_time" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "commenter_id" TEXT,
    "attachment" TEXT,

    CONSTRAINT "Comment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reports" (
    "report_id" SERIAL NOT NULL,
    "comment_id" INTEGER NOT NULL,
    "comment_section_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "report_reason" TEXT NOT NULL,
    "details" TEXT,
    "created_at" BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()),
    "resolved_at" BIGINT,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "delete_at" BIGINT,

    CONSTRAINT "Reports_pkey" PRIMARY KEY ("report_id")
);

-- CreateTable
CREATE TABLE "AutoFlag" (
    "auto_flag_id" SERIAL NOT NULL,
    "comment_id" INTEGER NOT NULL,
    "comment_section_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "auto_flag_reason" TEXT NOT NULL,
    "details" TEXT,
    "created_at" BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()),
    "resolved_at" BIGINT,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "delete_at" BIGINT,

    CONSTRAINT "AutoFlag_pkey" PRIMARY KEY ("auto_flag_id")
);

-- CreateTable
CREATE TABLE "Users" (
    "user_id" TEXT NOT NULL,
    "user_name" TEXT NOT NULL,
    "user_pfp" TEXT,
    "user_display_name" TEXT,
    "user_bio" TEXT,
    "user_comments" INTEGER NOT NULL DEFAULT 0,
    "user_password" TEXT,
    "user_email" TEXT NOT NULL,
    "oauth_provider" TEXT,
    "oauth_id" TEXT,
    "registered_at" BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()),

    CONSTRAINT "Users_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "OAuth" (
    "oauth_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "provider" "Provider" NOT NULL,
    "external_id" TEXT NOT NULL,
    "email" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OAuth_pkey" PRIMARY KEY ("oauth_id")
);

-- CreateTable
CREATE TABLE "CachedCommentActivity" (
    "id" SERIAL NOT NULL,
    "website_id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "comment_count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "CachedCommentActivity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Users_user_name_key" ON "Users"("user_name");

-- CreateIndex
CREATE UNIQUE INDEX "Users_user_email_key" ON "Users"("user_email");

-- CreateIndex
CREATE UNIQUE INDEX "Users_oauth_id_key" ON "Users"("oauth_id");

-- CreateIndex
CREATE UNIQUE INDEX "OAuth_external_id_key" ON "OAuth"("external_id");

-- CreateIndex
CREATE UNIQUE INDEX "CachedCommentActivity_date_key" ON "CachedCommentActivity"("date");

-- CreateIndex
CREATE INDEX "idx_cached_comment_activity_website_date" ON "CachedCommentActivity"("website_id", "date");

-- AddForeignKey
ALTER TABLE "Website" ADD CONSTRAINT "Website_owner_fkey" FOREIGN KEY ("owner") REFERENCES "Users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommentSection" ADD CONSTRAINT "CommentSection_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_comment_section_id_fkey" FOREIGN KEY ("comment_section_id") REFERENCES "CommentSection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_parent_comment_id_fkey" FOREIGN KEY ("parent_comment_id") REFERENCES "Comment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_commenter_id_fkey" FOREIGN KEY ("commenter_id") REFERENCES "Users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reports" ADD CONSTRAINT "Reports_comment_id_fkey" FOREIGN KEY ("comment_id") REFERENCES "Comment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reports" ADD CONSTRAINT "Reports_comment_section_id_fkey" FOREIGN KEY ("comment_section_id") REFERENCES "CommentSection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reports" ADD CONSTRAINT "Reports_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "Users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutoFlag" ADD CONSTRAINT "AutoFlag_comment_id_fkey" FOREIGN KEY ("comment_id") REFERENCES "Comment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutoFlag" ADD CONSTRAINT "AutoFlag_comment_section_id_fkey" FOREIGN KEY ("comment_section_id") REFERENCES "CommentSection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutoFlag" ADD CONSTRAINT "AutoFlag_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "Users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OAuth" ADD CONSTRAINT "OAuth_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "Users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CachedCommentActivity" ADD CONSTRAINT "CachedCommentActivity_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE CASCADE;
