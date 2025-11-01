import express, { Request, Response, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

// Endpoint to unban a user from a website
router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const { website_id, banned_user_id } = req.body as {
        website_id: string;
        user_id?: string;
        banned_user_id: string;
    };
    let user_id = (req.body as { user_id?: string }).user_id;

    if (user_id === undefined) {
        user_id = req.user?.userId;
    }

    if (!website_id || !user_id || !banned_user_id) {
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

        if (isModerator && website.moderators.some(moderator => moderator.user_id === banned_user_id)) {
            res.status(403).json({ message: 'You may not unban other moderators.', status: 'error' });
            return;
        }

        // Check if the user is already banned
        const existingBan = await prisma.websiteBan.findFirst({
            where: {
                website_id: website_id,
                user_id: banned_user_id,
            },
        });

        if (!existingBan) {
            res.status(400).json({ message: 'User is not currently banned.', status: 'error' });
            return;
        }

        // Create a ModerationHistory entry before unbanning
        await prisma.moderationHistory.create({
            data: {
                website_id: existingBan.website_id,
                user_id: existingBan.user_id,
                issued_by_id: req.user.userId,
                reason: existingBan.reason,
                created_at: new Date(),
                type: existingBan.unban_at ? 'unmute' : 'unban'
            },
        });

        // Remove the ban entry
        await prisma.websiteBan.deleteMany({
            where: {
                website_id: website_id,
                user_id: banned_user_id,
            },
        });

        res.status(200).json({ message: 'User has been unbanned successfully.', status: 'success' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'An error occurred while processing your request.', status: 'error' });
    }
});

export default router;