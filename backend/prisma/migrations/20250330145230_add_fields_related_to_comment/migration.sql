-- AlterTable
ALTER TABLE "Comment" ADD COLUMN     "has_more_replies" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "more_replies_count" INTEGER NOT NULL DEFAULT 0;
