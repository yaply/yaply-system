import { PrismaClient } from '@prisma/client';
import { Request, Response, Router } from 'express';
import authMiddleware from '../../middleware/authMiddleware';

const prisma = new PrismaClient();
const router = Router();

import rateLimit, { ipKeyGenerator } from "express-rate-limit";
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: "Too many requests, please try again later.",
  keyGenerator: (req) => req.user?.userId ?? ipKeyGenerator(req as any),
});

router.post('/', authMiddleware, authLimiter, async (req: Request, res: Response) => {
    const { websiteId, userName, moderators } = req.body;

    if (!req.user) {
        res.status(400).json({ message: 'You must be logged in to add moderators.', status: 'error' });
        return
    }

    if (!websiteId || !userName || !moderators) {
        res.status(400).json({ message: 'websiteId and userName are required fields, but are missing or invalid.', status: 'error' });
        return;
    }

    if (typeof moderators !== 'object' || !Array.isArray(moderators)) {
        res.status(400).json({ message: 'Moderators must be an array.', status: 'error' });
        return;
    }

    try {
        // first, fetch website with owner and admins
        const website = await prisma.website.findUnique({
            where: { id: websiteId },
            select: {
                owner_id: true,
                admins: { select: { user_id: true } },
            },
        });

        if (!website) {
            res.status(404).json({ message: 'Website not found', status: 'error' });
            return;
        }

        const isOwner = website.owner_id === req.user?.userId;
        const isAdmin = website.admins.some(admin => admin.user_id === req.user?.userId);

        if (!isOwner && !isAdmin) {
            res.status(403).json({ message: 'You are not authorized to search for moderators.', status: 'error' });
            return;
        }

        // Search for users whose user_name matches or contains the provided userName (case-insensitive)
        // and exclude users whose user_id is in the moderators array
        const moderatorIds: string[] = (moderators?.map((mod: { user_id?: string }) => mod.user_id).filter((id): id is string => typeof id === 'string')) || [];

        const users = await prisma.users.findMany({
            where: {
                user_name: {
                    contains: userName,
                    mode: 'insensitive',
                },
                user_id: {
                    notIn: moderatorIds,
                },
            },
            select: {
                user_id: true,
                user_name: true,
                user_display_name: true,
                user_pfp: true,
            },
            take: 3,
        });

        res.json({ results: users });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'An error occurred while searching for moderators', status: 'error' });
    }
});

export default router;