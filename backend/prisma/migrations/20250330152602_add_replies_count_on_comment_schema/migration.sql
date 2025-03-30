/*
  Warnings:

  - You are about to drop the column `has_more_replies` on the `Comment` table. All the data in the column will be lost.
  - You are about to drop the column `more_replies_count` on the `Comment` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Comment" DROP COLUMN "has_more_replies",
DROP COLUMN "more_replies_count",
ADD COLUMN     "reply_count" INTEGER NOT NULL DEFAULT 0;
