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

router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const { enable_auto_flag, bad_word_filter, spam_protection, auto_action_rules, website_id } = req.body as {
        enable_auto_flag: boolean;
        bad_word_filter: boolean;
        spam_protection: boolean;
        auto_action_rules: { words: string, action: string }[],
        website_id: string;
    };

    try {
        // Fetch website with owner and admins
        const website = await prisma.website.findUnique({
            where: { id: website_id },
            select: {
                owner_id: true,
                admins: { select: { user_id: true } },
            },
        });

        if (!website) {
            res.status(404).json({ message: 'Website not found', status: 'error' });
            return;
        }

        const requesterId = req.user?.userId;
        const isOwner = website.owner_id === requesterId;
        const isAdmin = website.admins.some(admin => admin.user_id === requesterId);

        if (!isOwner && !isAdmin) {
            res.status(403).json({ message: 'Forbidden: You do not have permission to update settings', status: 'error' });
            return;
        }

        // Update website settings
        await prisma.website.update({
            where: { id: website_id },
            data: {
                enable_auto_flag,
                bad_word_filter,
                spam_protection,
                auto_action_rules,
            },
        });

        res.status(200).json({ status: 'success' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'An error occurred while processing your request.', status: 'error' });
    }
});

export default router;
