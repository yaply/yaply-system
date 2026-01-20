import { Router, Request, Response } from 'express';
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

router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const { userId, websiteId } = req.body;

    const hasPermission = await prisma.website.findFirst({
        where: {
            id: websiteId,
            OR: [
                {
                    moderators: {
                        some: { user_id: req.user?.userId },
                    },
                },
                {
                    admins: {
                        some: { user_id: req.user?.userId },
                    },
                },
            ],
        },
    });

    if (!hasPermission) {
        res.status(403).json({ message: 'Forbidden: Not a moderator for this website', status: 'error' });
        return;
    }

    if (!userId || !websiteId) {
        res.status(400).json({ message: 'Missing required arguments userId or websiteId.', status: 'error' });
        return;
    }

    try {
        const modHistory = await prisma.moderationHistory.findMany({
            where: {
                user_id: userId,
                website_id: websiteId,
            },
            select: {
                id: true,
                type: true,
                issued_by_id: true,
                is_automatic: true,
                reason: true,
                created_at: true,
                issued_by: {
                    select: {
                        user_id: true,
                        user_name: true,
                        user_display_name: true,
                    }
                }
            },
            orderBy: {
                created_at: 'desc',
            }
        });

        res.json({ status: 'success', data: modHistory });
    } catch (error) {
        res.status(500).json({ status: 'error', message: 'An error occurred while processing your request.', error: (error as Error).message });
    }
});

export default router;
