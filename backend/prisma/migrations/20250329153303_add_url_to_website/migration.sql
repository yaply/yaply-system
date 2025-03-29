/*
  Warnings:

  - You are about to drop the column `expires` on the `CommentSection` table. All the data in the column will be lost.
  - Added the required column `url` to the `Website` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "CommentSection" DROP COLUMN "expires",
ADD COLUMN     "created_at" BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW());

-- AlterTable
ALTER TABLE "Website" ADD COLUMN     "url" TEXT NOT NULL;
