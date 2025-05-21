-- AlterTable
ALTER TABLE "Comment" ADD COLUMN     "is_edited" BOOLEAN DEFAULT false;

-- CreateTable
CREATE TABLE "_WebsiteModerators" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_WebsiteModerators_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_WebsiteModerators_B_index" ON "_WebsiteModerators"("B");

-- AddForeignKey
ALTER TABLE "_WebsiteModerators" ADD CONSTRAINT "_WebsiteModerators_A_fkey" FOREIGN KEY ("A") REFERENCES "Users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_WebsiteModerators" ADD CONSTRAINT "_WebsiteModerators_B_fkey" FOREIGN KEY ("B") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE CASCADE;
