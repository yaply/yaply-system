/*
  Warnings:

  - A unique constraint covering the columns `[pinned_comment_id]` on the table `CommentSection` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "CommentSection" ADD COLUMN     "pinned_comment_id" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "CommentSection_pinned_comment_id_key" ON "CommentSection"("pinned_comment_id");

-- AddForeignKey
ALTER TABLE "CommentSection" ADD CONSTRAINT "CommentSection_pinned_comment_id_fkey" FOREIGN KEY ("pinned_comment_id") REFERENCES "Comment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
