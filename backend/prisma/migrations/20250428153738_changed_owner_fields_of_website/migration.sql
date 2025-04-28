/*
  Warnings:

  - You are about to drop the column `owner` on the `Website` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "Website" DROP CONSTRAINT "Website_owner_fkey";

-- AlterTable
ALTER TABLE "Website" DROP COLUMN "owner",
ADD COLUMN     "owner_id" TEXT NOT NULL DEFAULT '';

-- AddForeignKey
ALTER TABLE "Website" ADD CONSTRAINT "Website_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "Users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;
