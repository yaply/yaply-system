import express, { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

// Endpoint to ban a user from a website
router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const { website_id, user_id, banned_user_ids, ban_reason, ban_permanent, ban_for_time, delete_comments } = req.body as {
        website_id: string;
        user_id: string;
        banned_user_ids: string[];
        ban_reason?: string;
        ban_permanent: boolean;
        ban_for_time?: string;
        delete_comments?: string;
    };

    console.log("Ban for time:", ban_for_time);
    console.log("Ban permanent:", ban_permanent);

    if (website_id === undefined || user_id === undefined || banned_user_ids === undefined || ban_permanent === undefined || delete_comments === undefined) {
        res.status(400).json({ message: 'Missing required fields.', status: 'error' });
        return;
    }

    if (user_id !== req.user?.userId) {
        res.status(400).json({ message: 'You may not perform actions on behalf of another user.', status: 'error' });
        return;
    }

    try {
        // Check if the website exists and if the user is a moderator
        const website = await prisma.website.findUnique({
            where: { id: website_id },
            include: { moderators: true },
        });

        if (!website) {
            res.status(404).json({ message: 'Website not found.', status: 'error' });
            return;
        }

        const isModerator = website.moderators.some(moderator => moderator.user_id === req.user?.userId);

        if (!isModerator) {
            res.status(403).json({ message: 'You do not have permission to ban users on this website.', status: 'error' });
            return;
        }

        if (isModerator && website.moderators.some(moderator => moderator.user_id === user_id)) {
            res.status(403).json({ message: 'You may not ban other moderators.', status: 'error' });
            return;
        }
        // Limit to banning up to 10 users at once
        if (!Array.isArray(banned_user_ids) || banned_user_ids.length === 0 || banned_user_ids.length > 10) {
            res.status(400).json({ message: 'You must provide between 1 and 10 user IDs to ban.', status: 'error' });
            return;
        }

        // Check if any of the users are already banned (batch query)
        const existingBans = await prisma.websiteBan.findMany({
            where: {
                website_id: website_id,
                user_id: { in: banned_user_ids },
            },
            select: { user_id: true },
        });
        const alreadyBannedIds = new Set(existingBans.map(ban => ban.user_id));

        // Filter out already banned users
        const toBanIds = banned_user_ids.filter(id => !alreadyBannedIds.has(id));

        if (toBanIds.length === 0) {
            res.status(400).json({ message: 'All specified users are already banned from this website.', status: 'error' });
            return;
        }

        // Prevent banning moderators
        const moderatorIds = new Set(website.moderators.map(m => m.user_id));
        const nonModeratorBanIds = toBanIds.filter(id => !moderatorIds.has(id));


        // Prepare ban data for batch creation
        const now = Date.now();
        const unbanAt = ban_permanent ? null : ban_for_time ? new Date(now + parseInt(ban_for_time) * 1000) : null;
        const banEntries = nonModeratorBanIds.map(banned_user_id => ({
            website_id: website_id,
            user_id: banned_user_id,
            reason: ban_reason || 'No reason provided',
            unban_at: unbanAt,
            issued_by_id: req.user?.userId || null,
        }));

        // Batch create bans
        await prisma.websiteBan.createMany({
            data: banEntries,
            skipDuplicates: true,
        });

        if (delete_comments !== undefined && delete_comments !== "Don't delete comments") {
            // Parse the delete_comments duration
            const durationMapping: { [key: string]: number } = {
                "1 day": 1,
                "7 days": 7,
                "14 days": 14,
                "28 days": 28,
            };

            const daysToDelete = durationMapping[delete_comments];
            if (daysToDelete !== undefined) {
                const deleteBeforeDate = new Date();
                deleteBeforeDate.setDate(deleteBeforeDate.getDate() - daysToDelete);

                // Delete comments from all banned users within the specified time range
                const commentsToUpdate = await prisma.comment.findMany({
                    where: {
                        commenter_id: { in: nonModeratorBanIds },
                        commented_time: {
                            gte: deleteBeforeDate,
                        },
                    },
                });

                await prisma.comment.updateMany({
                    where: {
                        id: { in: commentsToUpdate.map(comment => comment.id) }
                    },
                    data: {
                        is_deleted: true,
                        content: null,
                        attachment: null,
                        is_edited: false,
                        commenter_id: null,
                    },
                });
            }
        }

        res.status(200).json({ message: 'User has been banned successfully.', status: 'success' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'An error occurred while processing your request.', status: 'error' });
    }
});

export default router;