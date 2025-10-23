-- CreateTable
CREATE TABLE "DeletedComment" (
    "id" SERIAL NOT NULL,
    "original_comment_id" INTEGER NOT NULL,
    "website_id" TEXT NOT NULL,
    "comment_section_id" TEXT NOT NULL,
    "parent_comment_id" INTEGER,
    "nested_level_2_comment_id" TEXT,
    "nested_level" INTEGER NOT NULL,
    "upvotes" INTEGER NOT NULL DEFAULT 0,
    "downvotes" INTEGER NOT NULL DEFAULT 0,
    "relevance" INTEGER NOT NULL DEFAULT 0,
    "commented_time" TIMESTAMP(3) NOT NULL,
    "commenter_id" TEXT,
    "replying_to_id" TEXT,
    "attachment" TEXT,
    "attachment_is_spoiler" BOOLEAN NOT NULL DEFAULT false,
    "content" TEXT,
    "is_edited" BOOLEAN NOT NULL DEFAULT false,
    "is_deleted" BOOLEAN NOT NULL DEFAULT true,
    "reply_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeletedComment_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "DeletedComment" ADD CONSTRAINT "DeletedComment_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE CASCADE;
