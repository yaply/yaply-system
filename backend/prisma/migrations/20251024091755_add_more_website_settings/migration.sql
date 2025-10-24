-- AlterTable
ALTER TABLE "Website" ADD COLUMN     "allow_attachments" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "minimum_member_age_for_attachments_in_days" INTEGER NOT NULL DEFAULT 0;
