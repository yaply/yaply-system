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
        // Fetch website with owner and admins
        const website = await prisma.website.findUnique({
            where: { id: website_id },
            select: {
                owner_id: true,
                admins: { select: { user_id: true } },
                minimum_account_age_in_days: true,
                minimum_member_age_for_attachments_in_days: true,
                minimum_member_age_for_upvoting_in_days: true,
                allow_attachments: true,
                enable_auto_flag: true,
                bad_word_filter: true,
                spam_protection: true,
                auto_action_rules: true,
                theme: true,
            },
        });

        if (!website) {
            res.status(404).json({ message: 'Website not found.', status: 'error' });
            return;
        }

        const requesterId = req.user?.userId;
        const isOwner = website.owner_id === requesterId;
        const isAdmin = website.admins.some(admin => admin.user_id === requesterId);

        if (!isOwner && !isAdmin) {
            res.status(403).json({ message: 'You do not have permission to view this website settings.', status: 'error' });
            return;
        }

        res.json({
            minimum_account_age_in_days: website.minimum_account_age_in_days,
            minimum_member_age_for_attachments_in_days: website.minimum_member_age_for_attachments_in_days,
            allow_attachments: website.allow_attachments,
            minimum_member_age_for_upvoting_in_days: website.minimum_member_age_for_upvoting_in_days,
            enable_auto_flag: website.enable_auto_flag,
            bad_word_filter: website.bad_word_filter,
            spam_protection: website.spam_protection,
            auto_action_rules: website.auto_action_rules,
            theme: website.theme,
            status: 'success',
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'An error occurred while processing your request.', status: 'error' });
    }
});

export default router;
