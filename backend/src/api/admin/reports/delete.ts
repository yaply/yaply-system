import express from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';
import dotenv from 'dotenv';
import { sendEmail } from './send_email'; // Import the sendEmail function

dotenv.config();

const router = express.Router();
const prisma = new PrismaClient();

router.post('/', authMiddleware, async (req, res) => {
    if (req.method !== 'POST') {
        res.status(405).json({ message: 'Method not allowed' });
        return;
    }

    const { report_id, user_id, action_taken, details = null } = req.body;
    const adminKey = req.cookies?.admin_key;

    if (adminKey !== process.env.ADMIN_KEY) {
        res.status(401).json({ message: 'Not authorized' });
        return;
    }

    // Fetch the report
    const report = await prisma.yaplyAdminReports.findUnique({ where: { report_id: report_id } });
    if (!report) {
        res.status(404).json({ message: 'Report not found' });
        return;
    }

    // Fetch the user
    const user = await prisma.users.findUnique({ where: { user_id: user_id } });
    if (!user) {
        res.status(404).json({ message: 'User not found' });
        return;
    }

    if (action_taken === 'none') {
        await prisma.yaplyAdminReports.delete({ where: { report_id: report_id } });
        res.status(200).json({ message: 'Report resolved and deleted.' });
        return;
    }

    if (action_taken === 'delete_account') {
        // Fetch user's email before deleting
        const userEmail = user.user_email;
        // Leave space for sending email notification to user
        await sendEmail(
            userEmail,
            'Yaply Warning: Account Deletion',
            'warning.html',
            details || 'Violation of our community guidelines or terms of service.'
        );

        // Use transaction to ensure all deletions happen together
        await prisma.$transaction(async (tx) => {
            // Delete all websites owned by the user (cascades to comments, sections, etc.)
            const deletedWebsites = await tx.website.deleteMany({
                where: { owner_id: user_id }
            });

            // Delete OAuth records for this user
            await tx.oAuth.deleteMany({
                where: { user_id: user_id }
            });

            // Finally, delete the user account
            await tx.users.delete({
                where: { user_id: user_id }
            });

            console.log(`User ${user_id} and ${deletedWebsites.count} websites deleted successfully`);
        });

        await prisma.yaplyAdminReports.delete({ where: { report_id: report_id } });
        res.status(200).json({ message: 'User account deleted and report resolved.' });
        return;
    }

    if (action_taken === 'warning') {
        const userEmail = user.user_email;

        await sendEmail(
            userEmail,
            'Yaply Warning: Account Violation',
            'warning.html',
            details || 'Violation of our community guidelines or terms of service.'
        );

        await prisma.yaplyAdminReports.delete({ where: { report_id: report_id } });
        res.status(200).json({ message: 'Warning sent and report resolved.' });
        return;
    }

    res.status(400).json({ message: 'Invalid action_taken value.' });
});

export default router;