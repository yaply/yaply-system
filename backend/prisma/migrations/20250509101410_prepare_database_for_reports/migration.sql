/*
  Warnings:

  - You are about to drop the column `reports` on the `Website` table. All the data in the column will be lost.
  - Added the required column `reported_by_id` to the `Reports` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Reports" ADD COLUMN     "reported_by_id" TEXT NOT NULL,
ADD COLUMN     "resolved_action_taken" TEXT;

-- AlterTable
ALTER TABLE "Website" DROP COLUMN "reports";

-- AddForeignKey
ALTER TABLE "Reports" ADD CONSTRAINT "Reports_reported_by_id_fkey" FOREIGN KEY ("reported_by_id") REFERENCES "Users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;
