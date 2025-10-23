/*
  Warnings:

  - Made the column `attachment_is_spoiler` on table `DeletedComment` required. This step will fail if there are existing NULL values in that column.
  - Made the column `is_edited` on table `DeletedComment` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "DeletedComment" ALTER COLUMN "attachment_is_spoiler" SET NOT NULL,
ALTER COLUMN "is_edited" SET NOT NULL;

-- AddForeignKey
ALTER TABLE "DeletedComment" ADD CONSTRAINT "DeletedComment_commenter_id_fkey" FOREIGN KEY ("commenter_id") REFERENCES "Users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeletedComment" ADD CONSTRAINT "DeletedComment_replying_to_id_fkey" FOREIGN KEY ("replying_to_id") REFERENCES "Users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;
