import cron from "node-cron";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function handleExpiredVerification() {
    // Runs every 15 minutes
    cron.schedule("*/15 * * * *", async () => {
    console.log("[CRON] Checking for expired email verifications...");

    const now = Math.floor(Date.now() / 1000);

    // find all expired + unverified entries
    const expiredEntries = await prisma.emailVerification.findMany({
        where: {
        has_verified: false,
        verification_limit_expires_on: { lt: now },
        },
    });

    if (expiredEntries.length === 0) {
        console.log("[CRON] No expired email verifications found.");
        return;
    }

    console.log(`[CRON] Found ${expiredEntries.length} expired unverified accounts.`);

    for (const entry of expiredEntries) {
        const userId = entry.user_id;

        try {
        await prisma.$transaction(async (tx) => {
            // delete websites (cascade handles comments, etc.)
            await tx.website.deleteMany({
            where: { owner_id: userId },
            });

            await tx.oAuth.deleteMany({
            where: { user_id: userId },
            });

            await tx.emailVerification.delete({
            where: { user_id: userId },
            });

            await tx.users.delete({
            where: { user_id: userId },
            });
        });

        console.log(`[CRON] Deleted unverified user ${userId}`);
        } catch (err) {
        console.error(`[CRON] Failed to delete unverified user ${userId}`, err);
        }
    }
    });
}

export default handleExpiredVerification;