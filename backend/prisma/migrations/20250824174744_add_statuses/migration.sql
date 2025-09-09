-- CreateEnum
CREATE TYPE "StatusesTypes" AS ENUM ('major_outage', 'partial_outage', 'degraded_performance');

-- CreateTable
CREATE TABLE "Statuses" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "initial_message" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TEXT,
    "type" "StatusesTypes" NOT NULL,

    CONSTRAINT "Statuses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StatusUpdates" (
    "status_id" TEXT NOT NULL,
    "id" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "posted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_resolving_issue" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "StatusUpdates_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "StatusUpdates" ADD CONSTRAINT "StatusUpdates_status_id_fkey" FOREIGN KEY ("status_id") REFERENCES "Statuses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
