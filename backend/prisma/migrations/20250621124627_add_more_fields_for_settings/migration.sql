-- AlterTable
ALTER TABLE "Website" ADD COLUMN     "auto_action_rules" JSONB,
ADD COLUMN     "bad_word_filter" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "enable_auto_flag" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "spam_protection" BOOLEAN NOT NULL DEFAULT false;
