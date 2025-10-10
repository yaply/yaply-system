-- AlterTable
ALTER TABLE "WebsiteModInvitations" ADD COLUMN     "invited_for" TEXT;

-- CreateTable
CREATE TABLE "_WebsiteAdmins" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_WebsiteAdmins_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_WebsiteAdmins_B_index" ON "_WebsiteAdmins"("B");

-- AddForeignKey
ALTER TABLE "_WebsiteAdmins" ADD CONSTRAINT "_WebsiteAdmins_A_fkey" FOREIGN KEY ("A") REFERENCES "Users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_WebsiteAdmins" ADD CONSTRAINT "_WebsiteAdmins_B_fkey" FOREIGN KEY ("B") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE CASCADE;
