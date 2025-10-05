/*
  Warnings:

  - You are about to drop the column `replying_to` on the `Comment` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Comment" DROP COLUMN "replying_to",
ADD COLUMN     "replying_to_id" TEXT;

-- AddForeignKey
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_replying_to_id_fkey" FOREIGN KEY ("replying_to_id") REFERENCES "Users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;
