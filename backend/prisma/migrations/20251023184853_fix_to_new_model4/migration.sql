-- CreateTable
CREATE TABLE "DeletedCommentReport" (
    "id" SERIAL NOT NULL,
    "deleted_comment_id" INTEGER NOT NULL,
    "report_reason" TEXT,
    "details" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved" BOOLEAN NOT NULL,
    "resolved_action_taken" TEXT,
    "resolved_at" INTEGER,
    "delete_at" INTEGER,

    CONSTRAINT "DeletedCommentReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeletedCommentAutoFlag" (
    "id" SERIAL NOT NULL,
    "deleted_comment_id" INTEGER NOT NULL,
    "bad_words" JSONB,
    "resolved" BOOLEAN NOT NULL,
    "resolved_action_taken" TEXT,
    "resolved_at" INTEGER,
    "delete_at" INTEGER,

    CONSTRAINT "DeletedCommentAutoFlag_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "DeletedCommentReport" ADD CONSTRAINT "DeletedCommentReport_deleted_comment_id_fkey" FOREIGN KEY ("deleted_comment_id") REFERENCES "DeletedComment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeletedCommentAutoFlag" ADD CONSTRAINT "DeletedCommentAutoFlag_deleted_comment_id_fkey" FOREIGN KEY ("deleted_comment_id") REFERENCES "DeletedComment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
