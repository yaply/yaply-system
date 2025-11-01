-- CreateTable
CREATE TABLE "AttachmentsToBeDeleted" (
    "id" SERIAL NOT NULL,
    "file_url" TEXT NOT NULL,
    "user_id" TEXT,
    "comment_id" INTEGER,
    "type" TEXT NOT NULL,
    "marked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "delete_after" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AttachmentsToBeDeleted_pkey" PRIMARY KEY ("id")
);
