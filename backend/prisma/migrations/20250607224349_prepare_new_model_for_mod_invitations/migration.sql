-- CreateTable
CREATE TABLE "WebsiteModInvitations" (
    "id" TEXT NOT NULL,
    "invited_user_id" TEXT NOT NULL,
    "for_website_id" TEXT NOT NULL,
    "invited_at" BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()),

    CONSTRAINT "WebsiteModInvitations_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "WebsiteModInvitations" ADD CONSTRAINT "WebsiteModInvitations_invited_user_id_fkey" FOREIGN KEY ("invited_user_id") REFERENCES "Users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WebsiteModInvitations" ADD CONSTRAINT "WebsiteModInvitations_for_website_id_fkey" FOREIGN KEY ("for_website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE CASCADE;
