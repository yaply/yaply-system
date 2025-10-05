import cron from "node-cron";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function handleUnbans() {
    cron.schedule('*/1 * * * *', async () => {
        // Remove bans that should expire

        const now = new Date();
        // Find all bans that should be unbanned
        const expiredBans = await prisma.websiteBan.findMany({
            where: {
                unban_at: {
                    lte: now,
                },
            },
        });

        // Remove the expired bans
        await prisma.websiteBan.deleteMany({
            where: {
                id: {
                    in: expiredBans.map(ban => ban.id),
                },
            },
        });

        // Create a moderationHistory entry for each unbanned user
        await Promise.all(
            expiredBans.map(ban =>
                prisma.moderationHistory.create({
                    data: {
                        website_id: ban.website_id,
                        user_id: ban.user_id,
                        issued_by_id: null, // Set to null or replace with appropriate value
                        reason: ban.reason,
                        created_at: new Date(),
                        type: 'unmute',
                        is_automatic: true
                    },
                })
            )
        );
    });
}

function handleClearModLogs() {
    cron.schedule('*/5 * * * *', async () => {
        // Remove mod logs that should expire

        const now = new Date();

        const reportsToDelete = await prisma.reports.findMany({
            where: {
                delete_at: {
                    lte: now.getTime(),
                },
            },
        });

        const autoFlagsToDelete = await prisma.autoFlag.findMany({
            where: {
                delete_at: {
                    lte: now.getTime(),
                },
            },
        });

        await prisma.reports.deleteMany({
            where: {
                report_id: {
                    in: reportsToDelete.map(report => report.report_id),
                },
            },
        });

        await prisma.autoFlag.deleteMany({
            where: {
                auto_flag_id: {
                    in: autoFlagsToDelete.map(autoflag => autoflag.auto_flag_id),
                },
            },
        });
    });
}

export default handleUnbans;