/*
  Warnings:

  - The values [major_outage,partial_outage,degraded_performance] on the enum `StatusesTypes` will be removed. If these variants are still used in the database, this will fail.
  - Added the required column `affects` to the `Statuses` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "Affects" AS ENUM ('comment_interface', 'dashboard', 'cdn_and_assets', 'email_system', 'api', 'misc');

-- AlterEnum
BEGIN;
CREATE TYPE "StatusesTypes_new" AS ENUM ('degraded', 'partial', 'major', 'critical');
ALTER TABLE "Statuses" ALTER COLUMN "type" TYPE "StatusesTypes_new" USING ("type"::text::"StatusesTypes_new");
ALTER TYPE "StatusesTypes" RENAME TO "StatusesTypes_old";
ALTER TYPE "StatusesTypes_new" RENAME TO "StatusesTypes";
DROP TYPE "StatusesTypes_old";
COMMIT;

-- AlterTable
ALTER TABLE "Statuses" ADD COLUMN     "affects" "Affects" NOT NULL;
