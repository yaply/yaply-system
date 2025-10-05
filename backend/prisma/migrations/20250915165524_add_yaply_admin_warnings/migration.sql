-- CreateTable
CREATE TABLE "YaplyAdminWarnings" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "comment_content" TEXT NOT NULL,
    "comment_attachment" TEXT NOT NULL,
    "issued_on" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "YaplyAdminWarnings_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "YaplyAdminWarnings" ADD CONSTRAINT "YaplyAdminWarnings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "Users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;
