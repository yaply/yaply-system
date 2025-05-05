import cron from "node-cron";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function handleUnbans() {
    cron.schedule('*/1 * * * *', async () => {
        // Remove bans that should expire

        const now = new Date();
        await prisma.websiteBan.deleteMany({
            where: {
                unban_at: {
                    lte: now,
                },
            },
        });
    });
}

export default handleUnbans;