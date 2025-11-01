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

// Endpoint to unban multiple users from a website
router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const { website_id, unbanned_user_ids } = req.body as {
        website_id: string;
        user_id?: string;
        unbanned_user_ids: string[];
    };
    let user_id = (req.body as { user_id?: string }).user_id;

    if (user_id === undefined) {
        user_id = req.user?.userId;
    }
    if (website_id === undefined || user_id === undefined || unbanned_user_ids === undefined) {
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
            res.status(403).json({ message: 'You do not have permission to unban users on this website.', status: 'error' });
            return;
        }

        // Limit to unbanning up to 10 users at once
        if (!Array.isArray(unbanned_user_ids) || unbanned_user_ids.length === 0 || unbanned_user_ids.length > 10) {
            res.status(400).json({ message: 'You must provide between 1 and 10 user IDs to unban.', status: 'error' });
            return;
        }

        // Check if any of the users are actually banned (batch query)
        const existingBans = await prisma.websiteBan.findMany({
            where: {
                website_id: website_id,
                user_id: { in: unbanned_user_ids },
            },
            select: { user_id: true },
        });
        const bannedIds = new Set(existingBans.map(ban => ban.user_id));

        // Filter out users who are not banned
        const toUnbanIds = unbanned_user_ids.filter(id => bannedIds.has(id));

        if (toUnbanIds.length === 0) {
            res.status(400).json({ message: 'None of the specified users are currently banned from this website.', status: 'error' });
            return;
        }

        // Prevent unbanning moderators
        const moderatorIds = new Set(website.moderators.map(m => m.user_id));
        const nonModeratorUnbanIds = toUnbanIds.filter(id => !moderatorIds.has(id));

        // Batch delete bans
        await prisma.websiteBan.deleteMany({
            where: {
                website_id: website_id,
                user_id: { in: nonModeratorUnbanIds },
            },
        });
        // Batch create mod history for each unban
        if (nonModeratorUnbanIds.length > 0) {
            // Prepare data for batch insert
            const modHistoryData = nonModeratorUnbanIds.map(existingBan => {
                const ban = existingBans.find(b => b.user_id === existingBan);
                return {
                    website_id: website_id,
                    user_id: existingBan,
                    issued_by_id: user_id,
                    reason: "N/A",
                    created_at: new Date(),
                    type: ban && (ban as any).unban_at ? 'unmute' : 'unban'
                };
            });

            await prisma.moderationHistory.createMany({
                data: modHistoryData,
            });
        }

        res.status(200).json({ message: 'Users have been unbanned successfully.', status: 'success' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'An error occurred while processing your request.', status: 'error' });
    }
});

export default router;
