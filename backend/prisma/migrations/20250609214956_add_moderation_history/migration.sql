-- CreateTable
CREATE TABLE "ModerationHistory" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "website_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "issued_by_id" TEXT,
    "is_automatic" BOOLEAN NOT NULL DEFAULT false,
    "reason" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ModerationHistory_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "ModerationHistory" ADD CONSTRAINT "ModerationHistory_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "Users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationHistory" ADD CONSTRAINT "ModerationHistory_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationHistory" ADD CONSTRAINT "ModerationHistory_issued_by_id_fkey" FOREIGN KEY ("issued_by_id") REFERENCES "Users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;
