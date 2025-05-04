-- CreateTable
CREATE TABLE "WebsiteBan" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "website_id" TEXT NOT NULL,
    "reason" TEXT NOT NULL DEFAULT '',
    "banned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unban_at" TIMESTAMP(3),
    "issued_by_id" TEXT,

    CONSTRAINT "WebsiteBan_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "WebsiteBan" ADD CONSTRAINT "WebsiteBan_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "Users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WebsiteBan" ADD CONSTRAINT "WebsiteBan_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WebsiteBan" ADD CONSTRAINT "WebsiteBan_issued_by_id_fkey" FOREIGN KEY ("issued_by_id") REFERENCES "Users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;
