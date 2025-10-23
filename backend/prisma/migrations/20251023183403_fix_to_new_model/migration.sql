-- AlterTable
ALTER TABLE "DeletedComment" ALTER COLUMN "attachment_is_spoiler" DROP NOT NULL,
ALTER COLUMN "is_edited" DROP NOT NULL;
