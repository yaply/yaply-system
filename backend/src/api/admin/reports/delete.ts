import express from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';
import dotenv from 'dotenv';
import { sendEmail } from './send_email'; // Import the sendEmail function

dotenv.config();

const router = express.Router();
const prisma = new PrismaClient();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

router.post('/', authMiddleware, authLimiter, async (req, res) => {
    if (req.method !== 'POST') {
        res.status(405).json({ message: 'Method not allowed' });
        return;
    }

    const { report_id, user_id, action_taken, details = null, comment_id } = req.body;
    const adminKey = req.cookies?.admin_key;

    if (adminKey !== process.env.ADMIN_KEY) {
        res.status(401).json({ message: 'Not authorized' });
        return;
    }

    // Fetch the report
    const report = await prisma.yaplyAdminReports.findUnique({
        where: { report_id: report_id },
        include: {
            comment: true // this will already return `content`, `attachment`, and all scalar fields
        }
    });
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

    if (action_taken === 'resolve') {
        await prisma.yaplyAdminReports.delete({ where: { report_id: report_id } });
        res.status(200).json({ message: 'Report resolved and deleted.' });
        return;
    }

    if (action_taken === 'delete-account') {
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

    if (action_taken === 'warn') {
        const userEmail = user.user_email;

        await sendEmail(
            userEmail,
            'Yaply Warning: Account Violation',
            'warning.html',
            details || 'Violation of our community guidelines or terms of service.'
        );

        // create warning
        await prisma.yaplyAdminWarnings.create({
            data: {
                user_id: user_id,
                text: details || 'Violation of our community guidelines or terms of service.',
                comment_content: report.comment.content || null,
                comment_attachment: report.comment.attachment || null,

            }
        });

        await prisma.yaplyAdminReports.delete({ where: { report_id: report_id } });


        res.status(200).json({ message: 'Warning sent and report resolved.' });
        return;
    }

    if (action_taken === 'delete' && comment_id) {
        // Fetch the comment by comment_id
        const comment = await prisma.comment.findUnique({
            where: { id: comment_id },
            select: { id: true, nested_level: true, commentSection: { select: { website_id: true } } }
        });

        if (!comment) {
            res.status(404).json({ message: 'Comment not found' });
            return;
        }

        if (comment.nested_level === 0) {
            // Hard delete comment
            await prisma.comment.delete({
                where: { id: comment_id }
            });
        } else {
            // Soft delete comment
            await prisma.comment.update({
                where: { id: comment_id },
                data: {
                    is_deleted: true,
                    content: null,
                    attachment: null,
                    is_edited: false,
                    commenter_id: null
                }
            });
        }

        await prisma.yaplyAdminReports.delete({ where: { report_id: report_id } });
        res.status(200).json({ message: 'Comment deleted and report resolved.' });
        return;
    }

    res.status(400).json({ message: 'Invalid action_taken value.' });
});

export default router;