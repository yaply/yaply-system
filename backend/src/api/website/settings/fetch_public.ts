import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';

const router = express.Router();
const prisma = new PrismaClient();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    message: "Too many requests, please try again later.",
    keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

router.get('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const website_id = req.query.website_id as string;

    if (!website_id) {
        res.status(400).json({ message: 'website_id is required.', status: 'error' });
        return;
    }

    try {
        // Fetch website settings
        const website = await prisma.website.findUnique({
            where: { id: website_id },
            select: {
                minimum_account_age_in_days: true,
                minimum_member_age_for_attachments_in_days: true,
                minimum_member_age_for_upvoting_in_days: true,
                allow_attachments: true,
            },
        });

        if (!website) {
            res.status(404).json({ message: 'Website not found.', status: 'error' });
            return;
        }

        const requesterId = req.user?.userId;

        if (!requesterId) {
            res.status(401).json({ message: 'Unauthorized: missing user ID', status: 'error' });
            return;
        }

        // Fetch user's registration timestamp
        const user = await prisma.users.findUnique({
            where: { user_id: requesterId },
            select: { registered_at: true },
        });

        if (!user) {
            res.status(404).json({ message: 'User not found.', status: 'error' });
            return;
        }

        res.json({
            minimum_account_age_in_days: website.minimum_account_age_in_days,
            minimum_member_age_for_attachments_in_days: website.minimum_member_age_for_attachments_in_days,
            allow_attachments: website.allow_attachments,
            minimum_member_age_for_upvoting_in_days: website.minimum_member_age_for_upvoting_in_days,
            user_since: user.registered_at.toString(),
            status: 'success',
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'An error occurred while processing your request.', status: 'error' });
    }
});

export default router;
