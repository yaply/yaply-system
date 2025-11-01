import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import authMiddleware from '../../../middleware/authMiddleware';
import computeAnalytics from './compute_analytics';

const prisma = new PrismaClient();
const router = express.Router();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

router.post('/', authMiddleware, authLimiter, async (req, res) => {
    const { website_id, period } = req.body as { website_id: string; period: 'SEVEN_DAYS' | 'THIRTY_DAYS' | 'NINETY_DAYS' | 'ONE_YEAR' };
    const userId = req.user?.userId;

    if (!website_id || !period) {
        res.status(400).json({ message: 'Missing website_id or period', status: 'error' });
        return;
    }

    try {
        // Check ownership or moderation
        const isOwner = await prisma.website.findFirst({
            where: { id: website_id, owner_id: userId },
        });

        const moderators = await prisma.website.findUnique({
            where: {
                id: website_id,
            },
            select: {
                moderators: {
                    select: {
                        user_id: true,
                    },
                },
                admins: {
                    select: {
                        user_id: true,
                    }
                }
            },
        });

        const moderatorIds = moderators?.moderators.map(moderator => moderator.user_id) || [];
        const adminIds = moderators?.admins.map(admin => admin.user_id) || [];
        const isModerator = moderatorIds.includes(userId);
        const isAdmin = adminIds.includes(userId);

        if (!isOwner && !isModerator && !isAdmin) {
            res.status(403).json({ message: 'Unauthorized', status: 'error' });
            return;
        }

        const now = Math.floor(Date.now() / 1000);
        const ttlByPeriod: Record<'SEVEN_DAYS' | 'THIRTY_DAYS' | 'NINETY_DAYS' | 'ONE_YEAR', number> = {
            SEVEN_DAYS: 60 * 60,
            THIRTY_DAYS: 3 * 60 * 60,
            NINETY_DAYS: 6 * 60 * 60,
            ONE_YEAR: 12 * 60 * 60,
        };

        const cacheTTL = ttlByPeriod[period];
        if (!cacheTTL) {
            res.status(400).json({ message: 'Invalid period', status: 'error' });
            return;
        }

        let analytics = await prisma.websiteAnalytics.findUnique({
            where: {
                website_id_period: {
                    website_id,
                    period,
                },
            },
        });

        const isExpired = !analytics || analytics.expires_at <= now;

        if (!isExpired) {
            res.json(analytics);
            return;
        }

        // RECOMPUTE STATS HERE
        const newStats = await computeAnalytics(website_id, period, prisma);
        const expires_at = now + cacheTTL;

        analytics = await prisma.websiteAnalytics.upsert({
            where: {
                website_id_period: {
                    website_id,
                    period,
                },
            },
            update: {
                ...newStats,
                expires_at,
            },
            create: {
                website_id,
                period,
                ...newStats,
                expires_at,
            },
        });

        res.json(analytics);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Something went wrong, please try again later. If the issue persists, contact Yaply staff.', status: 'error' });
    }
});

export default router;