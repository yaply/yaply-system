import cron from "node-cron";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function handleDeleteModLogs() {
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

export default handleDeleteModLogs;